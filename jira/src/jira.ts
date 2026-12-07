// A small Jira Cloud REST API v3 client over Node's global fetch.
// Authentication: `Authorization: Basic base64(email:apiToken)`.

import { adfToText, textToAdf } from "./adf.js"
import type { JiraConfig } from "./config.js"

/** How long one Jira request may take before it is given up. */
const REQUEST_TIMEOUT_MS = 15_000

/** One issue, as the board and the tools show it. */
export interface IssueSummary {
  key: string
  summary: string
  /** The status name, e.g. `In Progress`. */
  status: string
  /** The status category key: `new`, `indeterminate` or `done`. */
  statusCategory: string
  /** The assignee's display name. */
  assignee: string | null
  issueType: string | null
  /** The issue's page in Jira. */
  url: string
}

/** One comment of an issue, as text. */
export interface IssueComment {
  author: string
  created: string
  body: string
}

/** One issue with its description and recent comments. */
export interface IssueDetail extends IssueSummary {
  description: string
  comments: IssueComment[]
}

/** A workflow transition offered for an issue. */
export interface IssueTransition {
  id: string
  name: string
  /** The status it leads to. */
  to: { id: string; name: string }
}

/** A status of the project, with its category key. */
export interface ProjectStatus {
  name: string
  category: string
}

