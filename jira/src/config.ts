// The extension's settings (codeg-extension.json, contributes.settings) and
// the issue keys of the configured project.

/** What the settings say, once every required field has a usable value. */
export interface JiraConfig {
  /** `https://your-team.atlassian.net`, without a trailing slash. */
  siteUrl: string
  email: string
  /** The API token (a secret setting: never logged, never stored). */
  apiToken: string
  /** Upper case, e.g. `PROJ`. */
  projectKey: string
  commentOnTurnCompleted: boolean
}

/** A Jira project key: a letter, then letters, digits or underscores. */
const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/

function text(values: Readonly<Record<string, unknown>>, key: string): string {
  const value = values[key]
  return typeof value === "string" ? value.trim() : ""
}

/**
 * Reads the settings; `undefined` while a required field is missing or
 * invalid (the site URL must be http(s), the project key a Jira key).
 */
export function readConfig(
  values: Readonly<Record<string, unknown>>
): JiraConfig | undefined {
  const siteUrl = text(values, "siteUrl").replace(/\/+$/, "")
  const email = text(values, "email")
  const apiToken = text(values, "apiToken")
  const projectKey = text(values, "projectKey").toUpperCase()
  if (!/^https?:\/\/[^/\s]+/i.test(siteUrl)) return undefined
  if (email === "" || apiToken === "") return undefined
  if (!PROJECT_KEY.test(projectKey)) return undefined
  return {
    siteUrl,
    email,
    apiToken,
    projectKey,
    commentOnTurnCompleted: values.commentOnTurnCompleted === true,
  }
}

/** Whether `key` is an issue key such as `PROJ-123` (any project). */
export function isIssueKey(key: unknown): key is string {
  return typeof key === "string" && /^[A-Z][A-Z0-9_]+-[0-9]+$/.test(key)
}

/**
 * The distinct issue keys of `projectKey` in `text`, in order of first
 * appearance. `ignoreCase` also finds `proj-123` (branch names), returned
 * upper case.
 */
export function findIssueKeys(
  text: string,
  projectKey: string,
  ignoreCase = false
): string[] {
  // projectKey matched PROJECT_KEY, so it has no regex metacharacters.
  const pattern = new RegExp(
    `(?<![A-Za-z0-9_])${projectKey}-([0-9]+)(?![A-Za-z0-9])`,
    ignoreCase ? "gi" : "g"
  )
  const keys: string[] = []
  for (const match of text.matchAll(pattern)) {
    const key = `${projectKey}-${match[1] ?? ""}`
    if (!keys.includes(key)) keys.push(key)
  }
  return keys
}

/** `project = "PROJ"` (the key is a validated project key). */
export function projectClause(projectKey: string): string {
  return `project = "${projectKey}"`
}

/** The issues of the project assigned to the token's user and not done. */
export function assignedToMeJql(projectKey: string): string {
  return `${projectClause(projectKey)} AND assignee = currentUser() AND statusCategory != Done`
}

/** The board: open issues, and the ones done in the last two weeks. */
export function boardJql(projectKey: string): string {
  return `${projectClause(projectKey)} AND (statusCategory != Done OR updated >= -14d) ORDER BY updated DESC`
}
