// codeg.jira: a Jira project in Codeg.
//
// - the sidebar entry's badge counts the issues assigned to me (refreshed
//   every five minutes and whenever the board loads);
// - the full-page board (`ui/board.html`, an iframe panel) asks this process
//   for its data and to move issues; "Send to agent" starts a conversation
//   from the frame and records which issue it came from;
// - the current-issue panel (declarative) shows the issue named by the
//   current branch;
// - model tools search, read and comment on issues;
// - `prompt.before` adds the titles of the issues a prompt mentions, and
//   their bodies as hidden context;
// - `turn.completed` comments the agent's reply back to the issue a
//   conversation was started from (setting `commentOnTurnCompleted`).
//
// Nothing in `activate` awaits Codeg: host calls made there wait for the
// handshake, so the first refresh only starts here.

import {
  CodegError,
  ErrorCode,
  defineExtension,
  type Codeg,
  type PromptAppend,
  type PromptBeforeOutput,
} from "@spacering-net/codeg-extension"

import {
  assignedToMeJql,
  boardJql,
  findIssueKeys,
  isIssueKey,
  readConfig,
  type JiraConfig,
} from "./config.js"
import {
  JiraClient,
  JiraError,
  unref,
  type IssueDetail,
  type IssueSummary,
} from "./jira.js"
import { messagesFor, type Messages } from "./messages.js"
import { currentIssueSpec, emptyView, type CurrentIssueView } from "./panel.js"

const BOARD = "board"
const CURRENT_ISSUE = "current-issue"
/** How often the badge is refreshed. */
const REFRESH_MS = 5 * 60_000
/** How long an issue read for `prompt.before` stays fresh. */
const ISSUE_CACHE_MS = 10 * 60_000
/** How long `prompt.before` waits for Jira (the hook's limit is 3 s). */
const HOOK_BUDGET_MS = 2_000
/** At most this many issues are looked up per prompt. */
const MAX_KEYS_PER_PROMPT = 5
/** Hidden context stays under Codeg's 32 KB per extension. */
const MAX_CONTEXT_BYTES = 30_000
/** A description is cut to this many characters in the hidden context. */
const MAX_DESCRIPTION_CHARS = 8_000
/** Jira's comment limit is 32 767 characters. */
const MAX_COMMENT_CHARS = 30_000
/** The board shows at most this many issues. */
const BOARD_LIMIT = 100
/** Storage key of "conversation → issue" for dispatched conversations. */
const DISPATCH_KEY = (conversationId: string) => `dispatch:${conversationId}`

/** Stoppers of the timers of every activation in this process. */
const stoppers = new Set<() => void>()

/** One column of the board. */
export interface BoardColumn {
  status: string
  /** `new`, `indeterminate` or `done`. */
  category: string
}

/** What the board's `load` request answers. */
export interface BoardData {
  configured: boolean
  projectKey: string
  columns: BoardColumn[]
  issues: IssueSummary[]
  message?: string
}

/** What the board's `dispatch-prompt` request answers. */
export interface DispatchPrompt {
  key: string
  /** The Jira site the issue was read from; `dispatched` must name it. */
  site: string
  title: string
  text: string
}

