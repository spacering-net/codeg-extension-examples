"use strict";

// sentry/src/mcp/server.ts
var import_node_readline = require("node:readline");

// sentry/src/bindings.ts
var SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
function normalizePath(path) {
  let normalized = path.trim().replace(/\\/g, "/");
  while (normalized.length > 1 && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }
  if (/^[A-Za-z]:(\/|$)/.test(normalized)) normalized = normalized.toLowerCase();
  return normalized;
}
function parseBindings(text) {
  const bindings = [];
  const problems = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed.startsWith("#")) return;
    const at = trimmed.lastIndexOf("=");
    const path = at < 0 ? "" : normalizePath(trimmed.slice(0, at));
    const project = at < 0 ? "" : trimmed.slice(at + 1).trim();
    if (path === "" || !SLUG.test(project)) {
      problems.push({ line: index + 1, text: trimmed });
      return;
    }
    bindings.push({ path, project });
  });
  return { bindings, problems };
}
function boundProjects(bindings) {
  return [...new Set(bindings.map((binding) => binding.project))];
}

// sentry/src/sentry.ts
var REQUEST_TIMEOUT_MS = 15e3;
var SentryError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.name = "SentryError";
    this.status = status;
  }
};
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function str(value) {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}
function num(value) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function unref(timer) {
  if (typeof timer === "object" && timer !== null && typeof timer.unref === "function") {
    ;
    timer.unref();
  }
}
function deadline(ms, signal) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new SentryError(0, "Sentry did not answer in time")),
    ms
  );
  unref(timer);
  if (signal !== void 0) {
    if (signal.aborted) controller.abort(signal.reason);
    else {
      signal.addEventListener("abort", () => controller.abort(signal.reason), {
        once: true
      });
    }
  }
  controller.signal.addEventListener("abort", () => clearTimeout(timer), {
    once: true
  });
  return controller.signal;
}
function normalizeBaseUrl(value) {
  const trimmed = value.trim().replace(/\/+$/, "");
  return /^https?:\/\/[^/\s]+/i.test(trimmed) ? trimmed : void 0;
}
function issueOf(value) {
  const raw = isObject(value) ? value : {};
  const project = isObject(raw.project) ? raw.project : {};
  return {
    id: str(raw.id),
    shortId: str(raw.shortId),
    title: str(raw.title),
    culprit: str(raw.culprit),
    level: str(raw.level),
    status: str(raw.status),
    count: num(raw.count),
    userCount: num(raw.userCount),
    firstSeen: str(raw.firstSeen),
    lastSeen: str(raw.lastSeen),
    permalink: str(raw.permalink),
    project: str(project.slug)
  };
}
function summarizeEvent(value) {
  const raw = isObject(value) ? value : {};
  const tags = {};
  for (const tag of Array.isArray(raw.tags) ? raw.tags : []) {
    if (isObject(tag) && typeof tag.key === "string")
      tags[tag.key] = str(tag.value);
  }
  const exceptions = [];
  let message = str(raw.message);
  for (const entry of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!isObject(entry) || !isObject(entry.data)) continue;
    if (entry.type === "message" && message === "") {
      message = str(entry.data.formatted) || str(entry.data.message);
    }
    if (entry.type !== "exception") continue;
    for (const exception of Array.isArray(entry.data.values) ? entry.data.values : []) {
      if (!isObject(exception)) continue;
      const stacktrace = isObject(exception.stacktrace) ? exception.stacktrace : {};
      const frames = (Array.isArray(stacktrace.frames) ? stacktrace.frames : []).filter(isObject).slice(-20).map((frame) => {
        const file = str(frame.filename) || str(frame.absPath) || str(frame.module);
        const line = frame.lineNo === void 0 || frame.lineNo === null ? "" : `:${str(frame.lineNo)}`;
        const fn = str(frame.function);
        return `${file}${line}${fn === "" ? "" : ` in ${fn}`}${frame.inApp === true ? "" : " (library)"}`;
      });
      exceptions.push({
        type: str(exception.type),
        value: str(exception.value),
        frames
      });
    }
  }
  return {
    eventId: str(raw.eventID) || str(raw.id),
    title: str(raw.title),
    message,
    dateCreated: str(raw.dateCreated),
    platform: str(raw.platform),
    tags,
    exceptions
  };
}
var SentryClient = class {
  baseUrl;
  org;
  token;
  constructor(config) {
    this.baseUrl = config.baseUrl;
    this.org = config.org;
    this.token = config.token;
  }
  /** `text` with the token blanked out (servers may echo it). */
  redact(text) {
    return this.token.length < 4 ? text : text.split(this.token).join("[redacted]");
  }
  orgPath(rest) {
    return `/api/0/organizations/${encodeURIComponent(this.org)}/${rest}`;
  }
  async request(path, signal) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json"
        },
        signal: deadline(REQUEST_TIMEOUT_MS, signal)
      });
    } catch (error) {
      if (error instanceof SentryError) throw error;
      const kind = error instanceof Error ? error.name : "Error";
      throw new SentryError(
        0,
        `could not reach Sentry at ${this.baseUrl} (${kind})`
      );
    }
    const text = await response.text();
    let body = void 0;
    if (text !== "") {
      try {
        body = JSON.parse(text);
      } catch {
        body = void 0;
      }
    }
    if (!response.ok) {
      const detail = isObject(body) && typeof body.detail === "string" ? `: ${this.redact(body.detail).slice(0, 300)}` : "";
      throw new SentryError(
        response.status,
        `Sentry answered ${response.status}${detail}`
      );
    }
    return { body, headers: response.headers };
  }
  /**
   * `GET /api/0/organizations/{org}/issues/`. `hits` is Sentry's total
   * (`X-Hits`), when it sends one.
   */
  async listIssues(options, signal) {
    const params = new URLSearchParams();
    for (const project of options.projects ?? [])
      params.append("project", project);
    params.set("query", options.query ?? "is:unresolved");
    if (options.statsPeriod !== void 0)
      params.set("statsPeriod", options.statsPeriod);
    if (options.sort !== void 0) params.set("sort", options.sort);
    params.set("limit", String(Math.min(100, Math.max(1, options.limit ?? 25))));
    const { body, headers } = await this.request(
      this.orgPath(`issues/?${params.toString()}`),
      signal
    );
    const issues = (Array.isArray(body) ? body : []).map(issueOf);
    const hits = Number(headers.get("X-Hits"));
    return {
      issues,
      hits: headers.has("X-Hits") && Number.isFinite(hits) ? hits : void 0
    };
  }
  /** `GET /api/0/organizations/{org}/issues/{id}/`. */
  async getIssue(id, signal) {
    const { body } = await this.request(
      this.orgPath(`issues/${encodeURIComponent(id)}/`),
      signal
    );
    return issueOf(body);
  }
  /**
   * `GET /api/0/organizations/{org}/issues/{id}/events/{eventId}/`; `eventId`
   * may be `latest`, `oldest` or `recommended`.
   */
  async getEvent(issueId, eventId = "latest", signal) {
    const { body } = await this.request(
      this.orgPath(
        `issues/${encodeURIComponent(issueId)}/events/${encodeURIComponent(eventId)}/`
      ),
      signal
    );
    return summarizeEvent(body);
  }
};

