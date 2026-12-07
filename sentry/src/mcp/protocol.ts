// The Sentry MCP server's protocol handling, without any I/O of its own:
// `server.ts` feeds it stdin's lines and writes its replies to stdout.
//
// MCP over stdio: one JSON-RPC 2.0 message per line (UTF-8, no embedded
// newlines); stdout carries only MCP messages, logs go to stderr. Checked
// against the MCP specification 2025-11-25 (Context7,
// /websites/modelcontextprotocol_io_specification_2025-11-25):
//
// - lifecycle: the client sends `initialize {protocolVersion, capabilities,
//   clientInfo}`; the server answers `{protocolVersion, capabilities,
//   serverInfo, instructions?}` with the client's version when it supports
//   it, otherwise the latest one it supports; then the client sends the
//   `notifications/initialized` notification. `ping` is answered with `{}`
//   at any time.
// - tools: `tools/list` → `{tools: [{name, title?, description,
//   inputSchema}]}`; `tools/call {name, arguments}` → `{content: [...],
//   structuredContent?, isError?}`. A failing tool answers `isError: true`
//   (so the model sees why); an unknown tool is the protocol error -32602.
// - This is a "legacy" (initialize-handshake) server in the terms of the
//   2026-07-28 revision: a client probing with `server/discover` gets
//   method_not_found and falls back to `initialize`.
//
// Configuration comes from the environment Codeg sets for the server:
// `SENTRY_AUTH_TOKEN`, `SENTRY_BASE_URL`, `SENTRY_ORG` (from the extension's
// settings, see the manifest) and `SENTRY_PROJECT` (the bound project, set
// by the extension's `session.open.before` hook).

import {
  SentryClient,
  SentryError,
  normalizeBaseUrl,
  type SentryConfig,
} from "../sentry.js"

/** The protocol versions this server speaks, newest first. */
export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const

export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0]

/** JSON-RPC error codes used here. */
export const RpcError = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  InternalError: -32603,
} as const

export type RequestId = string | number

export interface RpcResponse {
  jsonrpc: "2.0"
  id: RequestId | null
  result?: unknown
  error?: { code: number; message: string; data?: unknown }
}

/** What the server reads from its environment. */
export interface ServerEnv {
  token?: string
  baseUrl?: string
  org?: string
  /** The default project of `list-issues`. */
  project?: string
}

export function envFromProcess(
  env: Readonly<Record<string, string | undefined>>
): ServerEnv {
  const value = (name: string) => {
    const raw = env[name]
    return raw === undefined || raw.trim() === "" ? undefined : raw.trim()
  }
  return {
    token: value("SENTRY_AUTH_TOKEN"),
    baseUrl: value("SENTRY_BASE_URL"),
    org: value("SENTRY_ORG"),
    project: value("SENTRY_PROJECT"),
  }
}

const SERVER_INFO = {
  name: "codeg-sentry",
  title: "Sentry (Codeg)",
  version: "0.1.0",
}

export const TOOLS = [
  {
    name: "list-issues",
    title: "List Sentry issues",
    description:
      "List Sentry issues (grouped errors) of the organization, newest activity first. Defaults to the unresolved issues of the workspace's bound project.",
    inputSchema: {
      type: "object",
      properties: {
        project: {
          type: "string",
          description:
            "Project slug. Defaults to the project bound to this workspace; empty string for every project.",
        },
        query: {
          type: "string",
          description:
            'Sentry search query, default "is:unresolved". E.g. "is:unresolved firstSeen:-24h" or "level:error browser.name:Chrome".',
        },
        statsPeriod: {
          type: "string",
          description:
            'Time range such as "24h", "7d" or "14d" (default "14d").',
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          description: "Default 25.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get-issue",
    title: "Get a Sentry issue",
    description:
      "Read one Sentry issue: title, culprit, level, status, event and user counts, first and last seen, link.",
    inputSchema: {
      type: "object",
      properties: {
        issueId: {
          type: "string",
          description: "The issue's numeric id (the `id` list-issues returns).",
        },
      },
      required: ["issueId"],
      additionalProperties: false,
    },
  },
  {
    name: "get-event",
    title: "Get a Sentry event",
    description:
      "Read one event of a Sentry issue (the latest by default): message, tags, and each exception with its stack frames (innermost last).",
    inputSchema: {
      type: "object",
      properties: {
        issueId: { type: "string", description: "The issue's numeric id." },
        eventId: {
          type: "string",
          description:
            'An event id, or "latest" (default), "oldest", "recommended".',
        },
      },
      required: ["issueId"],
      additionalProperties: false,
    },
  },
] as const

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function isRequestId(value: unknown): value is RequestId {
  return (
    typeof value === "string" ||
    (typeof value === "number" && Number.isInteger(value))
  )
}

function ok(id: RequestId, result: unknown): RpcResponse {
  return { jsonrpc: "2.0", id, result }
}

function fail(
  id: RequestId | null,
  code: number,
  message: string
): RpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } }
}

/** A tool's answer: the data as JSON text, plus as structured content. */
function toolResult(data: Json): unknown {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  }
}

function toolError(message: string): unknown {
  return { content: [{ type: "text", text: message }], isError: true }
}

function optionalString(args: Json, name: string): string | undefined {
  const value = args[name]
  return typeof value === "string" ? value : undefined
}

