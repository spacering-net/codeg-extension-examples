import { afterEach, describe, expect, it, vi } from "vitest"

import {
  LATEST_PROTOCOL_VERSION,
  createMcpServer,
  envFromProcess,
  type McpServer,
} from "../src/mcp/protocol.js"

const ENV = {
  token: "sntrys_secret",
  baseUrl: "https://sentry.example",
  org: "acme",
  project: "web",
  bindings: "/work/web = web",
}

function initialize(server: McpServer, protocolVersion = "2025-06-18") {
  return server.handleMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: "test-client", version: "1.0.0" },
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("sentry mcp server", () => {
  it("initialize answers the protocol version and tool capability", async () => {
    const server = createMcpServer(ENV)

    const reply = await initialize(server)

    expect(reply).toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "codeg-sentry" },
      },
    })
    // A version it does not know: its latest.
    const other = await initialize(createMcpServer(ENV), "1999-01-01")
    expect(other?.result).toMatchObject({
      protocolVersion: LATEST_PROTOCOL_VERSION,
    })
    // The initialized notification gets no answer.
    expect(
      await server.handleMessage({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      })
    ).toBeUndefined()
    // Neither does a line of whitespace; ping always does.
    expect(await server.handleLine("  ")).toBeUndefined()
    expect(
      JSON.parse(
        (await server.handleLine(
          '{"jsonrpc":"2.0","id":"p","method":"ping"}'
        )) ?? ""
      )
    ).toEqual({ jsonrpc: "2.0", id: "p", result: {} })
  })

  it("tools/list lists the tools with their input schemas", async () => {
    const server = createMcpServer(ENV)
    const early = await server.handleMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    })
    expect(early?.error?.code).toBe(-32600)

    await initialize(server)
    const reply = await server.handleMessage({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    })

    const tools = (
      reply?.result as {
        tools: {
          name: string
          description: string
          inputSchema: { type: string; required?: string[] }
        }[]
      }
    ).tools
    expect(tools.map((tool) => tool.name)).toEqual([
      "list-issues",
      "get-issue",
      "get-event",
    ])
    for (const tool of tools) {
      expect(tool.description).not.toBe("")
      expect(tool.inputSchema.type).toBe("object")
    }
    expect(tools[1]?.inputSchema.required).toEqual(["issueId"])
  })

  it("tools/call reads from the Sentry API with the token", async () => {
    const requests: { url: URL; headers: Headers }[] = []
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
        requests.push({ url, headers: new Headers(init?.headers) })
        return new Response(
          JSON.stringify([
            {
              id: "4711",
              shortId: "WEB-7",
              title: "TypeError in submit",
              culprit: "app/login.ts in submit",
              level: "error",
              status: "unresolved",
              count: "12",
              userCount: 3,
              firstSeen: "2026-12-07T08:00:00Z",
              lastSeen: "2026-12-07T09:00:00Z",
              permalink:
                "https://sentry.example/organizations/acme/issues/4711/",
              project: { slug: "web" },
            },
            // A direct hit from another project: not served.
            {
              id: "99",
              shortId: "OPS-1",
              title: "Secret ops error",
              count: "1",
              userCount: 1,
              project: { slug: "ops" },
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      })
    )
    const server = createMcpServer(ENV)
    await initialize(server)

    const reply = await server.handleMessage({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "list-issues", arguments: { limit: 5 } },
    })

    expect(requests).toHaveLength(1)
    const request = requests[0]
    expect(`${request?.url.origin}${request?.url.pathname}`).toBe(
      "https://sentry.example/api/0/organizations/acme/issues/"
    )
    expect(request?.url.searchParams.getAll("project")).toEqual(["web"])
    expect(request?.url.searchParams.get("limit")).toBe("5")
    expect(request?.headers.get("authorization")).toBe("Bearer sntrys_secret")
    const result = reply?.result as {
      content: { type: string; text: string }[]
      structuredContent: { issues: { shortId: string; count: number }[] }
      isError?: boolean
    }
    expect(result.isError).toBeUndefined()
    expect(result.structuredContent.issues).toEqual([
      expect.objectContaining({ shortId: "WEB-7", count: 12 }),
    ])
    expect(result.content[0]?.type).toBe("text")
    expect(result.content[0]?.text).toContain("WEB-7")

    // Without a token the tool answers an error result, not a crash.
    const unconfigured = createMcpServer(envFromProcess({ SENTRY_ORG: "acme" }))
    await initialize(unconfigured)
    const refused = await unconfigured.handleMessage({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "get-issue", arguments: { issueId: "4711" } },
    })
    expect(refused?.result).toMatchObject({ isError: true })

    // Without a bound project (the hook did not run): nothing is served.
    const unbound = createMcpServer({ ...ENV, project: undefined })
    await initialize(unbound)
    const notBound = await unbound.handleMessage({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "list-issues", arguments: {} },
    })
    expect(notBound?.result).toMatchObject({ isError: true })

    // Without the hook's project nothing is served, bindings or not.
    const fromBindings = createMcpServer({
      ...ENV,
      project: undefined,
      bindings: "/work/web = web\n/work/api = api",
    })
    await initialize(fromBindings)
    const withoutProject = await fromBindings.handleMessage({
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "list-issues", arguments: {} },
    })
    expect(withoutProject?.result).toMatchObject({ isError: true })
    // A project the hook named but the bindings no longer hold: nothing.
    const stale = createMcpServer({ ...ENV, bindings: "/work/api = api" })
    await initialize(stale)
    const staleReply = await stale.handleMessage({
      jsonrpc: "2.0",
      id: 14,
      method: "tools/call",
      params: { name: "list-issues", arguments: {} },
    })
    expect(staleReply?.result).toMatchObject({ isError: true })

    // Arguments outside the input schema are refused before any request.
    const badLimit = await server.handleMessage({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "list-issues", arguments: { limit: 500 } },
    })
    expect(badLimit?.result).toMatchObject({ isError: true })
    const unknownArgument = await server.handleMessage({
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "list-issues", arguments: { project: "other" } },
    })
    expect(unknownArgument?.result).toMatchObject({ isError: true })
    const inherited = await server.handleMessage({
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: { name: "list-issues", arguments: { constructor: "x" } },
    })
    expect(inherited?.result).toMatchObject({ isError: true })
    const nullArguments = await server.handleMessage({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "list-issues", arguments: null },
    })
    expect(nullArguments?.error?.code).toBe(-32602)
    const notAnObject = await server.handleMessage({
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "list-issues", arguments: "everything" },
    })
    expect(notAnObject?.error?.code).toBe(-32602)
    expect(requests).toHaveLength(1)
  })

  it("an unknown method is method_not_found", async () => {
    const server = createMcpServer(ENV)
    await initialize(server)

    const reply = await server.handleLine(
      JSON.stringify({ jsonrpc: "2.0", id: 9, method: "resources/list" })
    )
    expect(JSON.parse(reply ?? "")).toMatchObject({
      jsonrpc: "2.0",
      id: 9,
      error: { code: -32601 },
    })
    // The 2026-07-28 probe falls back to initialize on this answer.
    const discover = await server.handleMessage({
      jsonrpc: "2.0",
      id: 10,
      method: "server/discover",
      params: {},
    })
    expect(discover?.error?.code).toBe(-32601)
    // An unknown tool is invalid params.
    const tool = await server.handleMessage({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "delete-everything", arguments: {} },
    })
    expect(tool?.error?.code).toBe(-32602)
    // A batch gets one array of replies; notifications in it get none.
    const batch = await server.handleLine(
      JSON.stringify([
        { jsonrpc: "2.0", id: 12, method: "ping" },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        { jsonrpc: "2.0", id: 13, method: "nope" },
      ])
    )
    expect(JSON.parse(batch ?? "")).toEqual([
      { jsonrpc: "2.0", id: 12, result: {} },
      expect.objectContaining({
        id: 13,
        error: expect.objectContaining({ code: -32601 }),
      }),
    ])
    // Not JSON: a parse error with a null id.
    expect(JSON.parse((await server.handleLine("{nope")) ?? "")).toMatchObject({
      id: null,
      error: { code: -32700 },
    })
  })
})
