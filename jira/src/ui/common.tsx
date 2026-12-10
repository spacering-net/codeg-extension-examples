// Pieces every part of the Jira page shares: the page's environment
// (host, texts, locale), loading, errors, and the small visual vocabulary
// of an issue (type, priority, status, people, a task chip) in Codeg's
// Forge style.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import type { TaskStatus } from "@spacering-net/codeg-extension"
import { isCodegError } from "@spacering-net/codeg-extension/frame"
import { Button, cn } from "@spacering-net/codeg-extension/ui"
import {
  Bookmark,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  Circle,
  CornerDownRight,
  Equal,
  FolderX,
  Info,
  KeyRound,
  ListTodo,
  LoaderCircle,
  SquareCheck,
  TriangleAlert,
  UserRound,
  Zap,
} from "lucide-react"

import type {
  JiraErrorData,
  NamedRef,
  SiteInfo,
  StatusRef,
  TaskBrief,
} from "../protocol.js"
import type { PageHost } from "./host.js"
import type { Strings } from "./strings.js"

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

export interface PageEnv {
  host: PageHost
  t: Strings
  locale: string
  sites: SiteInfo[]
}

const EnvContext = createContext<PageEnv | null>(null)

export function EnvProvider({ value, children }: { value: PageEnv; children: ReactNode }) {
  return <EnvContext.Provider value={value}>{children}</EnvContext.Provider>
}

export function useEnv(): PageEnv {
  const env = useContext(EnvContext)
  if (env === null) throw new Error("useEnv outside EnvProvider")
  return env
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export interface Loaded<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  reload: () => void
}

/**
 * Runs `load` when `key` changes (or `reload()` is called), dropping the
 * answers of superseded runs. `key === null`: nothing to load. The last
 * answer stays while the next one loads, unless it was loaded for another
 * `scope` (e.g. another site): then there is no data until the new answer.
 */
export function useLoad<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
  scope?: string
): Loaded<T> {
  const [state, setState] = useState<{
    data: T | undefined
    scope: string | undefined
    error: unknown
    loading: boolean
  }>({
    data: undefined,
    scope: undefined,
    error: undefined,
    loading: key !== null,
  })
  const [tick, setTick] = useState(0)
  const loadRef = useRef(load)
  loadRef.current = load
  const scopeRef = useRef(scope)
  scopeRef.current = scope
  useEffect(() => {
    if (key === null) {
      setState({ data: undefined, scope: undefined, error: undefined, loading: false })
      return
    }
    const controller = new AbortController()
    const loadScope = scopeRef.current
    setState((previous) => ({ ...previous, error: undefined, loading: true }))
    loadRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setState({ data, scope: loadScope, error: undefined, loading: false })
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState((previous) => ({ ...previous, error, loading: false }))
      }
    )
    return () => controller.abort()
  }, [key, tick])
  const reload = useCallback(() => setTick((n) => n + 1), [])
  const data = scope === undefined || state.scope === scope ? state.data : undefined
  return { data, error: state.error, loading: state.loading, reload }
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Jira's side of a failed request, when it was Jira that failed. */
export function jiraError(error: unknown): JiraErrorData | null {
  if (!isCodegError(error)) return null
  const data = error.data as Partial<JiraErrorData> | null | undefined
  return data !== null && typeof data === "object" && typeof data.reason === "string"
    ? (data as JiraErrorData)
    : null
}

export function errorText(error: unknown, t: Strings): string {
  if (error instanceof Error && error.message !== "") return error.message
  return t.failed
}

