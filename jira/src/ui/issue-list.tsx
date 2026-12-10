// The list view (prototype A): one row per issue in the Forge page's shape
// (type glyph, title and labels, a meta line; status, assignee and the
// row's action on the right), and the pager under it.

import {
  Button,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
} from "@spacering-net/codeg-extension/ui"
import { CirclePlay, TriangleAlert } from "lucide-react"

import type { IssueRow } from "../protocol.js"
import {
  Initials,
  PriorityIcon,
  ROW_ACTION,
  StatusPill,
  TaskChip,
  TypeIcon,
  latestTask,
  useEnv,
} from "./common.js"
import { relativeTime } from "./strings.js"

export const PAGE_SIZES = [25, 50, 100] as const

const LABEL_CAP = 3

export function IssueRowItem({
  issue,
  onOpen,
  onStart,
}: {
  issue: IssueRow
  onOpen: () => void
  onStart: () => void
}) {
  const { host, t, locale } = useEnv()
  const task = latestTask(issue.tasks)
  return (
    <div className="group flex min-w-0 items-start gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40" data-issue={issue.key}>
      <span className="flex h-5 shrink-0 items-center">
        <TypeIcon type={issue.type} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpen}
            title={issue.summary}
            className="truncate text-start text-sm font-medium hover:underline"
          >
            {issue.summary}
          </button>
          {issue.labels.slice(0, LABEL_CAP).map((label) => (
            <span
              key={label}
              className="inline-flex h-4 shrink-0 items-center rounded-full border border-border bg-input/30 px-2 text-3xs text-muted-foreground"
            >
              {label}
            </span>
          ))}
        </div>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
          <button
            type="button"
            title={t.openInJira}
            onClick={() => host.openUrl(issue.url)}
            className="shrink-0 font-mono transition-colors hover:text-foreground hover:underline"
          >
            {issue.key}
          </button>
          {issue.priority !== null ? (
            <span className="inline-flex shrink-0 items-center gap-0.5">
              · <PriorityIcon priority={issue.priority} />
              {issue.priority.name}
            </span>
          ) : null}
          {issue.reporter !== null ? (
            <span className="min-w-0 truncate">· {t.reportedBy(issue.reporter.displayName)}</span>
          ) : null}
          <span className="shrink-0">· {relativeTime(issue.updated, locale, t)}</span>
          {issue.parentKey !== null ? <span className="shrink-0">· {t.parentKey(issue.parentKey)}</span> : null}
          {issue.statusUnsynced ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-1.5 text-3xs leading-4 text-amber-700 dark:text-amber-400">
              <TriangleAlert className="size-3" aria-hidden />
              {t.statusUnsynced}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-center sm:gap-4">
        <StatusPill status={issue.status} />
        <Initials
          name={issue.assignee?.displayName ?? null}
          title={issue.assignee === null ? t.unassigned : t.assigneeIs(issue.assignee.displayName)}
        />
        {task !== null ? (
          <TaskChip task={task} onClick={() => host.open("task", task.id)} />
        ) : (
          <Button type="button" size="sm" variant="secondary" className={ROW_ACTION} onClick={onStart}>
            <CirclePlay className="size-3.5" aria-hidden />
            {t.start}
          </Button>
        )}
      </div>
    </div>
  )
}

export function ListSkeleton() {
  return (
    <div className="flex flex-col divide-y divide-border/40">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-start gap-3 px-4 py-2.5">
          <Skeleton className="mt-0.5 size-3.5 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4" style={{ width: `${45 + ((i * 37) % 40)}%` }} />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-7 w-16 shrink-0 self-center rounded-full" />
        </div>
      ))}
    </div>
  )
}

/** Cursor paging: Jira gives the next page's cursor, not page numbers. */
export function ListFooter({
  page,
  hasNext,
  total,
  pageSize,
  busy,
  onPage,
  onPageSize,
}: {
  /** 0-based. */
  page: number
  hasNext: boolean
  total: number | null
  pageSize: number
  busy: boolean
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}) {
  const { t } = useEnv()
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-border/60 px-4 py-2">
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              aria-label={t.previousPage}
              title={t.previousPage}
              disabled={busy || page <= 0}
              onClick={() => onPage(page - 1)}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink isActive disabled>
              {page + 1}
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              aria-label={t.nextPage}
              title={t.nextPage}
              disabled={busy || !hasNext}
              onClick={() => onPage(page + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      <Separator orientation="vertical" className="!h-5" />
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>{t.pageSize}</span>
        <Select value={String(pageSize)} onValueChange={(value) => onPageSize(Number.parseInt(value, 10))}>
          <SelectTrigger size="sm" aria-label={t.pageSize} className="h-7 w-auto gap-1 rounded-full px-2.5 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {total !== null ? <span className="tabular-nums">{t.total(total)}</span> : null}
      </div>
    </div>
  )
}
