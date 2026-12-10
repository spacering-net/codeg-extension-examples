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

// sentry/src/index.ts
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
        const item2 = notifyParams;
        initialStatusBar.set(item2.id, item2);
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
        set(id, item2) {
          hostNotify("ui/statusBar", { ...item2, id });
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
function parseBindings(text2) {
  const bindings = [];
  const problems = [];
  text2.split(/\r?\n/).forEach((raw, index) => {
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
function bindingFor(directory, bindings) {
  const dir = normalizePath(directory);
  let best;
  for (const binding of bindings) {
    const inside = dir === binding.path || dir.startsWith(binding.path === "/" ? "/" : `${binding.path}/`);
    if (inside && (best === void 0 || binding.path.length > best.path.length)) {
      best = binding;
    }
  }
  return best;
}
function boundProjects(bindings) {
  return [...new Set(bindings.map((binding) => binding.project))];
}

// sentry/src/messages.ts
var en = {
  newErrors: (count) => `Sentry ${count} new`,
  newErrorsTooltip: (scope) => `Sentry: new errors in the last 24 hours (${scope})`,
  notConfiguredShort: "Sentry \u2014",
  notConfigured: "Set the Sentry organization slug and auth token in the extension's settings.",
  unreachable: (reason) => `Sentry could not be read: ${reason}`,
  panelTitle: "Production errors",
  refresh: "Refresh",
  openInSentry: "Open in Sentry",
  handToAgent: "Hand to agent",
  openConversation: "Open the conversation",
  idleTitle: "Sentry",
  idleMessage: "Refresh to list the unresolved errors of the last 24 hours.",
  emptyTitle: "No errors",
  emptyMessage: "No unresolved errors in the last 24 hours.",
  failureTitle: "Sentry could not be read",
  allProjects: "all projects",
  scope: (projects) => `${projects} \xB7 last 24 hours`,
  detail: (culprit, events, users, lastSeen) => `${culprit === "" ? "" : `${culprit} \xB7 `}${events} events \xB7 ${users} users \xB7 last seen ${lastSeen}`,
  noFolder: "Open a workspace folder first: the agent works in it.",
  sentTitle: "Handed to an agent",
  sent: (shortId) => `${shortId} was sent to a new conversation.`,
  deniedTitle: "The prompt was refused",
  instruction: (project, org) => [
    `This workspace is bound to the Sentry project "${project}" (organization "${org}").`,
    'The "sentry" MCP server is available for it: list-issues lists its recent errors, get-issue reads one issue, get-event reads an event with its stack trace (the latest by default).',
    "Use them when the user asks about production errors or crashes, or when a stack trace would help."
  ].join(" ")
};
var zhCN = {
  newErrors: (count) => `Sentry \u65B0\u589E ${count}`,
  newErrorsTooltip: (scope) => `Sentry\uFF1A\u8FD1 24 \u5C0F\u65F6\u65B0\u589E\u7684\u9519\u8BEF\uFF08${scope}\uFF09`,
  notConfiguredShort: "Sentry \u2014",
  notConfigured: "\u8BF7\u5728\u6269\u5C55\u8BBE\u7F6E\u91CC\u586B\u5199 Sentry \u7EC4\u7EC7 slug \u548C\u8BA4\u8BC1\u4EE4\u724C\u3002",
  unreachable: (reason) => `\u8BFB\u53D6 Sentry \u5931\u8D25\uFF1A${reason}`,
  panelTitle: "\u7EBF\u4E0A\u9519\u8BEF",
  refresh: "\u5237\u65B0",
  openInSentry: "\u5728 Sentry \u4E2D\u6253\u5F00",
  handToAgent: "\u4EA4\u7ED9 agent \u4FEE",
  openConversation: "\u6253\u5F00\u4F1A\u8BDD",
  idleTitle: "Sentry",
  idleMessage: "\u70B9\u300C\u5237\u65B0\u300D\u5217\u51FA\u8FD1 24 \u5C0F\u65F6\u672A\u89E3\u51B3\u7684\u9519\u8BEF\u3002",
  emptyTitle: "\u6CA1\u6709\u9519\u8BEF",
  emptyMessage: "\u8FD1 24 \u5C0F\u65F6\u6CA1\u6709\u672A\u89E3\u51B3\u7684\u9519\u8BEF\u3002",
  failureTitle: "\u8BFB\u53D6 Sentry \u5931\u8D25",
  allProjects: "\u5168\u90E8\u9879\u76EE",
  scope: (projects) => `${projects} \xB7 \u8FD1 24 \u5C0F\u65F6`,
  detail: (culprit, events, users, lastSeen) => `${culprit === "" ? "" : `${culprit} \xB7 `}${events} \u6B21 \xB7 ${users} \u4EBA \xB7 \u6700\u8FD1 ${lastSeen}`,
  noFolder: "\u8BF7\u5148\u6253\u5F00\u4E00\u4E2A\u5DE5\u4F5C\u533A\u76EE\u5F55\uFF1Aagent \u4F1A\u5728\u91CC\u9762\u5DE5\u4F5C\u3002",
  sentTitle: "\u5DF2\u4EA4\u7ED9 agent",
  sent: (shortId) => `\u5DF2\u628A ${shortId} \u53D1\u5230\u4E00\u4E2A\u65B0\u4F1A\u8BDD\u3002`,
  deniedTitle: "\u63D0\u793A\u8BCD\u88AB\u62D2\u7EDD",
  instruction: (project, org) => [
    `This workspace is bound to the Sentry project "${project}" (organization "${org}").`,
    'The "sentry" MCP server is available for it: list-issues lists its recent errors, get-issue reads one issue, get-event reads an event with its stack trace (the latest by default).',
    "Use them when the user asks about production errors or crashes, or when a stack trace would help."
  ].join(" ")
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
function item(field) {
  return { $item: field ?? "" };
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

// sentry/src/panel.ts
function idleView(m) {
  return {
    status: "idle",
    title: m.idleTitle,
    message: m.idleMessage,
    scope: "",
    items: []
  };
}
function idleHandoff() {
  return { status: "idle", conversationId: null, title: "", message: "" };
}
var is = (path, value) => ({ $state: path, eq: value });
function shown(el, visible) {
  return { ...el, visible };
}
function pressed(el, on) {
  return { ...el, on: { press: on } };
}
function errorsSpec(m) {
  return createSpec().add("panel", element("Card", { title: m.panelTitle }, ["body"])).add(
    "body",
    element("Stack", { direction: "vertical", gap: "md" }, [
      "toolbar",
      "notice",
      "failure",
      "list",
      "handoff",
      "handoffFailure"
    ])
  ).add(
    "toolbar",
    element(
      "Stack",
      {
        direction: "horizontal",
        gap: "sm",
        align: "center",
        justify: "between"
      },
      ["scope", "refresh"]
    )
  ).add(
    "scope",
    element("Text", { text: state("/view/scope"), variant: "muted" })
  ).add(
    "refresh",
    pressed(
      element("Button", { label: m.refresh, variant: "secondary" }),
      hostAction(HostAction.request, { name: "load", resultPath: "/view" })
    )
  ).add(
    "notice",
    shown(
      element("Alert", {
        title: state("/view/title"),
        message: state("/view/message"),
        type: "info"
      }),
      {
        $or: [
          is("/view/status", "idle"),
          is("/view/status", "empty"),
          is("/view/status", "unconfigured")
        ]
      }
    )
  ).add(
    "failure",
    shown(
      element("Alert", {
        title: state("/view/title"),
        message: state("/view/message"),
        type: "error"
      }),
      is("/view/status", "error")
    )
  ).add("list", {
    ...element("Stack", { direction: "vertical", gap: "sm" }, ["row"]),
    repeat: { statePath: "/view/items", key: "id" },
    visible: is("/view/status", "ok")
  }).add(
    "row",
    element("Stack", { direction: "vertical", gap: "sm" }, [
      "rowHead",
      "rowDetail",
      "rowActions"
    ])
  ).add(
    "rowHead",
    element(
      "Stack",
      { direction: "horizontal", gap: "sm", align: "center" },
      ["rowId", "rowTitle"]
    )
  ).add(
    "rowId",
    element("Badge", { text: item("shortId"), variant: "outline" })
  ).add("rowTitle", element("Text", { text: item("title") })).add(
    "rowDetail",
    element("Text", { text: item("detail"), variant: "muted" })
  ).add(
    "rowActions",
    element("Stack", { direction: "horizontal", gap: "sm" }, [
      "rowOpen",
      "rowFix"
    ])
  ).add(
    "rowOpen",
    pressed(
      element("Button", { label: m.openInSentry, variant: "secondary" }),
      hostAction(HostAction.openUrl, { url: item("permalink") })
    )
  ).add(
    "rowFix",
    pressed(
      element("Button", { label: m.handToAgent, variant: "primary" }),
      hostAction(HostAction.request, {
        name: "fix",
        input: item("id"),
        resultPath: "/handoff"
      })
    )
  ).add(
    "handoff",
    shown(
      element("Stack", { direction: "vertical", gap: "sm" }, [
        "handoffNote",
        "handoffOpen"
      ]),
      is("/handoff/status", "sent")
    )
  ).add(
    "handoffNote",
    element("Alert", {
      title: state("/handoff/title"),
      message: state("/handoff/message"),
      type: "success"
    })
  ).add(
    "handoffOpen",
    pressed(
      element("Button", { label: m.openConversation, variant: "secondary" }),
      hostAction(HostAction.openConversation, {
        conversationId: state("/handoff/conversationId")
      })
    )
  ).add(
    "handoffFailure",
    shown(
      element("Alert", {
        title: state("/handoff/title"),
        message: state("/handoff/message"),
        type: "error"
      }),
      {
        $or: [
          is("/handoff/status", "denied"),
          is("/handoff/status", "error")
        ]
      }
    )
  ).state({ view: idleView(m), handoff: idleHandoff() }).build("panel");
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
function isObject3(value) {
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
  const raw = isObject3(value) ? value : {};
  const project = isObject3(raw.project) ? raw.project : {};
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
  const raw = isObject3(value) ? value : {};
  const tags = {};
  for (const tag of Array.isArray(raw.tags) ? raw.tags : []) {
    if (isObject3(tag) && typeof tag.key === "string")
      tags[tag.key] = str(tag.value);
  }
  const exceptions = [];
  let message = str(raw.message);
  for (const entry of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!isObject3(entry) || !isObject3(entry.data)) continue;
    if (entry.type === "message" && message === "") {
      message = str(entry.data.formatted) || str(entry.data.message);
    }
    if (entry.type !== "exception") continue;
    for (const exception of Array.isArray(entry.data.values) ? entry.data.values : []) {
      if (!isObject3(exception)) continue;
      const stacktrace = isObject3(exception.stacktrace) ? exception.stacktrace : {};
      const frames = (Array.isArray(stacktrace.frames) ? stacktrace.frames : []).filter(isObject3).slice(-20).map((frame) => {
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
  redact(text2) {
    return this.token.length < 4 ? text2 : text2.split(this.token).join("[redacted]");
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
    const text2 = await response.text();
    let body = void 0;
    if (text2 !== "") {
      try {
        body = JSON.parse(text2);
      } catch {
        body = void 0;
      }
    }
    if (!response.ok) {
      const detail = isObject3(body) && typeof body.detail === "string" ? `: ${this.redact(body.detail).slice(0, 300)}` : "";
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

// sentry/src/index.ts
var MCP_ID = "sentry";
var STATUS_ITEM = "new-errors-24h";
var ERRORS = "errors";
var REFRESH_MS = 5 * 6e4;
var HOOK_BUDGET_MS = 1500;
var FALLBACK_AGENT = "claude_code";
var PANEL_LIMIT = 25;
var stoppers = /* @__PURE__ */ new Set();
function describe(error) {
  return error instanceof Error ? error.message : String(error);
}
function cut(text2, max) {
  return text2.length <= max ? text2 : `${text2.slice(0, max - 1)}\u2026`;
}
function text(values, key) {
  const value = values[key];
  return typeof value === "string" ? value.trim() : "";
}
function unref2(timer) {
  if (typeof timer === "object" && timer !== null && typeof timer.unref === "function") {
    ;
    timer.unref();
  }
}
function within(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(void 0), ms);
    unref2(timer);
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
function ago(iso, locale, now = Date.now()) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return iso;
  const minutes = Math.round((then - now) / 6e4);
  let format;
  try {
    format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return format.format(hours, "hour");
  return format.format(Math.round(hours / 24), "day");
}
function fixPrompt(issue, event) {
  const lines = [
    `Fix the production error Sentry reports as ${issue.shortId}: ${issue.title}`,
    issue.permalink,
    "",
    `Project: ${issue.project} \xB7 Level: ${issue.level} \xB7 Events: ${issue.count} \xB7 Users: ${issue.userCount}`,
    `First seen: ${issue.firstSeen} \xB7 Last seen: ${issue.lastSeen}`
  ];
  if (issue.culprit !== "") lines.push(`Culprit: ${issue.culprit}`);
  if (event !== void 0) {
    lines.push("", `Latest event ${event.eventId} (${event.dateCreated}):`);
    if (event.message !== "") lines.push(event.message);
    for (const exception of event.exceptions) {
      lines.push(`${exception.type}: ${exception.value}`);
      for (const frame of exception.frames) lines.push(`  at ${frame}`);
    }
    const tags = Object.entries(event.tags).map(([key, value]) => `${key}=${value}`).join(", ");
    if (tags !== "") lines.push(`Tags: ${tags}`);
  }
  lines.push(
    "",
    "Find the cause in this repository and fix it. Add a test that reproduces the error if you can, then summarize the cause and the fix."
  );
  return cut(lines.join("\n"), 2e4);
}
function activateSentry(codeg) {
  let m = messagesFor(codeg.locale);
  const readSettings = (values) => {
    const { bindings, problems } = parseBindings(
      text(values, "projectBindings")
    );
    for (const problem of problems) {
      codeg.log.warn(
        `projectBindings, line ${problem.line}: skipped (write \`<folder path> = <project slug>\`)`,
        { line: problem.line, text: problem.text }
      );
    }
    const baseUrl = normalizeBaseUrl(
      text(values, "baseUrl") || "https://sentry.io"
    );
    const org = text(values, "org");
    const token = text(values, "token");
    const config = baseUrl === void 0 || org === "" || token === "" ? void 0 : { baseUrl, org, token };
    return { config, bindings };
  };
  let settings = readSettings(codeg.settings.initial);
  const folderPath = async (folderId) => {
    if (typeof folderId !== "string" || folderId === "") return void 0;
    const folder = await within(
      codeg.folders.get({ id: folderId }),
      HOOK_BUDGET_MS
    );
    return folder?.path;
  };
  codeg.hooks.on("session.open.before", async (input) => {
    const current = settings;
    const off = { mcp: [{ id: MCP_ID, enabled: false }] };
    if (current.config === void 0 || current.bindings.length === 0)
      return off;
    let binding = typeof input.workingDir === "string" && input.workingDir !== "" ? bindingFor(input.workingDir, current.bindings) : void 0;
    if (binding === void 0) {
      const path = await folderPath(input.folderId);
      if (path !== void 0) binding = bindingFor(path, current.bindings);
    }
    if (binding === void 0) return off;
    const on = {
      mcp: [
        { id: MCP_ID, enabled: true, env: { SENTRY_PROJECT: binding.project } }
      ],
      instructions: [m.instruction(binding.project, current.config.org)]
    };
    return on;
  });
  const refreshStatus = async () => {
    const current = settings;
    const config = current.config;
    if (config === void 0) {
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.notConfiguredShort,
        icon: "bug",
        tone: "neutral",
        tooltip: m.notConfigured
      });
      return;
    }
    const projects = boundProjects(current.bindings);
    const scope = projects.length === 0 ? m.allProjects : projects.join(", ");
    try {
      const { issues, hits } = await new SentryClient(config).listIssues({
        projects,
        query: "is:unresolved firstSeen:-24h",
        statsPeriod: "24h",
        sort: "new",
        limit: 100
      });
      if (current !== settings) return;
      const count = hits ?? issues.length;
      const shown2 = hits === void 0 && issues.length >= 100 ? "100+" : String(count);
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.newErrors(shown2),
        icon: "bug",
        tone: count > 0 ? "warning" : "neutral",
        tooltip: m.newErrorsTooltip(scope)
      });
    } catch (error) {
      codeg.log.warn("could not count the new errors", {
        error: describe(error)
      });
      if (current !== settings) return;
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.notConfiguredShort,
        icon: "bug",
        tone: "neutral",
        tooltip: m.unreachable(describe(error))
      });
    }
  };
  codeg.onDidChangeLocale((locale) => {
    m = messagesFor(locale);
    codeg.panels.post(ERRORS, { spec: errorsSpec(m) });
    void refreshStatus();
  });
  const itemOf = (issue) => ({
    id: issue.id,
    shortId: issue.shortId,
    title: issue.title,
    detail: m.detail(
      issue.culprit,
      issue.count,
      issue.userCount,
      ago(issue.lastSeen, codeg.locale)
    ),
    permalink: issue.permalink,
    level: issue.level
  });
  const loadView = async (folderId, signal) => {
    const current = settings;
    const config = current.config;
    if (config === void 0) {
      return {
        status: "unconfigured",
        title: m.idleTitle,
        message: m.notConfigured,
        scope: "",
        items: []
      };
    }
    let projects = boundProjects(current.bindings);
    const path = await folderPath(folderId);
    const binding = path === void 0 ? void 0 : bindingFor(path, current.bindings);
    if (binding !== void 0) projects = [binding.project];
    const scope = m.scope(
      projects.length === 0 ? m.allProjects : projects.join(", ")
    );
    try {
      const { issues } = await new SentryClient(config).listIssues(
        {
          projects,
          query: "is:unresolved",
          statsPeriod: "24h",
          sort: "date",
          limit: PANEL_LIMIT
        },
        signal
      );
      if (issues.length === 0) {
        return {
          status: "empty",
          title: m.emptyTitle,
          message: m.emptyMessage,
          scope,
          items: []
        };
      }
      return {
        status: "ok",
        title: "",
        message: "",
        scope,
        items: issues.map(itemOf)
      };
    } catch (error) {
      return {
        status: "error",
        title: m.failureTitle,
        message: describe(error),
        scope,
        items: []
      };
    }
  };
  const handoffError = (message) => ({
    status: "error",
    conversationId: null,
    title: m.failureTitle,
    message
  });
  codeg.panels.handle(ERRORS, {
    load: (_input, { where, signal }) => loadView(where.folderId, signal),
    fix: async (input, { where, signal }) => {
      const issueId = typeof input === "string" ? input : input !== null && typeof input === "object" && typeof input.issueId === "string" ? input.issueId : void 0;
      if (issueId === void 0 || issueId === "") {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "the issue id is required"
        );
      }
      const config = settings.config;
      if (config === void 0) return handoffError(m.notConfigured);
      const folderId = where.folderId;
      if (typeof folderId !== "string" || folderId === "") {
        return handoffError(m.noFolder);
      }
      try {
        const client = new SentryClient(config);
        const [issue, event] = await Promise.all([
          client.getIssue(issueId, signal),
          client.getEvent(issueId, "latest", signal).catch((error) => {
            codeg.log.debug("could not read the latest event", {
              error: describe(error)
            });
            return void 0;
          })
        ]);
        const folder = await codeg.folders.get({ id: folderId }, { signal });
        const created = await codeg.conversations.create({
          folderId,
          agent: folder.defaultAgent ?? FALLBACK_AGENT,
          title: cut(`Fix ${issue.shortId}: ${issue.title}`, 120)
        });
        const sent = await codeg.conversations.sendPrompt({
          id: created.id,
          text: fixPrompt(issue, event)
        });
        if (sent.kind === "denied") {
          return {
            status: "denied",
            conversationId: created.id,
            title: m.deniedTitle,
            message: sent.reason
          };
        }
        return {
          status: "sent",
          conversationId: created.id,
          title: m.sentTitle,
          message: m.sent(issue.shortId)
        };
      } catch (error) {
        return handoffError(describe(error));
      }
    }
  });
  codeg.settings.onDidChange(({ values }) => {
    settings = readSettings(values);
    void refreshStatus();
  });
  if (m !== messagesFor("en")) {
    codeg.panels.post(ERRORS, { spec: errorsSpec(m) });
  }
  void refreshStatus();
  if (settings.config !== void 0) {
    void loadView(void 0).then((view) => {
      if (view.status !== "error") {
        codeg.panels.post(ERRORS, { state: { "/view": view } });
      }
    });
  }
  const timer = setInterval(() => void refreshStatus(), REFRESH_MS);
  unref2(timer);
  stoppers.add(() => clearInterval(timer));
}
var index_default = defineExtension({
  activate(codeg) {
    activateSentry(codeg);
  },
  deactivate() {
    for (const stop of stoppers) stop();
    stoppers.clear();
  }
});
