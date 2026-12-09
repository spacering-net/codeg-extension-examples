// codeg.sentry: production errors from Sentry in Codeg.
//
// - `session.open.before` turns the bundled `sentry` MCP server on only for
//   sessions in a workspace bound to a project (`projectBindings`), passes
//   the project to it (`SENTRY_PROJECT`) and adds an instruction naming it;
//   everywhere else the server is turned off. (A hook may only enable,
//   disable or parameterize the MCP servers its own manifest declares.) The
//   token reaches the server through the manifest's `${setting:token}`, never
//   through this process.
// - The status bar counts the errors first seen in the last 24 hours, in the
//   bound projects (every project when none is bound), refreshed every five
//   minutes.
// - The errors panel (declarative) lists the unresolved errors of the last
//   24 hours; "Hand to agent" starts a conversation with the error.
//
// Nothing in `activate` awaits Codeg: host calls made there wait for the
// handshake.

import {
  CodegError,
  ErrorCode,
  defineExtension,
  type Codeg,
  type SessionOpenOutput,
} from "@spacering-net/codeg-extension"

import {
  bindingFor,
  boundProjects,
  parseBindings,
  type Binding,
} from "./bindings.js"
import { messagesFor, type Messages } from "./messages.js"
import {
  errorsSpec,
  type ErrorItem,
  type ErrorsView,
  type Handoff,
} from "./panel.js"
import {
  SentryClient,
  normalizeBaseUrl,
  type SentryConfig,
  type SentryEventSummary,
  type SentryIssue,
} from "./sentry.js"

const MCP_ID = "sentry"
const STATUS_ITEM = "new-errors-24h"
const ERRORS = "errors"
/** How often the status bar is refreshed. */
const REFRESH_MS = 5 * 60_000
/** How long `session.open.before` waits for a folder's path. */
const HOOK_BUDGET_MS = 1_500
/** The agent used when the folder has no default agent. */
const FALLBACK_AGENT = "claude_code"
/** The panel lists at most this many errors. */
const PANEL_LIMIT = 25

/** Stoppers of the timers of every activation in this process. */
const stoppers = new Set<() => void>()

