"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// jira/src/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => index_default
});
module.exports = __toCommonJS(index_exports);

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/errors.js
var ErrorCode = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  InternalError: -32603,
  CapabilityDenied: -32001,
  NotFound: -32002,
  Conflict: -32003,
  Unavailable: -32004,
  Timeout: -32005,
  RateLimited: -32006,
  InvalidState: -32007
};
var ERROR_CODE_NAMES = {
  [-32700]: "parse_error",
  [-32600]: "invalid_request",
  [-32601]: "method_not_found",
  [-32602]: "invalid_params",
  [-32603]: "internal_error",
  [-32001]: "capability_denied",
  [-32002]: "not_found",
  [-32003]: "conflict",
  [-32004]: "unavailable",
  [-32005]: "timeout",
  [-32006]: "rate_limited",
  [-32007]: "invalid_state"
};
var CodegError = class _CodegError extends Error {
  /** The JSON-RPC error code: one of {@link ErrorCode}, or any other number. */
  code;
  /** Extra detail sent with the error. */
  data;
  constructor(code, message, data) {
    super(message);
    this.name = "CodegError";
    this.code = code;
    this.data = data;
  }
  /** The wire name of the code (`invalid_state`), or `error` for an unknown code. */
  get codeName() {
    return ERROR_CODE_NAMES[this.code] ?? "error";
  }
  /** Whether this error has the given code. */
  is(code) {
    return this.code === code;
  }
  /** The JSON-RPC error object for this error. */
  toJSON() {
    return this.data === void 0 ? { code: this.code, message: this.message } : { code: this.code, message: this.message, data: this.data };
  }
  /** Builds an error from a JSON-RPC error object. */
  static fromJSON(error) {
    return new _CodegError(error.code, error.message, error.data);
  }
};

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/generated/meta.js
var API_VERSION = { major: 1, minor: 1 };
var HOST_METHODS = [
  {
    name: "conversations/list",
    kind: "request",
    summary: "Lists conversations, most recently updated first, a page at a time.",
    capability: "conversations:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "conversations/get",
    kind: "request",
    summary: "Reads one conversation.",
    capability: "conversations:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "conversations/messages",
    kind: "request",
    summary: "Reads a conversation's messages, newest page first.",
    capability: "conversations:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "conversations/create",
    kind: "request",
    summary: "Creates a conversation in a workspace folder, without sending anything yet.",
    capability: "conversations:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "conversations/sendPrompt",
    kind: "request",
    summary: "Sends a prompt to a conversation's agent, starting its session if needed.",
    capability: "conversations:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "conversations/cancel",
    kind: "request",
    summary: "Cancels the turn a conversation's agent is running.",
    capability: "conversations:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "permissions/respond",
    kind: "request",
    summary: "Answers a pending permission request, under the same rules as the permission hook.",
    capability: "permissions:respond",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "folders/list",
    kind: "request",
    summary: "Lists the workspace folders open in Codeg.",
    capability: "folders:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "folders/get",
    kind: "request",
    summary: "Reads one workspace folder.",
    capability: "folders:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "git/status",
    kind: "request",
    summary: "Lists the changed and untracked files of a folder's git work tree.",
    capability: "folders:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "git/head",
    kind: "request",
    summary: "Reads a folder's git HEAD: the current branch, or the detached commit.",
    capability: "folders:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/list",
    kind: "request",
    summary: "Lists board tasks, a page at a time.",
    capability: "tasks:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/get",
    kind: "request",
    summary: "Reads one board task.",
    capability: "tasks:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/create",
    kind: "request",
    summary: "Creates a board task in the to-do column.",
    capability: "tasks:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/start",
    kind: "request",
    summary: "Queues a to-do task to run.",
    capability: "tasks:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/cancel",
    kind: "request",
    summary: "Cancels a queued or running task.",
    capability: "tasks:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "tasks/addNote",
    kind: "request",
    summary: "Adds a note for the next run of a task waiting to run again.",
    capability: "tasks:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "automations/list",
    kind: "request",
    summary: "Lists automations.",
    capability: "automations:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "automations/create",
    kind: "request",
    summary: "Creates an automation that sends a prompt on a schedule or when run by hand.",
    capability: "automations:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "automations/runNow",
    kind: "request",
    summary: "Runs an automation now, outside its schedule.",
    capability: "automations:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "notify/system",
    kind: "request",
    summary: "Shows a desktop notification (a toast on a server backend).",
    capability: "notify",
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "notify/toast",
    kind: "request",
    summary: "Shows a toast in the Codeg windows.",
    capability: "notify",
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "notify/channel",
    kind: "request",
    summary: "Sends a message to one of the user's configured IM channels.",
    capability: "notify",
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "ui/openPanel",
    kind: "request",
    summary: "Opens one of the extension's panels in the Codeg windows.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "ui/panelPost",
    kind: "notification",
    summary: "Replaces a declarative panel's spec and/or writes into its state.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "ui/statusBar",
    kind: "notification",
    summary: "Sets one of the extension's status bar items.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "ui/navBadge",
    kind: "notification",
    summary: "Sets the count badge of the extension's sidebar navigation entry.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "storage/get",
    kind: "request",
    summary: "Reads a value from the extension's key-value storage.",
    capability: null,
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "storage/set",
    kind: "request",
    summary: "Writes a value to the extension's key-value storage.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "storage/delete",
    kind: "request",
    summary: "Deletes a value from the extension's key-value storage.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "storage/keys",
    kind: "request",
    summary: "Lists the keys of the extension's key-value storage.",
    capability: null,
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "settings/get",
    kind: "request",
    summary: "Reads the extension's settings, as the user set them in its settings form.",
    capability: null,
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: true,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "secrets/get",
    kind: "request",
    summary: "Reads a secret from the extension's secret store.",
    capability: null,
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "secrets/set",
    kind: "request",
    summary: "Writes a secret to the extension's secret store.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "secrets/delete",
    kind: "request",
    summary: "Deletes a secret from the extension's secret store.",
    capability: null,
    sideEffects: true,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "agents/list",
    kind: "request",
    summary: "Lists the agents Codeg can run, with the models it knows for them.",
    capability: "agents:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "usage/summary",
    kind: "request",
    summary: "Sums the token usage recorded in a time range.",
    capability: "usage:read",
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: false,
    surfaces: ["process", "frame"],
    since: 0
  },
  {
    name: "log",
    kind: "notification",
    summary: "Writes a line to the extension's log (also kept by Codeg's own log).",
    capability: null,
    sideEffects: false,
    allowedInHook: true,
    allowedInMigration: true,
    surfaces: ["process"],
    since: 0
  },
  {
    name: "conversations/appendTimelineItem",
    kind: "request",
    summary: "Adds one of the extension's own items to a conversation's timeline, or replaces its data.",
    capability: "timeline:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 1
  },
  {
    name: "conversations/removeTimelineItem",
    kind: "request",
    summary: "Removes one of the extension's own items from a conversation's timeline.",
    capability: "timeline:write",
    sideEffects: true,
    allowedInHook: false,
    allowedInMigration: false,
    surfaces: ["process"],
    since: 1
  }
];
var PROTOCOL = {
  jsonrpc: "2.0",
  framing: "ndjson",
  /** Largest JSON text of one message, without the line break. */
  maxMessageBytes: 4194304
};
var HOOKS = [
  { event: "session.open.before", capability: "hooks:session" },
  { event: "prompt.before", capability: "hooks:prompt" },
  { event: "permission.request", capability: "hooks:permission" },
  { event: "hostTool.before", capability: "hooks:hostTool" },
  { event: "worktree.create.before", capability: "hooks:workspace" },
  { event: "workspace.open.before", capability: "hooks:workspace" },
  { event: "conversation.create.before", capability: "hooks:workspace" }
];
var EVENTS = [
  { event: "session.started", capability: "events:session" },
  { event: "session.closed", capability: "events:session" },
  { event: "session.error", capability: "events:session" },
  { event: "turn.completed", capability: "events:turn" },
  { event: "tool.called", capability: "events:tool" },
  { event: "tool.updated", capability: "events:tool" },
  { event: "permission.requested", capability: "events:permission" },
  { event: "permission.resolved", capability: "events:permission" },
  { event: "task.changed", capability: "events:task" },
  { event: "automation.run.started", capability: "events:automation" },
  { event: "automation.run.finished", capability: "events:automation" },
  { event: "git.committed", capability: "events:git" },
  { event: "git.pushed", capability: "events:git" },
  { event: "conversation.changed", capability: "events:conversation" },
  { event: "workspace.opened", capability: "events:workspace" },
  { event: "workspace.closed", capability: "events:workspace" },
  { event: "workspace.archived", capability: "events:workspace" },
  { event: "worktree.created", capability: "events:workspace" },
  { event: "worktree.archived", capability: "events:workspace" },
  { event: "conversation.created", capability: "events:workspace" }
];

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/internal/hook-scope.js
var import_node_async_hooks = require("node:async_hooks");
var storage = new import_node_async_hooks.AsyncLocalStorage();
async function runInHookScope(fn) {
  const scope = { active: true };
  try {
    return await storage.run(scope, fn);
  } finally {
    scope.active = false;
  }
}
function inHookScope() {
  return storage.getStore()?.active === true;
}

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/internal/rpc.js
var MAX_REMEMBERED_CANCELS = 1024;
var CANCEL_REQUEST = "$/cancelRequest";
var UnparsableMessage = class {
  reason;
  constructor(reason) {
    this.reason = reason;
  }
};
function idKey(id) {
  return typeof id === "number" ? `n:${id}` : `s:${id}`;
}
function isRequestId(value) {
  return typeof value === "string" || typeof value === "number" && Number.isSafeInteger(value);
}
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function abortReason(signal) {
  if (signal.reason !== void 0)
    return signal.reason;
  const error = new Error("the call was aborted");
  error.name = "AbortError";
  return error;
}
function toExtError(error) {
  if (error instanceof CodegError)
    return error.toJSON();
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "the handler failed";
  return { code: ErrorCode.InternalError, message: message || "internal error" };
}
var JsonRpcConnection = class {
  channel;
  maxMessageBytes;
  onProtocolError;
  nextId = 1;
  pending = /* @__PURE__ */ new Map();
  /** Ids this side cancelled, whose late answers are dropped silently. */
  cancelled = /* @__PURE__ */ new Set();
  /** Incoming requests still being handled, by id. */
  incoming = /* @__PURE__ */ new Map();
  requestHandlers = /* @__PURE__ */ new Map();
  notificationHandlers = /* @__PURE__ */ new Map();
  closeListeners = [];
  closedWith;
  constructor(channel, options) {
    this.channel = channel;
    this.maxMessageBytes = options?.maxMessageBytes ?? PROTOCOL.maxMessageBytes;
    this.onProtocolError = options?.onProtocolError ?? (() => void 0);
    channel.onMessage((message) => this.receive(message));
    channel.onClose(() => this.close({
      code: ErrorCode.Unavailable,
      message: "the connection closed"
    }));
  }
  /** Whether the connection was closed. */
  get closed() {
    return this.closedWith !== void 0;
  }
  /** Sends a request and waits for its answer; `options.signal` cancels it. */
  request(method, params, options) {
    const signal = options?.signal;
    if (signal?.aborted)
      return Promise.reject(abortReason(signal));
    if (this.closedWith !== void 0) {
      return Promise.reject(CodegError.fromJSON(this.closedWith));
    }
    const id = this.nextId++;
    const key = idKey(id);
    return new Promise((resolve, reject) => {
      let timer;
      const giveUp = (error) => {
        if (!this.pending.has(key))
          return;
        this.pending.delete(key);
        entry.cleanup();
        this.cancelled.add(key);
        if (this.cancelled.size > MAX_REMEMBERED_CANCELS) {
          const oldest = this.cancelled.values().next().value;
          if (oldest !== void 0)
            this.cancelled.delete(oldest);
        }
        try {
          this.notify(CANCEL_REQUEST, { id });
        } catch (cancelError) {
          this.onProtocolError(cancelError);
        }
        reject(error);
      };
      const onAbort = () => {
        if (signal !== void 0)
          giveUp(abortReason(signal));
      };
      const entry = {
        method,
        resolve,
        reject,
        cleanup: () => {
          if (timer !== void 0)
            clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
        }
      };
      this.pending.set(key, entry);
      const message = params === void 0 ? { jsonrpc: "2.0", id, method } : { jsonrpc: "2.0", id, method, params };
      signal?.addEventListener("abort", onAbort, { once: true });
      const timeoutMs = options?.timeoutMs;
      if (timeoutMs !== void 0) {
        timer = setTimeout(() => {
          giveUp(new CodegError(ErrorCode.Timeout, `\`${method}\` got no answer within ${timeoutMs} ms`));
        }, timeoutMs);
      }
      const failed = (error) => {
        if (this.pending.get(key) === entry) {
          this.pending.delete(key);
          entry.cleanup();
          reject(error);
        }
      };
      try {
        this.write(message, failed);
      } catch (error) {
        failed(error);
      }
    });
  }
  /** Sends a notification. */
  notify(method, params) {
    if (this.closedWith !== void 0) {
      throw CodegError.fromJSON(this.closedWith);
    }
    this.write(params === void 0 ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params });
  }
  /** Handles a request method (one handler per method). */
  onRequest(method, handler) {
    this.requestHandlers.set(method, handler);
  }
  /** Handles a notification method (one handler per method). */
  onNotification(method, handler) {
    this.notificationHandlers.set(method, handler);
  }
  /** Called once when the connection closes (either side). */
  onClose(listener) {
    if (this.closedWith !== void 0)
      listener();
    else
      this.closeListeners.push(listener);
  }
  /** Answers every request still waiting with `error` and closes the channel. */
  close(error) {
    if (this.closedWith !== void 0)
      return;
    const reason = error ?? {
      code: ErrorCode.Unavailable,
      message: "the connection closed"
    };
    this.closedWith = reason;
    const pending = [...this.pending.values()];
    this.pending.clear();
    for (const entry of pending) {
      entry.cleanup();
      entry.reject(CodegError.fromJSON(reason));
    }
    for (const controller of this.incoming.values()) {
      controller.abort(CodegError.fromJSON(reason));
    }
    this.incoming.clear();
    try {
      this.channel.close();
    } catch (closeError) {
      this.onProtocolError(closeError);
    }
    for (const listener of this.closeListeners.splice(0)) {
      try {
        listener();
      } catch (listenerError) {
        this.onProtocolError(listenerError);
      }
    }
  }
  // -------------------------------------------------------------------------
  /**
   * Checks the size and hands the message to the channel. A channel that
   * fails the write later is reported, and told to `onFailure` when given.
   */
  write(message, onFailure) {
    checkMessageSize(message, this.maxMessageBytes);
    const sent = this.channel.send(message);
    Promise.resolve(sent).catch((error) => {
      this.onProtocolError(error);
      onFailure?.(error);
    });
  }
  receive(raw) {
    if (this.closedWith !== void 0)
      return;
    if (raw instanceof UnparsableMessage) {
      this.respondError(null, {
        code: ErrorCode.ParseError,
        message: `not JSON: ${raw.reason}`
      });
      return;
    }
    if (!isObject(raw)) {
      this.respondError(null, {
        code: ErrorCode.InvalidRequest,
        message: "a message must be a JSON object"
      });
      return;
    }
    if ("method" in raw) {
      this.receiveCall(raw);
    } else if ("result" in raw || "error" in raw) {
      this.receiveResponse(raw);
    } else {
      this.respondError(null, {
        code: ErrorCode.InvalidRequest,
        message: "a message needs `method`, `result` or `error`"
      });
    }
  }
  receiveCall(raw) {
    const hasId = "id" in raw && raw.id !== null && raw.id !== void 0;
    const readableId = hasId && isRequestId(raw.id) ? raw.id : null;
    if (raw.jsonrpc !== PROTOCOL.jsonrpc) {
      this.invalid(hasId, readableId, '`jsonrpc` must be "2.0"');
      return;
    }
    if (typeof raw.method !== "string") {
      this.invalid(hasId, readableId, "`method` must be a string");
      return;
    }
    if (!hasId) {
      if ("id" in raw && raw.id === null) {
        this.respondError(null, {
          code: ErrorCode.InvalidRequest,
          message: "a request's `id` must not be null"
        });
        return;
      }
      this.receiveNotification(raw.method, raw.params);
      return;
    }
    if (readableId === null) {
      this.respondError(null, {
        code: ErrorCode.InvalidRequest,
        message: "`id` must be an integer or a string"
      });
      return;
    }
    void this.receiveRequest(readableId, raw.method, raw.params);
  }
  /** A malformed call: answered when it has a request id, reported otherwise. */
  invalid(hasId, id, message) {
    if (hasId) {
      this.respondError(id, { code: ErrorCode.InvalidRequest, message });
    } else {
      this.onProtocolError(new CodegError(ErrorCode.InvalidRequest, message));
    }
  }
  receiveNotification(method, params) {
    if (method === CANCEL_REQUEST) {
      const id = isObject(params) ? params.id : void 0;
      if (isRequestId(id)) {
        this.incoming.get(idKey(id))?.abort(new CodegError(ErrorCode.Timeout, "the request was cancelled"));
      }
      return;
    }
    const handler = this.notificationHandlers.get(method);
    if (handler === void 0)
      return;
    try {
      const done = handler(params);
      Promise.resolve(done).catch((error) => this.onProtocolError(error));
    } catch (error) {
      this.onProtocolError(error);
    }
  }
  async receiveRequest(id, method, params) {
    const key = idKey(id);
    if (this.incoming.has(key)) {
      this.respondError(id, {
        code: ErrorCode.InvalidRequest,
        message: `request id ${JSON.stringify(id)} is already in use`
      });
      return;
    }
    const handler = this.requestHandlers.get(method);
    if (handler === void 0) {
      this.respondError(id, {
        code: ErrorCode.MethodNotFound,
        message: `unknown method \`${method}\``
      });
      return;
    }
    const controller = new AbortController();
    this.incoming.set(key, controller);
    let outcome;
    try {
      const result = await handler(params, controller.signal);
      outcome = { ok: true, result: result === void 0 ? null : result };
    } catch (error) {
      outcome = { ok: false, error: toExtError(error) };
    }
    if (this.incoming.get(key) !== controller)
      return;
    this.incoming.delete(key);
    if (outcome.ok) {
      try {
        this.write({ jsonrpc: "2.0", id, result: outcome.result });
      } catch (error) {
        this.respondError(id, toExtError(error));
      }
    } else {
      this.respondError(id, outcome.error);
    }
  }
  receiveResponse(raw) {
    const id = raw.id;
    if (!isRequestId(id)) {
      this.onProtocolError(new CodegError(ErrorCode.InvalidRequest, `a response without a usable id: ${safeStringify(raw.error ?? raw.result)}`));
      return;
    }
    const key = idKey(id);
    const entry = this.pending.get(key);
    if (entry === void 0) {
      if (!this.cancelled.delete(key)) {
        this.onProtocolError(new CodegError(ErrorCode.InvalidRequest, `a response to id ${JSON.stringify(id)}, which is not waiting`));
      }
      return;
    }
    this.pending.delete(key);
    entry.cleanup();
    if ("error" in raw && raw.error !== void 0) {
      entry.reject(CodegError.fromJSON(readError(raw.error)));
    } else {
      entry.resolve(raw.result === void 0 ? null : raw.result);
    }
  }
  respondError(id, error) {
    if (this.closedWith !== void 0)
      return;
    try {
      this.write({ jsonrpc: "2.0", id, error });
    } catch (writeError) {
      this.onProtocolError(writeError);
    }
  }
};
function readError(value) {
  if (isObject(value) && typeof value.code === "number") {
    const message = typeof value.message === "string" ? value.message : "";
    return "data" in value && value.data !== void 0 ? { code: value.code, message, data: value.data } : { code: value.code, message };
  }
  return {
    code: ErrorCode.InternalError,
    message: `malformed error object: ${safeStringify(value)}`
  };
}
function safeStringify(value) {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
function utf8Length(text2) {
  let bytes = 0;
  for (let i = 0; i < text2.length; i++) {
    const unit = text2.charCodeAt(i);
    if (unit < 128)
      bytes += 1;
    else if (unit < 2048)
      bytes += 2;
    else if (unit >= 55296 && unit <= 56319 && i + 1 < text2.length) {
      const next = text2.charCodeAt(i + 1);
      if (next >= 56320 && next <= 57343) {
        bytes += 4;
        i++;
      } else {
        bytes += 3;
      }
    } else
      bytes += 3;
  }
  return bytes;
}
function serialize(message, maxBytes) {
  let text2;
  try {
    text2 = JSON.stringify(message);
  } catch (error) {
    throw new CodegError(ErrorCode.InternalError, `a protocol message could not be serialized: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (text2 === void 0) {
    throw new CodegError(ErrorCode.InternalError, "a protocol message could not be serialized");
  }
  if (text2.length * 3 > maxBytes) {
    const size = utf8Length(text2);
    if (size > maxBytes) {
      throw new CodegError(ErrorCode.InvalidRequest, `a protocol message of ${size} bytes exceeds the ${maxBytes}-byte limit`, { size, limit: maxBytes });
    }
  }
  return text2;
}
function checkMessageSize(message, maxBytes) {
  serialize(message, maxBytes);
}
var LineDecoder = class {
  maxBytes;
  onTooLarge;
  parts = [];
  buffered = 0;
  /** Whether the rest of an oversized line is being skipped. */
  skipping = false;
  encoder = new TextEncoder();
  decoder = new TextDecoder();
  /**
   * `onTooLarge` is called once per oversized line, with the bytes seen
   * before giving up on it.
   */
  constructor(maxBytes, onTooLarge) {
    this.maxBytes = maxBytes;
    this.onTooLarge = onTooLarge ?? (() => void 0);
  }
  /** Feeds a chunk; returns the complete lines it finished. */
  push(chunk) {
    const bytes = typeof chunk === "string" ? this.encoder.encode(chunk) : chunk;
    const lines = [];
    let start = 0;
    while (start < bytes.length) {
      const newline = bytes.indexOf(10, start);
      const complete = newline !== -1;
      const end = complete ? newline : bytes.length;
      const part = bytes.subarray(start, end);
      start = complete ? newline + 1 : bytes.length;
      if (this.skipping) {
        if (complete)
          this.skipping = false;
        continue;
      }
      if (this.buffered + part.length > this.maxBytes + 1) {
        const seen = this.buffered + part.length;
        this.parts = [];
        this.buffered = 0;
        this.onTooLarge(seen);
        if (!complete)
          this.skipping = true;
        continue;
      }
      if (part.length > 0) {
        this.parts.push(new Uint8Array(part));
        this.buffered += part.length;
      }
      if (complete) {
        const line = this.takeLine();
        if (line !== void 0)
          lines.push(line);
      }
    }
    return lines;
  }
  /** The rest at end of stream, if any. */
  finish() {
    if (this.skipping) {
      this.skipping = false;
      return void 0;
    }
    return this.takeLine();
  }
  takeLine() {
    const parts = this.parts;
    const total = this.buffered;
    this.parts = [];
    this.buffered = 0;
    let line = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      line.set(part, offset);
      offset += part.length;
    }
    if (line.length > 0 && line[line.length - 1] === 13) {
      line = line.subarray(0, line.length - 1);
    }
    if (line.length > this.maxBytes) {
      this.onTooLarge(line.length);
      return void 0;
    }
    const text2 = this.decoder.decode(line);
    return text2.trim() === "" ? void 0 : text2;
  }
};
function encodeLine(message) {
  return serialize(message, PROTOCOL.maxMessageBytes);
}

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/internal/stdio.js
function lineChannel(transport, options) {
  const onProtocolError = options?.onProtocolError ?? (() => void 0);
  const closeListeners = [];
  let closed = false;
  const markClosed = () => {
    if (closed)
      return;
    closed = true;
    for (const listener of closeListeners.splice(0))
      listener();
  };
  const pump = async (receiver) => {
    try {
      for await (const line of transport.lines) {
        if (closed)
          break;
        if (line.trim() === "")
          continue;
        if (line.length * 3 > PROTOCOL.maxMessageBytes && utf8Length(line) > PROTOCOL.maxMessageBytes) {
          onProtocolError(new CodegError(ErrorCode.InvalidRequest, `skipped a protocol line over the ${PROTOCOL.maxMessageBytes}-byte limit`));
          continue;
        }
        let value;
        try {
          value = JSON.parse(line);
        } catch (error) {
          value = new UnparsableMessage(error instanceof Error ? error.message : String(error));
        }
        receiver(value);
      }
    } catch (error) {
      onProtocolError(error);
    }
    markClosed();
  };
  return {
    send(message) {
      if (closed) {
        throw new CodegError(ErrorCode.Unavailable, "the transport is closed");
      }
      return transport.write(encodeLine(message));
    },
    onMessage(receiver) {
      void Promise.resolve().then(() => pump(receiver));
    },
    onClose(listener) {
      if (closed)
        listener();
      else
        closeListeners.push(listener);
    },
    close() {
      if (closed)
        return;
      try {
        transport.close();
      } finally {
        markClosed();
      }
    }
  };
}
function stdioTransport(onProtocolError) {
  const stdin = process.stdin;
  const stdout = process.stdout;
  const decoder = new LineDecoder(PROTOCOL.maxMessageBytes, (size) => {
    onProtocolError?.(new CodegError(ErrorCode.InvalidRequest, `skipped a protocol line of ${size}+ bytes, over the ${PROTOCOL.maxMessageBytes}-byte limit`));
  });
  async function* lines() {
    for await (const chunk of stdin) {
      yield* decoder.push(chunk);
    }
    const rest = decoder.finish();
    if (rest !== void 0)
      yield rest;
  }
  return {
    lines: lines(),
    write(line) {
      return new Promise((resolve, reject) => {
        stdout.write(`${line}
`, (error) => {
          if (error)
            reject(error);
          else
            resolve();
        });
      });
    },
    close() {
      stdin.pause();
      stdin.unref?.();
    }
  };
}

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/internal/runtime.js
var METHOD_SPECS = new Map(HOST_METHODS.map((spec2) => [spec2.name, spec2]));
var HOOK_EVENTS = new Set(HOOKS.map((hook) => hook.event));
var EVENT_NAMES = new Set(EVENTS.map((event) => event.event));
var CONTRIB_KINDS = /* @__PURE__ */ new Set([
  "toolRender",
  "slashCommand",
  "attachmentSearch",
  "attachmentResolve",
  "workspaceBadges",
  "newWorkspaceOptions",
  "newWorkspaceApply",
  "usageReport"
]);
function contribKey(kind, id) {
  return `${kind}\0${id}`;
}
var latestParams;
function isObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function deferred() {
  let resolveFn;
  let rejectFn;
  const promise = new Promise((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  promise.catch(() => void 0);
  return {
    promise,
    resolve: () => resolveFn?.(),
    reject: (error) => rejectFn?.(error)
  };
}
var registrationTokens = /* @__PURE__ */ new WeakMap();
function register(map, key, value) {
  let tokens = registrationTokens.get(map);
  if (tokens === void 0) {
    tokens = /* @__PURE__ */ new Map();
    registrationTokens.set(map, tokens);
  }
  const owners = tokens;
  const token = {};
  map.set(key, value);
  owners.set(key, token);
  let disposed = false;
  return {
    dispose() {
      if (disposed)
        return;
      disposed = true;
      if (owners.get(key) === token) {
        owners.delete(key);
        map.delete(key);
      }
    }
  };
}
function describeValue(value) {
  if (Array.isArray(value))
    return "an array";
  if (value === null)
    return "null";
  return `a ${typeof value}`;
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
var ACTIVATE_STALL_MS = 5e3;
function createRuntime(definition, connection, options) {
  const report = options?.onUnhandledError ?? ((error) => {
    console.error(error);
  });
  let phase = "new";
  let params;
  let codeg;
  let shutdownRequested = false;
  const hooks = /* @__PURE__ */ new Map();
  const events = /* @__PURE__ */ new Map();
  const commands = /* @__PURE__ */ new Map();
  const panels = /* @__PURE__ */ new Map();
  const tools = /* @__PURE__ */ new Map();
  const contribs = /* @__PURE__ */ new Map();
  const settingsListeners = /* @__PURE__ */ new Set();
  const localeListeners = /* @__PURE__ */ new Set();
  let currentLocale = "";
  const initialStatusBar = /* @__PURE__ */ new Map();
  const initialNavBadges = /* @__PURE__ */ new Map();
  const buffered = [];
  const ready = deferred();
  const done = deferred();
  const inflightEvents = /* @__PURE__ */ new Set();
  const stop = () => {
    phase = "stopped";
    ready.reject(new CodegError(ErrorCode.Unavailable, "the extension is stopping"));
    done.resolve();
  };
  connection.onClose(stop);
  const refusal = (spec2) => {
    if (params?.mode === "migrate" && !spec2.allowedInMigration) {
      return new CodegError(ErrorCode.InvalidState, `\`${spec2.name}\` cannot be called while the extension migrates its settings`);
    }
    if (!spec2.surfaces.includes("process")) {
      return new CodegError(ErrorCode.MethodNotFound, `\`${spec2.name}\` cannot be called from the extension's process`);
    }
    if (!spec2.allowedInHook && inHookScope()) {
      return new CodegError(ErrorCode.InvalidState, `\`${spec2.name}\` cannot be called while handling a hook; return the hook result first, then call it`);
    }
    return void 0;
  };
  const hostCall = (method, callParams, callOptions) => {
    const spec2 = METHOD_SPECS.get(method);
    if (spec2 === void 0 || spec2.kind !== "request") {
      return Promise.reject(new CodegError(ErrorCode.MethodNotFound, `\`${method}\` is not a host API request`));
    }
    const refused = refusal(spec2);
    if (refused !== void 0)
      return Promise.reject(refused);
    switch (phase) {
      case "new":
      case "activating":
      case "answered":
        return waitForHandshake(method, callOptions).then((deadline2) => {
          if (deadline2 === void 0) {
            return connection.request(method, callParams ?? {}, callOptions);
          }
          const left = deadline2 - Date.now();
          if (left <= 0) {
            throw queuedTimeoutError(method, callOptions?.timeoutMs);
          }
          return connection.request(method, callParams ?? {}, {
            ...callOptions,
            timeoutMs: left
          });
        });
      case "ready":
        return connection.request(method, callParams ?? {}, callOptions);
      case "stopped":
        return Promise.reject(new CodegError(ErrorCode.Unavailable, "the extension is stopping"));
    }
  };
  const waiting = /* @__PURE__ */ new Set();
  ready.promise.then(() => {
    for (const entry of [...waiting])
      entry.release();
  }, (error) => {
    for (const entry of [...waiting])
      entry.fail(error);
  });
  let activateStartedAt = 0;
  let stallTimer;
  let stalled = false;
  const stallError = () => new CodegError(ErrorCode.InvalidState, `activate has run for ${ACTIVATE_STALL_MS} ms with host requests waiting: Codeg serves host requests once the handshake is complete, so do not await them in activate`);
  const armStallTimer = () => {
    if (stallTimer !== void 0 || phase !== "activating")
      return;
    const left = activateStartedAt + ACTIVATE_STALL_MS - Date.now();
    stallTimer = setTimeout(() => {
      if (phase !== "activating")
        return;
      stalled = true;
      const error = stallError();
      for (const entry of [...waiting])
        entry.fail(error);
    }, Math.max(0, left));
  };
  const queuedTimeoutError = (method, timeoutMs) => new CodegError(ErrorCode.Timeout, `\`${method}\` got no answer within ${timeoutMs ?? 0} ms`);
  const waitForHandshake = (method, callOptions) => {
    if (phase === "activating" && stalled) {
      return Promise.reject(stallError());
    }
    const signal = callOptions?.signal;
    if (signal?.aborted)
      return Promise.reject(abortReason(signal));
    const timeoutMs = callOptions?.timeoutMs;
    const deadline2 = timeoutMs === void 0 ? void 0 : Date.now() + timeoutMs;
    return new Promise((resolve, reject) => {
      let timer;
      const settle = () => {
        waiting.delete(entry);
        if (timer !== void 0)
          clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      };
      const entry = {
        release() {
          settle();
          if (deadline2 !== void 0 && deadline2 - Date.now() <= 0) {
            reject(queuedTimeoutError(method, timeoutMs));
            return;
          }
          resolve(deadline2);
        },
        fail(error) {
          settle();
          reject(error);
        }
      };
      const onAbort = () => {
        if (signal !== void 0)
          entry.fail(abortReason(signal));
      };
      waiting.add(entry);
      signal?.addEventListener("abort", onAbort, { once: true });
      if (timeoutMs !== void 0) {
        timer = setTimeout(() => {
          entry.fail(queuedTimeoutError(method, timeoutMs));
        }, timeoutMs);
      }
      armStallTimer();
    });
  };
  const hostNotify = (method, notifyParams) => {
    const spec2 = METHOD_SPECS.get(method);
    if (spec2 === void 0 || spec2.kind !== "notification") {
      throw new CodegError(ErrorCode.MethodNotFound, `\`${method}\` is not a host API notification`);
    }
    const refused = refusal(spec2);
    if (refused !== void 0)
      throw refused;
    if (phase === "stopped" || connection.closed)
      return;
    if (phase === "new" || phase === "activating") {
      if (method === "ui/statusBar") {
        const item = notifyParams;
        initialStatusBar.set(item.id, item);
        return;
      }
      if (method === "ui/navBadge") {
        const badge = notifyParams;
        initialNavBadges.set(badge.panel, badge);
        return;
      }
    }
    if (phase !== "ready") {
      buffered.push({ method, params: notifyParams });
      return;
    }
    connection.notify(method, notifyParams);
  };
  const sdkLog = (level, message, data) => {
    try {
      hostNotify("log", data === void 0 ? { level, message } : { level, message, data });
    } catch (error) {
      report(error);
    }
  };
  const noteLateRegistration = (what, id) => {
    if (phase === "answered" || phase === "ready") {
      sdkLog("warn", `${what} \`${id}\` was registered after activate returned; Codeg only sends what was registered during activate`);
    }
  };
  const buildCodeg = (init) => {
    const namespaces = {};
    for (const spec2 of HOST_METHODS) {
      const name = spec2.name;
      const slash = name.indexOf("/");
      if (slash < 0)
        continue;
      const namespace = name.slice(0, slash);
      const member = name.slice(slash + 1);
      const table = namespaces[namespace] ?? {};
      namespaces[namespace] = table;
      table[member] = spec2.kind === "request" ? (callParams, callOptions) => hostCall(name, callParams, callOptions) : (notifyParams) => hostNotify(name, notifyParams ?? {});
    }
    const hostApi = namespaces;
    const settingsApi = namespaces["settings"] ?? {};
    const logAt = (level) => (message, data) => hostNotify("log", data === void 0 ? { level, message } : { level, message, data });
    const log = Object.assign((logParams) => hostNotify("log", logParams), {
      error: logAt("error"),
      warn: logAt("warn"),
      info: logAt("info"),
      debug: logAt("debug"),
      trace: logAt("trace")
    });
    return {
      ...hostApi,
      extension: Object.freeze({ ...init.extension }),
      api: Object.freeze({ ...init.api }),
      codegVersion: init.codegVersion,
      get locale() {
        return currentLocale;
      },
      onDidChangeLocale(listener) {
        const entry = { listener };
        localeListeners.add(entry);
        return {
          dispose() {
            localeListeners.delete(entry);
          }
        };
      },
      platform: init.platform,
      mode: init.mode,
      grantedCapabilities: Object.freeze([...init.grantedCapabilities]),
      hooks: {
        on(event, handler) {
          if (!HOOK_EVENTS.has(event)) {
            throw new CodegError(ErrorCode.InvalidParams, `Codeg has no hook \`${String(event)}\``);
          }
          noteLateRegistration("the hook", event);
          return register(hooks, event, handler);
        }
      },
      events: {
        on(event, handler) {
          if (!EVENT_NAMES.has(event)) {
            throw new CodegError(ErrorCode.InvalidParams, `Codeg has no event \`${String(event)}\``);
          }
          noteLateRegistration("the event", event);
          const entry = { handler };
          let set = events.get(event);
          if (set === void 0) {
            set = /* @__PURE__ */ new Set();
            events.set(event, set);
          }
          set.add(entry);
          const owner = set;
          let disposed = false;
          return {
            dispose() {
              if (disposed)
                return;
              disposed = true;
              owner.delete(entry);
              if (owner.size === 0 && events.get(event) === owner) {
                events.delete(event);
              }
            }
          };
        }
      },
      commands: {
        register(id, handler) {
          noteLateRegistration("the command", id);
          return register(commands, id, handler);
        }
      },
      panels: {
        handle(panel, nameOrHandlers, handler) {
          const entries = typeof nameOrHandlers === "string" ? handler === void 0 ? [] : [[nameOrHandlers, handler]] : Object.entries(nameOrHandlers);
          if (entries.length === 0) {
            throw new CodegError(ErrorCode.InvalidParams, `panels.handle(${JSON.stringify(panel)}, \u2026) needs a handler`);
          }
          noteLateRegistration("the panel", panel);
          let table = panels.get(panel);
          if (table === void 0) {
            table = /* @__PURE__ */ new Map();
            panels.set(panel, table);
          }
          const owner = table;
          const registrations = entries.map(([name, fn]) => register(owner, name, fn));
          return {
            dispose() {
              for (const registration of registrations)
                registration.dispose();
              if (owner.size === 0 && panels.get(panel) === owner) {
                panels.delete(panel);
              }
            }
          };
        },
        post(panel, update) {
          hostNotify("ui/panelPost", { ...update, panel });
        }
      },
      tools: {
        handle(id, handler) {
          noteLateRegistration("the tool", id);
          return register(tools, id, handler);
        }
      },
      contrib: {
        handle(kind, id, handler) {
          if (!CONTRIB_KINDS.has(kind)) {
            throw new CodegError(ErrorCode.InvalidParams, `Codeg has no mount point request kind \`${String(kind)}\``);
          }
          return register(contribs, contribKey(kind, id), handler);
        }
      },
      statusBar: {
        set(id, item) {
          hostNotify("ui/statusBar", { ...item, id });
        }
      },
      nav: {
        setBadge(panel, count, tone) {
          hostNotify("ui/navBadge", tone === void 0 ? { panel, count } : { panel, count, tone });
        }
      },
      settings: {
        get: settingsApi.get,
        initial: Object.freeze({ ...init.settings }),
        onDidChange(listener) {
          const entry = { listener };
          settingsListeners.add(entry);
          return {
            dispose() {
              settingsListeners.delete(entry);
            }
          };
        }
      },
      log,
      has(method) {
        const spec2 = METHOD_SPECS.get(method);
        if (spec2 === void 0 || !spec2.surfaces.includes("process")) {
          return false;
        }
        return init.api.major === API_VERSION.major && spec2.since <= init.api.minor;
      },
      call(method, callParams, callOptions) {
        return hostCall(method, callParams, callOptions);
      },
      // After `...hostApi`: the `notify/*` methods, callable by name too.
      notify: Object.assign((method, notifyParams) => hostNotify(method, notifyParams), namespaces["notify"] ?? {})
    };
  };
  const handlersSnapshot = () => {
    const handlers = {};
    if (commands.size > 0)
      handlers.commands = [...commands.keys()];
    const panelIds = [...panels].filter(([, table]) => table.size > 0).map(([id]) => id);
    if (panelIds.length > 0)
      handlers.panels = panelIds;
    if (hooks.size > 0)
      handlers.hooks = [...hooks.keys()];
    const eventNames = [...events].filter(([, set]) => set.size > 0).map(([name]) => name);
    if (eventNames.length > 0)
      handlers.events = eventNames;
    if (tools.size > 0)
      handlers.tools = [...tools.keys()];
    return handlers;
  };
  const initialize = async (init) => {
    if (phase !== "new") {
      throw new CodegError(ErrorCode.InvalidRequest, "`initialize` was already received");
    }
    if (!isObject2(init) || !isObject2(init.api) || !isObject2(init.extension) || !Array.isArray(init.grantedCapabilities)) {
      throw new CodegError(ErrorCode.InvalidParams, "`initialize` needs api, extension, grantedCapabilities, settings, locale, platform and mode");
    }
    const normalized = {
      ...init,
      settings: isObject2(init.settings) ? init.settings : {}
    };
    params = normalized;
    latestParams = Object.freeze({ ...normalized });
    currentLocale = normalized.locale;
    const built = buildCodeg(normalized);
    codeg = built;
    if (normalized.mode === "migrate") {
      phase = "answered";
      return { handlers: {} };
    }
    phase = "activating";
    activateStartedAt = Date.now();
    try {
      await definition.activate(built);
    } catch (error) {
      phase = "stopped";
      ready.reject(new CodegError(ErrorCode.Unavailable, "the extension failed to activate"));
      throw error;
    } finally {
      if (stallTimer !== void 0)
        clearTimeout(stallTimer);
    }
    if (phase !== "activating") {
      throw new CodegError(ErrorCode.Unavailable, "the extension is stopping");
    }
    phase = "answered";
    const result = { handlers: handlersSnapshot() };
    if (initialStatusBar.size > 0) {
      result.statusBar = [...initialStatusBar.values()];
    }
    if (initialNavBadges.size > 0) {
      result.navBadges = [...initialNavBadges.values()];
    }
    return result;
  };
  connection.onRequest("initialize", (raw) => initialize(raw));
  connection.onNotification("initialized", () => {
    if (phase !== "answered")
      return;
    phase = "ready";
    for (const { method, params: notifyParams } of buffered.splice(0)) {
      try {
        connection.notify(method, notifyParams);
      } catch (error) {
        report(error);
      }
    }
    ready.resolve();
  });
  const requireReady = (method) => {
    if (phase !== "ready" && phase !== "answered") {
      throw new CodegError(ErrorCode.InvalidState, `\`${method}\` arrived before the handshake completed`);
    }
  };
  const requireNormal = (method) => {
    requireReady(method);
    if (params?.mode === "migrate") {
      throw new CodegError(ErrorCode.InvalidState, `\`${method}\` is not served while the extension migrates its settings`);
    }
  };
  connection.onRequest("hook/run", async (raw, signal) => {
    requireNormal("hook/run");
    if (!isObject2(raw) || typeof raw.event !== "string") {
      throw new CodegError(ErrorCode.InvalidParams, "`hook/run` needs {event, payload}");
    }
    const event = raw.event;
    if (!HOOK_EVENTS.has(event)) {
      throw new CodegError(ErrorCode.InvalidParams, `Codeg has no hook \`${event}\``);
    }
    const hookEvent = event;
    const payload = raw.payload;
    const handler = hooks.get(hookEvent);
    if (handler === void 0)
      return null;
    const output = await runInHookScope(() => handler(payload, { signal, event: hookEvent }));
    const normalized = normalizeHookOutput(event, output);
    if (normalized.dropped.length > 0) {
      sdkLog("warn", `the \`${event}\` handler returned fields the hook does not take; they were dropped: ${normalized.dropped.join(", ")}`, { hook: event, dropped: normalized.dropped });
    }
    return normalized.output;
  });
  connection.onRequest("command/invoke", async (raw, signal) => {
    requireNormal("command/invoke");
    if (!isObject2(raw) || typeof raw.id !== "string") {
      throw new CodegError(ErrorCode.InvalidParams, "`command/invoke` needs {id, args?}");
    }
    const id = raw.id;
    const handler = commands.get(id);
    if (handler === void 0) {
      throw new CodegError(ErrorCode.NotFound, `no handler is registered for command \`${id}\``);
    }
    return handler(raw.args, { signal, command: id });
  });
  connection.onRequest("panel/request", async (raw, signal) => {
    requireNormal("panel/request");
    if (!isObject2(raw) || typeof raw.panel !== "string" || typeof raw.name !== "string") {
      throw new CodegError(ErrorCode.InvalidParams, "`panel/request` needs {panel, name, input?, context?}");
    }
    const panel = raw.panel;
    const name = raw.name;
    const handler = panels.get(panel)?.get(name);
    if (handler === void 0) {
      throw new CodegError(ErrorCode.NotFound, `no handler is registered for request \`${name}\` of panel \`${panel}\``);
    }
    const where = isObject2(raw.context) ? raw.context : {};
    return handler(raw.input, { signal, panel, name, where });
  });
  connection.onRequest("tool/call", async (raw, signal) => {
    requireNormal("tool/call");
    if (!isObject2(raw) || typeof raw.tool !== "string") {
      throw new CodegError(ErrorCode.InvalidParams, "`tool/call` needs {tool, input, conversationId?}");
    }
    const tool = raw.tool;
    const handler = tools.get(tool);
    if (handler === void 0) {
      throw new CodegError(ErrorCode.NotFound, `no handler is registered for tool \`${tool}\``);
    }
    const conversationId = typeof raw.conversationId === "string" ? raw.conversationId : void 0;
    return handler(raw.input, { signal, tool, conversationId });
  });
  connection.onRequest("contrib/request", async (raw, signal) => {
    requireNormal("contrib/request");
    if (!isObject2(raw) || typeof raw.kind !== "string" || typeof raw.id !== "string") {
      throw new CodegError(ErrorCode.InvalidParams, "`contrib/request` needs {kind, id, input?}");
    }
    const kind = raw.kind;
    const id = raw.id;
    const handler = contribs.get(contribKey(kind, id));
    if (handler === void 0) {
      throw new CodegError(ErrorCode.NotFound, `no handler is registered for \`${kind}\` of \`${id}\``);
    }
    const input = raw.input === void 0 && kind === "usageReport" ? {} : raw.input;
    if (!isObject2(input)) {
      throw new CodegError(ErrorCode.InvalidParams, `\`contrib/request\` \`${kind}\` needs an input object`);
    }
    return handler(input, { signal, kind, id });
  });
  connection.onRequest("settings/migrate", async (raw, signal) => {
    requireReady("settings/migrate");
    const init = params;
    if (init === void 0 || init.mode !== "migrate") {
      throw new CodegError(ErrorCode.InvalidState, "`settings/migrate` is only served in migrate mode");
    }
    if (!isObject2(raw) || !isObject2(raw.value)) {
      throw new CodegError(ErrorCode.InvalidParams, "`settings/migrate` needs {fromVersion, value, setSecretKeys?}");
    }
    const migrate = definition.migrateSettings;
    if (migrate === void 0) {
      throw new CodegError(ErrorCode.MethodNotFound, "the extension defines no migrateSettings");
    }
    const migrateParams = raw;
    const built = codeg;
    if (built === void 0) {
      throw new CodegError(ErrorCode.InvalidState, "`settings/migrate` arrived before the handshake completed");
    }
    const migrateCodeg = Object.freeze({
      log: built.log,
      settings: Object.freeze({ get: built.settings.get })
    });
    const value = await migrate(migrateParams, {
      signal,
      codeg: migrateCodeg
    });
    if (!isObject2(value)) {
      throw new CodegError(ErrorCode.InternalError, `migrateSettings returned ${describeValue(value)}; it returns the migrated values as an object`);
    }
    const secretKeys = /* @__PURE__ */ new Set([
      ...Array.isArray(init.secretSettingKeys) ? init.secretSettingKeys : [],
      ...init.setSecretKeys ?? [],
      ...Array.isArray(migrateParams.setSecretKeys) ? migrateParams.setSecretKeys : []
    ]);
    const secrets = Object.keys(value).filter((key) => secretKeys.has(key));
    if (secrets.length > 0) {
      throw new CodegError(ErrorCode.InternalError, `migrateSettings returned secret settings (${secrets.join(", ")}); secret settings are never migrated, leave them out`, { secretKeys: secrets });
    }
    return { value };
  });
  connection.onRequest("shutdown", async () => {
    shutdownRequested = true;
    if (definition.deactivate !== void 0 && params?.mode !== "migrate") {
      await definition.deactivate();
    }
    return {};
  });
  connection.onNotification("event/deliver", (raw) => {
    if (phase !== "ready" || params?.mode === "migrate")
      return;
    if (!isObject2(raw) || typeof raw.event !== "string") {
      report(new CodegError(ErrorCode.InvalidParams, "`event/deliver` needs {event, payload}"));
      return;
    }
    const event = raw.event;
    const payload = raw.payload;
    const set = events.get(event);
    if (set === void 0)
      return;
    for (const { handler } of [...set]) {
      const delivery = (async () => {
        try {
          await handler(payload, event);
        } catch (error) {
          sdkLog("error", `the \`${event}\` handler failed: ${errorMessage(error)}`);
        }
      })();
      inflightEvents.add(delivery);
      void delivery.finally(() => inflightEvents.delete(delivery));
    }
  });
  connection.onNotification("locale/changed", (raw) => {
    if (!isObject2(raw) || typeof raw.locale !== "string" || raw.locale === "") {
      report(new CodegError(ErrorCode.InvalidParams, "`locale/changed` needs {locale}"));
      return;
    }
    if (raw.locale === currentLocale)
      return;
    currentLocale = raw.locale;
    const failed = (error) => {
      sdkLog("error", `an onDidChangeLocale listener failed: ${errorMessage(error)}`);
    };
    for (const { listener } of [...localeListeners]) {
      try {
        const returned = listener(currentLocale);
        if (returned instanceof Promise)
          returned.catch(failed);
      } catch (error) {
        failed(error);
      }
    }
  });
  connection.onNotification("settings/changed", (raw) => {
    if (!isObject2(raw) || !isObject2(raw.values)) {
      report(new CodegError(ErrorCode.InvalidParams, "`settings/changed` needs {values}"));
      return;
    }
    const values = { values: raw.values };
    const failed = (error) => {
      sdkLog("error", `a settings.onDidChange listener failed: ${errorMessage(error)}`);
    };
    for (const { listener } of [...settingsListeners]) {
      try {
        const returned = listener(values);
        if (returned instanceof Promise)
          returned.catch(failed);
      } catch (error) {
        failed(error);
      }
    }
  });
  connection.onNotification("exit", () => {
    stop();
    connection.close();
  });
  return {
    get codeg() {
      return codeg;
    },
    initialize,
    done: done.promise,
    get shutdownRequested() {
      return shutdownRequested;
    },
    async settled() {
      while (inflightEvents.size > 0) {
        await Promise.all([...inflightEvents]);
      }
    }
  };
}
async function runOverStdio(definition, options) {
  const report = options?.onUnhandledError ?? ((error) => {
    console.error(error);
  });
  const ownTransport = options?.transport === void 0;
  const transport = options?.transport ?? stdioTransport(report);
  const channel = lineChannel(transport, { onProtocolError: report });
  const connection = new JsonRpcConnection(channel, {
    onProtocolError: report
  });
  const runtime = createRuntime(definition, connection, options);
  await runtime.done;
  connection.close();
  if (ownTransport && typeof process !== "undefined") {
    await new Promise((resolve) => {
      process.stdout.write("", () => resolve());
    });
    process.exit(runtime.shutdownRequested ? 0 : 1);
  }
}
var isStringOrNull = (value) => value === null || typeof value === "string";
var isStringArray = (value) => Array.isArray(value) && value.every((entry) => typeof entry === "string");
var isStringMap = (value) => isObject2(value) && Object.values(value).every((entry) => typeof entry === "string");
var isDeny = (value) => value === null || isObject2(value) && (value.reason === void 0 || typeof value.reason === "string");
var isMcpList = (value) => Array.isArray(value) && value.every((entry) => isObject2(entry) && typeof entry.id === "string" && (entry.enabled === void 0 || entry.enabled === null || typeof entry.enabled === "boolean") && (entry.env === void 0 || isStringMap(entry.env)));
var isAppendList = (value) => Array.isArray(value) && value.every((entry) => isObject2(entry) && typeof entry.text === "string" && (entry.visible === void 0 || typeof entry.visible === "boolean"));
var PERMISSION_DECISIONS = /* @__PURE__ */ new Set([
  "allow_once",
  "allow_always",
  "reject_once",
  "reject_always",
  "ask"
]);
var isDecision = (value) => typeof value === "string" && PERMISSION_DECISIONS.has(value);
var HOOK_OUTPUT_FIELDS = {
  "session.open.before": {
    env: isStringMap,
    mcp: isMcpList,
    instructions: isStringArray,
    deny: isDeny
  },
  "prompt.before": {
    replace: isStringOrNull,
    removeAttachments: isStringArray,
    append: isAppendList,
    deny: isDeny
  },
  "permission.request": {
    decision: isDecision,
    reason: isStringOrNull
  },
  "hostTool.before": {
    deny: isDeny
  }
};
function normalizeHookOutput(event, output) {
  if (!Object.hasOwn(HOOK_OUTPUT_FIELDS, event)) {
    throw new CodegError(ErrorCode.InvalidParams, `Codeg has no hook \`${event}\``);
  }
  const fields = HOOK_OUTPUT_FIELDS[event] ?? {};
  if (output === void 0 || output === null) {
    return { output: null, dropped: [] };
  }
  if (!isObject2(output)) {
    throw new CodegError(ErrorCode.InternalError, `the \`${event}\` handler returned ${describeValue(output)}; a hook handler returns its output object, or nothing`);
  }
  const kept = {};
  const dropped = [];
  const invalid = [];
  for (const [key, value] of Object.entries(output)) {
    if (value === void 0)
      continue;
    const check = Object.hasOwn(fields, key) ? fields[key] : void 0;
    if (check === void 0) {
      dropped.push(key);
    } else if (!check(value)) {
      invalid.push(key);
    } else {
      kept[key] = value;
    }
  }
  if (invalid.length > 0) {
    throw new CodegError(ErrorCode.InternalError, `the \`${event}\` handler returned an invalid ${invalid.join(", ")}`, { hook: event, invalid });
  }
  return { output: kept, dropped };
}

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/extension.js
var EXTENSION_ID_ENV = "CODEG_EXTENSION_ID";
function defineExtension(definition) {
  const extension = {
    definition,
    run: (options) => runOverStdio(definition, options)
  };
  if (!startedOnStdio && runsAsExtensionProcess()) {
    startedOnStdio = true;
    extension.run().catch((error) => {
      console.error(error);
      process.exit(1);
    });
  }
  return extension;
}
var startedOnStdio = false;
function runsAsExtensionProcess() {
  if (typeof process === "undefined" || typeof process.env !== "object") {
    return false;
  }
  const id = process.env[EXTENSION_ID_ENV];
  return id !== void 0 && id !== "";
}