/** A conversation started from an issue (stored under `dispatch:<id>`). */
interface DispatchRecord {
  issue: string
  /** The Jira site the issue is on (`siteUrl` when it was dispatched). */
  site: string
  createdAt: number
  /** The last reply commented back, so a reply is never posted twice. */
  lastCommentedMessageId?: string
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function cut(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

/** Resolves with the promise's value, or `undefined` after `ms` or on failure. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), ms)
    unref(timer)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(undefined)
      }
    )
  })
}

/** A Jira failure as the error a tool or panel request answers with. */
function toCodegError(error: unknown): CodegError {
  if (error instanceof CodegError) return error
  if (error instanceof JiraError) {
    const code =
      error.status === 404
        ? ErrorCode.NotFound
        : error.status === 400
          ? ErrorCode.InvalidParams
          : error.status === 429
            ? ErrorCode.RateLimited
            : ErrorCode.Unavailable
    return new CodegError(code, error.message)
  }
  return new CodegError(ErrorCode.InternalError, describe(error))
}

function stringInput(input: unknown, key: string): string | undefined {
  const value = isObject(input) ? input[key] : undefined
  return typeof value === "string" ? value : undefined
}

function categoryRank(category: string): number {
  return category === "new" ? 0 : category === "done" ? 2 : 1
}

/** The board's columns: the project's statuses, plus any an issue has. */
function boardColumns(
  statuses: BoardColumn[],
  issues: IssueSummary[]
): BoardColumn[] {
  const columns = new Map<string, BoardColumn>()
  for (const status of statuses) columns.set(status.status, status)
  for (const issue of issues) {
    if (issue.status !== "" && !columns.has(issue.status)) {
      columns.set(issue.status, {
        status: issue.status,
        category: issue.statusCategory,
      })
    }
  }
  const order = [...columns.values()]
  return order
    .map((column, index) => ({ column, index }))
    .sort(
      (a, b) =>
        categoryRank(a.column.category) - categoryRank(b.column.category) ||
        a.index - b.index
    )
    .map(({ column }) => column)
}

function dispatchText(issue: IssueDetail): string {
  const lines = [
    `Work on the Jira issue ${issue.key}: ${issue.summary}`,
    issue.url,
    "",
    `Status: ${issue.status}${issue.issueType === null ? "" : ` · Type: ${issue.issueType}`}`,
  ]
  if (issue.description !== "") {
    lines.push("", cut(issue.description, 16_000))
  }
  lines.push(
    "",
    "When you are done, summarize what you changed and what is left to do."
  )
  return lines.join("\n")
}

function issueContext(issue: IssueDetail): string {
  const lines = [
    `## ${issue.key}: ${issue.summary}`,
    `Status: ${issue.status} · Assignee: ${issue.assignee ?? "unassigned"}${
      issue.issueType === null ? "" : ` · Type: ${issue.issueType}`
    }`,
    `URL: ${issue.url}`,
  ]
  if (issue.description !== "") {
    lines.push("", cut(issue.description, MAX_DESCRIPTION_CHARS))
  }
  return lines.join("\n")
}

/** Joins sections, keeping the whole under `maxBytes` of UTF-8. */
function joinWithin(
  header: string,
  sections: string[],
  maxBytes: number
): string {
  let text = header
  for (const section of sections) {
    const next = `${text}\n\n${section}`
    if (Buffer.byteLength(next, "utf8") > maxBytes) break
    text = next
  }
  return text
}

function activateJira(codeg: Codeg): void {
  let m: Messages = messagesFor(codeg.locale)
  // Codeg's interface language changed: later answers use the new one, and
  // the panel's labels are replaced.
  codeg.onDidChangeLocale((locale) => {
    m = messagesFor(locale)
    codeg.panels.post(CURRENT_ISSUE, { spec: currentIssueSpec(m) })
  })
  let config: JiraConfig | undefined = readConfig(codeg.settings.initial)
  let client: JiraClient | undefined =
    config === undefined ? undefined : new JiraClient(config)
  /** Bumped when the settings change; stale answers are not cached. */
  let generation = 0
  const issueCache = new Map<
    string,
    { issue: IssueDetail | null; at: number }
  >()
  const issueLoads = new Map<string, Promise<IssueDetail | null>>()

  const configured = (): { config: JiraConfig; client: JiraClient } => {
    if (config === undefined || client === undefined) {
      throw new CodegError(ErrorCode.Unavailable, m.notConfigured)
    }
    return { config, client }
  }

  // ---- the badge ------------------------------------------------------------

  const refreshBadge = async (): Promise<void> => {
    const current = config
    const jira = client
    if (current === undefined || jira === undefined) {
      codeg.nav.setBadge(BOARD, 0)
      return
    }
    try {
      const count = await jira.countIssues(assignedToMeJql(current.projectKey))
      if (jira === client) codeg.nav.setBadge(BOARD, count)
    } catch (error) {
      codeg.log.warn("could not count the issues assigned to you", {
        error: describe(error),
      })
    }
  }

  // ---- issues for prompt.before (cached) -----------------------------------

  /** An issue, from the cache when fresh; `null` when Jira has none. */
  const loadIssue = (
    jira: JiraClient,
    key: string
  ): Promise<IssueDetail | null> => {
    const cached = issueCache.get(key)
    if (cached !== undefined && Date.now() - cached.at < ISSUE_CACHE_MS) {
      return Promise.resolve(cached.issue)
    }
    const pending = issueLoads.get(key)
    if (pending !== undefined) return pending
    const startedIn = generation
    const load = jira
      .getIssue(key)
      .then(
        (issue): IssueDetail | null => issue,
        (error: unknown): IssueDetail | null => {
          if (error instanceof JiraError && error.status === 404) return null
          throw error
        }
      )
      .then((issue) => {
        if (startedIn === generation) {
          issueCache.set(key, { issue, at: Date.now() })
        }
        return issue
      })
      .finally(() => {
        issueLoads.delete(key)
      })
    issueLoads.set(key, load)
    return load
  }

  // ---- settings -------------------------------------------------------------

  codeg.settings.onDidChange(({ values }) => {
    config = readConfig(values)
    client = config === undefined ? undefined : new JiraClient(config)
    generation++
    issueCache.clear()
    issueLoads.clear()
    void refreshBadge()
  })

  // ---- prompt.before --------------------------------------------------------

  codeg.hooks.on("prompt.before", async (input) => {
    const current = config
    const jira = client
    if (current === undefined || jira === undefined) return undefined
    // Prompts this extension sent (from the board) already carry the issue.
    if (
      input.origin.kind === "extension" &&
      input.origin.instance === codeg.extension.instance
    ) {
      return undefined
    }
    const keys = findIssueKeys(input.text, current.projectKey).slice(
      0,
      MAX_KEYS_PER_PROMPT
    )
    if (keys.length === 0) return undefined
    // Jira is slow at times: what is not here within the budget is skipped
    // (the load goes on and is cached for the next prompt).
    const found = await within(
      Promise.all(
        keys.map((key) =>
          loadIssue(jira, key).catch((error: unknown) => {
            codeg.log.debug(`could not read ${key}`, { error: describe(error) })
            return null
          })
        )
      ),
      HOOK_BUDGET_MS
    )
    const issues = (found ?? []).filter(
      (issue): issue is IssueDetail => issue !== null
    )
    if (issues.length === 0) return undefined
    const append: PromptAppend[] = [
      {
        text: issues
          .map((issue) => `${issue.key}: ${issue.summary}`)
          .join("\n"),
        visible: true,
      },
      {
        text: joinWithin(
          `Jira issues mentioned in this prompt (${current.siteUrl}):`,
          issues.map(issueContext),
          MAX_CONTEXT_BYTES
        ),
        visible: false,
      },
    ]
    const output: PromptBeforeOutput = { append }
    return output
  })

  // ---- turn.completed -------------------------------------------------------

  const lastReply = async (
    conversationId: string
  ): Promise<{ id: string; text: string } | undefined> => {
    const page = await codeg.conversations.messages({
      id: conversationId,
      limit: 10,
    })
    for (let i = page.messages.length - 1; i >= 0; i--) {
      const message = page.messages[i]
      if (message === undefined || message.role !== "assistant") continue
      const text = message.text.trim()
      if (text !== "") return { id: message.id, text }
    }
    return undefined
  }

  codeg.events.on("turn.completed", async (event) => {
    const current = config
    const jira = client
    if (current === undefined || jira === undefined) return
    if (!current.commentOnTurnCompleted) return
    const conversationId = event.conversationId
    if (typeof conversationId !== "string" || conversationId === "") return
    // Only turns the user's (or the board's) prompt started and that ended
    // normally carry a conclusion.
    if (event.origin !== "prompt" || event.stopReason !== "end_turn") return
    try {
      const stored = await codeg.storage.get({
        key: DISPATCH_KEY(conversationId),
      })
      if (!stored.found || !isObject(stored.value)) return
      const record = stored.value as unknown as DispatchRecord
      if (!isIssueKey(record.issue)) return
      // The same key on another site is another issue.
      if (record.site !== current.siteUrl) return
      const reply = await lastReply(conversationId)
      if (reply === undefined || reply.id === record.lastCommentedMessageId) {
        return
      }
      const body = cut(
        `Codeg (${event.agent}) finished a turn in the conversation started from this issue:\n\n${reply.text}`,
        MAX_COMMENT_CHARS
      )
      await jira.addComment(record.issue, body)
      const updated: DispatchRecord = {
        ...record,
        lastCommentedMessageId: reply.id,
      }
      await codeg.storage.set({
        key: DISPATCH_KEY(conversationId),
        value: updated,
      })
    } catch (error) {
      codeg.log.warn("could not comment the reply back to Jira", {
        conversationId,
        error: describe(error),
      })
    }
  })

  // ---- model tools ----------------------------------------------------------

  codeg.tools.handle("search-issues", async (input, { signal }) => {
    const { client: jira } = configured()
    const jql = stringInput(input, "jql")
    if (jql === undefined || jql.trim() === "") {
      throw new CodegError(ErrorCode.InvalidParams, "`jql` is required")
    }
    const requested = isObject(input) ? input.maxResults : undefined
    const maxResults =
      typeof requested === "number" && Number.isInteger(requested)
        ? Math.min(50, Math.max(1, requested))
        : 20
    try {
      const issues = await jira.searchIssues(jql, maxResults, signal)
      return {
        issues: issues.map((issue) => ({
          key: issue.key,
          summary: issue.summary,
          status: issue.status,
          assignee: issue.assignee,
        })),
      }
    } catch (error) {
      throw toCodegError(error)
    }
  })

  codeg.tools.handle("get-issue", async (input, { signal }) => {
    const { client: jira } = configured()
    const key = stringInput(input, "key")
    if (!isIssueKey(key)) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        "`key` must look like PROJ-123"
      )
    }
    try {
      return await jira.getIssue(key, signal)
    } catch (error) {
      throw toCodegError(error)
    }
  })

