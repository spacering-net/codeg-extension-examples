// Jira Cloud: REST API v3, rich text as ADF, `Basic base64(email:apiToken)`.

import type { IssueSummary, UserRef } from "../protocol.js"
import { adfToMarkdown, markdownToAdf, type MediaContext } from "./adf.js"
import {
  BaseJiraClient,
  SUMMARY_FIELDS,
  arr,
  obj,
  str,
  type Json,
  type Site,
} from "./client.js"

export class CloudClient extends BaseJiraClient {
  protected readonly api = "/rest/api/3"

  constructor(site: Site, token: string) {
    const authorization = `Basic ${Buffer.from(`${site.email ?? ""}:${token}`, "utf8").toString("base64")}`
    super(site, authorization, [token])
  }

  protected toMarkdown(body: unknown, media: MediaContext): string {
    return adfToMarkdown(body, media)
  }

  protected fromMarkdown(markdown: string): unknown {
    return markdownToAdf(markdown)
  }

  protected userId(user: Json): string {
    return str(user.accountId)
  }

  /**
   * The enhanced search (`/search/jql`) pages with a token and gives no
   * total; the total comes from `approximate-count` (best effort).
   */
  async search(
    params: { jql: string; cursor?: string | null; maxResults: number },
    signal?: AbortSignal
  ): Promise<{ issues: IssueSummary[]; total: number | null; nextCursor: string | null }> {
    const body: Json = {
      jql: params.jql,
      maxResults: params.maxResults,
      fields: SUMMARY_FIELDS,
    }
    if (params.cursor) body.nextPageToken = params.cursor
    const [answer, total] = await Promise.all([
      this.requestJson("POST", `${this.api}/search/jql`, body, signal),
      this.requestJson("POST", `${this.api}/search/approximate-count`, { jql: params.jql }, signal).then(
        (count) => {
          const value = obj(count).count
          return typeof value === "number" ? value : null
        },
        () => null
      ),
    ])
    const page = obj(answer)
    return {
      issues: arr(page.issues).map((issue) => this.summaryOf(issue)),
      total,
      nextCursor: page.isLast === true ? null : str(page.nextPageToken) || null,
    }
  }

  async assign(key: string, user: string | null, signal?: AbortSignal): Promise<void> {
    await this.requestJson("PUT", this.issuePath(key, "/assignee"), { accountId: user }, signal)
  }

  async assignableUsers(key: string, query: string, signal?: AbortSignal): Promise<UserRef[]> {
    const params = new URLSearchParams({ issueKey: key, query, maxResults: "20" })
    const answer = await this.requestJson(
      "GET",
      `${this.api}/user/assignable/search?${params}`,
      undefined,
      signal
    )
    return arr(answer)
      .map((raw) => this.userOf(raw))
      .filter((user): user is UserRef => user !== null)
  }

  async projects(signal?: AbortSignal): Promise<{ key: string; name: string }[]> {
    const answer = obj(
      await this.requestJson("GET", `${this.api}/project/search?maxResults=100`, undefined, signal)
    )
    return arr(answer.values).map((raw) => ({ key: str(obj(raw).key), name: str(obj(raw).name) }))
  }

  /** Cloud serves the bytes by id; the content endpoint redirects to its media service. */
  async attachmentUrl(
    attachmentId: string,
    thumbnail: boolean
  ): Promise<{ url: string; mimeType: string | null; size: number | null }> {
    return {
      url: `${this.site.baseUrl}${this.api}/attachment/${thumbnail ? "thumbnail" : "content"}/${encodeURIComponent(attachmentId)}`,
      mimeType: null,
      size: null,
    }
  }
}