// jira/src/config.ts
var PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/;
function text(values, key) {
  const value = values[key];
  return typeof value === "string" ? value.trim() : "";
}
function readConfig(values) {
  const siteUrl = text(values, "siteUrl").replace(/\/+$/, "");
  const email = text(values, "email");
  const apiToken = text(values, "apiToken");
  const projectKey = text(values, "projectKey").toUpperCase();
  if (!/^https?:\/\/[^/\s]+/i.test(siteUrl)) return void 0;
  if (email === "" || apiToken === "") return void 0;
  if (!PROJECT_KEY.test(projectKey)) return void 0;
  return {
    siteUrl,
    email,
    apiToken,
    projectKey,
    commentOnTurnCompleted: values.commentOnTurnCompleted === true
  };
}
function isIssueKey(key) {
  return typeof key === "string" && /^[A-Z][A-Z0-9_]+-[0-9]+$/.test(key);
}
function findIssueKeys(text2, projectKey, ignoreCase = false) {
  const pattern = new RegExp(
    `(?<![A-Za-z0-9_])${projectKey}-([0-9]+)(?![A-Za-z0-9])`,
    ignoreCase ? "gi" : "g"
  );
  const keys = [];
  for (const match of text2.matchAll(pattern)) {
    const key = `${projectKey}-${match[1] ?? ""}`;
    if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}
function projectClause(projectKey) {
  return `project = "${projectKey}"`;
}
function assignedToMeJql(projectKey) {
  return `${projectClause(projectKey)} AND assignee = currentUser() AND statusCategory != Done`;
}
function boardJql(projectKey) {
  return `${projectClause(projectKey)} AND (statusCategory != Done OR updated >= -14d) ORDER BY updated DESC`;
}

// jira/src/adf.ts
var BLOCKS = /* @__PURE__ */ new Set([
  "paragraph",
  "heading",
  "blockquote",
  "codeBlock",
  "panel",
  "rule",
  "table",
  "mediaSingle",
  "mediaGroup"
]);
function isNode(value) {
  return value !== null && typeof value === "object" && typeof value.type === "string";
}
function attr(node, name) {
  const value = node.attrs?.[name];
  return typeof value === "string" ? value : "";
}
function inline(node, out, listDepth) {
  switch (node.type) {
    case "text":
      out.push(node.text ?? "");
      return;
    case "hardBreak":
      out.push("\n");
      return;
    case "mention":
      out.push(attr(node, "text"));
      return;
    case "emoji":
      out.push(attr(node, "text") || attr(node, "shortName"));
      return;
    case "inlineCard":
    case "blockCard":
      out.push(attr(node, "url"));
      return;
    case "rule":
      out.push("---\n\n");
      return;
    case "bulletList":
    case "orderedList": {
      let index = 1;
      for (const item of node.content ?? []) {
        const marker = node.type === "bulletList" ? "-" : `${index}.`;
        index++;
        const parts = [];
        for (const child of item.content ?? [])
          inline(child, parts, listDepth + 1);
        const body = parts.join("").trim().replace(/\n+/g, "\n  ");
        out.push(`${"  ".repeat(listDepth)}${marker} ${body}
`);
      }
      if (listDepth === 0) out.push("\n");
      return;
    }
    default: {
      for (const child of node.content ?? []) inline(child, out, listDepth);
      if (BLOCKS.has(node.type) || node.type === "tableRow") out.push("\n\n");
      else if (node.type === "tableCell" || node.type === "tableHeader") {
        out.push(" | ");
      }
    }
  }
}
function adfToText(value) {
  if (typeof value === "string") return value;
  if (!isNode(value)) return "";
  const out = [];
  inline(value, out, 0);
  return out.join("").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function textToAdf(text2) {
  const content = [];
  for (const block of text2.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const nodes = [];
    lines.forEach((line, i) => {
      if (i > 0) nodes.push({ type: "hardBreak" });
      if (line !== "") nodes.push({ type: "text", text: line });
    });
    if (nodes.some((node) => node.type === "text")) {
      content.push({ type: "paragraph", content: nodes });
    }
  }
  if (content.length === 0) content.push({ type: "paragraph", content: [] });
  return { type: "doc", version: 1, content };
}

// jira/src/jira.ts
var REQUEST_TIMEOUT_MS = 15e3;
var JiraError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.name = "JiraError";
    this.status = status;
  }
};
function isObject3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function str(value) {
  return typeof value === "string" ? value : "";
}
function field(fields, name) {
  const value = fields[name];
  return isObject3(value) ? value : {};
}
function describeErrorBody(body) {
  if (!isObject3(body)) return "";
  const parts = [];
  if (Array.isArray(body.errorMessages)) {
    for (const message of body.errorMessages) {
      if (typeof message === "string") parts.push(message);
    }
  }
  if (isObject3(body.errors)) {
    for (const [key, message] of Object.entries(body.errors)) {
      if (typeof message === "string") parts.push(`${key}: ${message}`);
    }
  }
  return parts.join("; ");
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
    () => controller.abort(new JiraError(0, "Jira did not answer in time")),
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
var JiraClient = class {
  siteUrl;
  authorization;
  /** What must never appear in an error message. */
  secrets;
  constructor(config) {
    this.siteUrl = config.siteUrl;
    this.authorization = `Basic ${Buffer.from(
      `${config.email}:${config.apiToken}`,
      "utf8"
    ).toString("base64")}`;
    this.secrets = [
      config.apiToken,
      this.authorization,
      this.authorization.slice("Basic ".length)
    ].filter((secret) => secret.length >= 4);
  }
  /** `text` with the credentials blanked out (servers may echo them). */
  redact(text2) {
    let redacted = text2;
    for (const secret of this.secrets) {
      redacted = redacted.split(secret).join("[redacted]");
    }
    return redacted;
  }
  /** The issue's page in Jira. */
  browseUrl(key) {
    return `${this.siteUrl}/browse/${encodeURIComponent(key)}`;
  }
  async request(method, path, body, signal) {
    let response;
    try {
      response = await fetch(`${this.siteUrl}${path}`, {
        method,
        headers: {
          Authorization: this.authorization,
          Accept: "application/json",
          ...body === void 0 ? {} : { "Content-Type": "application/json" }
        },
        body: body === void 0 ? void 0 : JSON.stringify(body),
        signal: deadline(REQUEST_TIMEOUT_MS, signal)
      });
    } catch (error) {
      if (error instanceof JiraError) throw error;
      const kind = error instanceof Error ? error.name : "Error";
      throw new JiraError(
        0,
        `could not reach Jira at ${this.siteUrl} (${kind})`
      );
    }
    const text2 = await response.text();
    let parsed = void 0;
    if (text2 !== "") {
      try {
        parsed = JSON.parse(text2);
      } catch {
        parsed = void 0;
      }
    }
    if (!response.ok) {
      const detail = this.redact(describeErrorBody(parsed)).slice(0, 500);
      throw new JiraError(
        response.status,
        `Jira answered ${response.status}${detail === "" ? "" : `: ${detail}`}`
      );
    }
    return parsed;
  }
  summaryOf(issue) {
    const raw = isObject3(issue) ? issue : {};
    const fields = isObject3(raw.fields) ? raw.fields : {};
    const status = field(fields, "status");
    const assignee = fields.assignee;
    const key = str(raw.key);
    return {
      key,
      summary: str(fields.summary),
      status: str(status.name),
      statusCategory: str(field(status, "statusCategory").key),
      assignee: isObject3(assignee) ? str(assignee.displayName) || null : null,
      issueType: str(field(fields, "issuetype").name) || null,
      url: this.browseUrl(key)
    };
  }
  /** `POST /rest/api/3/search/jql` (the enhanced search). */
  async searchIssues(jql, maxResults, signal) {
    const answer = await this.request(
      "POST",
      "/rest/api/3/search/jql",
      {
        jql,
        maxResults,
        fields: ["summary", "status", "assignee", "issuetype"]
      },
      signal
    );
    const issues = isObject3(answer) && Array.isArray(answer.issues) ? answer.issues : [];
    return issues.map((issue) => this.summaryOf(issue));
  }
  /** `POST /rest/api/3/search/approximate-count`. */
  async countIssues(jql, signal) {
    const answer = await this.request(
      "POST",
      "/rest/api/3/search/approximate-count",
      { jql },
      signal
    );
    const count = isObject3(answer) ? answer.count : void 0;
    return typeof count === "number" && Number.isFinite(count) ? count : 0;
  }
  /** `GET /rest/api/3/issue/{key}` with the description and comments. */
  async getIssue(key, signal) {
    const answer = await this.request(
      "GET",
      `/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,status,assignee,issuetype,description,comment`,
      void 0,
      signal
    );
    const summary = this.summaryOf(answer);
    const fields = isObject3(answer) && isObject3(answer.fields) ? answer.fields : {};
    const comment = field(fields, "comment");
    const comments = Array.isArray(comment.comments) ? comment.comments : [];
    return {
      ...summary,
      description: adfToText(fields.description),
      comments: comments.slice(-5).map((entry) => {
        const item = isObject3(entry) ? entry : {};
        return {
          author: str(field(item, "author").displayName),
          created: str(item.created),
          body: adfToText(item.body)
        };
      })
    };
  }
  /** `POST /rest/api/3/issue/{key}/comment`; the text becomes ADF paragraphs. */
  async addComment(key, text2, signal) {
    const answer = await this.request(
      "POST",
      `/rest/api/3/issue/${encodeURIComponent(key)}/comment`,
      { body: textToAdf(text2) },
      signal
    );
    return { id: isObject3(answer) ? str(answer.id) : "" };
  }
  /** `GET /rest/api/3/issue/{key}/transitions`. */
  async transitions(key, signal) {
    const answer = await this.request(
      "GET",
      `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
      void 0,
      signal
    );
    const list = isObject3(answer) && Array.isArray(answer.transitions) ? answer.transitions : [];
    return list.filter(isObject3).map((transition) => {
      const to = field(transition, "to");
      return {
        id: str(transition.id),
        name: str(transition.name),
        to: { id: str(to.id), name: str(to.name) }
      };
    });
  }
  /** `POST /rest/api/3/issue/{key}/transitions`. */
  async transition(key, transitionId, signal) {
    await this.request(
      "POST",
      `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
      { transition: { id: transitionId } },
      signal
    );
  }
  /**
   * `GET /rest/api/3/project/{key}/statuses`: every status of the project's
   * workflows (once each), so empty columns show too.
   */
  async projectStatuses(projectKey, signal) {
    const answer = await this.request(
      "GET",
      `/rest/api/3/project/${encodeURIComponent(projectKey)}/statuses`,
      void 0,
      signal
    );
    const seen = /* @__PURE__ */ new Map();
    for (const issueType of Array.isArray(answer) ? answer : []) {
      const statuses = isObject3(issueType) && Array.isArray(issueType.statuses) ? issueType.statuses : [];
      for (const status of statuses) {
        if (!isObject3(status)) continue;
        const name = str(status.name);
        if (name === "" || seen.has(name)) continue;
        seen.set(name, {
          name,
          category: str(field(status, "statusCategory").key)
        });
      }
    }
    return [...seen.values()];
  }
};

// jira/src/messages.ts
var en = {
  notConfigured: "Set the Jira site URL, account email, API token and project key in the extension's settings.",
  panelTitle: "Current issue",
  panelIntro: "Shows the Jira issue named by the current branch.",
  showIssue: "Show this branch's issue",
  openInJira: "Open in Jira",
  draftMessage: "Draft a message",
  copyKey: "Copy key",
  noticeTitle: "No issue",
  failureTitle: "Jira could not be read",
  noFolder: "Open a workspace folder first.",
  notRepo: "This folder is not a git repository.",
  detached: "HEAD is detached; check out a branch named after an issue.",
  noKeyInBranch: (branch, projectKey) => `The branch ${branch} names no ${projectKey} issue (e.g. ${projectKey.toLowerCase()}-123-fix-login).`,
  branchLine: (branch) => `Branch ${branch}`,
  assigneeLine: (assignee) => assignee === null ? "Unassigned" : `Assigned to ${assignee}`,
  draft: (key, summary) => `Continue the work on ${key} (${summary}).`,
  noTransition: (key, status) => `No transition of ${key} leads to "${status}" from its current status.`,
  siteChanged: "The Jira site changed in the settings; the reply will not be commented back. Send the issue again."
};
var zhCN = {
  notConfigured: "\u8BF7\u5728\u6269\u5C55\u8BBE\u7F6E\u91CC\u586B\u5199 Jira \u7AD9\u70B9\u5730\u5740\u3001\u8D26\u53F7\u90AE\u7BB1\u3001API \u4EE4\u724C\u548C\u9879\u76EE\u952E\u3002",
  panelTitle: "\u5F53\u524D Issue",
  panelIntro: "\u663E\u793A\u5F53\u524D\u5206\u652F\u540D\u91CC\u5BF9\u5E94\u7684 Jira issue\u3002",
  showIssue: "\u663E\u793A\u5F53\u524D\u5206\u652F\u7684 issue",
  openInJira: "\u5728 Jira \u4E2D\u6253\u5F00",
  draftMessage: "\u586B\u5165\u8F93\u5165\u6846",
  copyKey: "\u590D\u5236\u7F16\u53F7",
  noticeTitle: "\u6CA1\u6709 issue",
  failureTitle: "\u8BFB\u53D6 Jira \u5931\u8D25",
  noFolder: "\u8BF7\u5148\u6253\u5F00\u4E00\u4E2A\u5DE5\u4F5C\u533A\u76EE\u5F55\u3002",
  notRepo: "\u8FD9\u4E2A\u76EE\u5F55\u4E0D\u662F git \u4ED3\u5E93\u3002",
  detached: "HEAD \u5904\u4E8E\u5206\u79BB\u72B6\u6001\uFF1B\u8BF7\u68C0\u51FA\u4EE5 issue \u7F16\u53F7\u547D\u540D\u7684\u5206\u652F\u3002",
  noKeyInBranch: (branch, projectKey) => `\u5206\u652F ${branch} \u7684\u540D\u5B57\u91CC\u6CA1\u6709 ${projectKey} \u7684 issue \u7F16\u53F7\uFF08\u4F8B\u5982 ${projectKey.toLowerCase()}-123-fix-login\uFF09\u3002`,
  branchLine: (branch) => `\u5206\u652F ${branch}`,
  assigneeLine: (assignee) => assignee === null ? "\u672A\u5206\u914D" : `\u7ECF\u529E\u4EBA\uFF1A${assignee}`,
  draft: (key, summary) => `\u7EE7\u7EED\u5904\u7406 ${key}\uFF08${summary}\uFF09\u3002`,
  noTransition: (key, status) => `${key} \u4ECE\u5F53\u524D\u72B6\u6001\u6CA1\u6709\u53EF\u4EE5\u8F6C\u5230\u300C${status}\u300D\u7684\u6D41\u8F6C\u3002`,
  siteChanged: "\u8BBE\u7F6E\u91CC\u7684 Jira \u7AD9\u70B9\u53D8\u4E86\uFF0C\u56DE\u590D\u4E0D\u4F1A\u8BC4\u8BBA\u56DE\u53BB\uFF1B\u8BF7\u91CD\u65B0\u6D3E\u53D1\u8FD9\u4E2A issue\u3002"
};
function messagesFor(locale) {
  return locale === "zh-CN" ? zhCN : en;
}

// node_modules/.pnpm/@spacering-net+codeg-extension@1.1.0/node_modules/@spacering-net/codeg-extension/dist/spec/index.js
var HostAction = {
  /** Sends a named request to the extension's process (`panel/request`). */
  request: "codeg.request",
  /** Opens a conversation. */
  openConversation: "codeg.openConversation",
  /** Opens a workspace folder. */
  openFolder: "codeg.openFolder",
  /** Opens a board task. */
  openTask: "codeg.openTask",
  /** Fills the message box (does not send). */
  draftMessage: "codeg.draftMessage",
  /** Opens a URL in the system browser. */
  openUrl: "codeg.openUrl",
  /** Copies text to the clipboard. */
  copy: "codeg.copy"
};
function state(path) {
  return { $state: path };
}
function element(type, props, children) {
  return children === void 0 ? { type, props } : { type, props, children: [...children] };
}
function hostAction(name, params, extra) {
  const bound = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== void 0)
      bound[key] = value;
  }
  return { ...extra, action: name, params: bound };
}
function checkSpec(root, elements) {
  const has = (key) => Object.hasOwn(elements, key);
  if (!has(root)) {
    throw new Error(`the spec's root element "${root}" is missing`);
  }
  const childrenOf = (key) => {
    const el = elements[key];
    if (el === void 0)
      return [];
    const keys = [...el.children ?? []];
    for (const slot of Object.values(el.slots ?? {}))
      keys.push(...slot);
    return keys;
  };
  for (const key of Object.keys(elements)) {
    for (const child of childrenOf(key)) {
      if (!has(child)) {
        throw new Error(`element "${key}" names child "${child}", which is not in the spec`);
      }
    }
  }
  const colour = /* @__PURE__ */ new Map();
  const visit = (key, path) => {
    const seen = colour.get(key);
    if (seen === "black")
      return;
    if (seen === "grey") {
      const start = path.indexOf(key);
      throw new Error(`the spec's children form a cycle: ${[...path.slice(start), key].join(" \u2192 ")}`);
    }
    colour.set(key, "grey");
    path.push(key);
    for (const child of childrenOf(key))
      visit(child, path);
    path.pop();
    colour.set(key, "black");
  };
  for (const key of Object.keys(elements))
    visit(key, []);
}
function spec(root, elements, initialState) {
  checkSpec(root, elements);
  return initialState === void 0 ? { root, elements: { ...elements } } : { root, elements: { ...elements }, state: initialState };
}
function createSpec() {
  const elements = {};
  let initial;
  const builder = {
    add(key, el) {
      Object.defineProperty(elements, key, {
        value: el,
        enumerable: true,
        configurable: true,
        writable: true
      });
      return builder;
    },
    state(value) {
      initial = value;
      return builder;
    },
    build(root) {
      return spec(root, elements, initial);
    }
  };
  return builder;
}

