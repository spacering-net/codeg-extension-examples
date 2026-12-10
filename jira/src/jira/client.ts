// The Jira client: one per site (every call is about that site). The two
// deployments share almost everything; `cloud.ts` (REST v3, ADF, email +
// API token) and `datacenter.ts` (REST v2, wiki markup, personal access
// token) fill in what differs.
//
// Credentials: the `Authorization` header is only ever sent to URLs inside
// the site's base URL. Redirects are followed by hand (at most 3), each hop
// judged by the same rule, so a redirect to another host (e.g. Cloud's media
// service) never carries the credentials.

import type {
  Attachment,
  IssueComment,
  IssueLinkInfo,
  IssueRelation,
  IssueSummary,
  NamedRef,
  SiteKind,
  StatusCategory,
  StatusRef,
  TransitionField,
  TransitionInfo,
  UserRef,
} from "../protocol.js"
import type { MediaContext } from "./adf.js"

/** How long one Jira request may take. */
const REQUEST_TIMEOUT_MS = 15_000
/** Redirects followed per request. */
const MAX_REDIRECTS = 3

/** A Jira site as stored (its token is a secret, not here). */
export interface Site {
  id: string
  kind: SiteKind
  /** Origin plus context path, no trailing `/`. */
  baseUrl: string
  email?: string
  label: string
}

/** A failed Jira request: the HTTP status (0 when Jira was not reached). */
export class JiraError extends Error {
  readonly status: number
  /**
   * What Jira said (its `errorMessages` and `errors`), also in `message`.
   * Jira's own text: workflow validators and admins write it.
   */
  readonly detail: string
  /** The field ids Jira named in `errors`. */
  readonly fields: string[]

  constructor(status: number, message: string, detail = "", fields: string[] = []) {
    super(message)
    this.name = "JiraError"
    this.status = status
    this.detail = detail
    this.fields = fields
  }
}

export type Json = Record<string, unknown>