  codeg.tools.handle("add-comment", async (input, { signal }) => {
    const { client: jira } = configured()
    const key = stringInput(input, "key")
    const body = stringInput(input, "body")
    if (!isIssueKey(key)) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        "`key` must look like PROJ-123"
      )
    }
    if (body === undefined || body.trim() === "") {
      throw new CodegError(ErrorCode.InvalidParams, "`body` is required")
    }
    try {
      const comment = await jira.addComment(
        key,
        cut(body, MAX_COMMENT_CHARS),
        signal
      )
      return { key, commentId: comment.id, url: jira.browseUrl(key) }
    } catch (error) {
      throw toCodegError(error)
    }
  })

  // ---- the board (iframe panel) --------------------------------------------

  codeg.panels.handle(BOARD, {
    load: async (_input, { signal }): Promise<BoardData> => {
      const current = config
      const jira = client
      if (current === undefined || jira === undefined) {
        return {
          configured: false,
          projectKey: "",
          columns: [],
          issues: [],
          message: m.notConfigured,
        }
      }
      const statuses = jira
        .projectStatuses(current.projectKey, signal)
        .then((list) =>
          list.map((status) => ({
            status: status.name,
            category: status.category,
          }))
        )
        .catch((error: unknown) => {
          codeg.log.debug("could not read the project's statuses", {
            error: describe(error),
          })
          return [] as BoardColumn[]
        })
      try {
        const [issues, columns] = await Promise.all([
          jira.searchIssues(boardJql(current.projectKey), BOARD_LIMIT, signal),
          statuses,
          refreshBadge(),
        ])
        return {
          configured: true,
          projectKey: current.projectKey,
          columns: boardColumns(columns, issues),
          issues,
        }
      } catch (error) {
        throw toCodegError(error)
      }
    },

    move: async (input, { signal }) => {
      const { client: jira } = configured()
      const key = stringInput(input, "key")
      const status = stringInput(input, "status")
      if (!isIssueKey(key) || status === undefined || status === "") {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`key` and `status` are required"
        )
      }
      try {
        const transitions = await jira.transitions(key, signal)
        const wanted = status.toLowerCase()
        const transition = transitions.find(
          (candidate) => candidate.to.name.toLowerCase() === wanted
        )
        if (transition === undefined) {
          throw new CodegError(ErrorCode.Conflict, m.noTransition(key, status))
        }
        await jira.transition(key, transition.id, signal)
      } catch (error) {
        throw toCodegError(error)
      }
      void refreshBadge()
      return { key, status }
    },

    "dispatch-prompt": async (input, { signal }): Promise<DispatchPrompt> => {
      const { config: current, client: jira } = configured()
      const key = stringInput(input, "key")
      if (!isIssueKey(key)) {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`key` must look like PROJ-123"
        )
      }
      try {
        const issue = await jira.getIssue(key, signal)
        return {
          key,
          site: current.siteUrl,
          title: cut(`${key} ${issue.summary}`, 120),
          text: dispatchText(issue),
        }
      } catch (error) {
        throw toCodegError(error)
      }
    },

    // The frame created a conversation for an issue: remember it, so that
    // `turn.completed` can comment back.
    dispatched: async (input) => {
      const { config: current } = configured()
      const conversationId = stringInput(input, "conversationId")
      const key = stringInput(input, "key")
      const site = stringInput(input, "site")
      if (
        conversationId === undefined ||
        conversationId === "" ||
        !isIssueKey(key) ||
        site === undefined
      ) {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "`conversationId`, `key` and `site` are required"
        )
      }
      // The settings changed since the prompt was made: the key may name
      // another issue on the new site, so nothing is recorded.
      if (site !== current.siteUrl) {
        throw new CodegError(ErrorCode.Conflict, m.siteChanged)
      }
      const record: DispatchRecord = {
        issue: key,
        site: current.siteUrl,
        createdAt: Date.now(),
      }
      await codeg.storage.set({
        key: DISPATCH_KEY(conversationId),
        value: record,
      })
      return { conversationId, key }
    },
  })

  // ---- the current-issue panel (declarative) -------------------------------

  codeg.panels.handle(
    CURRENT_ISSUE,
    "load",
    async (_input, { where, signal }) => {
      const current = config
      const jira = client
      if (current === undefined || jira === undefined) {
        return emptyView("unconfigured", m.noticeTitle, m.notConfigured)
      }
      const folderId = where.folderId
      if (typeof folderId !== "string" || folderId === "") {
        return emptyView("none", m.noticeTitle, m.noFolder)
      }
      let view: CurrentIssueView
      try {
        const head = await codeg.git.head({ folderId }, { signal })
        if (!head.isRepo) return emptyView("none", m.noticeTitle, m.notRepo)
        const branch = head.branch
        if (typeof branch !== "string" || branch === "") {
          return emptyView("none", m.noticeTitle, m.detached)
        }
        const key = findIssueKeys(branch, current.projectKey, true)[0]
        if (key === undefined) {
          return emptyView(
            "none",
            m.noticeTitle,
            m.noKeyInBranch(branch, current.projectKey)
          )
        }
        const issue = await jira.getIssue(key, signal)
        view = {
          ...emptyView("issue"),
          key: issue.key,
          heading: `${issue.key} · ${issue.summary}`,
          statusName: issue.status,
          assignee: m.assigneeLine(issue.assignee),
          branch: m.branchLine(branch),
          description: cut(issue.description, 2_000),
          url: issue.url,
          draft: m.draft(issue.key, issue.summary),
        }
      } catch (error) {
        return emptyView("error", m.failureTitle, describe(error))
      }
      return view
    }
  )

  // In another language, replace the package's English spec.
  if (m !== messagesFor("en")) {
    codeg.panels.post(CURRENT_ISSUE, { spec: currentIssueSpec(m) })
  }

  // Started, not awaited (see the top of the file).
  void refreshBadge()
  const timer = setInterval(() => void refreshBadge(), REFRESH_MS)
  unref(timer)
  stoppers.add(() => clearInterval(timer))
}

export default defineExtension({
  activate(codeg) {
    activateJira(codeg)
  },
  deactivate() {
    for (const stop of stoppers) stop()
    stoppers.clear()
  },
})