interface SentrySettings {
  config: SentryConfig | undefined
  bindings: Binding[]
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function cut(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

function text(values: Readonly<Record<string, unknown>>, key: string): string {
  const value = values[key]
  return typeof value === "string" ? value.trim() : ""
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

/** `5 minutes ago`, in Codeg's language. */
function ago(iso: string, locale: string, now = Date.now()): string {
  const then = Date.parse(iso)
  if (!Number.isFinite(then)) return iso
  const minutes = Math.round((then - now) / 60_000)
  let format: Intl.RelativeTimeFormat
  try {
    format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  } catch {
    format = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
  }
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute")
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 48) return format.format(hours, "hour")
  return format.format(Math.round(hours / 24), "day")
}

function fixPrompt(
  issue: SentryIssue,
  event: SentryEventSummary | undefined
): string {
  const lines = [
    `Fix the production error Sentry reports as ${issue.shortId}: ${issue.title}`,
    issue.permalink,
    "",
    `Project: ${issue.project} · Level: ${issue.level} · Events: ${issue.count} · Users: ${issue.userCount}`,
    `First seen: ${issue.firstSeen} · Last seen: ${issue.lastSeen}`,
  ]
  if (issue.culprit !== "") lines.push(`Culprit: ${issue.culprit}`)
  if (event !== undefined) {
    lines.push("", `Latest event ${event.eventId} (${event.dateCreated}):`)
    if (event.message !== "") lines.push(event.message)
    for (const exception of event.exceptions) {
      lines.push(`${exception.type}: ${exception.value}`)
      for (const frame of exception.frames) lines.push(`  at ${frame}`)
    }
    const tags = Object.entries(event.tags)
      .map(([key, value]) => `${key}=${value}`)
      .join(", ")
    if (tags !== "") lines.push(`Tags: ${tags}`)
  }
  lines.push(
    "",
    "Find the cause in this repository and fix it. Add a test that reproduces the error if you can, then summarize the cause and the fix."
  )
  return cut(lines.join("\n"), 20_000)
}

function activateSentry(codeg: Codeg): void {
  let m: Messages = messagesFor(codeg.locale)

  const readSettings = (
    values: Readonly<Record<string, unknown>>
  ): SentrySettings => {
    const { bindings, problems } = parseBindings(
      text(values, "projectBindings")
    )
    for (const problem of problems) {
      codeg.log.warn(
        `projectBindings, line ${problem.line}: skipped (write \`<folder path> = <project slug>\`)`,
        { line: problem.line, text: problem.text }
      )
    }
    const baseUrl = normalizeBaseUrl(
      text(values, "baseUrl") || "https://sentry.io"
    )
    const org = text(values, "org")
    const token = text(values, "token")
    const config =
      baseUrl === undefined || org === "" || token === ""
        ? undefined
        : { baseUrl, org, token }
    return { config, bindings }
  }

  let settings = readSettings(codeg.settings.initial)

  /** A folder's path; `undefined` when it cannot be read in time. */
  const folderPath = async (folderId: string | null | undefined) => {
    if (typeof folderId !== "string" || folderId === "") return undefined
    const folder = await within(
      codeg.folders.get({ id: folderId }),
      HOOK_BUDGET_MS
    )
    return folder?.path
  }

  // ---- session.open.before --------------------------------------------------

  codeg.hooks.on("session.open.before", async (input) => {
    const current = settings
    const off: SessionOpenOutput = { mcp: [{ id: MCP_ID, enabled: false }] }
    if (current.config === undefined || current.bindings.length === 0)
      return off
    let binding =
      typeof input.workingDir === "string" && input.workingDir !== ""
        ? bindingFor(input.workingDir, current.bindings)
        : undefined
    if (binding === undefined) {
      const path = await folderPath(input.folderId)
      if (path !== undefined) binding = bindingFor(path, current.bindings)
    }
    if (binding === undefined) return off
    const on: SessionOpenOutput = {
      mcp: [
        { id: MCP_ID, enabled: true, env: { SENTRY_PROJECT: binding.project } },
      ],
      instructions: [m.instruction(binding.project, current.config.org)],
    }
    return on
  })

  // ---- the status bar -------------------------------------------------------

  const refreshStatus = async (): Promise<void> => {
    const current = settings
    const config = current.config
    if (config === undefined) {
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.notConfiguredShort,
        icon: "bug",
        tone: "neutral",
        tooltip: m.notConfigured,
      })
      return
    }
    const projects = boundProjects(current.bindings)
    const scope = projects.length === 0 ? m.allProjects : projects.join(", ")
    try {
      const { issues, hits } = await new SentryClient(config).listIssues({
        projects,
        query: "is:unresolved firstSeen:-24h",
        statsPeriod: "24h",
        sort: "new",
        limit: 100,
      })
      if (current !== settings) return
      const count = hits ?? issues.length
      const shown =
        hits === undefined && issues.length >= 100 ? "100+" : String(count)
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.newErrors(shown),
        icon: "bug",
        tone: count > 0 ? "warning" : "neutral",
        tooltip: m.newErrorsTooltip(scope),
      })
    } catch (error) {
      codeg.log.warn("could not count the new errors", {
        error: describe(error),
      })
      if (current !== settings) return
      codeg.statusBar.set(STATUS_ITEM, {
        text: m.notConfiguredShort,
        icon: "bug",
        tone: "neutral",
        tooltip: m.unreachable(describe(error)),
      })
    }
  }

  // Codeg's interface language changed: later answers use the new one, the
  // panel's labels are replaced and the status bar says it again.
  codeg.onDidChangeLocale((locale) => {
    m = messagesFor(locale)
    codeg.panels.post(ERRORS, { spec: errorsSpec(m) })
    void refreshStatus()
  })

  // ---- the errors panel -----------------------------------------------------

  const itemOf = (issue: SentryIssue): ErrorItem => ({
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
    level: issue.level,
  })

  /** The list for a folder (its bound project), or for every bound project. */
  const loadView = async (
    folderId: string | null | undefined,
    signal?: AbortSignal
  ): Promise<ErrorsView> => {
    const current = settings
    const config = current.config
    if (config === undefined) {
      return {
        status: "unconfigured",
        title: m.idleTitle,
        message: m.notConfigured,
        scope: "",
        items: [],
      }
    }
    let projects = boundProjects(current.bindings)
    const path = await folderPath(folderId)
    const binding =
      path === undefined ? undefined : bindingFor(path, current.bindings)
    if (binding !== undefined) projects = [binding.project]
    const scope = m.scope(
      projects.length === 0 ? m.allProjects : projects.join(", ")
    )
    try {
      const { issues } = await new SentryClient(config).listIssues(
        {
          projects,
          query: "is:unresolved",
          statsPeriod: "24h",
          sort: "date",
          limit: PANEL_LIMIT,
        },
        signal
      )
      if (issues.length === 0) {
        return {
          status: "empty",
          title: m.emptyTitle,
          message: m.emptyMessage,
          scope,
          items: [],
        }
      }
      return {
        status: "ok",
        title: "",
        message: "",
        scope,
        items: issues.map(itemOf),
      }
    } catch (error) {
      return {
        status: "error",
        title: m.failureTitle,
        message: describe(error),
        scope,
        items: [],
      }
    }
  }

  const handoffError = (message: string): Handoff => ({
    status: "error",
    conversationId: null,
    title: m.failureTitle,
    message,
  })

  codeg.panels.handle(ERRORS, {
    load: (_input, { where, signal }) => loadView(where.folderId, signal),

    fix: async (input, { where, signal }): Promise<Handoff> => {
      const issueId =
        typeof input === "string"
          ? input
          : input !== null &&
              typeof input === "object" &&
              typeof (input as { issueId?: unknown }).issueId === "string"
            ? (input as { issueId: string }).issueId
            : undefined
      if (issueId === undefined || issueId === "") {
        throw new CodegError(
          ErrorCode.InvalidParams,
          "the issue id is required"
        )
      }
      const config = settings.config
      if (config === undefined) return handoffError(m.notConfigured)
      const folderId = where.folderId
      if (typeof folderId !== "string" || folderId === "") {
        return handoffError(m.noFolder)
      }
      try {
        const client = new SentryClient(config)
        const [issue, event] = await Promise.all([
          client.getIssue(issueId, signal),
          client.getEvent(issueId, "latest", signal).catch((error: unknown) => {
            codeg.log.debug("could not read the latest event", {
              error: describe(error),
            })
            return undefined
          }),
        ])
        const folder = await codeg.folders.get({ id: folderId }, { signal })
        const created = await codeg.conversations.create({
          folderId,
          agent: folder.defaultAgent ?? FALLBACK_AGENT,
          title: cut(`Fix ${issue.shortId}: ${issue.title}`, 120),
        })
        const sent = await codeg.conversations.sendPrompt({
          id: created.id,
          text: fixPrompt(issue, event),
        })
        if (sent.kind === "denied") {
          return {
            status: "denied",
            conversationId: created.id,
            title: m.deniedTitle,
            message: sent.reason,
          }
        }
        return {
          status: "sent",
          conversationId: created.id,
          title: m.sentTitle,
          message: m.sent(issue.shortId),
        }
      } catch (error) {
        return handoffError(describe(error))
      }
    },
  })

  // ---- settings, startup ----------------------------------------------------

  codeg.settings.onDidChange(({ values }) => {
    settings = readSettings(values)
    void refreshStatus()
  })

  // In another language, replace the package's English spec.
  if (m !== messagesFor("en")) {
    codeg.panels.post(ERRORS, { spec: errorsSpec(m) })
  }

  // Started, not awaited (see the top of the file). The panel gets a first
  // list of every bound project, so it is not empty when opened.
  void refreshStatus()
  if (settings.config !== undefined) {
    void loadView(undefined).then((view) => {
      if (view.status !== "error") {
        codeg.panels.post(ERRORS, { state: { "/view": view } })
      }
    })
  }
  const timer = setInterval(() => void refreshStatus(), REFRESH_MS)
  unref(timer)
  stoppers.add(() => clearInterval(timer))
}

export default defineExtension({
  activate(codeg) {
    activateSentry(codeg)
  },
  deactivate() {
    for (const stop of stoppers) stop()
    stoppers.clear()
  },
})
