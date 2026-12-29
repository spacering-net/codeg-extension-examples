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

// command-guard/src/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => index_default,
  localDate: () => localDate,
  rejectDecision: () => rejectDecision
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
function utf8Length(text) {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 128)
      bytes += 1;
    else if (unit < 2048)
      bytes += 2;
    else if (unit >= 55296 && unit <= 56319 && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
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
  let text;
  try {
    text = JSON.stringify(message);
  } catch (error) {
    throw new CodegError(ErrorCode.InternalError, `a protocol message could not be serialized: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (text === void 0) {
    throw new CodegError(ErrorCode.InternalError, "a protocol message could not be serialized");
  }
  if (text.length * 3 > maxBytes) {
    const size = utf8Length(text);
    if (size > maxBytes) {
      throw new CodegError(ErrorCode.InvalidRequest, `a protocol message of ${size} bytes exceeds the ${maxBytes}-byte limit`, { size, limit: maxBytes });
    }
  }
  return text;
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
    const text = this.decoder.decode(line);
    return text.trim() === "" ? void 0 : text;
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
var METHOD_SPECS = new Map(HOST_METHODS.map((spec) => [spec.name, spec]));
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
  const refusal = (spec) => {
    if (params?.mode === "migrate" && !spec.allowedInMigration) {
      return new CodegError(ErrorCode.InvalidState, `\`${spec.name}\` cannot be called while the extension migrates its settings`);
    }
    if (!spec.surfaces.includes("process")) {
      return new CodegError(ErrorCode.MethodNotFound, `\`${spec.name}\` cannot be called from the extension's process`);
    }
    if (!spec.allowedInHook && inHookScope()) {
      return new CodegError(ErrorCode.InvalidState, `\`${spec.name}\` cannot be called while handling a hook; return the hook result first, then call it`);
    }
    return void 0;
  };
  const hostCall = (method, callParams, callOptions) => {
    const spec = METHOD_SPECS.get(method);
    if (spec === void 0 || spec.kind !== "request") {
      return Promise.reject(new CodegError(ErrorCode.MethodNotFound, `\`${method}\` is not a host API request`));
    }
    const refused = refusal(spec);
    if (refused !== void 0)
      return Promise.reject(refused);
    switch (phase) {
      case "new":
      case "activating":
      case "answered":
        return waitForHandshake(method, callOptions).then((deadline) => {
          if (deadline === void 0) {
            return connection.request(method, callParams ?? {}, callOptions);
          }
          const left = deadline - Date.now();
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
    const deadline = timeoutMs === void 0 ? void 0 : Date.now() + timeoutMs;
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
          if (deadline !== void 0 && deadline - Date.now() <= 0) {
            reject(queuedTimeoutError(method, timeoutMs));
            return;
          }
          resolve(deadline);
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
    const spec = METHOD_SPECS.get(method);
    if (spec === void 0 || spec.kind !== "notification") {
      throw new CodegError(ErrorCode.MethodNotFound, `\`${method}\` is not a host API notification`);
    }
    const refused = refusal(spec);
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
    for (const spec of HOST_METHODS) {
      const name = spec.name;
      const slash = name.indexOf("/");
      if (slash < 0)
        continue;
      const namespace = name.slice(0, slash);
      const member = name.slice(slash + 1);
      const table = namespaces[namespace] ?? {};
      namespaces[namespace] = table;
      table[member] = spec.kind === "request" ? (callParams, callOptions) => hostCall(name, callParams, callOptions) : (notifyParams) => hostNotify(name, notifyParams ?? {});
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
        const spec = METHOD_SPECS.get(method);
        if (spec === void 0 || !spec.surfaces.includes("process")) {
          return false;
        }
        return init.api.major === API_VERSION.major && spec.since <= init.api.minor;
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

// command-guard/src/rules.ts
var RULE_LINE = /^(deny|ask)\s+(\S.*)$/i;
function parseRules(text) {
  const rules = [];
  const problems = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed.startsWith("#")) return;
    const parsed = RULE_LINE.exec(trimmed);
    if (parsed === null) {
      problems.push({
        line,
        text: trimmed,
        reason: "a rule starts with `deny` or `ask`, then a pattern"
      });
      return;
    }
    const action = (parsed[1] ?? "").toLowerCase();
    const source = (parsed[2] ?? "").trim();
    try {
      rules.push({ action, pattern: new RegExp(source), source: trimmed, line });
    } catch (error) {
      problems.push({
        line,
        text: trimmed,
        reason: `the pattern is not a valid regular expression: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  });
  return { rules, problems };
}
function matchCommands(rules, commands) {
  for (const action of ["deny", "ask"]) {
    for (const rule of rules) {
      if (rule.action !== action) continue;
      for (const command of commands) {
        if (rule.pattern.test(command)) return { rule, command };
      }
    }
  }
  return void 0;
}
var COMMAND_KEYS = /* @__PURE__ */ new Set([
  "command",
  "cmd",
  "commandLine",
  "command_line",
  "script",
  "shellCommand",
  "shell_command"
]);
var NON_COMMAND_KINDS = /* @__PURE__ */ new Set([
  "read",
  "edit",
  "delete",
  "move",
  "search",
  "think",
  "fetch"
]);
var SHELLS = /* @__PURE__ */ new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "ksh",
  "fish",
  "pwsh",
  "powershell",
  "cmd"
]);
function isStringArray2(value) {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}
function baseName(path) {
  const name = path.split(/[\\/]/).pop() ?? path;
  return name.replace(/\.exe$/i, "").toLowerCase();
}
function commandsOfArgv(argv) {
  if (argv.length === 0) return [];
  const commands = [argv.join(" ")];
  const shell = argv[0];
  if (shell !== void 0 && SHELLS.has(baseName(shell))) {
    for (const argument of argv.slice(1)) commands.push(argument);
  }
  return commands;
}
function texts(value, out) {
  const stack = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current === "string") {
      out.push(current);
      continue;
    }
    if (isStringArray2(current)) {
      for (const command of commandsOfArgv(current)) out.push(command);
      continue;
    }
    if (current === null || typeof current !== "object") continue;
    for (const entry of Array.isArray(current) ? current : Object.values(current)) {
      stack.push(entry);
    }
  }
}
function collect(value, out) {
  const stack = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const entry of current) stack.push(entry);
      continue;
    }
    const record = current;
    for (const [key, entry] of Object.entries(record)) {
      if (COMMAND_KEYS.has(key)) {
        if (typeof entry === "string") {
          out.push(entry);
          const args = record.args;
          if (isStringArray2(args) && args.length > 0) {
            for (const command of commandsOfArgv([entry, ...args])) {
              out.push(command);
            }
          }
          continue;
        }
        if (isStringArray2(entry)) {
          for (const command of commandsOfArgv(entry)) out.push(command);
          continue;
        }
      }
      stack.push(entry);
    }
  }
}
function commandsOfToolCall(toolCall) {
  const commands = [];
  const raw = toolCall.rawInput;
  if (typeof raw === "string") commands.push(raw);
  else if (isStringArray2(raw)) {
    for (const command of commandsOfArgv(raw)) commands.push(command);
  } else collect(raw, commands);
  const kind = toolCall.kind ?? "";
  if (!NON_COMMAND_KINDS.has(kind)) {
    texts(raw, commands);
    const title = toolCall.title ?? "";
    if (title !== "") {
      commands.push(title);
      const unquoted = title.replace(/^`+|`+$/g, "");
      if (unquoted !== title) commands.push(unquoted);
    }
  }
  return [...new Set(commands)];
}
function commandsOfTerminal(command, args) {
  return [...new Set(commandsOfArgv([command, ...args ?? []]))];
}

// command-guard/src/index.ts
var STATUS_ITEM = "blocked-today";
var COUNT_KEY = "blocked-today";
var DAY_CHECK_MS = 6e4;
var STORE_BUDGET_MS = 500;
var stoppers = /* @__PURE__ */ new Set();
var EN = {
  blockedToday: (count) => `${count} blocked today`,
  tooltip: "Command guard: commands blocked today",
  lastBlocked: (command) => `Last blocked: ${command}`,
  denied: (rule) => `Command guard: the command matches the rule "${rule}".`,
  asked: (rule) => `Command guard: the command matches the rule "${rule}"; please decide.`,
  askedUnmatched: "Command guard asks about every request no rule matches.",
  cannotReject: (rule) => `Command guard: the command matches the rule "${rule}", but the agent offers no way to reject it, so it cannot be allowed automatically; please decide.`,
  terminalDenied: (rule) => `Command guard refused to run this command: it matches the rule "${rule}".`,
  toastTitle: "Command blocked"
};
var ZH_CN = {
  blockedToday: (count) => `\u4ECA\u65E5\u62E6\u622A ${count}`,
  tooltip: "\u5371\u9669\u547D\u4EE4\u62E6\u622A\uFF1A\u4ECA\u5929\u62E6\u622A\u7684\u547D\u4EE4\u6570",
  lastBlocked: (command) => `\u6700\u8FD1\u62E6\u622A\uFF1A${command}`,
  denied: (rule) => `\u5371\u9669\u547D\u4EE4\u62E6\u622A\uFF1A\u547D\u4EE4\u547D\u4E2D\u89C4\u5219\u300C${rule}\u300D\u3002`,
  asked: (rule) => `\u5371\u9669\u547D\u4EE4\u62E6\u622A\uFF1A\u547D\u4EE4\u547D\u4E2D\u89C4\u5219\u300C${rule}\u300D\uFF0C\u8BF7\u4F60\u51B3\u5B9A\u3002`,
  askedUnmatched: "\u5371\u9669\u547D\u4EE4\u62E6\u622A\uFF1A\u6CA1\u6709\u89C4\u5219\u547D\u4E2D\u7684\u8BF7\u6C42\u4E00\u5F8B\u4EA4\u7ED9\u4F60\u51B3\u5B9A\u3002",
  cannotReject: (rule) => `\u5371\u9669\u547D\u4EE4\u62E6\u622A\uFF1A\u547D\u4EE4\u547D\u4E2D\u89C4\u5219\u300C${rule}\u300D\uFF0C\u4F46 agent \u6CA1\u6709\u63D0\u4F9B\u62D2\u7EDD\u9009\u9879\uFF0C\u8BF7\u4F60\u51B3\u5B9A\u3002`,
  terminalDenied: (rule) => `\u5371\u9669\u547D\u4EE4\u62E6\u622A\u62D2\u7EDD\u6267\u884C\u8FD9\u6761\u547D\u4EE4\uFF1A\u547D\u4E2D\u89C4\u5219\u300C${rule}\u300D\u3002`,
  toastTitle: "\u5DF2\u62E6\u622A\u547D\u4EE4"
};
function textsFor(locale) {
  return locale === "zh-CN" ? ZH_CN : EN;
}
function localDate(now = /* @__PURE__ */ new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
function describe(error) {
  return error instanceof Error ? error.message : String(error);
}
function cut(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 1)}\u2026`;
}
function unref(timer) {
  if (typeof timer === "object" && timer !== null && typeof timer.unref === "function") {
    ;
    timer.unref();
  }
}
function within(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    unref(timer);
    promise.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      () => {
        clearTimeout(timer);
        resolve();
      }
    );
  });
}
function rejectDecision(options) {
  const count = (kind) => options.filter((option) => option.kind === kind).length;
  if (count("reject_once") === 1) return "reject_once";
  if (count("reject_always") === 1) return "reject_always";
  return void 0;
}
function isBlockCount(value) {
  if (value === null || typeof value !== "object") return false;
  const record = value;
  return typeof record.date === "string" && typeof record.count === "number" && Number.isInteger(record.count) && record.count >= 0;
}
function activateGuard(codeg) {
  let t = textsFor(codeg.locale);
  const readSettings = (values) => {
    const text = typeof values.rules === "string" ? values.rules : "";
    const { rules, problems } = parseRules(text);
    for (const problem of problems) {
      codeg.log.warn(
        `rules, line ${problem.line}: skipped (${problem.reason})`,
        { line: problem.line, text: problem.text }
      );
    }
    return {
      rules,
      unmatchedPermission: values.unmatchedPermission === "ask" ? "ask" : "pass",
      // Defaults as in the manifest.
      guardTerminals: values.guardTerminals !== false,
      notifyOnBlock: values.notifyOnBlock === true
    };
  };
  let settings = readSettings(codeg.settings.initial);
  codeg.settings.onDidChange(({ values }) => {
    settings = readSettings(values);
  });
  let counter = { date: localDate(), count: 0 };
  const show = () => {
    codeg.statusBar.set(STATUS_ITEM, {
      text: t.blockedToday(counter.count),
      icon: "shield-alert",
      tone: counter.count > 0 ? "warning" : "neutral",
      tooltip: counter.count > 0 && counter.last !== void 0 ? `${t.tooltip}
${t.lastBlocked(counter.last)}` : t.tooltip
    });
  };
  codeg.onDidChangeLocale((locale) => {
    t = textsFor(locale);
    show();
  });
  const rollOver = () => {
    const today = localDate();
    if (counter.date === today) return false;
    counter = { date: today, count: 0 };
    return true;
  };
  let saving = Promise.resolve();
  const save = () => {
    const value = { ...counter };
    saving = saving.then(() => codeg.storage.set({ key: COUNT_KEY, value })).then(
      () => void 0,
      (error) => {
        codeg.log.warn("could not store today's count", {
          error: describe(error)
        });
      }
    );
    return saving;
  };
  const loaded = codeg.storage.get({ key: COUNT_KEY }).then(
    (stored) => {
      if (stored.found && isBlockCount(stored.value)) {
        if (stored.value.date === counter.date) {
          counter = {
            ...stored.value,
            count: stored.value.count + counter.count,
            last: counter.last ?? stored.value.last
          };
        }
      }
    },
    (error) => {
      codeg.log.warn("could not read today's count", {
        error: describe(error)
      });
    }
  ).then(() => {
    rollOver();
    show();
  });
  const dayCheck = setInterval(() => {
    if (rollOver()) {
      show();
      void save();
    }
  }, DAY_CHECK_MS);
  unref(dayCheck);
  stoppers.add(() => clearInterval(dayCheck));
  const recordBlock = async (match) => {
    await within(loaded, STORE_BUDGET_MS);
    rollOver();
    counter = {
      ...counter,
      count: counter.count + 1,
      last: cut(match.command.replace(/\s+/g, " "), 200)
    };
    show();
    await within(save(), STORE_BUDGET_MS);
    if (settings.notifyOnBlock) {
      void codeg.notify.toast({
        title: t.toastTitle,
        message: cut(`${match.rule.source}
${match.command}`, 4e3),
        tone: "warning"
      }).catch((error) => {
        codeg.log.warn("could not show the toast", { error: describe(error) });
      });
    }
    codeg.log.info(`blocked a command (rule on line ${match.rule.line})`, {
      rule: match.rule.source
    });
  };
  codeg.hooks.on("permission.request", async (input) => {
    const current = settings;
    const match = matchCommands(
      current.rules,
      commandsOfToolCall(input.toolCall)
    );
    if (match === void 0) {
      if (current.unmatchedPermission === "ask") {
        const output2 = {
          decision: "ask",
          reason: t.askedUnmatched
        };
        return output2;
      }
      return void 0;
    }
    if (match.rule.action === "ask") {
      const output2 = {
        decision: "ask",
        reason: t.asked(match.rule.source)
      };
      return output2;
    }
    const decision = rejectDecision(input.options);
    if (decision === void 0) {
      codeg.log.warn(
        "a deny rule matched, but the request has no reject option",
        {
          rule: match.rule.source
        }
      );
      throw new CodegError(
        ErrorCode.Conflict,
        t.cannotReject(match.rule.source)
      );
    }
    await recordBlock(match);
    const output = {
      decision,
      reason: t.denied(match.rule.source)
    };
    return output;
  });
  codeg.hooks.on("hostTool.before", async (input) => {
    const current = settings;
    if (!current.guardTerminals || input.tool.kind !== "terminal")
      return void 0;
    const match = matchCommands(
      current.rules,
      commandsOfTerminal(input.tool.command, input.tool.args)
    );
    if (match === void 0) return void 0;
    await recordBlock(match);
    return { deny: { reason: t.terminalDenied(match.rule.source) } };
  });
}
var index_default = defineExtension({
  activate(codeg) {
    activateGuard(codeg);
  },
  deactivate() {
    for (const stop of stoppers) stop();
    stoppers.clear();
  }
});
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  localDate,
  rejectDecision
});