/** A failed Jira request: the HTTP status (0 when Jira was not reached). */
export class JiraError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "JiraError"
    this.status = status
  }
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function str(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function field(fields: Json, name: string): Json {
  const value = fields[name]
  return isObject(value) ? value : {}
}

/** Jira's error body (`errorMessages`, `errors`) as one line. */
function describeErrorBody(body: unknown): string {
  if (!isObject(body)) return ""
  const parts: string[] = []
  if (Array.isArray(body.errorMessages)) {
    for (const message of body.errorMessages) {
      if (typeof message === "string") parts.push(message)
    }
  }
  if (isObject(body.errors)) {
    for (const [key, message] of Object.entries(body.errors)) {
      if (typeof message === "string") parts.push(`${key}: ${message}`)
    }
  }
  return parts.join("; ")
}

/** Lets the process exit while the timer runs (Node's `unref`). */
export function unref(timer: unknown): void {
  if (
    typeof timer === "object" &&
    timer !== null &&
    typeof (timer as { unref?: unknown }).unref === "function"
  ) {
    ;(timer as { unref: () => void }).unref()
  }
}

/** Gives up when either signal aborts, or after `ms`. */
function deadline(ms: number, signal?: AbortSignal): AbortSignal {
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new JiraError(0, "Jira did not answer in time")),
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

export class JiraClient {
  private readonly siteUrl: string
  private readonly authorization: string
  /** What must never appear in an error message. */
  private readonly secrets: string[]

  constructor(config: Pick<JiraConfig, "siteUrl" | "email" | "apiToken">) {
    this.siteUrl = config.siteUrl
    this.authorization = `Basic ${Buffer.from(
      `${config.email}:${config.apiToken}`,
      "utf8"
    ).toString("base64")}`
    this.secrets = [
      config.apiToken,
      this.authorization,
      this.authorization.slice("Basic ".length),
    ].filter((secret) => secret.length >= 4)
  }

  /** `text` with the credentials blanked out (servers may echo them). */
  private redact(text: string): string {
    let redacted = text
    for (const secret of this.secrets) {
      redacted = redacted.split(secret).join("[redacted]")
    }
    return redacted
  }

  /** The issue's page in Jira. */
  browseUrl(key: string): string {
    return `${this.siteUrl}/browse/${encodeURIComponent(key)}`
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    signal?: AbortSignal
  ): Promise<unknown> {
    let response: Response
    try {
      response = await fetch(`${this.siteUrl}${path}`, {
        method,
        headers: {
          Authorization: this.authorization,
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: deadline(REQUEST_TIMEOUT_MS, signal),
      })
    } catch (error) {
      if (error instanceof JiraError) throw error
      // Never put the request (it carries the credentials) in the message.
      // Only the error's name: a fetch error's message may quote the
      // request's headers, which carry the credentials.
      const kind = error instanceof Error ? error.name : "Error"
      throw new JiraError(
        0,
        `could not reach Jira at ${this.siteUrl} (${kind})`
      )
    }
    const text = await response.text()
    let parsed: unknown = undefined
    if (text !== "") {
      try {
        parsed = JSON.parse(text) as unknown
      } catch {
        parsed = undefined
      }
    }
    if (!response.ok) {
      // Redacted first, then cut: a cut must not leave part of a secret.
      const detail = this.redact(describeErrorBody(parsed)).slice(0, 500)
      throw new JiraError(
        response.status,
        `Jira answered ${response.status}${detail === "" ? "" : `: ${detail}`}`
      )
    }
    return parsed
  }

  private summaryOf(issue: unknown): IssueSummary {
    const raw = isObject(issue) ? issue : {}
    const fields = isObject(raw.fields) ? raw.fields : {}
    const status = field(fields, "status")
    const assignee = fields.assignee
    const key = str(raw.key)
    return {
      key,
      summary: str(fields.summary),
      status: str(status.name),
      statusCategory: str(field(status, "statusCategory").key),
      assignee: isObject(assignee) ? str(assignee.displayName) || null : null,
      issueType: str(field(fields, "issuetype").name) || null,
      url: this.browseUrl(key),
    }
  }

  /** `POST /rest/api/3/search/jql` (the enhanced search). */
  async searchIssues(
    jql: string,
    maxResults: number,
    signal?: AbortSignal
  ): Promise<IssueSummary[]> {
    const answer = await this.request(
      "POST",
      "/rest/api/3/search/jql",
      {
        jql,
        maxResults,
        fields: ["summary", "status", "assignee", "issuetype"],
      },
      signal
    )
    const issues =
      isObject(answer) && Array.isArray(answer.issues) ? answer.issues : []
    return issues.map((issue) => this.summaryOf(issue))
  }

  /** `POST /rest/api/3/search/approximate-count`. */
  async countIssues(jql: string, signal?: AbortSignal): Promise<number> {
    const answer = await this.request(
      "POST",
      "/rest/api/3/search/approximate-count",
      { jql },
      signal
    )
    const count = isObject(answer) ? answer.count : undefined
    return typeof count === "number" && Number.isFinite(count) ? count : 0
  }

  /** `GET /rest/api/3/issue/{key}` with the description and comments. */
  async getIssue(key: string, signal?: AbortSignal): Promise<IssueDetail> {
    const answer = await this.request(
      "GET",
      `/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,status,assignee,issuetype,description,comment`,
      undefined,
      signal
    )
    const summary = this.summaryOf(answer)
    const fields =
      isObject(answer) && isObject(answer.fields) ? answer.fields : {}
    const comment = field(fields, "comment")
    const comments = Array.isArray(comment.comments) ? comment.comments : []
    return {
      ...summary,
      description: adfToText(fields.description),
      comments: comments.slice(-5).map((entry) => {
        const item = isObject(entry) ? entry : {}
        return {
          author: str(field(item, "author").displayName),
          created: str(item.created),
          body: adfToText(item.body),
        }
      }),
    }
  }

  /** `POST /rest/api/3/issue/{key}/comment`; the text becomes ADF paragraphs. */
  async addComment(
    key: string,
    text: string,
    signal?: AbortSignal
  ): Promise<{ id: string }> {
    const answer = await this.request(
      "POST",
      `/rest/api/3/issue/${encodeURIComponent(key)}/comment`,
      { body: textToAdf(text) },
      signal
    )
    return { id: isObject(answer) ? str(answer.id) : "" }
  }

  /** `GET /rest/api/3/issue/{key}/transitions`. */
  async transitions(
    key: string,
    signal?: AbortSignal
  ): Promise<IssueTransition[]> {
    const answer = await this.request(
      "GET",
      `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
      undefined,
      signal
    )
    const list =
      isObject(answer) && Array.isArray(answer.transitions)
        ? answer.transitions
        : []
    return list.filter(isObject).map((transition) => {
      const to = field(transition, "to")
      return {
        id: str(transition.id),
        name: str(transition.name),
        to: { id: str(to.id), name: str(to.name) },
      }
    })
  }

  /** `POST /rest/api/3/issue/{key}/transitions`. */
  async transition(
    key: string,
    transitionId: string,
    signal?: AbortSignal
  ): Promise<void> {
    await this.request(
      "POST",
      `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
      { transition: { id: transitionId } },
      signal
    )
  }

  /**
   * `GET /rest/api/3/project/{key}/statuses`: every status of the project's
   * workflows (once each), so empty columns show too.
   */
  async projectStatuses(
    projectKey: string,
    signal?: AbortSignal
  ): Promise<ProjectStatus[]> {
    const answer = await this.request(
      "GET",
      `/rest/api/3/project/${encodeURIComponent(projectKey)}/statuses`,
      undefined,
      signal
    )
    const seen = new Map<string, ProjectStatus>()
    for (const issueType of Array.isArray(answer) ? answer : []) {
      const statuses =
        isObject(issueType) && Array.isArray(issueType.statuses)
          ? issueType.statuses
          : []
      for (const status of statuses) {
        if (!isObject(status)) continue
        const name = str(status.name)
        if (name === "" || seen.has(name)) continue
        seen.set(name, {
          name,
          category: str(field(status, "statusCategory").key),
        })
      }
    }
    return [...seen.values()]
  }
}
