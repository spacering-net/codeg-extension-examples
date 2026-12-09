// Test doubles: a fake fetch, a fake Jira (Cloud or Data Center, enough of
// the REST API for the process), fake board tasks, and a loader for the
// extension on `@spacering-net/codeg-extension/testing`.

import {
  CodegError,
  ErrorCode,
  type Capability,
  type CreateTaskParams,
  type Task,
} from "@spacering-net/codeg-extension"
import { createTestHost, type TestHost } from "@spacering-net/codeg-extension/testing"
import { vi } from "vitest"

import jira from "../src/index.js"
import type { Site } from "../src/jira/client.js"
import type { ProjectConfig } from "../src/protocol.js"

export const CAPABILITIES: Capability[] = [
  "tasks:read",
  "tasks:write",
  "events:task",
  "folders:read",
  "agents:read",
  "hooks:prompt",
  "notify",
]

export const INSTANCE = "codeg.jira"

/** One request the extension sent. */
export interface FetchCall {
  method: string
  url: URL
  body: unknown
  headers: Headers
}

export type Route = (call: FetchCall) => Response | undefined

/** Replaces the global fetch; the first route with an answer answers, else 404. */
export function stubFetch(...routes: Route[]): FetchCall[] {
  const calls: FetchCall[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url
      )
      let body: unknown = undefined
      if (typeof init?.body === "string") {
        try {
          body = JSON.parse(init.body) as unknown
        } catch {
          body = init.body
        }
      }
      const call: FetchCall = {
        method: init?.method ?? "GET",
        url,
        body,
        headers: new Headers(init?.headers),
      }
      calls.push(call)
      for (const route of routes) {
        const answer = route(call)
        if (answer !== undefined) return answer
      }
      return json({ errorMessages: ["not found"] }, 404)
    })
  )
  return calls
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

export function noContent(): Response {
  return new Response(null, { status: 204 })
}

// ---------------------------------------------------------------------------
// A fake Jira
// ---------------------------------------------------------------------------

export interface FakeStatus {
  id: string
  name: string
  category: "new" | "indeterminate" | "done"
}

export interface FakeTransition {
  id: string
  name: string
  to: string
  /** Field id → required. */
  fields?: Record<string, boolean>
}

export interface FakeComment {
  id: string
  body: unknown
  created: string
}

export interface FakeIssue {
  key: string
  summary: string
  status: string
  description: unknown
  comments: FakeComment[]
  labels: string[]
  attachments: { id: string; filename: string; mimeType: string }[]
}

export const STATUSES: Record<string, FakeStatus> = {
  "1": { id: "1", name: "To Do", category: "new" },
  "3": { id: "3", name: "In Progress", category: "indeterminate" },
  "4": { id: "4", name: "In Review", category: "indeterminate" },
  "5": { id: "5", name: "Done", category: "done" },
}

export class FakeJira {
  readonly issues = new Map<string, FakeIssue>()
  /** Offered from every status except their own target. */
  transitions: FakeTransition[] = [
    { id: "11", name: "Start", to: "3" },
    { id: "21", name: "Review", to: "4" },
    { id: "31", name: "Finish", to: "5" },
  ]
  readonly remoteLinks = new Map<string, { key: string; url: string }>()
  readonly transitionsDone: { key: string; id: string; fields: unknown }[] = []
  /** Paths (e.g. `POST comment`) that fail with this status, once each. */
  readonly failures = new Map<string, number>()
  private nextId = 10_000

  constructor(
    readonly baseUrl: string,
    readonly kind: "cloud" | "datacenter"
  ) {}

  get api(): string {
    return this.kind === "cloud" ? "/rest/api/3" : "/rest/api/2"
  }

  addIssue(issue: Partial<FakeIssue> & { key: string }): FakeIssue {
    const full: FakeIssue = {
      summary: `Summary of ${issue.key}`,
      status: "1",
      description: this.kind === "cloud" ? null : "",
      comments: [],
      labels: [],
      attachments: [],
      ...issue,
    }
    this.issues.set(full.key, full)
    return full
  }

  commentTexts(key: string): string[] {
    return (this.issues.get(key)?.comments ?? []).map((comment) => JSON.stringify(comment.body))
  }

  private status(id: string) {
    const status = STATUSES[id] ?? { id, name: id, category: "new" }
    return { id: status.id, name: status.name, statusCategory: { key: status.category } }
  }

  private user(name: string) {
    return this.kind === "cloud"
      ? { accountId: `acc-${name}`, displayName: name }
      : { name, key: name, displayName: name }
  }