/** A failed load: what went wrong, and the way out. */
export function ErrorState({
  error,
  onRetry,
  onReAuth,
  onRemoveProject,
}: {
  error: unknown
  onRetry?: () => void
  /** For a refused token: opens the site's settings. */
  onReAuth?: (siteId: string) => void
  /** For a configured project the site no longer has: takes it off the list. */
  onRemoveProject?: (siteId: string, projectKey: string) => void
}) {
  const { t } = useEnv()
  const jira = jiraError(error)
  const reAuth = jira?.reason === "unauthorized" && jira.siteId !== null && onReAuth !== undefined
  const missing =
    jira?.reason === "projectMissing" && jira.siteId !== null && jira.projectKey !== undefined
      ? { siteId: jira.siteId, projectKey: jira.projectKey }
      : null
  const Icon = reAuth ? KeyRound : missing !== null ? FolderX : TriangleAlert
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center text-sm text-muted-foreground">
      <Icon className="size-6 opacity-50" aria-hidden />
      <p className="max-w-md text-balance">{errorText(error, t)}</p>
      {reAuth ? (
        <Button size="sm" onClick={() => onReAuth(jira.siteId ?? "")}>
          {t.reAuth}
        </Button>
      ) : missing !== null && onRemoveProject !== undefined ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => onRemoveProject(missing.siteId, missing.projectKey)}>
            {t.removeMissingProject(missing.projectKey)}
          </Button>
          {onRetry !== undefined ? (
            <Button size="sm" variant="ghost" onClick={onRetry}>
              {t.retry}
            </Button>
          ) : null}
        </div>
      ) : onRetry !== undefined ? (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          {t.retry}
        </Button>
      ) : null}
    </div>
  )
}

/** An inline error line under a form or an item. */
export function ErrorLine({ error }: { error: unknown }) {
  const { t } = useEnv()
  if (error === undefined || error === null) return null
  return <p className="text-xs text-destructive">{typeof error === "string" ? error : errorText(error, t)}</p>
}

// ---------------------------------------------------------------------------
// Shapes shared with Codeg's Forge page
// ---------------------------------------------------------------------------

/** A pill in the toolbar. */
export const PILL =
  "h-8 gap-1.5 rounded-full bg-muted/70 px-3 text-[0.8125rem] font-medium hover:bg-muted"

/** A select trigger in the toolbar. */
export const PILL_SELECT =
  "h-8 w-auto gap-1.5 rounded-full border-transparent px-3 text-[0.8125rem] font-medium shadow-none hover:bg-muted"

/** The row's action: "Start" or the task chip, one shape. */
export const ROW_ACTION = "h-7 shrink-0 gap-1.5 rounded-full px-3 text-xs font-medium"

/** A toggled pill. */
export const PILL_ON = "bg-primary/10 text-primary hover:bg-primary/15 dark:hover:bg-primary/15"

// ---------------------------------------------------------------------------
// Issue vocabulary
// ---------------------------------------------------------------------------

const STATUS_DOT: Record<StatusRef["category"], string> = {
  new: "bg-muted-foreground/60",
  indeterminate: "bg-blue-500",
  done: "bg-emerald-500",
  "": "bg-muted-foreground/60",
}

/** A Jira status: its name with its category's colour. */
export function StatusPill({ status, className }: { status: StatusRef; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-2 text-2xs font-medium",
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", STATUS_DOT[status.category])} aria-hidden />
      {status.name}
    </span>
  )
}

/** A Jira status's category colour, as a dot. */
export function StatusDot({ status }: { status: StatusRef }) {
  return <span className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status.category])} aria-hidden />
}

/** An issue type's icon, by its name (Jira's icons are not loadable here). */
export function TypeIcon({ type, className }: { type: NamedRef | null; className?: string }) {
  const name = type?.name.toLowerCase() ?? ""
  const label = type?.name
  const icon = (Icon: typeof Bug, tone: string) => (
    <Icon className={cn("size-3.5 shrink-0", tone, className)} role="img" aria-label={label} />
  )
  if (/bug|缺陷|故障/.test(name)) return icon(Bug, "text-rose-600 dark:text-rose-400")
  if (/sub|子任务/.test(name)) return icon(CornerDownRight, "text-sky-500")
  if (/story|故事|需求/.test(name)) return icon(Bookmark, "text-emerald-600 dark:text-emerald-400")
  if (/epic|史诗/.test(name)) return icon(Zap, "text-violet-500")
  if (/task|任务/.test(name)) return icon(SquareCheck, "text-sky-500")
  return icon(Circle, "text-muted-foreground")
}

