import { readFileSync } from "node:fs"

import type { Capability } from "@spacering-net/codeg-extension"
import { createTestHost, type TestHost } from "@spacering-net/codeg-extension/testing"
import { afterEach, describe, expect, it, vi } from "vitest"

import jira from "../src/index.js"
import { messagesFor } from "../src/messages.js"
import { currentIssueSpec } from "../src/panel.js"

const CAPABILITIES: Capability[] = [
  "conversations:read",
  "conversations:write",
  "folders:read",
  "notify",
  "hooks:prompt",
  "events:turn",
]

const SETTINGS = {
  siteUrl: "https://acme.atlassian.net/",
  email: "dev@acme.test",
  apiToken: "secret-token",
  projectKey: "PROJ",
  commentOnTurnCompleted: true,
}

const ISSUE_12 = {
  key: "PROJ-12",
  fields: {
    summary: "Fix the login redirect",
    status: { name: "In Progress", statusCategory: { key: "indeterminate" } },
    assignee: { displayName: "Ann" },
    issuetype: { name: "Bug" },
    description: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "The redirect drops the next parameter." },
          ],
        },
      ],
    },
    comment: { comments: [] },
  },
}

/** One request the extension sent to Jira. */
interface JiraCall {
  method: string
  url: URL
  body: unknown
  headers: Headers
}

/**
 * Replaces the global fetch: `answer` returns the JSON body for a request,
 * a Response, or `undefined` for a 404.
 */
function stubJira(answer: (call: JiraCall) => unknown): JiraCall[] {
  const calls: JiraCall[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url
      )
      const call: JiraCall = {
        method: init?.method ?? "GET",
        url,
        body:
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as unknown)
            : undefined,
        headers: new Headers(init?.headers),
      }
      calls.push(call)
      const body = answer(call)
      if (body instanceof Response) return body
      if (body === undefined) {
        return new Response(
          JSON.stringify({ errorMessages: ["Issue does not exist"] }),
          { status: 404 }
        )
      }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    })
  )
  return calls
}

const isCount = (call: JiraCall) =>
  call.method === "POST" &&
  call.url.pathname === "/rest/api/3/search/approximate-count"

const hosts: TestHost[] = []

async function loadJira(settings?: Record<string, unknown>): Promise<TestHost> {
  const host = createTestHost({
    extension: { id: "codeg.jira" },
    grantedCapabilities: CAPABILITIES,
    ...(settings === undefined ? {} : { settings }),
  })
  hosts.push(host)
  await host.load(jira)
  return host
}

afterEach(async () => {
  for (const host of hosts.splice(0)) await host.unload()
  vi.unstubAllGlobals()
})