  private fields(issue: FakeIssue) {
    return {
      summary: issue.summary,
      status: this.status(issue.status),
      issuetype: { id: "10001", name: "Bug" },
      priority: { id: "3", name: "Medium" },
      assignee: this.user("Ann"),
      reporter: this.user("Bo"),
      labels: issue.labels,
      created: "2026-12-01T10:00:00.000+0000",
      updated: "2026-12-02T10:00:00.000+0000",
      description: issue.description,
      attachment: issue.attachments.map((a) => ({ ...a, size: 100, created: "2026-12-01T10:00:00.000+0000" })),
      comment: {
        comments: issue.comments.map((c) => ({ id: c.id, body: c.body, created: c.created, author: this.user("Bo") })),
        total: issue.comments.length,
      },
    }
  }

  /** The route for `stubFetch`. */
  readonly route: Route = (call) => {
    const base = new URL(this.baseUrl)
    const prefix = base.pathname.replace(/\/+$/, "")
    if (call.url.origin !== base.origin || !call.url.pathname.startsWith(`${prefix}/`)) {
      return undefined
    }
    const path = call.url.pathname.slice(prefix.length)
    const failure = this.failures.get(`${call.method} ${path.split("/").pop() ?? ""}`)
    if (failure !== undefined) {
      this.failures.delete(`${call.method} ${path.split("/").pop() ?? ""}`)
      return json({ errorMessages: ["temporarily failing"] }, failure)
    }
    if (path === `${this.api}/myself`) return json(this.user("Me"))
    if (path === `${this.api}/serverInfo`) {
      return json({ version: "9.12.0", deploymentType: this.kind === "cloud" ? "Cloud" : "DataCenter" })
    }
    if (path === "/rest/api/3/search/approximate-count") return json({ count: this.issues.size })
    if (path === "/rest/api/3/search/jql" || path === "/rest/api/2/search") {
      const issues = [...this.issues.values()].map((issue) => ({ key: issue.key, fields: this.fields(issue) }))
      return json(this.kind === "cloud" ? { issues, isLast: true } : { issues, total: issues.length, startAt: 0 })
    }
    const match = new RegExp(`^${this.api}/issue/([A-Z0-9_]+-[0-9]+)(/[a-z]+)?$`).exec(path)
    if (match === null) return undefined
    const issue = this.issues.get(match[1] ?? "")
    if (issue === undefined) return json({ errorMessages: ["Issue does not exist"] }, 404)
    const sub = match[2] ?? ""
    if (sub === "" && call.method === "GET") return json({ key: issue.key, fields: this.fields(issue), names: {} })
    if (sub === "" && call.method === "PUT") {
      const update = (call.body as { update?: { labels?: { add?: string; remove?: string }[] } }).update
      for (const op of update?.labels ?? []) {
        if (op.add !== undefined && !issue.labels.includes(op.add)) issue.labels.push(op.add)
        if (op.remove !== undefined) issue.labels = issue.labels.filter((l) => l !== op.remove)
      }
      return noContent()
    }
    if (sub === "/transitions" && call.method === "GET") {
      return json({
        transitions: this.transitions
          .filter((t) => t.to !== issue.status)
          .map((t) => ({
            id: t.id,
            name: t.name,
            to: this.status(t.to),
            fields: Object.fromEntries(
              Object.entries(t.fields ?? {}).map(([id, required]) => [
                id,
                { required, name: id, schema: { type: "string" } },
              ])
            ),
          })),
      })
    }
    if (sub === "/transitions" && call.method === "POST") {
      const body = call.body as { transition: { id: string }; fields?: unknown }
      const transition = this.transitions.find((t) => t.id === body.transition.id)
      if (transition === undefined) return json({ errorMessages: ["no such transition"] }, 400)
      issue.status = transition.to
      this.transitionsDone.push({ key: issue.key, id: transition.id, fields: body.fields })
      return noContent()
    }
    if (sub === "/comment" && call.method === "GET") {
      const newestFirst = call.url.searchParams.get("orderBy") === "-created"
      const startAt = Number(call.url.searchParams.get("startAt") ?? "0")
      const max = Number(call.url.searchParams.get("maxResults") ?? "50")
      const list = [...issue.comments]
      if (newestFirst) list.reverse()
      return json({
        comments: list.slice(startAt, startAt + max).map((c) => ({ ...c, author: this.user("Bo") })),
        total: list.length,
      })
    }
    if (sub === "/comment" && call.method === "POST") {
      const id = String(this.nextId++)
      issue.comments.push({ id, body: (call.body as { body: unknown }).body, created: new Date().toISOString() })
      return json({ id }, 201)
    }
    if (sub === "/assignee" && call.method === "PUT") return noContent()
    if (sub === "/remotelink" && call.method === "POST") {
      const body = call.body as { globalId: string; object: { url: string } }
      this.remoteLinks.set(body.globalId, { key: issue.key, url: body.object.url })
      return json({ id: 1 }, 201)
    }
    return undefined
  }
}

