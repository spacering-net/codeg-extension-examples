import { readFileSync } from "node:fs"

import type { Capability } from "@spacering-net/codeg-extension"
import { createTestHost, type TestHost } from "@spacering-net/codeg-extension/testing"
import { afterEach, describe, expect, it, vi } from "vitest"

import sentry from "../src/index.js"
import { messagesFor } from "../src/messages.js"
import { errorsSpec } from "../src/panel.js"

const CAPABILITIES: Capability[] = [
  "conversations:write",
  "folders:read",
  "hooks:session",
]

const SETTINGS = {
  baseUrl: "https://sentry.example/",
  org: "acme",
  token: "sntrys_secret",
  projectBindings: [
    "# folder = project",
    "/work/web = web",
    "/work/api = api",
  ].join("\n"),
}

function issue(id: string, shortId: string, title: string) {
  return {
    id,
    shortId,
    title,
    culprit: "app/login.ts in submit",
    level: "error",
    status: "unresolved",
    count: "12",
    userCount: 3,
    firstSeen: "2026-12-07T08:00:00Z",
    lastSeen: "2026-12-07T09:00:00Z",
    permalink: `https://sentry.example/organizations/acme/issues/${id}/`,
    project: { id: "1", slug: "web", name: "Web" },
  }
}

const LATEST_EVENT = {
  eventID: "ev1",
  title: "TypeError: Cannot read properties of undefined (reading 'next')",
  dateCreated: "2026-12-07T09:00:00Z",
  platform: "javascript",
  tags: [{ key: "browser", value: "Chrome 140" }],
  entries: [
    {
      type: "exception",
      data: {
        values: [
          {
            type: "TypeError",
            value: "Cannot read properties of undefined (reading 'next')",
            stacktrace: {
              frames: [
                {
                  filename: "app/login.ts",
                  lineNo: 42,
                  function: "submit",
                  inApp: true,
                },
              ],
            },
          },
        ],
      },
    },
  ],
}

interface SentryCall {
  url: URL
  headers: Headers
}

/** Replaces the global fetch; `answer` returns the JSON body, or a Response. */
function stubSentry(answer: (call: SentryCall) => unknown): SentryCall[] {
  const calls: SentryCall[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const call: SentryCall = {
        url: new URL(
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        ),
        headers: new Headers(init?.headers),
      }
      calls.push(call)
      const body = answer(call)
      if (body instanceof Response) return body
      if (body === undefined) {
        return new Response(JSON.stringify({ detail: "Not found" }), {
          status: 404,
        })
      }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    })
  )
  return calls
}

const isIssueList = (call: SentryCall) =>
  call.url.pathname === "/api/0/organizations/acme/issues/"

const hosts: TestHost[] = []

async function loadSentry(
  settings: Record<string, unknown> = SETTINGS
): Promise<TestHost> {
  const host = createTestHost({
    extension: { id: "codeg.sentry" },
    grantedCapabilities: CAPABILITIES,
    settings,
  })
  hosts.push(host)
  await host.load(sentry)
  return host
}

afterEach(async () => {
  for (const host of hosts.splice(0)) await host.unload()
  vi.unstubAllGlobals()
})

