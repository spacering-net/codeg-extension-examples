// The board view (prototype A, board): the columns of one of the project's
// Jira boards (agile API) with the issues of the current query in them.
// Dropping a card in another column moves it with a transition into one of
// that column's statuses: one without required fields runs at once; a
// choice, or required fields, goes through the transition form.

import { useEffect, useRef, useState } from "react"
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
} from "@spacering-net/codeg-extension/ui"
import { CirclePlay, KanbanSquare, TriangleAlert } from "lucide-react"

import type { IssueRow, SearchQuery, StatusRef, TransitionInfo } from "../protocol.js"
import {
  ErrorState,
  Initials,
  PILL_SELECT,
  PriorityIcon,
  TaskChip,
  TypeIcon,
  errorText,
  latestTask,
  useEnv,
  useLoad,
} from "./common.js"
import { needsInput } from "./transition-dialog.js"

/** How many issues a board shows (one page). */
const BOARD_SIZE = 100

const COLUMN_BAR: Record<StatusRef["category"], string> = {
  new: "bg-muted-foreground/50",
  indeterminate: "bg-blue-500",
  done: "bg-emerald-500",
  "": "bg-muted-foreground/50",
}

export interface BoardColumn {
  name: string
  statusIds: string[]
}

/** The issues of each column, in column order; others are left out. */
export function columnsWithIssues(
  columns: BoardColumn[],
  issues: IssueRow[]
): { column: BoardColumn; issues: IssueRow[] }[] {
  return columns.map((column) => ({
    column,
    issues: issues.filter((issue) => column.statusIds.includes(issue.status.id)),
  }))
}