// jira/src/panel.ts
function emptyView(status, title = "", message = "") {
  return {
    status,
    title,
    message,
    key: "",
    heading: "",
    statusName: "",
    assignee: "",
    branch: "",
    description: "",
    url: "",
    draft: ""
  };
}
var viewStatus = (status) => ({
  $state: "/view/status",
  eq: status
});
function shown(el, visible) {
  return { ...el, visible };
}
function pressed(el, on) {
  return { ...el, on: { press: on } };
}
function currentIssueSpec(m) {
  return createSpec().add("panel", element("Card", { title: m.panelTitle }, ["body"])).add(
    "body",
    element("Stack", { direction: "vertical", gap: "md" }, [
      "intro",
      "notice",
      "failure",
      "issue",
      "show"
    ])
  ).add(
    "intro",
    shown(
      element("Text", { text: m.panelIntro, variant: "muted" }),
      viewStatus("idle")
    )
  ).add(
    "notice",
    shown(
      element("Alert", {
        title: state("/view/title"),
        message: state("/view/message"),
        type: "info"
      }),
      { $or: [viewStatus("none"), viewStatus("unconfigured")] }
    )
  ).add(
    "failure",
    shown(
      element("Alert", {
        title: state("/view/title"),
        message: state("/view/message"),
        type: "error"
      }),
      viewStatus("error")
    )
  ).add(
    "issue",
    shown(
      element("Stack", { direction: "vertical", gap: "sm" }, [
        "heading",
        "meta",
        "branch",
        "description",
        "actions"
      ]),
      viewStatus("issue")
    )
  ).add(
    "heading",
    element("Heading", { text: state("/view/heading"), level: "h4" })
  ).add(
    "meta",
    element(
      "Stack",
      { direction: "horizontal", gap: "sm", align: "center" },
      ["statusBadge", "assignee"]
    )
  ).add(
    "statusBadge",
    element("Badge", {
      text: state("/view/statusName"),
      variant: "secondary"
    })
  ).add(
    "assignee",
    element("Text", { text: state("/view/assignee"), variant: "muted" })
  ).add(
    "branch",
    element("Text", { text: state("/view/branch"), variant: "caption" })
  ).add(
    "description",
    element("Text", { text: state("/view/description"), variant: "body" })
  ).add(
    "actions",
    element("Stack", { direction: "horizontal", gap: "sm" }, [
      "open",
      "draft",
      "copy"
    ])
  ).add(
    "open",
    pressed(
      element("Button", { label: m.openInJira, variant: "primary" }),
      hostAction(HostAction.openUrl, { url: state("/view/url") })
    )
  ).add(
    "draft",
    pressed(
      element("Button", { label: m.draftMessage, variant: "secondary" }),
      hostAction(HostAction.draftMessage, { text: state("/view/draft") })
    )
  ).add(
    "copy",
    pressed(
      element("Button", { label: m.copyKey, variant: "secondary" }),
      hostAction(HostAction.copy, { text: state("/view/key") })
    )
  ).add(
    "show",
    pressed(
      element("Button", { label: m.showIssue, variant: "secondary" }),
      hostAction(HostAction.request, { name: "load", resultPath: "/view" })
    )
  ).state({ view: emptyView("idle") }).build("panel");
}