describe("jira", () => {
  it("prompt.before appends the issue title and keeps the user's text", async () => {
    const calls = stubJira((call) => {
      if (isCount(call)) return { count: 0 }
      if (
        call.method === "GET" &&
        call.url.pathname === "/rest/api/3/issue/PROJ-12"
      ) {
        return ISSUE_12
      }
      return undefined
    })
    const host = await loadJira(SETTINGS)

    const out = await host.runHook("prompt.before", {
      agent: "claude_code",
      kind: "prompt",
      origin: { kind: "user" },
      text: "Please fix PROJ-12 before the release (not PROJ-123x).",
    })

    expect(out?.replace).toBeUndefined()
    expect(out?.deny).toBeUndefined()
    expect(out?.append).toEqual([
      { text: "PROJ-12: Fix the login redirect", visible: true },
      {
        text: expect.stringContaining("The redirect drops the next parameter."),
        visible: false,
      },
    ])
    const reads = calls.filter((call) =>
      call.url.pathname.startsWith("/rest/api/3/issue/")
    )
    expect(reads.map((call) => call.url.pathname)).toEqual([
      "/rest/api/3/issue/PROJ-12",
    ])
    expect(reads[0]?.headers.get("authorization")).toBe(
      `Basic ${Buffer.from("dev@acme.test:secret-token").toString("base64")}`
    )
  })

  it("prompt.before passes when no key or no settings", async () => {
    const calls = stubJira((call) => (isCount(call) ? { count: 0 } : ISSUE_12))

    const configured = await loadJira(SETTINGS)
    expect(
      await configured.runHook("prompt.before", {
        agent: "claude_code",
        kind: "prompt",
        origin: { kind: "user" },
        text: "Refactor the login page",
      })
    ).toBeNull()

    const bare = await loadJira()
    expect(
      await bare.runHook("prompt.before", {
        agent: "claude_code",
        kind: "prompt",
        origin: { kind: "user" },
        text: "Please fix PROJ-12",
      })
    ).toBeNull()

    // Prompts the extension sent itself already carry the issue.
    expect(
      await configured.runHook("prompt.before", {
        agent: "claude_code",
        kind: "prompt",
        origin: { kind: "extension", instance: "codeg.jira" },
        text: "Work on the Jira issue PROJ-12",
      })
    ).toBeNull()
    expect(
      calls.filter((call) => call.url.pathname.startsWith("/rest/api/3/issue/"))
    ).toEqual([])
  })

  it("search-issues sends the JQL and maps the answer", async () => {
    const calls = stubJira((call) => {
      if (isCount(call)) return { count: 0 }
      if (
        call.method === "POST" &&
        call.url.pathname === "/rest/api/3/search/jql"
      ) {
        return {
          issues: [
            {
              key: "PROJ-1",
              fields: {
                summary: "One",
                status: { name: "To Do", statusCategory: { key: "new" } },
                assignee: null,
              },
            },
            {
              key: "PROJ-2",
              fields: {
                summary: "Two",
                status: { name: "Done", statusCategory: { key: "done" } },
                assignee: { displayName: "Bo" },
              },
            },
          ],
          isLast: true,
        }
      }
      return undefined
    })
    const host = await loadJira(SETTINGS)

    const jql = 'project = PROJ AND status = "To Do"'
    const result = await host.callTool("search-issues", { jql, maxResults: 5 })

    expect(result).toEqual({
      issues: [
        { key: "PROJ-1", summary: "One", status: "To Do", assignee: null },
        { key: "PROJ-2", summary: "Two", status: "Done", assignee: "Bo" },
      ],
    })
    const search = calls.find(
      (call) => call.url.pathname === "/rest/api/3/search/jql"
    )
    expect(search?.url.origin).toBe("https://acme.atlassian.net")
    expect(search?.body).toMatchObject({ jql, maxResults: 5 })
  })

  it("turn.completed comments back only for dispatched conversations when enabled", async () => {
    const calls = stubJira((call) => {
      if (isCount(call)) return { count: 0 }
      if (call.method === "POST" && call.url.pathname.endsWith("/comment")) {
        return { id: "10001" }
      }
      return undefined
    })
    const host = await loadJira(SETTINGS)
    host.mock("conversations/messages", {
      messages: [
        {
          id: "m1",
          role: "user",
          timestamp: 1,
          text: "Work on PROJ-7",
          blocks: [],
        },
        {
          id: "m2",
          role: "assistant",
          timestamp: 2,
          text: "Fixed the redirect; the tests pass.",
          blocks: [],
        },
      ],
    })
    const comments = () =>
      calls.filter((call) => call.url.pathname.endsWith("/comment"))
    const turn = (conversationId: string) =>
      host.emit("turn.completed", {
        conversationId,
        agent: "codex",
        origin: "prompt",
        stopReason: "end_turn",
      })

    await host.requestPanel("board", "dispatched", {
      conversationId: "c1",
      key: "PROJ-7",
      site: "https://acme.atlassian.net",
    })
    // A prompt made for another site is not recorded.
    await expect(
      host.requestPanel("board", "dispatched", {
        conversationId: "c2",
        key: "PROJ-7",
        site: "https://other.atlassian.net",
      })
    ).rejects.toThrow()
    await turn("c1")
    await turn("c2")

    expect(comments().map((call) => call.url.pathname)).toEqual([
      "/rest/api/3/issue/PROJ-7/comment",
    ])
    expect(JSON.stringify(comments()[0]?.body)).toContain(
      "Fixed the redirect; the tests pass."
    )

    // The same reply is not posted twice.
    await turn("c1")
    expect(comments()).toHaveLength(1)

    // Another site: the stored key is another issue there.
    host.mock("conversations/messages", {
      messages: [
        {
          id: "m3",
          role: "assistant",
          timestamp: 3,
          text: "More work.",
          blocks: [],
        },
      ],
    })
    await host.setSettings({
      ...SETTINGS,
      siteUrl: "https://other.atlassian.net",
    })
    await turn("c1")
    expect(comments()).toHaveLength(1)

    // Turned off: nothing is posted, even for a new reply.
    await host.setSettings({ ...SETTINGS, commentOnTurnCompleted: false })
    host.mock("conversations/messages", {
      messages: [
        {
          id: "m3",
          role: "assistant",
          timestamp: 3,
          text: "More work.",
          blocks: [],
        },
      ],
    })
    await turn("c1")
    expect(comments()).toHaveLength(1)
  })

  it("the badge counts issues assigned to me", async () => {
    const calls = stubJira((call) => (isCount(call) ? { count: 4 } : undefined))
    const host = await loadJira(SETTINGS)

    await vi.waitFor(() => {
      expect(host.navBadges.get("board")?.count).toBe(4)
    })
    const count = calls.find(isCount)
    const jql = (count?.body as { jql?: string } | undefined)?.jql ?? ""
    expect(jql).toContain('project = "PROJ"')
    expect(jql).toContain("assignee = currentUser()")
    expect(jql).toContain("statusCategory != Done")
  })

  it("the current-issue panel shows the issue named by the branch", async () => {
    stubJira((call) => {
      if (isCount(call)) return { count: 0 }
      if (call.url.pathname === "/rest/api/3/issue/PROJ-12") return ISSUE_12
      return undefined
    })
    const host = await loadJira(SETTINGS)
    host.mock("git/head", {
      isRepo: true,
      branch: "feature/proj-12-login",
      detached: false,
    })

    const view = await host.requestPanel("current-issue", "load", undefined, {
      folderId: "f1",
    })

    host.assertCalled("git/head", { folderId: "f1" })
    expect(view).toMatchObject({
      status: "issue",
      key: "PROJ-12",
      statusName: "In Progress",
      url: "https://acme.atlassian.net/browse/PROJ-12",
    })
  })

  it("panels/current-issue.json is the spec the process builds", () => {
    const committed = JSON.parse(
      readFileSync(
        new URL("../panels/current-issue.json", import.meta.url),
        "utf8"
      )
    ) as unknown
    expect(committed).toEqual(currentIssueSpec(messagesFor("en")))
  })
})