export interface McpServer {
  /** Handles one line of input; the reply line to write, if any. */
  handleLine(line: string): Promise<string | undefined>
  /** Handles one parsed message; the reply to send, if any. */
  handleMessage(message: unknown): Promise<RpcResponse | undefined>
}

export function createMcpServer(env: ServerEnv): McpServer {
  let initialized = false

  const config = (): SentryConfig | undefined => {
    const baseUrl = normalizeBaseUrl(env.baseUrl ?? "https://sentry.io")
    if (
      baseUrl === undefined ||
      env.token === undefined ||
      env.org === undefined
    ) {
      return undefined
    }
    return { baseUrl, org: env.org, token: env.token }
  }

  const callTool = async (name: string, args: Json): Promise<unknown> => {
    const current = config()
    if (current === undefined) {
      return toolError(
        "Sentry is not configured: set the organization slug and auth token in the Codeg extension's settings."
      )
    }
    const client = new SentryClient(current)
    try {
      switch (name) {
        case "list-issues": {
          const project = optionalString(args, "project") ?? env.project ?? ""
          const limit = typeof args.limit === "number" ? args.limit : 25
          const { issues, hits } = await client.listIssues({
            projects: project === "" ? [] : [project],
            query: optionalString(args, "query") ?? "is:unresolved",
            statsPeriod: optionalString(args, "statsPeriod") ?? "14d",
            sort: "date",
            limit,
          })
          return toolResult({
            project: project === "" ? null : project,
            total: hits ?? issues.length,
            issues,
          })
        }
        case "get-issue": {
          const issueId = optionalString(args, "issueId")
          if (issueId === undefined || issueId === "")
            return toolError("`issueId` is required")
          return toolResult({ issue: await client.getIssue(issueId) })
        }
        case "get-event": {
          const issueId = optionalString(args, "issueId")
          if (issueId === undefined || issueId === "")
            return toolError("`issueId` is required")
          const eventId = optionalString(args, "eventId") ?? "latest"
          return toolResult({ event: await client.getEvent(issueId, eventId) })
        }
        default:
          return undefined
      }
    } catch (error) {
      const message =
        error instanceof SentryError
          ? error.message
          : error instanceof Error
            ? error.message
            : String(error)
      return toolError(message)
    }
  }

  const handleRequest = async (
    id: RequestId,
    method: string,
    params: unknown
  ): Promise<RpcResponse> => {
    if (method === "ping") return ok(id, {})
    if (method === "initialize") {
      const requested = isObject(params) ? params.protocolVersion : undefined
      const protocolVersion =
        SUPPORTED_PROTOCOL_VERSIONS.find((version) => version === requested) ??
        LATEST_PROTOCOL_VERSION
      initialized = true
      return ok(id, {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions:
          env.project === undefined
            ? "Sentry tools for this organization's production errors."
            : `Sentry tools for this organization's production errors; this workspace is bound to the project "${env.project}".`,
      })
    }
    if (method === "tools/list" || method === "tools/call") {
      if (!initialized) {
        return fail(
          id,
          RpcError.InvalidRequest,
          "the server is not initialized; send initialize first"
        )
      }
      if (method === "tools/list") return ok(id, { tools: TOOLS })
      const name = isObject(params) ? params.name : undefined
      if (
        typeof name !== "string" ||
        !TOOLS.some((tool) => tool.name === name)
      ) {
        return fail(id, RpcError.InvalidParams, `Unknown tool: ${String(name)}`)
      }
      const args =
        isObject(params) && isObject(params.arguments) ? params.arguments : {}
      return ok(id, await callTool(name, args))
    }
    return fail(id, RpcError.MethodNotFound, `Method not found: ${method}`)
  }

  const handleMessage = async (
    message: unknown
  ): Promise<RpcResponse | undefined> => {
    if (!isObject(message) || message.jsonrpc !== "2.0") {
      const id =
        isObject(message) && isRequestId(message.id) ? message.id : null
      return fail(id, RpcError.InvalidRequest, "not a JSON-RPC 2.0 message")
    }
    const method = message.method
    if (typeof method !== "string") {
      // A response to a request this server never sends: nothing to do.
      if ("result" in message || "error" in message) return undefined
      const id = isRequestId(message.id) ? message.id : null
      return fail(id, RpcError.InvalidRequest, "a request needs a method")
    }
    if (!("id" in message) || message.id === undefined) {
      // Notifications (`notifications/initialized`, `notifications/cancelled`,
      // …) need no answer.
      return undefined
    }
    const id = message.id
    if (!isRequestId(id)) {
      return fail(
        null,
        RpcError.InvalidRequest,
        "the id must be a string or an integer"
      )
    }
    try {
      return await handleRequest(id, method, message.params)
    } catch (error) {
      return fail(
        id,
        RpcError.InternalError,
        error instanceof Error ? error.message : String(error)
      )
    }
  }

  return {
    async handleLine(line: string): Promise<string | undefined> {
      if (line.trim() === "") return undefined
      let message: unknown
      try {
        message = JSON.parse(line) as unknown
      } catch {
        return JSON.stringify(fail(null, RpcError.ParseError, "Parse error"))
      }
      const reply = await handleMessage(message)
      return reply === undefined ? undefined : JSON.stringify(reply)
    },
    handleMessage,
  }
}
