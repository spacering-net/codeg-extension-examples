// A small Sentry REST API client over Node's global fetch, shared by the
// extension's process and its MCP server.
// Authentication: `Authorization: Bearer <auth token>`.

/** How long one Sentry request may take before it is given up. */
const REQUEST_TIMEOUT_MS = 15_000

export interface SentryConfig {
  /** `https://sentry.io`, a region (`https://de.sentry.io`) or a self-hosted URL. */
  baseUrl: string
  /** The organization slug. */
  org: string
  /** The auth token (a secret setting: never logged, never stored). */
  token: string
}

/** One issue (a group of events), as the panel, status bar and tools use it. */
export interface SentryIssue {
  id: string
  shortId: string
  title: string
  culprit: string
  level: string
  status: string
  /** Events in the issue (Sentry sends it as a string). */
  count: number
  userCount: number
  firstSeen: string
  lastSeen: string
  permalink: string
  /** The project's slug. */
  project: string
}

/** One event, summarized for an agent. */
export interface SentryEventSummary {
  eventId: string
  title: string
  message: string
  dateCreated: string
  platform: string
  tags: Record<string, string>
  exceptions: {
    type: string
    value: string
    /** Innermost last: `file:line in function`. */
    frames: string[]
  }[]
}

export interface ListIssuesOptions {
  /** Project slugs; none = every project the token can see. */
  projects?: readonly string[]
  /** Sentry search, e.g. `is:unresolved firstSeen:-24h`. */
  query?: string
  /** E.g. `24h`, `14d`. */
  statsPeriod?: string
  /** `date` (last seen), `new` (first seen), `freq`, `user`… */
  sort?: string
  /** 1 to 100. */
  limit?: number
}

/** A failed Sentry request: the HTTP status (0 when Sentry was not reached). */
export class SentryError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "SentryError"
    this.status = status
  }
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function str(value: unknown): string {
  return typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : ""
}

function num(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function unref(timer: unknown): void {
  if (
    typeof timer === "object" &&
    timer !== null &&
    typeof (timer as { unref?: unknown }).unref === "function"
  ) {
    ;(timer as { unref: () => void }).unref()
  }
}

function deadline(ms: number, signal?: AbortSignal): AbortSignal {
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new SentryError(0, "Sentry did not answer in time")),
    ms
  )
  unref(timer)
  if (signal !== undefined) {
    if (signal.aborted) controller.abort(signal.reason)
    else {
      signal.addEventListener("abort", () => controller.abort(signal.reason), {
        once: true,
      })
    }
  }
  controller.signal.addEventListener("abort", () => clearTimeout(timer), {
    once: true,
  })
  return controller.signal
}

/** `https://sentry.io/` → `https://sentry.io`; `undefined` unless http(s). */
export function normalizeBaseUrl(value: string): string | undefined {
  const trimmed = value.trim().replace(/\/+$/, "")
  return /^https?:\/\/[^/\s]+/i.test(trimmed) ? trimmed : undefined
}

export function issueOf(value: unknown): SentryIssue {
  const raw = isObject(value) ? value : {}
  const project = isObject(raw.project) ? raw.project : {}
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
    project: str(project.slug),
  }
}

/** The parts of an event an agent needs to start fixing it. */
export function summarizeEvent(value: unknown): SentryEventSummary {
  const raw = isObject(value) ? value : {}
  const tags: Record<string, string> = {}
  for (const tag of Array.isArray(raw.tags) ? raw.tags : []) {
    if (isObject(tag) && typeof tag.key === "string")
      tags[tag.key] = str(tag.value)
  }
  const exceptions: SentryEventSummary["exceptions"] = []
  let message = str(raw.message)
  for (const entry of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!isObject(entry) || !isObject(entry.data)) continue
    if (entry.type === "message" && message === "") {
      message = str(entry.data.formatted) || str(entry.data.message)
    }
    if (entry.type !== "exception") continue
    for (const exception of Array.isArray(entry.data.values)
      ? entry.data.values
      : []) {
      if (!isObject(exception)) continue
      const stacktrace = isObject(exception.stacktrace)
        ? exception.stacktrace
        : {}
      const frames = (Array.isArray(stacktrace.frames) ? stacktrace.frames : [])
        .filter(isObject)
        .slice(-20)
        .map((frame) => {
          const file =
            str(frame.filename) || str(frame.absPath) || str(frame.module)
          const line =
            frame.lineNo === undefined || frame.lineNo === null
              ? ""
              : `:${str(frame.lineNo)}`
          const fn = str(frame.function)
          return `${file}${line}${fn === "" ? "" : ` in ${fn}`}${frame.inApp === true ? "" : " (library)"}`
        })
      exceptions.push({
        type: str(exception.type),
        value: str(exception.value),
        frames,
      })
    }
  }
  return {
    eventId: str(raw.eventID) || str(raw.id),
    title: str(raw.title),
    message,
    dateCreated: str(raw.dateCreated),
    platform: str(raw.platform),
    tags,
    exceptions,
  }
}