// jira/src/index.ts
var BOARD = "board";
var CURRENT_ISSUE = "current-issue";
var REFRESH_MS = 5 * 6e4;
var ISSUE_CACHE_MS = 10 * 6e4;
var HOOK_BUDGET_MS = 2e3;
var MAX_KEYS_PER_PROMPT = 5;
var MAX_CONTEXT_BYTES = 3e4;
var MAX_DESCRIPTION_CHARS = 8e3;
var MAX_COMMENT_CHARS = 3e4;
var BOARD_LIMIT = 100;
var DISPATCH_KEY = (conversationId) => `dispatch:${conversationId}`;
var stoppers = /* @__PURE__ */ new Set();
function isObject4(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function describe(error) {
  return error instanceof Error ? error.message : String(error);
}
function cut(text2, max) {
  return text2.length <= max ? text2 : `${text2.slice(0, max - 1)}\u2026`;
}
function within(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(void 0), ms);
    unref(timer);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(void 0);
      }
    );
  });
}
function toCodegError(error) {
  if (error instanceof CodegError) return error;
  if (error instanceof JiraError) {
    const code = error.status === 404 ? ErrorCode.NotFound : error.status === 400 ? ErrorCode.InvalidParams : error.status === 429 ? ErrorCode.RateLimited : ErrorCode.Unavailable;
    return new CodegError(code, error.message);
  }
  return new CodegError(ErrorCode.InternalError, describe(error));
}
function stringInput(input, key) {
  const value = isObject4(input) ? input[key] : void 0;
  return typeof value === "string" ? value : void 0;
}
function categoryRank(category) {
  return category === "new" ? 0 : category === "done" ? 2 : 1;
}
function boardColumns(statuses, issues) {
  const columns = /* @__PURE__ */ new Map();
  for (const status of statuses) columns.set(status.status, status);
  for (const issue of issues) {
    if (issue.status !== "" && !columns.has(issue.status)) {
      columns.set(issue.status, {
        status: issue.status,
        category: issue.statusCategory
      });
    }
  }
  const order = [...columns.values()];
  return order.map((column, index) => ({ column, index })).sort(
    (a, b) => categoryRank(a.column.category) - categoryRank(b.column.category) || a.index - b.index
  ).map(({ column }) => column);
}
function dispatchText(issue) {
  const lines = [
    `Work on the Jira issue ${issue.key}: ${issue.summary}`,
    issue.url,
    "",
    `Status: ${issue.status}${issue.issueType === null ? "" : ` \xB7 Type: ${issue.issueType}`}`
  ];
  if (issue.description !== "") {
    lines.push("", cut(issue.description, 16e3));
  }
  lines.push(
    "",
    "When you are done, summarize what you changed and what is left to do."
  );
  return lines.join("\n");
}
function issueContext(issue) {
  const lines = [
    `## ${issue.key}: ${issue.summary}`,
    `Status: ${issue.status} \xB7 Assignee: ${issue.assignee ?? "unassigned"}${issue.issueType === null ? "" : ` \xB7 Type: ${issue.issueType}`}`,
    `URL: ${issue.url}`
  ];
  if (issue.description !== "") {
    lines.push("", cut(issue.description, MAX_DESCRIPTION_CHARS));
  }
  return lines.join("\n");
}
function joinWithin(header, sections, maxBytes) {
  let text2 = header;
  for (const section of sections) {
    const next = `${text2}

${section}`;
    if (Buffer.byteLength(next, "utf8") > maxBytes) break;
    text2 = next;
  }
  return text2;
}
function activateJira(codeg) {
  let m = messagesFor(codeg.locale);
  codeg.onDidChangeLocale((locale) => {
    m = messagesFor(locale);
    codeg.panels.post(CURRENT_ISSUE, { spec: currentIssueSpec(m) });
  });
  let config = readConfig(codeg.settings.initial);
  let client = config === void 0 ? void 0 : new JiraClient(config);
  let generation = 0;
  const issueCache = /* @__PURE__ */ new Map();
  const issueLoads = /* @__PURE__ */ new Map();
  const configured = () => {
    if (config === void 0 || client === void 0) {
      throw new CodegError(ErrorCode.Unavailable, m.notConfigured);
    }
    return { config, client };
  };
  const refreshBadge = async () => {
    const current = config;
    const jira = client;
    if (current === void 0 || jira === void 0) {
      codeg.nav.setBadge(BOARD, 0);
      return;
    }
    try {
      const count = await jira.countIssues(assignedToMeJql(current.projectKey));
      if (jira === client) codeg.nav.setBadge(BOARD, count);
    } catch (error) {
      codeg.log.warn("could not count the issues assigned to you", {
        error: describe(error)
      });
    }
  };
  const loadIssue = (jira, key) => {
    const cached = issueCache.get(key);
    if (cached !== void 0 && Date.now() - cached.at < ISSUE_CACHE_MS) {
      return Promise.resolve(cached.issue);
    }
    const pending = issueLoads.get(key);
    if (pending !== void 0) return pending;
    const startedIn = generation;
    const load = jira.getIssue(key).then(
      (issue) => issue,
      (error) => {
        if (error instanceof JiraError && error.status === 404) return null;
        throw error;
      }
    ).then((issue) => {
      if (startedIn === generation) {
        issueCache.set(key, { issue, at: Date.now() });
      }
      return issue;
    }).finally(() => {
      issueLoads.delete(key);
    });
    issueLoads.set(key, load);
    return load;
  };
  codeg.settings.onDidChange(({ values }) => {
    config = readConfig(values);
    client = config === void 0 ? void 0 : new JiraClient(config);
    generation++;
    issueCache.clear();
    issueLoads.clear();
    void refreshBadge();
  });
  codeg.hooks.on("prompt.before", async (input) => {
    const current = config;
    const jira = client;
    if (current === void 0 || jira === void 0) return void 0;
    if (input.origin.kind === "extension" && input.origin.instance === codeg.extension.instance) {
      return void 0;
    }
    const keys = findIssueKeys(input.text, current.projectKey).slice(
      0,
      MAX_KEYS_PER_PROMPT
    );
    if (keys.length === 0) return void 0;
    const found = await within(
      Promise.all(
        keys.map(
          (key) => loadIssue(jira, key).catch((error) => {
            codeg.log.debug(`could not read ${key}`, { error: describe(error) });
            return null;
          })
        )
      ),
      HOOK_BUDGET_MS
    );
    const issues = (found ?? []).filter(
      (issue) => issue !== null
    );
    if (issues.length === 0) return void 0;
    const append = [
      {
        text: issues.map((issue) => `${issue.key}: ${issue.summary}`).join("\n"),
        visible: true
      },
      {
        text: joinWithin(
          `Jira issues mentioned in this prompt (${current.siteUrl}):`,
          issues.map(issueContext),
          MAX_CONTEXT_BYTES
        ),
        visible: false
      }
    ];
    const output = { append };
    return output;
  });
  const lastReply = async (conversationId) => {
    const page = await codeg.conversations.messages({
      id: conversationId,
      limit: 10
    });
    for (let i = page.messages.length - 1; i >= 0; i--) {
      const message = page.messages[i];
      if (message === void 0 || message.role !== "assistant") continue;
      const text2 = message.text.trim();
      if (text2 !== "") return { id: message.id, text: text2 };
    }
    return void 0;
  };
  codeg.events.on("turn.completed", async (event) => {
    const current = config;
    const jira = client;
    if (current === void 0 || jira === void 0) return;
    if (!current.commentOnTurnCompleted) return;
    const conversationId = event.conversationId;
    if (typeof conversationId !== "string" || conversationId === "") return;
    if (event.origin !== "prompt" || event.stopReason !== "end_turn") return;
    try {
      const stored = await codeg.storage.get({
        key: DISPATCH_KEY(conversationId)
      });
      if (!stored.found || !isObject4(stored.value)) return;
      const record = stored.value;
      if (!isIssueKey(record.issue)) return;
      if (record.site !== current.siteUrl) return;
      const reply = await lastReply(conversationId);
      if (reply === void 0 || reply.id === record.lastCommentedMessageId) {
        return;
      }
      const body = cut(
        `Codeg (${event.agent}) finished a turn in the conversation started from this issue:

${reply.text}`,
        MAX_COMMENT_CHARS
      );
      await jira.addComment(record.issue, body);
      const updated = {
        ...record,
        lastCommentedMessageId: reply.id
      };
      await codeg.storage.set({
        key: DISPATCH_KEY(conversationId),
        value: updated
      });
    } catch (error) {
      codeg.log.warn("could not comment the reply back to Jira", {
        conversationId,
        error: describe(error)
      });
    }
  });
  codeg.tools.handle("search-issues", async (input, { signal }) => {
    const { client: jira } = configured();
    const jql = stringInput(input, "jql");
    if (jql === void 0 || jql.trim() === "") {
      throw new CodegError(ErrorCode.InvalidParams, "`jql` is required");
    }
    const requested = isObject4(input) ? input.maxResults : void 0;
    const maxResults = typeof requested === "number" && Number.isInteger(requested) ? Math.min(50, Math.max(1, requested)) : 20;
    try {
      const issues = await jira.searchIssues(jql, maxResults, signal);
      return {
        issues: issues.map((issue) => ({
          key: issue.key,
          summary: issue.summary,
          status: issue.status,
          assignee: issue.assignee
        }))
      };
    } catch (error) {
      throw toCodegError(error);
    }
  });
  codeg.tools.handle("get-issue", async (input, { signal }) => {
    const { client: jira } = configured();
    const key = stringInput(input, "key");
    if (!isIssueKey(key)) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        "`key` must look like PROJ-123"
      );
    }
    try {
      return await jira.getIssue(key, signal);
    } catch (error) {
      throw toCodegError(error);
    }
  });
  codeg.tools.handle("add-comment", async (input, { signal }) => {
    const { client: jira } = configured();
    const key = stringInput(input, "key");
    const body = stringInput(input, "body");
    if (!isIssueKey(key)) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        "`key` must look like PROJ-123"
      );
    }
    if (body === void 0 || body.trim() === "") {
      throw new CodegError(ErrorCode.InvalidParams, "`body` is required");
    }
    try {
      const comment = await jira.addComment(
        key,
        cut(body, MAX_COMMENT_CHARS),
        signal
      );
      return { key, commentId: comment.id, url: jira.browseUrl(key) };
    } catch (error) {
      throw toCodegError(error);
    }
  });
  codeg.panels.handle(BOARD, {
    load: async (_input, { signal }) => {
      const current = config;
      const jira = client;
      if (current === void 0 || jira === void 0) {
        return {
          configured: false,
          projectKey: "",
          columns: [],
          issues: [],
          message: m.notConfigured
        };
      }
      const statuses = jira.projectStatuses(current.projectKey, signal).then(
        (list) => list.map((status) => ({
          status: status.name,
          category: status.category
        }))
      ).catch((error) => {
        codeg.log.debug("could not read the project's statuses", {
          error: describe(error)
        });
        return [];
      });
      try {
        const [issues, columns] = await Promise.all([
          jira.searchIssues(boardJql(current.projectKey), BOARD_LIMIT, signal),
          statuses,
          refreshBadge()
        ]);
        return {
          configured: true,
          projectKey: current.projectKey,
          columns: boardColumns(columns, issues),
          issues
        };
      } catch (error) {
        throw toCodegError(error);
      }
    },
    move: async (input, { signal }) => {
      const { client: jira } = configured();
      const key = stringInput(input, "key");
      const status = stringInput(input, "status");
      if (!isIssueKey(key) || status === void 0 || status === "") {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`key` and `status` are required"
        );
      }
      try {
        const transitions = await jira.transitions(key, signal);
        const wanted = status.toLowerCase();
        const transition = transitions.find(
          (candidate) => candidate.to.name.toLowerCase() === wanted
        );
        if (transition === void 0) {
          throw new CodegError(ErrorCode.Conflict, m.noTransition(key, status));
        }
        await jira.transition(key, transition.id, signal);
      } catch (error) {
        throw toCodegError(error);
      }
      void refreshBadge();
      return { key, status };
    },
    "dispatch-prompt": async (input, { signal }) => {
      const { config: current, client: jira } = configured();
      const key = stringInput(input, "key");
      if (!isIssueKey(key)) {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`key` must look like PROJ-123"
        );
      }
      try {
        const issue = await jira.getIssue(key, signal);
        return {
          key,
          site: current.siteUrl,
          title: cut(`${key} ${issue.summary}`, 120),
          text: dispatchText(issue)
        };
      } catch (error) {
        throw toCodegError(error);
      }
    },
    // The frame created a conversation for an issue: remember it, so that
    // `turn.completed` can comment back.
    dispatched: async (input) => {
      const { config: current } = configured();
      const conversationId = stringInput(input, "conversationId");
      const key = stringInput(input, "key");
      const site = stringInput(input, "site");
      if (conversationId === void 0 || conversationId === "" || !isIssueKey(key) || site === void 0) {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`conversationId`, `key` and `site` are required"
        );
      }
      if (site !== current.siteUrl) {
        throw new CodegError(ErrorCode.Conflict, m.siteChanged);
      }
      const record = {
        issue: key,
        site: current.siteUrl,
        createdAt: Date.now()
      };
      await codeg.storage.set({
        key: DISPATCH_KEY(conversationId),
        value: record
      });
      return { conversationId, key };
    }
  });
  codeg.panels.handle(
    CURRENT_ISSUE,
    "load",
    async (_input, { where, signal }) => {
      const current = config;
      const jira = client;
      if (current === void 0 || jira === void 0) {
        return emptyView("unconfigured", m.noticeTitle, m.notConfigured);
      }
      const folderId = where.folderId;
      if (typeof folderId !== "string" || folderId === "") {
        return emptyView("none", m.noticeTitle, m.noFolder);
      }
      let view;
      try {
        const head = await codeg.git.head({ folderId }, { signal });
        if (!head.isRepo) return emptyView("none", m.noticeTitle, m.notRepo);
        const branch = head.branch;
        if (typeof branch !== "string" || branch === "") {
          return emptyView("none", m.noticeTitle, m.detached);
        }
        const key = findIssueKeys(branch, current.projectKey, true)[0];
        if (key === void 0) {
          return emptyView(
            "none",
            m.noticeTitle,
            m.noKeyInBranch(branch, current.projectKey)
          );
        }
        const issue = await jira.getIssue(key, signal);
        view = {
          ...emptyView("issue"),
          key: issue.key,
          heading: `${issue.key} \xB7 ${issue.summary}`,
          statusName: issue.status,
          assignee: m.assigneeLine(issue.assignee),
          branch: m.branchLine(branch),
          description: cut(issue.description, 2e3),
          url: issue.url,
          draft: m.draft(issue.key, issue.summary)
        };
      } catch (error) {
        return emptyView("error", m.failureTitle, describe(error));
      }
      return view;
    }
  );
  if (m !== messagesFor("en")) {
    codeg.panels.post(CURRENT_ISSUE, { spec: currentIssueSpec(m) });
  }
  void refreshBadge();
  const timer = setInterval(() => void refreshBadge(), REFRESH_MS);
  unref(timer);
  stoppers.add(() => clearInterval(timer));
}
var index_default = defineExtension({
  activate(codeg) {
    activateJira(codeg);
  },
  deactivate() {
    for (const stop of stoppers) stop();
    stoppers.clear();
  }
});