describe("sentry", () => {
  it("session.open.before enables the MCP server only in bound workspaces", async () => {
    stubSentry((call) => (isIssueList(call) ? [] : undefined))
    const host = await loadSentry()

    const bound = await host.runHook("session.open.before", {
      agent: "claude_code",
      folderId: "f1",
      workingDir: "/work/web/",
      reason: "new",
      origin: { kind: "user" },
    })
    expect(bound?.mcp).toEqual([
      { id: "sentry", enabled: true, env: { SENTRY_PROJECT: "web" } },
    ])

    // Not bound by its working directory, nor by its folder.
    host.mock("folders/get", {
      id: "f2",
      name: "docs",
      path: "/work/docs",
      lastOpenedAt: 0,
    })
    const unbound = await host.runHook("session.open.before", {
      agent: "claude_code",
      folderId: "f2",
      workingDir: "/work/webapp",
      reason: "new",
      origin: { kind: "user" },
    })
    expect(unbound?.mcp).toEqual([{ id: "sentry", enabled: false }])
    expect(unbound?.instructions).toBeUndefined()

    // Bound through the folder when the working directory is elsewhere.
    host.mock("folders/get", {
      id: "f3",
      name: "api",
      path: "/work/api",
      lastOpenedAt: 0,
    })
    const viaFolder = await host.runHook("session.open.before", {
      agent: "codex",
      folderId: "f3",
      workingDir: "/tmp/worktree-1",
      reason: "resume",
      origin: { kind: "task" },
    })
    expect(viaFolder?.mcp?.[0]).toMatchObject({
      enabled: true,
      env: { SENTRY_PROJECT: "api" },
    })

    // Not configured: off everywhere.
    const bare = await loadSentry({ projectBindings: "/work/web = web" })
    const off = await bare.runHook("session.open.before", {
      agent: "claude_code",
      workingDir: "/work/web",
      reason: "new",
      origin: { kind: "user" },
    })
    expect(off?.mcp).toEqual([{ id: "sentry", enabled: false }])
  })

  it("session.open.before adds an instruction naming the project", async () => {
    stubSentry((call) => (isIssueList(call) ? [] : undefined))
    const host = await loadSentry()

    const out = await host.runHook("session.open.before", {
      agent: "claude_code",
      workingDir: "/work/api/src",
      reason: "new",
      origin: { kind: "user" },
    })

    expect(out?.instructions).toHaveLength(1)
    expect(out?.instructions?.[0]).toContain('"api"')
    expect(out?.instructions?.[0]).toContain('"acme"')
    // The hook never hands the token around: the manifest's env does.
    expect(JSON.stringify(out)).not.toContain("sntrys_secret")
  })

  it("the status bar shows new errors of the last 24 hours", async () => {
    const calls = stubSentry((call) => {
      if (!isIssueList(call)) return undefined
      if (call.url.searchParams.get("query")?.includes("firstSeen:-24h")) {
        return new Response(
          JSON.stringify([
            issue("1", "WEB-1", "TypeError"),
            issue("2", "WEB-2", "RangeError"),
            issue("3", "API-1", "KeyError"),
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json", "X-Hits": "3" },
          }
        )
      }
      return []
    })
    const host = await loadSentry()

    await vi.waitFor(() => {
      expect(host.statusBar.get("new-errors-24h")).toMatchObject({
        text: "Sentry 3 new",
        tone: "warning",
      })
    })
    const count = calls.find((call) =>
      call.url.searchParams.get("query")?.includes("firstSeen:-24h")
    )
    expect(count?.url.origin).toBe("https://sentry.example")
    expect(count?.url.searchParams.get("statsPeriod")).toBe("24h")
    expect(count?.url.searchParams.getAll("project")).toEqual(["web", "api"])
    expect(count?.headers.get("authorization")).toBe("Bearer sntrys_secret")
  })

  it("hand to agent opens a conversation with the error", async () => {
    stubSentry((call) => {
      if (isIssueList(call)) return []
      if (call.url.pathname === "/api/0/organizations/acme/issues/4711/") {
        return issue("4711", "WEB-7", "TypeError in submit")
      }
      if (
        call.url.pathname ===
        "/api/0/organizations/acme/issues/4711/events/latest/"
      ) {
        return LATEST_EVENT
      }
      return undefined
    })
    const host = await loadSentry()
    host.mock("folders/get", {
      id: "f1",
      name: "web",
      path: "/work/web",
      lastOpenedAt: 0,
      defaultAgent: "codex",
    })
    host.mock("conversations/create", { id: "c9" })
    host.mock("conversations/sendPrompt", { kind: "sent" })

    const handoff = await host.requestPanel("errors", "fix", "4711", {
      folderId: "f1",
    })

    expect(handoff).toMatchObject({ status: "sent", conversationId: "c9" })
    host.assertCalled("conversations/create", {
      folderId: "f1",
      agent: "codex",
    })
    const sent = host.assertCalled("conversations/sendPrompt", { id: "c9" })
    expect(sent.params.text).toContain("WEB-7")
    expect(sent.params.text).toContain(
      "https://sentry.example/organizations/acme/issues/4711/"
    )
    expect(sent.params.text).toContain("app/login.ts:42 in submit")

    // Without a workspace folder there is nowhere to work.
    const nowhere = await host.requestPanel("errors", "fix", "4711")
    expect(nowhere).toMatchObject({ status: "error", conversationId: null })
  })

  it("panels/errors.json is the spec the process builds", () => {
    const committed = JSON.parse(
      readFileSync(new URL("../panels/errors.json", import.meta.url), "utf8")
    ) as unknown
    expect(committed).toEqual(errorsSpec(messagesFor("en")))
  })
})