export class SentryClient {
  private readonly baseUrl: string
  private readonly org: string
  private readonly token: string

  constructor(config: SentryConfig) {
    this.baseUrl = config.baseUrl
    this.org = config.org
    this.token = config.token
  }

  /** `text` with the token blanked out (servers may echo it). */
  private redact(text: string): string {
    return this.token.length < 4
      ? text
      : text.split(this.token).join("[redacted]")
  }

  private orgPath(rest: string): string {
    return `/api/0/organizations/${encodeURIComponent(this.org)}/${rest}`
  }

  private async request(
    path: string,
    signal?: AbortSignal
  ): Promise<{ body: unknown; headers: Headers }> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json",
        },
        signal: deadline(REQUEST_TIMEOUT_MS, signal),
      })
    } catch (error) {
      if (error instanceof SentryError) throw error
      // Never put the request (it carries the token) in the message.
      // Only the error's name: a fetch error's message may quote the
      // request's headers, which carry the token.
      const kind = error instanceof Error ? error.name : "Error"
      throw new SentryError(
        0,
        `could not reach Sentry at ${this.baseUrl} (${kind})`
      )
    }
    const text = await response.text()
    let body: unknown = undefined
    if (text !== "") {
      try {
        body = JSON.parse(text) as unknown
      } catch {
        body = undefined
      }
    }
    if (!response.ok) {
      const detail =
        isObject(body) && typeof body.detail === "string"
          ? `: ${this.redact(body.detail).slice(0, 300)}`
          : ""
      throw new SentryError(
        response.status,
        `Sentry answered ${response.status}${detail}`
      )
    }
    return { body, headers: response.headers }
  }

  /**
   * `GET /api/0/organizations/{org}/issues/`. `hits` is Sentry's total
   * (`X-Hits`), when it sends one.
   */
  async listIssues(
    options: ListIssuesOptions,
    signal?: AbortSignal
  ): Promise<{ issues: SentryIssue[]; hits: number | undefined }> {
    const params = new URLSearchParams()
    for (const project of options.projects ?? [])
      params.append("project", project)
    params.set("query", options.query ?? "is:unresolved")
    if (options.statsPeriod !== undefined)
      params.set("statsPeriod", options.statsPeriod)
    if (options.sort !== undefined) params.set("sort", options.sort)
    params.set("limit", String(Math.min(100, Math.max(1, options.limit ?? 25))))
    const { body, headers } = await this.request(
      this.orgPath(`issues/?${params.toString()}`),
      signal
    )
    const issues = (Array.isArray(body) ? body : []).map(issueOf)
    const hits = Number(headers.get("X-Hits"))
    return {
      issues,
      hits: headers.has("X-Hits") && Number.isFinite(hits) ? hits : undefined,
    }
  }

  /** `GET /api/0/organizations/{org}/issues/{id}/`. */
  async getIssue(id: string, signal?: AbortSignal): Promise<SentryIssue> {
    const { body } = await this.request(
      this.orgPath(`issues/${encodeURIComponent(id)}/`),
      signal
    )
    return issueOf(body)
  }

  /**
   * `GET /api/0/organizations/{org}/issues/{id}/events/{eventId}/`; `eventId`
   * may be `latest`, `oldest` or `recommended`.
   */
  async getEvent(
    issueId: string,
    eventId = "latest",
    signal?: AbortSignal
  ): Promise<SentryEventSummary> {
    const { body } = await this.request(
      this.orgPath(
        `issues/${encodeURIComponent(issueId)}/events/${encodeURIComponent(eventId)}/`
      ),
      signal
    )
    return summarizeEvent(body)
  }
}