export function isObject(value: unknown): value is Json {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

export function obj(value: unknown): Json {
  return isObject(value) ? value : {}
}

export function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function str(value: unknown): string {
  return typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : ""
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

/** Gives up when the signal aborts, or after `ms`. */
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

/** Whether `url` is inside the site: same origin, under its context path. */
export function isWithinSite(url: URL, baseUrl: string): boolean {
  let base: URL
  try {
    base = new URL(baseUrl)
  } catch {
    return false
  }
  if (url.origin !== base.origin) return false
  const path = base.pathname.replace(/\/+$/, "")
  return path === "" || url.pathname === path || url.pathname.startsWith(`${path}/`)
}

/** Jira's error body (`errorMessages`, `errors`) as one line. */
function describeErrorBody(body: unknown): string {
  if (!isObject(body)) return ""
  const parts: string[] = []
  for (const message of arr(body.errorMessages)) {
    if (typeof message === "string") parts.push(message)
  }
  for (const [key, message] of Object.entries(obj(body.errors))) {
    if (typeof message === "string") parts.push(`${key}: ${message}`)
  }
  return parts.join("; ")
}

function category(raw: unknown): StatusCategory {
  const key = str(obj(raw).key)
  return key === "new" || key === "indeterminate" || key === "done" ? key : ""
}

export function statusOf(raw: unknown): StatusRef {
  const status = obj(raw)
  return {
    id: str(status.id),
    name: str(status.name),
    category: category(status.statusCategory),
  }
}

function namedOf(raw: unknown): NamedRef | null {
  if (!isObject(raw)) return null
  const name = str(raw.name) || str(raw.value)
  return { id: str(raw.id), name }
}

const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp|bmp|avif)$/i

export function isImageType(mimeType: string): boolean {
  return IMAGE_TYPES.test(mimeType.split(";")[0]?.trim() ?? "")
}

/** Fields read for a list of issues. */
export const SUMMARY_FIELDS = [
  "summary",
  "status",
  "assignee",
  "reporter",
  "issuetype",
  "priority",
  "labels",
  "created",
  "updated",
  "parent",
]

/** One issue read in full. */
export interface JiraIssue extends IssueSummary {
  descriptionMarkdown: string
  /** A field named like "Acceptance criteria", as Markdown, or `""`. */
  acceptanceMarkdown: string
  attachments: Attachment[]
  parent: IssueRelation | null
  subtasks: IssueRelation[]
  links: IssueLinkInfo[]
  /** The last 10 comments, oldest first. */
  comments: IssueComment[]
  commentCount: number
}

/** What every call is about: the site this client was made for. */
export interface JiraClient {
  readonly site: Site
  browseUrl(key: string): string
  myself(signal?: AbortSignal): Promise<UserRef>
  serverInfo(
    signal?: AbortSignal
  ): Promise<{ version: string; deploymentType: string }>
  search(
    params: { jql: string; cursor?: string | null; maxResults: number },
    signal?: AbortSignal
  ): Promise<{
    issues: IssueSummary[]
    total: number | null
    nextCursor: string | null
  }>
  getIssue(key: string, signal?: AbortSignal): Promise<JiraIssue>
  issueStatus(key: string, signal?: AbortSignal): Promise<StatusRef>
  comments(
    key: string,
    page: { startAt: number; maxResults: number; newestFirst: boolean },
    signal?: AbortSignal
  ): Promise<{ comments: IssueComment[]; total: number }>
  addComment(
    key: string,
    markdown: string,
    signal?: AbortSignal
  ): Promise<{ id: string }>
  transitions(key: string, signal?: AbortSignal): Promise<TransitionInfo[]>
  transition(
    key: string,
    transitionId: string,
    fields?: Json,
    commentMarkdown?: string,
    signal?: AbortSignal
  ): Promise<void>
  /** `user` is a `UserRef.id`; `null` unassigns. */
  assign(key: string, user: string | null, signal?: AbortSignal): Promise<void>
  assignableUsers(
    key: string,
    query: string,
    signal?: AbortSignal
  ): Promise<UserRef[]>
  editLabels(
    key: string,
    add: string[],
    remove: string[],
    signal?: AbortSignal
  ): Promise<string[]>
  setPriority(key: string, priorityId: string, signal?: AbortSignal): Promise<void>
  priorities(signal?: AbortSignal): Promise<NamedRef[]>
  favouriteFilters(
    signal?: AbortSignal
  ): Promise<{ id: string; name: string; jql: string }[]>
  projects(signal?: AbortSignal): Promise<{ key: string; name: string }[]>
  projectStatuses(projectKey: string, signal?: AbortSignal): Promise<StatusRef[]>
  /** `false` when Jira has no project `projectKey` this account can see. */
  hasProject(projectKey: string, signal?: AbortSignal): Promise<boolean>
  issueTypes(projectKey: string, signal?: AbortSignal): Promise<NamedRef[]>
  createFields(
    projectKey: string,
    issueTypeId: string,
    signal?: AbortSignal
  ): Promise<TransitionField[]>
  /** Jira keeps one link per `globalId`: sending it again updates it. */
  addRemoteLink(
    key: string,
    link: { globalId: string; url: string; title: string },
    signal?: AbortSignal
  ): Promise<void>
  /** Absolute URL of an attachment's bytes, from the site's API. */
  attachmentUrl(
    attachmentId: string,
    thumbnail: boolean,
    signal?: AbortSignal
  ): Promise<{ url: string; mimeType: string | null; size: number | null }>
  /** A JSON request to a path under the base URL (agile, …). */
  requestJson(
    method: "GET" | "POST" | "PUT",
    path: string,
    body?: unknown,
    signal?: AbortSignal
  ): Promise<unknown>
  /** A raw request (credentials only inside the site; manual redirects). */
  send(
    method: "GET" | "POST" | "PUT",
    url: string,
    init?: { body?: string; accept?: string; signal?: AbortSignal }
  ): Promise<Response>
}

/** What `cloud.ts` and `datacenter.ts` share. */
export abstract class BaseJiraClient implements JiraClient {
  readonly site: Site
  private readonly authorization: string
  /** What must never appear in an error message. */
  private readonly secrets: string[]
  /** `/rest/api/3` or `/rest/api/2`. */
  protected abstract readonly api: string

  constructor(site: Site, authorization: string, secrets: string[]) {
    this.site = site
    this.authorization = authorization
    this.secrets = [...secrets, authorization]
      .flatMap((secret) => [secret, secret.replace(/^(Basic|Bearer) /, "")])
      .filter((secret) => secret.length >= 4)
  }

  /** Rich text (description, comment body) as Markdown. */
  protected abstract toMarkdown(body: unknown, media: MediaContext): string
  /** Markdown as the rich text this deployment takes. */
  protected abstract fromMarkdown(markdown: string): unknown
  /** The id a user is addressed by (account id or user name). */
  protected abstract userId(user: Json): string
  abstract search(
    params: { jql: string; cursor?: string | null; maxResults: number },
    signal?: AbortSignal
  ): Promise<{ issues: IssueSummary[]; total: number | null; nextCursor: string | null }>
  abstract assign(key: string, user: string | null, signal?: AbortSignal): Promise<void>
  abstract assignableUsers(
    key: string,
    query: string,
    signal?: AbortSignal
  ): Promise<UserRef[]>
  abstract projects(signal?: AbortSignal): Promise<{ key: string; name: string }[]>
  abstract attachmentUrl(
    attachmentId: string,
    thumbnail: boolean,
    signal?: AbortSignal
  ): Promise<{ url: string; mimeType: string | null; size: number | null }>

  /** `text` with the credentials blanked out (servers may echo them). */
  redact(text: string): string {
    let redacted = text
    for (const secret of this.secrets) {
      redacted = redacted.split(secret).join("[redacted]")
    }
    return redacted
  }

  browseUrl(key: string): string {
    return `${this.site.baseUrl}/browse/${encodeURIComponent(key)}`
  }

  protected issuePath(key: string, suffix = ""): string {
    return `${this.api}/issue/${encodeURIComponent(key)}${suffix}`
  }

  async send(
    method: "GET" | "POST" | "PUT",
    url: string,
    init: { body?: string; accept?: string; signal?: AbortSignal } = {}
  ): Promise<Response> {
    let current = new URL(url)
    for (let hop = 0; ; hop++) {
      const headers: Record<string, string> = {
        Accept: init.accept ?? "application/json",
        // Jira's XSRF check refuses some writes without it.
        "X-Atlassian-Token": "no-check",
      }
      if (isWithinSite(current, this.site.baseUrl)) {
        headers.Authorization = this.authorization
      }
      if (init.body !== undefined) headers["Content-Type"] = "application/json"
      let response: Response
      try {
        response = await fetch(current, {
          method,
          headers,
          body: init.body,
          redirect: "manual",
          signal: deadline(REQUEST_TIMEOUT_MS, init.signal),
        })
      } catch (error) {
        if (error instanceof JiraError) throw error
        // Only the error's name: a fetch error's message may quote the
        // request, which carries the credentials.
        const kind = error instanceof Error ? error.name : "Error"
        throw new JiraError(0, `could not reach Jira at ${current.host} (${kind})`)
      }
      const location = response.headers.get("location")
      if (response.status >= 300 && response.status < 400 && location !== null) {
        if (method !== "GET" || hop >= MAX_REDIRECTS) {
          throw new JiraError(
            response.status,
            `Jira redirected the request to ${new URL(location, current).host}; check the site address`
          )
        }
        current = new URL(location, current)
        if (current.protocol !== "https:" && current.protocol !== "http:") {
          throw new JiraError(response.status, "Jira redirected to an unsupported address")
        }
        continue
      }
      return response
    }
  }

  async requestJson(
    method: "GET" | "POST" | "PUT",
    path: string,
    body?: unknown,
    signal?: AbortSignal
  ): Promise<unknown> {
    const response = await this.send(method, `${this.site.baseUrl}${path}`, {
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal === undefined ? {} : { signal }),
    })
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
      // A key with a secret in it is left out (its redacted form is no id).
      const fields = Object.keys(obj(obj(parsed).errors)).filter(
        (id) => this.redact(id) === id && /^[\w.-]{1,100}$/.test(id)
      )
      throw new JiraError(
        response.status,
        `Jira answered ${response.status}${detail === "" ? "" : `: ${detail}`}`,
        detail,
        fields
      )
    }
    return parsed
  }

  protected userOf(raw: unknown): UserRef | null {
    if (!isObject(raw)) return null
    const id = this.userId(raw)
    if (id === "") return null
    return { id, displayName: str(raw.displayName) || id }
  }

  protected summaryOf(raw: unknown): IssueSummary {
    const issue = obj(raw)
    const fields = obj(issue.fields)
    const key = str(issue.key)
    return {
      key,
      summary: str(fields.summary),
      status: statusOf(fields.status),
      type: namedOf(fields.issuetype),
      priority: namedOf(fields.priority),
      assignee: this.userOf(fields.assignee),
      reporter: this.userOf(fields.reporter),
      labels: arr(fields.labels).filter((l): l is string => typeof l === "string"),
      created: str(fields.created),
      updated: str(fields.updated),
      parentKey: str(obj(fields.parent).key) || null,
      url: this.browseUrl(key),
    }
  }

  private relationOf(raw: unknown): IssueRelation {
    const issue = obj(raw)
    const fields = obj(issue.fields)
    return {
      key: str(issue.key),
      summary: str(fields.summary),
      status: statusOf(fields.status),
    }
  }

  protected commentOf(raw: unknown, media: MediaContext): IssueComment {
    const comment = obj(raw)
    return {
      id: str(comment.id),
      author: this.userOf(comment.author),
      created: str(comment.created),
      updated: str(comment.updated),
      bodyMarkdown: this.toMarkdown(comment.body, media),
    }
  }

  async myself(signal?: AbortSignal): Promise<UserRef> {
    const answer = obj(await this.requestJson("GET", `${this.api}/myself`, undefined, signal))
    const user = this.userOf(answer)
    if (user === null) throw new JiraError(0, "Jira did not say who the token belongs to")
    return user
  }

  async serverInfo(
    signal?: AbortSignal
  ): Promise<{ version: string; deploymentType: string }> {
    const answer = obj(
      await this.requestJson("GET", `${this.api}/serverInfo`, undefined, signal)
    )
    return { version: str(answer.version), deploymentType: str(answer.deploymentType) }
  }

  async getIssue(key: string, signal?: AbortSignal): Promise<JiraIssue> {
    const answer = obj(
      await this.requestJson(
        "GET",
        this.issuePath(key, "?fields=*all&expand=names"),
        undefined,
        signal
      )
    )
    const fields = obj(answer.fields)
    const names = obj(answer.names)
    const attachments: Attachment[] = arr(fields.attachment).map((raw) => {
      const a = obj(raw)
      const mimeType = str(a.mimeType)
      return {
        id: str(a.id),
        filename: str(a.filename),
        mimeType,
        size: typeof a.size === "number" ? a.size : 0,
        created: str(a.created),
        author: str(obj(a.author).displayName) || null,
        isImage: isImageType(mimeType),
      }
    })
    const media: MediaContext = { attachments }
    let acceptanceMarkdown = ""
    for (const [id, name] of Object.entries(names)) {
      if (!/acceptance criteria|验收标准/i.test(str(name))) continue
      const value = fields[id]
      if (value === null || value === undefined) continue
      acceptanceMarkdown = this.toMarkdown(value, media).trim()
      if (acceptanceMarkdown !== "") break
    }
    const links: IssueLinkInfo[] = []
    for (const raw of arr(fields.issuelinks)) {
      const link = obj(raw)
      const type = obj(link.type)
      if (isObject(link.outwardIssue)) {
        links.push({ relation: str(type.outward), ...this.relationOf(link.outwardIssue) })
      } else if (isObject(link.inwardIssue)) {
        links.push({ relation: str(type.inward), ...this.relationOf(link.inwardIssue) })
      }
    }
    const comment = obj(fields.comment)
    const comments = arr(comment.comments)
    return {
      ...this.summaryOf(answer),
      descriptionMarkdown: this.toMarkdown(fields.description, media),
      acceptanceMarkdown,
      attachments,
      parent: isObject(fields.parent) ? this.relationOf(fields.parent) : null,
      subtasks: arr(fields.subtasks).map((raw) => this.relationOf(raw)),
      links,
      comments: comments.slice(-10).map((raw) => this.commentOf(raw, media)),
      commentCount: typeof comment.total === "number" ? comment.total : comments.length,
    }
  }

  async issueStatus(key: string, signal?: AbortSignal): Promise<StatusRef> {
    const answer = obj(
      await this.requestJson("GET", this.issuePath(key, "?fields=status"), undefined, signal)
    )
    return statusOf(obj(answer.fields).status)
  }

  async comments(
    key: string,
    page: { startAt: number; maxResults: number; newestFirst: boolean },
    signal?: AbortSignal
  ): Promise<{ comments: IssueComment[]; total: number }> {
    const query = new URLSearchParams({
      startAt: String(page.startAt),
      maxResults: String(page.maxResults),
      orderBy: page.newestFirst ? "-created" : "created",
    })
    const answer = obj(
      await this.requestJson("GET", this.issuePath(key, `/comment?${query}`), undefined, signal)
    )
    const list = arr(answer.comments)
    return {
      comments: list.map((raw) => this.commentOf(raw, { attachments: [] })),
      total: typeof answer.total === "number" ? answer.total : list.length,
    }
  }

  async addComment(
    key: string,
    markdown: string,
    signal?: AbortSignal
  ): Promise<{ id: string }> {
    const answer = obj(
      await this.requestJson(
        "POST",
        this.issuePath(key, "/comment"),
        { body: this.fromMarkdown(markdown) },
        signal
      )
    )
    return { id: str(answer.id) }
  }

  protected fieldOf(id: string, raw: unknown): TransitionField {
    const field = obj(raw)
    const schema = obj(field.schema)
    const allowed = arr(field.allowedValues)
    return {
      id: str(field.fieldId) || id,
      name: str(field.name) || id,
      required: field.required === true && field.hasDefaultValue !== true,
      schemaType: str(schema.type),
      itemsType: str(schema.items) || null,
      allowedValues:
        allowed.length === 0
          ? null
          : allowed.map((value) => namedOf(value) ?? { id: "", name: "" }),
    }
  }

  async transitions(key: string, signal?: AbortSignal): Promise<TransitionInfo[]> {
    const answer = obj(
      await this.requestJson(
        "GET",
        this.issuePath(key, "/transitions?expand=transitions.fields"),
        undefined,
        signal
      )
    )
    return arr(answer.transitions).map((raw) => {
      const transition = obj(raw)
      return {
        id: str(transition.id),
        name: str(transition.name),
        to: statusOf(transition.to),
        fields: Object.entries(obj(transition.fields)).map(([id, field]) =>
          this.fieldOf(id, field)
        ),
      }
    })
  }

  async transition(
    key: string,
    transitionId: string,
    fields?: Json,
    commentMarkdown?: string,
    signal?: AbortSignal
  ): Promise<void> {
    const body: Json = { transition: { id: transitionId } }
    if (fields !== undefined && Object.keys(fields).length > 0) body.fields = fields
    if (commentMarkdown !== undefined && commentMarkdown.trim() !== "") {
      body.update = { comment: [{ add: { body: this.fromMarkdown(commentMarkdown) } }] }
    }
    await this.requestJson("POST", this.issuePath(key, "/transitions"), body, signal)
  }

  async editLabels(
    key: string,
    add: string[],
    remove: string[],
    signal?: AbortSignal
  ): Promise<string[]> {
    await this.requestJson(
      "PUT",
      this.issuePath(key),
      {
        update: {
          labels: [
            ...add.map((label) => ({ add: label })),
            ...remove.map((label) => ({ remove: label })),
          ],
        },
      },
      signal
    )
    const answer = obj(
      await this.requestJson("GET", this.issuePath(key, "?fields=labels"), undefined, signal)
    )
    return arr(obj(answer.fields).labels).filter(
      (label): label is string => typeof label === "string"
    )
  }

  async setPriority(key: string, priorityId: string, signal?: AbortSignal): Promise<void> {
    await this.requestJson(
      "PUT",
      this.issuePath(key),
      { fields: { priority: { id: priorityId } } },
      signal
    )
  }

  async priorities(signal?: AbortSignal): Promise<NamedRef[]> {
    const answer = await this.requestJson("GET", `${this.api}/priority`, undefined, signal)
    return arr(answer)
      .map(namedOf)
      .filter((p): p is NamedRef => p !== null)
  }

  async favouriteFilters(
    signal?: AbortSignal
  ): Promise<{ id: string; name: string; jql: string }[]> {
    const answer = await this.requestJson("GET", `${this.api}/filter/favourite`, undefined, signal)
    return arr(answer).map((raw) => {
      const filter = obj(raw)
      return { id: str(filter.id), name: str(filter.name), jql: str(filter.jql) }
    })
  }

  async projectStatuses(projectKey: string, signal?: AbortSignal): Promise<StatusRef[]> {
    const answer = await this.requestJson(
      "GET",
      `${this.api}/project/${encodeURIComponent(projectKey)}/statuses`,
      undefined,
      signal
    )
    const seen = new Map<string, StatusRef>()
    for (const issueType of arr(answer)) {
      for (const raw of arr(obj(issueType).statuses)) {
        const status = statusOf(raw)
        if (status.id !== "" && !seen.has(status.id)) seen.set(status.id, status)
      }
    }
    return [...seen.values()]
  }

  async hasProject(projectKey: string, signal?: AbortSignal): Promise<boolean> {
    try {
      await this.requestJson("GET", `${this.api}/project/${encodeURIComponent(projectKey)}`, undefined, signal)
      return true
    } catch (error) {
      if (error instanceof JiraError && error.status === 404) return false
      throw error
    }
  }

  async issueTypes(projectKey: string, signal?: AbortSignal): Promise<NamedRef[]> {
    const answer = obj(
      await this.requestJson(
        "GET",
        `${this.api}/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes`,
        undefined,
        signal
      )
    )
    const list = arr(answer.issueTypes ?? answer.values)
    return list.map(namedOf).filter((t): t is NamedRef => t !== null)
  }

  async createFields(
    projectKey: string,
    issueTypeId: string,
    signal?: AbortSignal
  ): Promise<TransitionField[]> {
    const answer = obj(
      await this.requestJson(
        "GET",
        `${this.api}/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes/${encodeURIComponent(issueTypeId)}`,
        undefined,
        signal
      )
    )
    const list = arr(answer.fields ?? answer.values ?? answer.results)
    return list.map((raw) => this.fieldOf(str(obj(raw).fieldId), raw))
  }

  async addRemoteLink(
    key: string,
    link: { globalId: string; url: string; title: string },
    signal?: AbortSignal
  ): Promise<void> {
    await this.requestJson(
      "POST",
      this.issuePath(key, "/remotelink"),
      { globalId: link.globalId, object: { url: link.url, title: link.title } },
      signal
    )
  }
}
