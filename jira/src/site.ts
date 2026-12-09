// Sites and issue keys: which site an issue is on. Never guessed: when more
// than one site could be meant, the caller is told to say which.

import { CodegError, ErrorCode } from "@spacering-net/codeg-extension"

import { CloudClient } from "./jira/cloud.js"
import { JiraError, type JiraClient, type Site } from "./jira/client.js"
import { DataCenterClient } from "./jira/datacenter.js"
import type { TaskSource } from "@spacering-net/codeg-extension"
import type { Messages } from "./messages.js"
import type { JiraErrorData, ProjectConfig, SiteInfo } from "./protocol.js"
import type { Store } from "./store.js"

/** A Jira project key: a letter, then letters, digits or underscores. */
export const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/
const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-[0-9]+$/

/** Whether `key` is an issue key such as `WEB-123`. */
export function isIssueKey(key: unknown): key is string {
  return typeof key === "string" && ISSUE_KEY.test(key)
}

/** `WEB` of `WEB-123`. */
export function keyPrefix(key: string): string {
  return key.slice(0, key.lastIndexOf("-"))
}

/**
 * The distinct issue keys in `text` whose prefix is in `prefixes`, in order
 * of first appearance. `ignoreCase` also finds `web-123` (branch names);
 * keys are returned upper case.
 */
export function findIssueKeys(
  text: string,
  prefixes: ReadonlySet<string>,
  ignoreCase = false
): string[] {
  const pattern = new RegExp(
    "(?<![A-Za-z0-9_])([A-Za-z][A-Za-z0-9_]+)-([0-9]+)(?![A-Za-z0-9])",
    "g"
  )
  const keys: string[] = []
  for (const match of text.matchAll(pattern)) {
    const rawPrefix = match[1] ?? ""
    if (!ignoreCase && rawPrefix !== rawPrefix.toUpperCase()) continue
    const key = `${rawPrefix.toUpperCase()}-${match[2] ?? ""}`
    if (prefixes.has(keyPrefix(key)) && !keys.includes(key)) keys.push(key)
  }
  return keys
}

/**
 * A site address as stored: http(s), no credentials, query or fragment,
 * origin plus context path without a trailing `/`. `undefined` if invalid.
 */
export function normalizeBaseUrl(input: string): string | undefined {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return undefined
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return undefined
  if (url.username !== "" || url.password !== "") return undefined
  const path = url.pathname.replace(/\/+$/, "")
  return `${url.origin}${path}`
}

export function siteInfo(site: Site, hasToken: boolean): SiteInfo {
  return {
    id: site.id,
    kind: site.kind,
    baseUrl: site.baseUrl,
    ...(site.email === undefined ? {} : { email: site.email }),
    label: site.label,
    hasToken,
  }
}

/** A short name for messages: the label, or the host. */
export function siteName(site: Site): string {
  if (site.label !== "") return site.label
  try {
    return new URL(site.baseUrl).host
  } catch {
    return site.baseUrl
  }
}

/** The site a task's source points at: `{baseUrl}/browse/{key}`, exactly. */
export function siteFromSource(
  sites: readonly Site[],
  source: TaskSource | null | undefined
): Site | undefined {
  if (source === null || source === undefined || typeof source.url !== "string") {
    return undefined
  }
  const matches = sites.filter(
    (site) => source.url === `${site.baseUrl}/browse/${encodeURIComponent(source.key)}`
  )
  return matches.length === 1 ? matches[0] : undefined
}

/** The site an id or address names (an issue URL under it counts). */
export function matchSite(sites: readonly Site[], ref: string): Site | undefined {
  const byId = sites.find((site) => site.id === ref)
  if (byId !== undefined) return byId
  const url = normalizeBaseUrl(ref)
  if (url === undefined) return undefined
  const exact = sites.find((site) => site.baseUrl === url)
  if (exact !== undefined) return exact
  const under = sites.filter((site) => url.startsWith(`${site.baseUrl}/`))
  // The longest base wins (`/jira` inside a site at the root of the host).
  under.sort((a, b) => b.baseUrl.length - a.baseUrl.length)
  return under[0]
}

/** The sites whose projects use an issue key prefix. */
export function sitesForPrefix(
  sites: readonly Site[],
  projects: readonly ProjectConfig[],
  prefix: string
): Site[] {
  const ids = new Set(
    projects.filter((project) => project.projectKey === prefix).map((p) => p.siteId)
  )
  return sites.filter((site) => ids.has(site.id))
}