export function BoardView({
  siteId,
  projectKey,
  query,
  refreshKey,
  onLoading,
  onOpen,
  onStart,
  onTransition,
  onReAuth,
  onRemoveProject,
}: {
  siteId: string
  projectKey: string | null
  query: SearchQuery
  /** Changes when the page refreshes. */
  refreshKey: number
  /** Told whether the issues are loading (the header's refresh spins). */
  onLoading?: (loading: boolean) => void
  onOpen: (key: string) => void
  onStart: (key: string) => void
  onTransition: (key: string, transitions: TransitionInfo[], after: () => void, title?: string) => void
  onReAuth: (siteId: string) => void
  /** For a configured project the site no longer has. */
  onRemoveProject?: (siteId: string, projectKey: string) => void
}) {
  const { host, t } = useEnv()
  // What was loaded for another site, project or board is not shown (nor
  // dragged: a key means another issue on another site).
  const scope = `${siteId}|${projectKey ?? ""}`
  const boards = useLoad(
    projectKey === null ? null : `${scope}|${refreshKey}`,
    (signal) => host.request("boards", { siteId, projectKey: projectKey ?? "" }, signal),
    scope
  )
  const [picked, setPicked] = useState<{ scope: string; boardId: string } | null>(null)
  // The picked board while the list still has it, else the first.
  const listed = boards.data?.boards ?? []
  const boardId =
    picked !== null && picked.scope === scope && listed.some((board) => board.id === picked.boardId)
      ? picked.boardId
      : (listed[0]?.id ?? null)

  const columnsKey = boardId === null ? null : `${scope}|${boardId}|${refreshKey}`
  const columns = useLoad(
    columnsKey,
    (signal) => host.request("boardColumns", { siteId, boardId: boardId ?? "" }, signal),
    // A refresh keeps the columns shown while they load again.
    boardId === null ? undefined : `${scope}|${boardId}`
  )
  const issues = useLoad(
    projectKey === null ? null : JSON.stringify({ siteId, projectKey, query, refreshKey }),
    (signal) => host.request("search", { ...query, siteId, projectKey, pageSize: BOARD_SIZE }, signal),
    scope
  )
  const failure = boards.error ?? columns.error ?? issues.error
  // Busy while the board shows its skeleton (until its columns and issues
  // have both come, with no gap between the board list and its columns) and
  // while any part of it loads again; not once it shows an error (a part
  // still loading changes nothing there).
  const waiting =
    projectKey !== null &&
    !(boards.data !== undefined && boards.data.boards.length === 0) &&
    (columns.data === undefined || issues.data === undefined)
  const loading =
    failure === undefined && (waiting || boards.loading || columns.loading || issues.loading)
  useEffect(() => {
    onLoading?.(loading)
  }, [loading])
  /** The card being dragged, with the scope it was shown in. */
  const dragged = useRef<{ scope: string; key: string } | null>(null)
  const [target, setTarget] = useState<string | null>(null)

  if (projectKey === null) {
    return <BoardHint icon text={t.pickProjectForBoard} />
  }
  if (failure !== undefined) {
    return (
      <ErrorState
        error={failure}
        onRetry={() => {
          boards.reload()
          columns.reload()
          issues.reload()
        }}
        onReAuth={onReAuth}
        onRemoveProject={onRemoveProject}
      />
    )
  }
  if (boards.data !== undefined && boards.data.boards.length === 0) {
    return <BoardHint icon text={t.noBoards} />
  }

  // The board picker's row, the same while the board loads and once it is
  // there (the columns do not move when they come).
  const header = (
    <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 pt-3">
      {boards.data === undefined ? (
        <Skeleton className="h-8 w-40 rounded-full" />
      ) : (
        <Select value={boardId ?? ""} onValueChange={(id) => setPicked({ scope, boardId: id })}>
          <SelectTrigger size="sm" aria-label={t.board} className={cn(PILL_SELECT, "bg-muted/70")}>
            <KanbanSquare className="size-3.5" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {boards.data.boards.map((board) => (
              <SelectItem key={board.id} value={board.id}>
                {board.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <span className="text-2xs text-muted-foreground">{t.boardHint}</span>
    </div>
  )

  if (columns.data === undefined || issues.data === undefined) {
    return (
      <div className="flex min-h-0 flex-1 flex-col" aria-busy>
        {header}
        <BoardSkeleton />
      </div>
    )
  }

  const rows = issues.data.issues

  const move = async (key: string, column: BoardColumn) => {
    const issue = rows.find((row) => row.key === key)
    if (issue === undefined || column.statusIds.includes(issue.status.id)) return
    try {
      const { transitions } = await host.request("transitions", { siteId, key })
      const candidates = transitions.filter((transition) => column.statusIds.includes(transition.to.id))
      const only = candidates[0]
      if (only === undefined) {
        host.toast(t.noTransition(key, column.name), "warning")
        return
      }
      if (candidates.length === 1 && !needsInput(only)) {
        const result = await host.request("transition", { siteId, key, transitionId: only.id })
        if (result.done) {
          host.toast(t.moved(only.to.name), "success")
          issues.reload()
          return
        }
      }
      onTransition(key, candidates, issues.reload, t.moveTitle(key, column.name))
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header}
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-4">
        {columnsWithIssues(columns.data.columns, rows).map(({ column, issues: cards }) => {
          const bar = COLUMN_BAR[cards[0]?.status.category ?? ""]
          return (
            <section
              key={column.name}
              data-column={column.name}
              onDragOver={(event) => {
                event.preventDefault()
                setTarget(column.name)
              }}
              onDragLeave={() => setTarget((current) => (current === column.name ? null : current))}
              onDrop={(event) => {
                event.preventDefault()
                setTarget(null)
                const card = dragged.current
                dragged.current = null
                // A card of another site or project (a drag left over from
                // before a switch) is not this board's issue.
                if (card !== null && card.scope === scope) void move(card.key, column)
              }}
              className={cn(
                "flex min-w-60 flex-1 basis-0 flex-col gap-2 rounded-2xl p-1 transition-colors",
                target === column.name && "bg-muted/60 ring-1 ring-border"
              )}
            >
              <header className="flex items-center gap-2 px-1 py-1 text-xs font-medium">
                <span className={cn("h-3.5 w-0.5 rounded-full", bar)} aria-hidden />
                {column.name}
                <span className="rounded-full bg-muted px-1.5 text-3xs leading-4 text-muted-foreground tabular-nums">
                  {cards.length}
                </span>
              </header>
              {cards.length === 0 ? (
                // As an empty column of Codeg's own board: a dashed box the
                // column's height, saying so.
                <div className="flex min-h-24 flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-muted-foreground/30 bg-muted/20 p-4 text-center">
                  <p className="text-xs text-muted-foreground">{t.emptyColumn(column.name)}</p>
                </div>
              ) : (
                <div className="flex min-h-24 flex-col gap-2 overflow-y-auto">
                  {cards.map((issue) => (
                    <BoardCard
                      key={issue.key}
                      issue={issue}
                      onOpen={() => onOpen(issue.key)}
                      onStart={() => onStart(issue.key)}
                      onDragStart={() => {
                        dragged.current = { scope, key: issue.key }
                      }}
                      onDragEnd={() => {
                        dragged.current = null
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** The board's columns while they load, where they will be. */
function BoardSkeleton() {
  const cards = [3, 2, 1, 2]
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-hidden p-4" aria-hidden>
      {cards.map((count, column) => (
        <div key={column} className="flex min-w-60 flex-1 basis-0 flex-col gap-2 p-1">
          <div className="flex items-center gap-2 px-1 py-1">
            <Skeleton className="h-3.5 w-0.5 rounded-full" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-4 w-5 rounded-full" />
          </div>
          {Array.from({ length: count }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ))}
    </div>
  )
}

function BoardHint({ text, icon }: { text: string; icon?: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-16 text-center text-sm text-muted-foreground">
      {icon ? <KanbanSquare className="size-6 opacity-40" aria-hidden /> : null}
      <span className="max-w-md text-balance">{text}</span>
    </div>
  )
}

function BoardCard({
  issue,
  onOpen,
  onStart,
  onDragStart,
  onDragEnd,
}: {
  issue: IssueRow
  onOpen: () => void
  onStart: () => void
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const { host, t } = useEnv()
  const task = latestTask(issue.tasks)
  return (
    <div
      draggable
      data-issue={issue.key}
      data-decor-part="card"
      onDragStart={(event) => {
        event.dataTransfer?.setData("text/plain", issue.key)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      className="grid cursor-grab gap-2 rounded-2xl border border-border bg-card px-3 py-2.5 shadow-xs active:cursor-grabbing"
    >
      <div className="flex items-start gap-2">
        <span className="flex h-5 shrink-0 items-center">
          <TypeIcon type={issue.type} />
        </span>
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-start text-sm font-medium hover:underline">
          {issue.summary}
        </button>
        <Initials
          name={issue.assignee?.displayName ?? null}
          title={issue.assignee === null ? t.unassigned : t.assigneeIs(issue.assignee.displayName)}
        />
      </div>
      <div className="flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
        <span className="shrink-0 font-mono">{issue.key}</span>
        {issue.priority !== null ? (
          <>
            <span aria-hidden>·</span>
            <PriorityIcon priority={issue.priority} />
          </>
        ) : null}
        {issue.labels[0] !== undefined ? (
          <>
            <span aria-hidden>·</span>
            <span className="min-w-0 truncate">{issue.labels[0]}</span>
          </>
        ) : null}
      </div>
      {issue.statusUnsynced ? (
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-500/10 px-1.5 text-3xs leading-4 text-amber-700 dark:text-amber-400">
          <TriangleAlert className="size-3" aria-hidden />
          {t.statusUnsynced}
        </span>
      ) : null}
      <div className="flex items-center gap-2 border-t border-border/60 pt-2">
        {task !== null ? (
          <TaskChip task={task} onClick={() => host.open("task", task.id)} className="h-6 px-2.5" />
        ) : (
          <Button type="button" size="xs" variant="ghost" className="rounded-full" onClick={onStart}>
            <CirclePlay aria-hidden />
            {t.start}
          </Button>
        )}
      </div>
    </div>
  )
}
