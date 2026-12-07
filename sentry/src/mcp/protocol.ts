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
// - Batches (2025-03-26) are accepted: a JSON array of messages gets one
//   array of replies.
// - This is a "legacy" (initialize-handshake) server in the terms of the
//   2026-07-28 revision: a client probing with `server/discover` gets
//   method_not_found and falls back to `initialize`.
//
// Configuration comes from the environment Codeg sets for the server:
// `SENTRY_AUTH_TOKEN`, `SENTRY_BASE_URL`, `SENTRY_ORG` (from the extension's
// settings, see the manifest) and `SENTRY_PROJECT` (the bound project, set
// by the extension's `session.open.before` hook for bound workspaces only;
// it reaches the server through the hook's MCP env, CCR X1-1), and
// `SENTRY_PROJECT_BINDINGS` (the `projectBindings` setting: the project must
// still be bound there, so clearing a binding takes effect at once).
// The tools read only that project and refuse issues of other projects;
// without it they answer an error. Codeg starts declared servers enabled,
// so a failed hook must not leave any project readable.

import { boundProjects, parseBindings } from "../bindings.js"
import { SentryClient, normalizeBaseUrl, type SentryConfig } from "../sentry.js"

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
  /** The workspace's bound project (set by the extension's hook). */
  project?: string
  /** The `projectBindings` setting (`<folder path> = <project slug>` lines). */
  bindings?: string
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
    bindings: value("SENTRY_PROJECT_BINDINGS"),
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
      "List Sentry issues (grouped errors) of the project bound to this workspace, most recently seen first. Defaults to the unresolved ones.",
    inputSchema: {
      type: "object",
      properties: {
        project: {
          type: "string",
          description:
            "The bound project's slug; optional (it is the only project served).",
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

/**
 * Checks a tool's arguments against its input schema (the subset the three
 * schemas use: known properties only, required ones present, strings and
 * bounded integers); the problem, or `undefined` when they fit.
 */
export function checkArguments(name: string, args: Json): string | undefined {
  const tool = TOOLS.find((candidate) => candidate.name === name)
  if (tool === undefined) return `unknown tool ${name}`
  const properties = tool.inputSchema.properties as unknown as Record<
    string,
    { type: string; minimum?: number; maximum?: number } | undefined
  >
  for (const [key, value] of Object.entries(args)) {
    // Own properties only: `constructor` and the like are not arguments.
    const property = Object.hasOwn(properties, key)
      ? properties[key]
      : undefined
    if (property === undefined) return `unknown argument \`${key}\``
    if (property.type === "string" && typeof value !== "string") {
      return `\`${key}\` must be a string`
    }
    if (property.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return `\`${key}\` must be an integer`
      }
      if (
        (property.minimum !== undefined && value < property.minimum) ||
        (property.maximum !== undefined && value > property.maximum)
      ) {
        return `\`${key}\` must be between ${property.minimum ?? "-∞"} and ${property.maximum ?? "∞"}`
      }
    }
  }
  const required =
    (tool.inputSchema as unknown as { required?: readonly string[] })
      .required ?? []
  for (const key of required) {
    const value = args[key]
    if (typeof value !== "string" || value === "")
      return `\`${key}\` is required`
  }
  return undefined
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
    const invalid = checkArguments(name, args)
    if (invalid !== undefined) return toolError(`Invalid arguments: ${invalid}`)
    const current = config()
    if (current === undefined) {
      return toolError(
        "Sentry is not configured: set the organization slug and auth token in the Codeg extension's settings."
      )
    }
    // The project this server may read: the workspace's bound project, set
    // by the extension's hook only for a session in a bound workspace (and
    // still one of the bound projects of the settings). Without it the
    // server serves nothing: Codeg starts declared servers enabled, so a
    // failed hook must not expose any project to an unbound workspace.
    const bound = boundProjects(parseBindings(env.bindings ?? "").bindings)
    const scope =
      env.project !== undefined && bound.includes(env.project)
        ? [env.project]
        : []
    if (scope.length === 0) {
      return toolError(
        "No Sentry project is bound to this workspace (the Codeg extension's projectBindings setting)."
      )
    }
    const inScope = (project: string) => scope.includes(project)
    const client = new SentryClient(current)
    /** The issue, when it belongs to a project in scope. */
    const scopedIssue = async (issueId: string) => {
      const issue = await client.getIssue(issueId)
      return inScope(issue.project) ? issue : undefined
    }
    const outOfScope = (issueId: string) =>
      toolError(
        `Issue ${issueId} does not belong to the bound project(s) ${scope.join(", ")}.`
      )
    try {
      switch (name) {
        case "list-issues": {
          const asked = optionalString(args, "project")
          if (asked !== undefined && !inScope(asked)) {
            return toolError(
              `"${asked}" is not a bound project; use one of ${scope.join(", ")}.`
            )
          }
          const projects = asked === undefined ? scope : [asked]
          const limit = typeof args.limit === "number" ? args.limit : 25
          const { issues, hits } = await client.listIssues({
            projects,
            query: optionalString(args, "query") ?? "is:unresolved",
            statsPeriod: optionalString(args, "statsPeriod") ?? "14d",
            sort: "date",
            limit,
          })
          // Sentry may answer a direct hit (an issue id or short id in the
          // query) from any project: keep only the projects asked for.
          const kept = issues.filter((issue) =>
            projects.includes(issue.project)
          )
          const total =
            kept.length === issues.length ? (hits ?? kept.length) : kept.length
          return toolResult({ projects, total, issues: kept })
        }
        case "get-issue": {
          const issueId = optionalString(args, "issueId") ?? ""
          const issue = await scopedIssue(issueId)
          if (issue === undefined) return outOfScope(issueId)
          return toolResult({ issue })
        }
        case "get-event": {
          const issueId = optionalString(args, "issueId") ?? ""
          if ((await scopedIssue(issueId)) === undefined) {
            return outOfScope(issueId)
          }
          const eventId = optionalString(args, "eventId") ?? "latest"
          return toolResult({ event: await client.getEvent(issueId, eventId) })
        }
        default:
          return toolError(`unknown tool ${name}`)
      }
    } catch (error) {
      return toolError(error instanceof Error ? error.message : String(error))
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
            ? "No Sentry project is bound to this workspace; the tools answer nothing here."
            : `Sentry tools for the production errors of the project "${env.project}", which this workspace is bound to.`,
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
      const given = isObject(params) ? params.arguments : undefined
      if (given !== undefined && !isObject(given)) {
        return fail(id, RpcError.InvalidParams, "`arguments` must be an object")
      }
      return ok(id, await callTool(name, isObject(given) ? given : {}))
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
      // A batch (MCP 2025-03-26 requires accepting them): one reply array
      // with the answers to its requests, nothing when all are notifications.
      if (Array.isArray(message)) {
        if (message.length === 0) {
          return JSON.stringify(
            fail(null, RpcError.InvalidRequest, "an empty batch")
          )
        }
        const replies = (
          await Promise.all(message.map((entry) => handleMessage(entry)))
        ).filter((reply): reply is RpcResponse => reply !== undefined)
        return replies.length === 0 ? undefined : JSON.stringify(replies)
      }
      const reply = await handleMessage(message)
      return reply === undefined ? undefined : JSON.stringify(reply)
    },
    handleMessage,
  }
}