function listSites(sites: readonly Site[]): string {
  return sites.map((site) => `${site.id} (${site.label}, ${site.baseUrl})`).join("; ")
}

/**
 * The site a tool call means. With `site`: that one. Without: the only
 * site, or the only site with a project of the key's prefix. Anything else
 * is an error listing the sites, so the agent can pass `site`.
 */
export function resolveSite(
  sites: readonly Site[],
  projects: readonly ProjectConfig[],
  site: string | undefined,
  key: string | undefined
): Site {
  if (sites.length === 0) {
    throw new CodegError(ErrorCode.Unavailable, "No Jira site is configured in Codeg's Jira extension.")
  }
  if (site !== undefined && site.trim() !== "") {
    const found = matchSite(sites, site.trim())
    if (found === undefined) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        `No Jira site matches "${site}". Configured sites: ${listSites(sites)}.`
      )
    }
    return found
  }
  if (sites.length === 1) return sites[0]!
  if (key !== undefined) {
    const candidates = sitesForPrefix(sites, projects, keyPrefix(key))
    if (candidates.length === 1) return candidates[0]!
  }
  throw new CodegError(
    ErrorCode.InvalidParams,
    `Several Jira sites are configured and ${key === undefined ? "the call names no issue key" : `${key} could be on more than one (or none) of them`}. Call again with \`site\` set to one of: ${listSites(sites)}.`
  )
}

/** Makes a site's client. */
export function makeClient(site: Site, token: string): JiraClient {
  return site.kind === "cloud" ? new CloudClient(site, token) : new DataCenterClient(site, token)
}

/** Clients by site, made once per site and token. */
export class Clients {
  private readonly cache = new Map<string, JiraClient>()

  constructor(
    private readonly store: Store,
    private readonly messages: () => Messages
  ) {}

  forget(siteId: string): void {
    this.cache.delete(siteId)
  }

  async site(siteId: string): Promise<Site> {
    const site = (await this.store.sites()).find((candidate) => candidate.id === siteId)
    if (site === undefined) {
      throw new CodegError(ErrorCode.NotFound, this.messages().siteNotFound, {
        reason: "notFound",
        siteId,
        status: 0,
      })
    }
    return site
  }

  async client(siteId: string): Promise<JiraClient> {
    const cached = this.cache.get(siteId)
    if (cached !== undefined) return cached
    const site = await this.site(siteId)
    const token = await this.store.token(siteId)
    if (token === undefined) {
      throw new CodegError(ErrorCode.Unavailable, this.messages().noToken(siteName(site)), {
        reason: "unauthorized",
        siteId,
        status: 0,
      })
    }
    const client = makeClient(site, token)
    this.cache.set(siteId, client)
    return client
  }
}

/**
 * A failure as the error a request answers with: Jira's 401 and 403 and an
 * unreachable site get their own message (the token is kept in each case)
 * and `data` saying which (`JiraErrorData`).
 */
export function toCodegError(
  error: unknown,
  site: Site | undefined,
  m: Messages
): CodegError {
  if (error instanceof CodegError) return error
  if (error instanceof JiraError) {
    const name = site === undefined ? "Jira" : siteName(site)
    const data = (reason: JiraErrorData["reason"]): JiraErrorData => ({
      reason,
      siteId: site?.id ?? null,
      status: error.status,
    })
    switch (error.status) {
      case 0:
        return new CodegError(ErrorCode.Unavailable, m.unreachable(name), data("network"))
      case 401:
        return new CodegError(ErrorCode.Unavailable, m.unauthorized(name), data("unauthorized"))
      case 403:
        return new CodegError(ErrorCode.Unavailable, m.forbidden(name), data("forbidden"))
      case 404:
        return new CodegError(ErrorCode.NotFound, m.jiraFailed(name, error.message), data("notFound"))
      case 400:
        return new CodegError(ErrorCode.InvalidParams, m.jiraFailed(name, error.message), data("jira"))
      case 429:
        return new CodegError(ErrorCode.RateLimited, m.jiraFailed(name, error.message), data("jira"))
      default:
        return new CodegError(ErrorCode.Unavailable, m.jiraFailed(name, error.message), data("jira"))
    }
  }
  return new CodegError(
    ErrorCode.InternalError,
    error instanceof Error ? error.message : String(error)
  )
}