// sentry/src/mcp/protocol.ts
var SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05"
];
var LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];
var RpcError = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  InternalError: -32603
};
function envFromProcess(env) {
  const value = (name) => {
    const raw = env[name];
    return raw === void 0 || raw.trim() === "" ? void 0 : raw.trim();
  };
  return {
    token: value("SENTRY_AUTH_TOKEN"),
    baseUrl: value("SENTRY_BASE_URL"),
    org: value("SENTRY_ORG"),
    project: value("SENTRY_PROJECT"),
    bindings: value("SENTRY_PROJECT_BINDINGS")
  };
}
var SERVER_INFO = {
  name: "codeg-sentry",
  title: "Sentry (Codeg)",
  version: "0.1.0"
};
var TOOLS = [
  {
    name: "list-issues",
    title: "List Sentry issues",
    description: "List Sentry issues (grouped errors) of the project bound to this workspace, most recently seen first. Defaults to the unresolved ones.",
    inputSchema: {
      type: "object",
      properties: {
        project: {
          type: "string",
          description: "The bound project's slug; optional (it is the only project served)."
        },
        query: {
          type: "string",
          description: 'Sentry search query, default "is:unresolved". E.g. "is:unresolved firstSeen:-24h" or "level:error browser.name:Chrome".'
        },
        statsPeriod: {
          type: "string",
          description: 'Time range such as "24h", "7d" or "14d" (default "14d").'
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          description: "Default 25."
        }
      },
      additionalProperties: false
    }
  },
  {
    name: "get-issue",
    title: "Get a Sentry issue",
    description: "Read one Sentry issue: title, culprit, level, status, event and user counts, first and last seen, link.",
    inputSchema: {
      type: "object",
      properties: {
        issueId: {
          type: "string",
          description: "The issue's numeric id (the `id` list-issues returns)."
        }
      },
      required: ["issueId"],
      additionalProperties: false
    }
  },
  {
    name: "get-event",
    title: "Get a Sentry event",
    description: "Read one event of a Sentry issue (the latest by default): message, tags, and each exception with its stack frames (innermost last).",
    inputSchema: {
      type: "object",
      properties: {
        issueId: { type: "string", description: "The issue's numeric id." },
        eventId: {
          type: "string",
          description: 'An event id, or "latest" (default), "oldest", "recommended".'
        }
      },
      required: ["issueId"],
      additionalProperties: false
    }
  }
];
function isObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isRequestId(value) {
  return typeof value === "string" || typeof value === "number" && Number.isInteger(value);
}
function ok(id, result) {
  return { jsonrpc: "2.0", id, result };
}
function fail(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
function toolResult(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data
  };
}
function toolError(message) {
  return { content: [{ type: "text", text: message }], isError: true };
}
function checkArguments(name, args) {
  const tool = TOOLS.find((candidate) => candidate.name === name);
  if (tool === void 0) return `unknown tool ${name}`;
  const properties = tool.inputSchema.properties;
  for (const [key, value] of Object.entries(args)) {
    const property = Object.hasOwn(properties, key) ? properties[key] : void 0;
    if (property === void 0) return `unknown argument \`${key}\``;
    if (property.type === "string" && typeof value !== "string") {
      return `\`${key}\` must be a string`;
    }
    if (property.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return `\`${key}\` must be an integer`;
      }
      if (property.minimum !== void 0 && value < property.minimum || property.maximum !== void 0 && value > property.maximum) {
        return `\`${key}\` must be between ${property.minimum ?? "-\u221E"} and ${property.maximum ?? "\u221E"}`;
      }
    }
  }
  const required = tool.inputSchema.required ?? [];
  for (const key of required) {
    const value = args[key];
    if (typeof value !== "string" || value === "")
      return `\`${key}\` is required`;
  }
  return void 0;
}
function optionalString(args, name) {
  const value = args[name];
  return typeof value === "string" ? value : void 0;
}
function createMcpServer(env) {
  let initialized = false;
  const config = () => {
    const baseUrl = normalizeBaseUrl(env.baseUrl ?? "https://sentry.io");
    if (baseUrl === void 0 || env.token === void 0 || env.org === void 0) {
      return void 0;
    }
    return { baseUrl, org: env.org, token: env.token };
  };
  const callTool = async (name, args) => {
    const invalid = checkArguments(name, args);
    if (invalid !== void 0) return toolError(`Invalid arguments: ${invalid}`);
    const current = config();
    if (current === void 0) {
      return toolError(
        "Sentry is not configured: set the organization slug and auth token in the Codeg extension's settings."
      );
    }
    const bound = boundProjects(parseBindings(env.bindings ?? "").bindings);
    const scope = env.project !== void 0 && bound.includes(env.project) ? [env.project] : [];
    if (scope.length === 0) {
      return toolError(
        "No Sentry project is bound to this workspace (the Codeg extension's projectBindings setting)."
      );
    }
    const inScope = (project) => scope.includes(project);
    const client = new SentryClient(current);
    const scopedIssue = async (issueId) => {
      const issue = await client.getIssue(issueId);
      return inScope(issue.project) ? issue : void 0;
    };
    const outOfScope = (issueId) => toolError(
      `Issue ${issueId} does not belong to the bound project(s) ${scope.join(", ")}.`
    );
    try {
      switch (name) {
        case "list-issues": {
          const asked = optionalString(args, "project");
          if (asked !== void 0 && !inScope(asked)) {
            return toolError(
              `"${asked}" is not a bound project; use one of ${scope.join(", ")}.`
            );
          }
          const projects = asked === void 0 ? scope : [asked];
          const limit = typeof args.limit === "number" ? args.limit : 25;
          const { issues, hits } = await client.listIssues({
            projects,
            query: optionalString(args, "query") ?? "is:unresolved",
            statsPeriod: optionalString(args, "statsPeriod") ?? "14d",
            sort: "date",
            limit
          });
          const kept = issues.filter(
            (issue) => projects.includes(issue.project)
          );
          const total = kept.length === issues.length ? hits ?? kept.length : kept.length;
          return toolResult({ projects, total, issues: kept });
        }
        case "get-issue": {
          const issueId = optionalString(args, "issueId") ?? "";
          const issue = await scopedIssue(issueId);
          if (issue === void 0) return outOfScope(issueId);
          return toolResult({ issue });
        }
        case "get-event": {
          const issueId = optionalString(args, "issueId") ?? "";
          if (await scopedIssue(issueId) === void 0) {
            return outOfScope(issueId);
          }
          const eventId = optionalString(args, "eventId") ?? "latest";
          return toolResult({ event: await client.getEvent(issueId, eventId) });
        }
        default:
          return toolError(`unknown tool ${name}`);
      }
    } catch (error) {
      return toolError(error instanceof Error ? error.message : String(error));
    }
  };
  const handleRequest = async (id, method, params) => {
    if (method === "ping") return ok(id, {});
    if (method === "initialize") {
      const requested = isObject2(params) ? params.protocolVersion : void 0;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.find((version) => version === requested) ?? LATEST_PROTOCOL_VERSION;
      initialized = true;
      return ok(id, {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions: env.project === void 0 ? "No Sentry project is bound to this workspace; the tools answer nothing here." : `Sentry tools for the production errors of the project "${env.project}", which this workspace is bound to.`
      });
    }
    if (method === "tools/list" || method === "tools/call") {
      if (!initialized) {
        return fail(
          id,
          RpcError.InvalidRequest,
          "the server is not initialized; send initialize first"
        );
      }
      if (method === "tools/list") return ok(id, { tools: TOOLS });
      const name = isObject2(params) ? params.name : void 0;
      if (typeof name !== "string" || !TOOLS.some((tool) => tool.name === name)) {
        return fail(id, RpcError.InvalidParams, `Unknown tool: ${String(name)}`);
      }
      const given = isObject2(params) ? params.arguments : void 0;
      if (given !== void 0 && !isObject2(given)) {
        return fail(id, RpcError.InvalidParams, "`arguments` must be an object");
      }
      return ok(id, await callTool(name, isObject2(given) ? given : {}));
    }
    return fail(id, RpcError.MethodNotFound, `Method not found: ${method}`);
  };
  const handleMessage = async (message) => {
    if (!isObject2(message) || message.jsonrpc !== "2.0") {
      const id2 = isObject2(message) && isRequestId(message.id) ? message.id : null;
      return fail(id2, RpcError.InvalidRequest, "not a JSON-RPC 2.0 message");
    }
    const method = message.method;
    if (typeof method !== "string") {
      if ("result" in message || "error" in message) return void 0;
      const id2 = isRequestId(message.id) ? message.id : null;
      return fail(id2, RpcError.InvalidRequest, "a request needs a method");
    }
    if (!("id" in message) || message.id === void 0) {
      return void 0;
    }
    const id = message.id;
    if (!isRequestId(id)) {
      return fail(
        null,
        RpcError.InvalidRequest,
        "the id must be a string or an integer"
      );
    }
    try {
      return await handleRequest(id, method, message.params);
    } catch (error) {
      return fail(
        id,
        RpcError.InternalError,
        error instanceof Error ? error.message : String(error)
      );
    }
  };
  return {
    async handleLine(line) {
      if (line.trim() === "") return void 0;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        return JSON.stringify(fail(null, RpcError.ParseError, "Parse error"));
      }
      if (Array.isArray(message)) {
        if (message.length === 0) {
          return JSON.stringify(
            fail(null, RpcError.InvalidRequest, "an empty batch")
          );
        }
        const replies = (await Promise.all(message.map((entry) => handleMessage(entry)))).filter((reply2) => reply2 !== void 0);
        return replies.length === 0 ? void 0 : JSON.stringify(replies);
      }
      const reply = await handleMessage(message);
      return reply === void 0 ? void 0 : JSON.stringify(reply);
    },
    handleMessage
  };
}

// sentry/src/mcp/server.ts
var server = createMcpServer(envFromProcess(process.env));
var input = (0, import_node_readline.createInterface)({ input: process.stdin, crlfDelay: Infinity });
input.on("line", (line) => {
  server.handleLine(line).then(
    (reply) => {
      if (reply !== void 0) process.stdout.write(`${reply}
`);
    },
    (error) => {
      process.stderr.write(
        `codeg-sentry: ${error instanceof Error ? error.message : String(error)}
`
      );
    }
  );
});