// ---------------------------------------------------------------------------
// Fake board tasks
// ---------------------------------------------------------------------------

export class FakeTasks {
  readonly tasks = new Map<string, Task>()
  private next = 1
  readonly created: CreateTaskParams[] = []

  constructor(private readonly instance = INSTANCE) {}

  add(task: Partial<Task> & { id: string }): Task {
    const full: Task = {
      folderId: "f1",
      title: "task",
      prompt: "",
      status: "todo",
      archived: false,
      createdAt: 1,
      updatedAt: 1,
      createdBy: { extension: "codeg.jira", instance: this.instance },
      ...task,
    }
    this.tasks.set(full.id, full)
    return full
  }

  update(id: string, change: Partial<Task>): Task {
    const task = this.tasks.get(id)
    if (task === undefined) throw new Error(`no task ${id}`)
    const next = { ...task, ...change, updatedAt: task.updatedAt + 1 }
    this.tasks.set(id, next)
    return next
  }

  install(host: TestHost): void {
    host.mock("tasks/list", () => ({ tasks: [...this.tasks.values()] }))
    host.mock("tasks/get", ({ id }) => {
      const task = this.tasks.get(id)
      if (task === undefined) throw new CodegError(ErrorCode.NotFound, `no task ${id}`)
      return task
    })
    host.mock("tasks/create", (params: CreateTaskParams) => {
      const p = params as CreateTaskParams
      this.created.push(p)
      return this.add({
        id: `t${this.next++}`,
        folderId: p.folderId,
        title: p.title,
        prompt: p.prompt,
        source: p.source ?? null,
        deliverable: p.deliverable ?? "changes",
      })
    })
    host.mock("tasks/start", ({ id }) => {
      this.update(id, { status: "queued" })
      return {}
    })
  }
}

// ---------------------------------------------------------------------------
// Loading the extension
// ---------------------------------------------------------------------------

export const CLOUD: Site = {
  id: "cloud001",
  kind: "cloud",
  baseUrl: "https://acme.atlassian.net",
  email: "dev@acme.test",
  label: "Acme",
}

export const DC: Site = {
  id: "dc000001",
  kind: "datacenter",
  baseUrl: "https://jira.acme.cn/jira",
  label: "Acme DC",
}

export function project(siteId: string, projectKey: string, change: Partial<ProjectConfig> = {}): ProjectConfig {
  return {
    siteId,
    projectKey,
    folderIds: ["f1"],
    mode: "fix",
    agent: null,
    workflow: { start: { kind: "none" }, review: { kind: "none" }, done: { kind: "none" } },
    branchMode: "words",
    ...change,
  }
}

export const hosts: TestHost[] = []

export interface LoadOptions {
  sites?: Site[]
  projects?: ProjectConfig[]
  /** Tokens by site id. */
  tokens?: Record<string, string>
  settings?: Record<string, unknown>
  storage?: Record<string, unknown>
  tasks?: FakeTasks
  locale?: string
}

/** Loads the extension with sites and projects in its storage. */
export async function loadJira(options: LoadOptions = {}): Promise<TestHost> {
  const secrets: Record<string, string> = {}
  for (const [siteId, token] of Object.entries(options.tokens ?? {})) secrets[`token-${siteId}`] = token
  const host = createTestHost({
    extension: { id: "codeg.jira" },
    grantedCapabilities: CAPABILITIES,
    secrets,
    ...(options.settings === undefined ? {} : { settings: options.settings }),
    ...(options.locale === undefined ? {} : { locale: options.locale }),
  })
  hosts.push(host)
  if (options.sites !== undefined) host.storage.set("sites", options.sites)
  if (options.projects !== undefined) host.storage.set("projects", options.projects)
  for (const [key, value] of Object.entries(options.storage ?? {})) host.storage.set(key, value)
  ;(options.tasks ?? new FakeTasks()).install(host)
  host.mock("folders/list", {
    folders: [
      { id: "f1", name: "web", path: "/src/web", lastOpenedAt: 1 },
      { id: "f2", name: "app", path: "/src/app", lastOpenedAt: 1 },
    ],
  })
  host.mock("agents/list", {
    agents: [{ agent: "claude_code", name: "Claude Code", available: true, enabled: true, models: [] }],
  })
  await host.load(jira)
  // Let the activation's import and reconciliation run.
  await vi.waitFor(() => {
    if (host.calls("tasks/list").length === 0) throw new Error("not reconciled yet")
  })
  return host
}

export async function unloadAll(): Promise<void> {
  for (const host of hosts.splice(0)) await host.unload()
  vi.unstubAllGlobals()
}
