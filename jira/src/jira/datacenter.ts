// Jira Data Center / Server: REST API v2, rich text as wiki markup, a
// personal access token as `Bearer`.

import type { IssueSummary, UserRef } from "../protocol.js"
import type { MediaContext } from "./adf.js"
import {
  BaseJiraClient,
  JiraError,
  SUMMARY_FIELDS,
  arr,
  obj,
  str,
  type Json,
  type Site,
} from "./client.js"
import { markdownToWiki, wikiToMarkdown } from "./wiki.js"

export class DataCenterClient extends BaseJiraClient {
  protected readonly api = "/rest/api/2"

  constructor(site: Site, token: string) {
    super(site, `Bearer ${token}`, [token])
  }

  protected toMarkdown(body: unknown, media: MediaContext): string {
    return typeof body === "string" ? wikiToMarkdown(body, media) : ""
  }

  protected fromMarkdown(markdown: string): unknown {
    return markdownToWiki(markdown)
  }

  protected userId(user: Json): string {
    return str(user.name) || str(user.key)
  }

  /** `/search` pages by `startAt`; the cursor is the next `startAt`. */
  async search(
    params: { jql: string; cursor?: string | null; maxResults: number },
    signal?: AbortSignal
  ): Promise<{ issues: IssueSummary[]; total: number | null; nextCursor: string | null }> {
    const startAt = params.cursor ? Math.max(0, Number.parseInt(params.cursor, 10) || 0) : 0
    const answer = obj(
      await this.requestJson(
        "POST",
        `${this.api}/search`,
        { jql: params.jql, startAt, maxResults: params.maxResults, fields: SUMMARY_FIELDS },
        signal
      )
    )
    const issues = arr(answer.issues).map((issue) => this.summaryOf(issue))
    const total = typeof answer.total === "number" ? answer.total : null
    const next = startAt + issues.length
    return {
      issues,
      total,
      nextCursor: issues.length > 0 && total !== null && next < total ? String(next) : null,
    }
  }

  async assign(key: string, user: string | null, signal?: AbortSignal): Promise<void> {
    await this.requestJson("PUT", this.issuePath(key, "/assignee"), { name: user }, signal)
  }

  async assignableUsers(key: string, query: string, signal?: AbortSignal): Promise<UserRef[]> {
    const params = new URLSearchParams({ issueKey: key, username: query, maxResults: "20" })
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
    const answer = await this.requestJson("GET", `${this.api}/project`, undefined, signal)
    return arr(answer).map((raw) => ({ key: str(obj(raw).key), name: str(obj(raw).name) }))
  }

  /**
   * The attachment's own metadata names where its bytes are. Whether that
   * address gets the credentials is decided when it is fetched (only inside
   * the site).
   */
  async attachmentUrl(
    attachmentId: string,
    thumbnail: boolean,
    signal?: AbortSignal
  ): Promise<{ url: string; mimeType: string | null; size: number | null }> {
    const meta = obj(
      await this.requestJson(
        "GET",
        `${this.api}/attachment/${encodeURIComponent(attachmentId)}`,
        undefined,
        signal
      )
    )
    const url = str(thumbnail ? meta.thumbnail : meta.content)
    if (!/^https?:\/\//i.test(url)) {
      throw new JiraError(404, `attachment ${attachmentId} has no ${thumbnail ? "thumbnail" : "content"}`)
    }
    return {
      url,
      mimeType: str(meta.mimeType) || null,
      size: typeof meta.size === "number" ? meta.size : null,
    }
  }
}