/** A priority's icon, by its name (Jira's default five, in English or Chinese). */
export function PriorityIcon({ priority }: { priority: NamedRef | null }) {
  if (priority === null) return null
  const name = priority.name.toLowerCase()
  const label = priority.name
  const icon = (Icon: typeof Bug, tone: string) => (
    <Icon className={cn("size-3.5 shrink-0", tone)} role="img" aria-label={label} />
  )
  if (/highest|blocker|最高/.test(name)) return icon(ChevronsUp, "text-rose-600")
  if (/high|critical|major|高/.test(name)) return icon(ChevronUp, "text-orange-500")
  if (/lowest|trivial|最低/.test(name)) return icon(ChevronsDown, "text-sky-500")
  if (/low|minor|低/.test(name)) return icon(ChevronDown, "text-sky-500")
  return icon(Equal, "text-amber-500")
}

/**
 * A person as their initials (Jira's avatars are not loadable here); no one
 * (unassigned) as an empty, dashed avatar. `title` says whose it is.
 */
export function Initials({
  name,
  title,
  className,
}: {
  name: string | null
  title?: string
  className?: string
}) {
  const { t } = useEnv()
  if (name === null || initialsOf(name) === "") {
    return (
      <span
        title={title ?? t.unassigned}
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/50 text-muted-foreground",
          className
        )}
      >
        <UserRound className="size-3" aria-hidden />
      </span>
    )
  }
  return (
    <span
      title={title ?? name}
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-3xs font-semibold text-primary",
        className
      )}
    >
      {initialsOf(name)}
    </span>
  )
}

export function initialsOf(name: string): string {
  const trimmed = name.trim()
  if (trimmed === "") return ""
  const first = Array.from(trimmed)[0] ?? ""
  // CJK names: the first character; others: up to two initials.
  if (/[\u3000-\u9fff\uac00-\ud7af]/.test(first)) return first
  const words = trimmed.split(/\s+/)
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase()
}

const ACTIVE: readonly TaskStatus[] = ["queued", "preparing", "running", "merging"]

/** A task's status as a pill, "Task running". */
export function TaskChip({
  task,
  onClick,
  className,
}: {
  task: TaskBrief
  onClick?: () => void
  className?: string
}) {
  const { t } = useEnv()
  const status = task.status
  const tone = ACTIVE.includes(status)
    ? "bg-muted text-foreground hover:bg-muted/80"
    : status === "review" || status === "awaitingInput"
      ? "border-amber-500/45 bg-amber-500/5 text-amber-600 hover:bg-amber-500/10 dark:border-amber-400/40 dark:text-amber-400"
      : status === "failed"
        ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
        : status === "done"
          ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
          : "bg-muted text-muted-foreground hover:bg-muted/80"
  const icon = ACTIVE.includes(status) ? (
    <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
  ) : status === "done" ? (
    <Check className="size-3.5" aria-hidden />
  ) : (
    <ListTodo className="size-3.5" aria-hidden />
  )
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      title={`${task.title} · ${t.viewTask}`}
      className={cn(ROW_ACTION, "border border-transparent", tone, className)}
      onClick={onClick}
    >
      {icon}
      {t.taskChip(status)}
    </Button>
  )
}

/** The task an issue's chip shows: the newest that is not archived. */
export function latestTask(tasks: TaskBrief[]): TaskBrief | null {
  let latest: TaskBrief | null = null
  for (const task of tasks) {
    if (task.archived) continue
    if (latest === null || task.updatedAt > latest.updatedAt) latest = task
  }
  return latest
}

/** A small muted line of information with an icon. */
export function Note({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warning" }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-2xl border px-3 py-2.5 text-xs",
        tone === "warning"
          ? "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400"
          : "border-border bg-muted/30 text-muted-foreground"
      )}
    >
      {tone === "warning" ? (
        <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
      ) : (
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
