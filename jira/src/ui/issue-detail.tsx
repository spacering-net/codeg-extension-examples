// The issue panel (prototype B): a drawer on the right, as Codeg's Forge
// detail sheet. Details (the Codeg tasks of the issue, its fields, the
// description with its attachment images), comments, and subtasks and
// links. Images come only as data URLs from the process (`media`).

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SIDE_PANEL_CONTENT_CLASS,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
} from "@spacering-net/codeg-extension/ui"
import { Markdown } from "@spacering-net/codeg-extension/ui/markdown"
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  CirclePlay,
  Clock,
  ExternalLink,
  GitBranch,
  GitPullRequestArrow,
  Link2,
  ListTodo,
  MessagesSquare,
  Minus,
  Paperclip,
  Plus,
  X,
} from "lucide-react"

import {
  ATTACHMENT_URL_PREFIX,
  type Attachment,
  type IssueComment,
  type IssueDetail as Issue,
  type IssueRelation,
  type TaskBrief,
  type TransitionInfo,
  type UserRef,
} from "../protocol.js"
import {
  ErrorLine,
  ErrorState,
  Initials,
  PriorityIcon,
  ROW_ACTION,
  StatusDot,
  StatusPill,
  TaskChip,
  TypeIcon,
  errorText,
  latestTask,
  useEnv,
  useLoad,
} from "./common.js"
import { relativeTime, shortDate } from "./strings.js"
import { needsInput } from "./transition-dialog.js"

/** Typography for an issue body at the panel's scale (as Forge's). */
const BODY_MARKDOWN =
  "[&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-[0.8125rem] [&_h4]:text-[0.8125rem] " +
  "[&_h1]:mt-4 [&_h2]:mt-4 [&_h3]:mt-3 [&_h4]:mt-3 [&_h1]:mb-1.5 [&_h2]:mb-1.5 [&_h3]:mb-1 [&_h4]:mb-1 " +
  "[&_img]:max-w-full [&_img]:rounded-lg"

export interface IssueActions {
  /** Shows another issue of the same site in the panel. */
  onOpenIssue: (key: string) => void
  onStart: (key: string) => void
  /** The issue changed in Jira (status, fields): the lists refresh. */
  onChanged: () => void
  /**
   * A transition that needs fields (or a choice): the page's form; `title`
   * overrides its heading.
   */
  onTransition: (
    key: string,
    transitions: TransitionInfo[],
    after: () => void,
    title?: string
  ) => void
}

export function IssueDrawer({
  siteId,
  issueKey,
  onClose,
  ...actions
}: IssueActions & { siteId: string; issueKey: string; onClose: () => void }) {
  return (
    <Drawer open swipeDirection="right" onOpenChange={(open) => (open ? undefined : onClose())}>
      <DrawerContent className={SIDE_PANEL_CONTENT_CLASS}>
        <IssueDetail key={`${siteId}|${issueKey}`} siteId={siteId} issueKey={issueKey} {...actions} />
      </DrawerContent>
    </Drawer>
  )
}

function IssueDetail({
  siteId,
  issueKey,
  onOpenIssue,
  onStart,
  onChanged,
  onTransition,
}: IssueActions & { siteId: string; issueKey: string }) {
  const { host, t, locale } = useEnv()
  const loaded = useLoad(`${siteId}|${issueKey}`, (signal) =>
    host.request("issue", { siteId, key: issueKey }, signal)
  )
  const issue = loaded.data
  const changed = () => {
    loaded.reload()
    onChanged()
  }

  if (issue === undefined) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <DrawerTitle className="px-5 pt-5 font-mono text-sm">{issueKey}</DrawerTitle>
        {loaded.error !== undefined ? (
          <ErrorState error={loaded.error} onRetry={loaded.reload} />
        ) : (
          <div className="grid gap-3 p-5">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        )}
      </div>
    )
  }

  const task = latestTask(issue.tasks)
  const copyKey = async () => {
    host.toast((await host.copy(issue.key)) ? t.copied : t.copyFailed)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* `pe-14` clears the close button in the corner. */}
      <div className="flex shrink-0 items-start gap-3 border-b border-border/60 px-5 py-4 pe-14">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-muted/40">
          <TypeIcon type={issue.type} className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <DrawerTitle className="min-w-0 text-[0.9375rem] leading-5 font-semibold break-words">
            {issue.summary}
          </DrawerTitle>
          {/* What the issue is; who and what it holds are the fields below. */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.6875rem] text-muted-foreground">
            <span className={cn("font-medium", STATUS_TEXT[issue.status.category])}>{issue.status.name}</span>
            <MetaDot />
            <button
              type="button"
              title={t.copyKey}
              onClick={() => void copyKey()}
              className="font-mono transition-colors hover:text-foreground hover:underline"
            >
              {issue.key}
            </button>
            {issue.type !== null ? (
              <>
                <MetaDot />
                <span>{issue.type.name}</span>
              </>
            ) : null}
            <MetaDot />
            <span title={shortDate(issue.updated, locale)}>{t.updated(relativeTime(issue.updated, locale, t))}</span>
          </div>
        </div>
      </div>

      <Tabs defaultValue="details" className="min-h-0 flex-1 gap-0">
        <div className="shrink-0 border-b border-border/60 px-5 py-2">
          <TabsList className="w-full">
            <TabsTrigger value="details" className="text-[0.8125rem]">
              {t.tabDetails}
            </TabsTrigger>
            <TabsTrigger value="comments" className="text-[0.8125rem]">
              {t.tabComments}
              <Count value={issue.commentCount} />
            </TabsTrigger>
            <TabsTrigger value="links" className="text-[0.8125rem]">
              {t.tabLinks}
              <Count value={issue.subtasks.length + issue.links.length + (issue.parent === null ? 0 : 1)} />
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="details" className="min-h-0 overflow-y-auto px-5 py-4">
          <DetailsTab siteId={siteId} issue={issue} onChanged={changed} onTransition={onTransition} />
        </TabsContent>
        <TabsContent value="comments" className="min-h-0 overflow-y-auto px-5 py-4">
          <CommentsTab siteId={siteId} issue={issue} />
        </TabsContent>
        <TabsContent value="links" className="min-h-0 overflow-y-auto px-5 py-4">
          <LinksTab issue={issue} onOpenIssue={onOpenIssue} />
        </TabsContent>
      </Tabs>

      <div className="flex shrink-0 items-center gap-2 border-t border-border/60 px-5 py-3">
        <Button
          variant="ghost"
          size="sm"
          className={cn(ROW_ACTION, "-ms-3 text-muted-foreground hover:text-foreground")}
          onClick={() => host.openUrl(issue.url)}
        >
          <ExternalLink className="size-3.5" aria-hidden />
          {t.openInJira}
        </Button>
        <div className="ms-auto">
          {task !== null ? (
            <TaskChip task={task} onClick={() => host.open("task", task.id)} />
          ) : (
            <Button size="sm" variant="secondary" className={ROW_ACTION} onClick={() => onStart(issue.key)}>
              <CirclePlay className="size-3.5" aria-hidden />
              {t.start}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** The separator of the header's line, the same space on both sides. */
function MetaDot() {
  return (
    <span aria-hidden className="text-muted-foreground/60">
      ·
    </span>
  )
}

function Count({ value }: { value: number }) {
  if (value <= 0) return null
  return (
    <span className="rounded-full bg-muted px-1.5 text-3xs leading-4 font-medium text-muted-foreground tabular-nums">
      {value}
    </span>
  )
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-[0.6875rem] text-muted-foreground">
        <h3 className="font-medium tracking-wide uppercase">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------------

function DetailsTab({
  siteId,
  issue,
  onChanged,
  onTransition,
}: {
  siteId: string
  issue: Issue
  onChanged: () => void
  onTransition: IssueActions["onTransition"]
}) {
  const { host, t, locale } = useEnv()
  const markdown = useAttachmentMarkdown(siteId, issue.descriptionMarkdown, issue.url)
  const tasks = issue.tasks.filter((task) => !task.archived)

  return (
    <div className="grid gap-6">
      {tasks.length > 0 ? (
        <Section title={t.codegTasks}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </Section>
      ) : null}

      {/* The fields as a property list: labels in one column, values in the
          next, every value starting on the same line whether it can be
          changed (a hover shows it) or not. */}
      <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5">
        <Prop label={t.fStatus}>
          <StatusMenu siteId={siteId} issue={issue} onChanged={onChanged} onTransition={onTransition} />
        </Prop>
        <Prop label={t.fAssignee}>
          <AssigneePicker siteId={siteId} issue={issue} onChanged={onChanged} />
        </Prop>
        <Prop label={t.fPriority}>
          <PriorityPicker siteId={siteId} issue={issue} onChanged={onChanged} />
        </Prop>
        <Prop label={t.fLabels}>
          <LabelEditor siteId={siteId} issue={issue} onChanged={onChanged} />
        </Prop>
        <Prop label={t.fReporter}>
          <span className={STATIC_VALUE}>
            <Person user={issue.reporter} />
          </span>
        </Prop>
        <Prop label={t.fCreated}>
          <span className={STATIC_VALUE}>
            <Lead>
              <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden />
            </Lead>
            {shortDate(issue.created, locale)}
          </span>
        </Prop>
        <Prop label={t.fUpdated}>
          <span className={STATIC_VALUE} title={shortDate(issue.updated, locale)}>
            <Lead>
              <Clock className="size-3.5 text-muted-foreground" aria-hidden />
            </Lead>
            {relativeTime(issue.updated, locale, t)}
          </span>
        </Prop>
      </dl>

      <Section title={t.description}>
        {issue.descriptionMarkdown.trim() === "" ? (
          <p className="text-[0.8125rem] text-muted-foreground">{t.noDescription}</p>
        ) : (
          <Markdown className={cn(BODY_MARKDOWN, "text-[0.8125rem] leading-relaxed")} onOpenLink={host.openUrl}>
            {markdown}
          </Markdown>
        )}
      </Section>

      {issue.attachments.length > 0 ? (
        <Section title={t.attachments}>
          <div className="divide-y divide-border/60 rounded-2xl border border-border">
            {issue.attachments.map((attachment) => (
              <AttachmentRow key={attachment.id} siteId={siteId} issueUrl={issue.url} attachment={attachment} />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  )
}

const STATUS_TEXT: Record<Issue["status"]["category"], string> = {
  new: "text-foreground/80",
  indeterminate: "text-blue-600 dark:text-blue-400",
  done: "text-emerald-600 dark:text-emerald-400",
  "": "text-foreground/80",
}

/**
 * A value that opens a menu: its text starts where a plain value's does
 * (`-ms-2` takes back the padding), the hover fills around it, and the
 * chevron shows on hover or while open. Every value leads with a `Lead`
 * (an icon, a dot or an avatar in the same 20px slot), so the texts line up.
 */
const VALUE =
  "group/value -ms-2 inline-flex h-7 max-w-full min-w-0 items-center gap-2 rounded-lg px-2 text-[0.8125rem] outline-none " +
  "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-muted"
/** A value that cannot be changed here, on the same line as `VALUE`'s. */
const STATIC_VALUE = "-ms-2 inline-flex h-7 min-w-0 items-center gap-2 px-2 text-[0.8125rem]"

/** The 20px slot a value's icon, dot or avatar sits in. */
function Lead({ children }: { children: ReactNode }) {
  return <span className="flex size-5 shrink-0 items-center justify-center">{children}</span>
}

function ValueChevron() {
  return (
    <ChevronDown
      className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/value:opacity-100 group-focus-visible/value:opacity-100 group-data-[state=open]/value:opacity-100"
      aria-hidden
    />
  )
}

function Prop({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="flex h-8 items-center self-start text-xs text-muted-foreground">{label}</dt>
      <dd className="flex min-h-8 min-w-0 flex-wrap items-center gap-1">{children}</dd>
    </>
  )
}

function Person({ user }: { user: UserRef | null }) {
  const { t } = useEnv()
  return (
    <>
      <Initials name={user?.displayName ?? null} />
      {user === null ? (
        <span className="text-muted-foreground">{t.unassigned}</span>
      ) : (
        <span className="min-w-0 truncate">{user.displayName}</span>
      )}
    </>
  )
}

function TaskCard({ task }: { task: TaskBrief }) {
  const { host, t, locale } = useEnv()
  return (
    <div className="grid gap-2 rounded-2xl border border-border px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-sm font-medium">{task.title}</span>
        <TaskChip task={task} onClick={() => host.open("task", task.id)} className="h-6" />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted-foreground">
        {task.workBranch !== null ? (
          <span className="inline-flex min-w-0 items-center gap-1 font-mono">
            <GitBranch className="size-3" aria-hidden />
            <span className="truncate">{task.workBranch}</span>
          </span>
        ) : null}
        {task.pullRequestUrl !== null ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 font-mono hover:text-foreground hover:underline"
            onClick={() => host.openUrl(task.pullRequestUrl ?? "")}
          >
            <GitPullRequestArrow className="size-3" aria-hidden />
            {pullRequestLabel(task.pullRequestUrl)}
          </button>
        ) : null}
        <span>{relativeTime(task.updatedAt, locale, t)}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button size="xs" onClick={() => host.open("task", task.id)}>
          <ListTodo aria-hidden />
          {t.viewTask}
        </Button>
        {task.conversationId !== null ? (
          <Button size="xs" variant="secondary" onClick={() => host.open("conversation", task.conversationId ?? "")}>
            <MessagesSquare aria-hidden />
            {t.openConversation}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

/** `owner/repo#12` for a GitHub/GitLab PR URL, else the URL. */
export function pullRequestLabel(url: string): string {
  const match = /^https?:\/\/[^/]+\/(.+?)\/(?:pull|-\/merge_requests)\/(\d+)/.exec(url)
  return match === null ? url : `${match[1]}#${match[2]}`
}

function StatusMenu({
  siteId,
  issue,
  onChanged,
  onTransition,
}: {
  siteId: string
  issue: Issue
  onChanged: () => void
  onTransition: IssueActions["onTransition"]
}) {
  const { host, t } = useEnv()
  const [open, setOpen] = useState(false)
  const transitions = useLoad(open ? `${siteId}|${issue.key}|${issue.status.id}` : null, (signal) =>
    host.request("transitions", { siteId, key: issue.key }, signal)
  )
  const run = async (transition: TransitionInfo) => {
    if (needsInput(transition)) {
      onTransition(issue.key, [transition], onChanged)
      return
    }
    try {
      const result = await host.request("transition", {
        siteId,
        key: issue.key,
        transitionId: transition.id,
      })
      if (result.done) {
        host.toast(t.moved(transition.to.name), "success")
        onChanged()
      } else {
        onTransition(issue.key, [transition], onChanged)
      }
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className={VALUE}>
        <Lead>
          <StatusDot status={issue.status} />
        </Lead>
        <span className="min-w-0 truncate">{issue.status.name}</span>
        <ValueChevron />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t.transitions}</DropdownMenuLabel>
        {transitions.data === undefined ? (
          transitions.error !== undefined ? (
            <p className="px-3 py-2 text-xs text-destructive">{errorText(transitions.error, t)}</p>
          ) : (
            <p className="px-3 py-2 text-xs text-muted-foreground">{t.loading}</p>
          )
        ) : transitions.data.transitions.length === 0 ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">{t.noTransitions}</p>
        ) : (
          transitions.data.transitions.map((transition) => (
            <DropdownMenuItem key={transition.id} onSelect={() => void run(transition)} className="items-start">
              <span className="min-w-0">
                <span className="block">{transition.name}</span>
                <span className="flex flex-wrap items-center gap-1 text-2xs text-muted-foreground">
                  {issue.status.name}
                  <ArrowRight className="size-3" aria-hidden />
                  {transition.to.name}
                  {needsInput(transition)
                    ? ` · ${t.needs(transition.fields.filter((f) => f.required).map((f) => f.name).join(", "))}`
                    : null}
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AssigneePicker({ siteId, issue, onChanged }: { siteId: string; issue: Issue; onChanged: () => void }) {
  const { host, t } = useEnv()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [debounced, setDebounced] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 250)
    return () => clearTimeout(timer)
  }, [query])
  const users = useLoad(open ? `${siteId}|${issue.key}|${debounced}` : null, (signal) =>
    host.request("assignableUsers", { siteId, key: issue.key, query: debounced }, signal)
  )
  const assign = async (assignee: string | null) => {
    setOpen(false)
    try {
      await host.request("assign", { siteId, key: issue.key, assignee })
      onChanged()
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={VALUE}>
        <Person user={issue.assignee} />
        <ValueChevron />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-1 p-2">
        <Input
          value={query}
          autoFocus
          placeholder={t.searchPeople}
          onChange={(event) => setQuery(event.target.value)}
          className="h-8 text-xs"
        />
        <div className="grid max-h-56 overflow-y-auto py-1">
          <MenuButton onClick={() => void assign("me")}>{t.assignToMe}</MenuButton>
          {issue.assignee !== null ? <MenuButton onClick={() => void assign(null)}>{t.unassign}</MenuButton> : null}
          {(users.data?.users ?? []).map((user) => (
            <MenuButton key={user.id} onClick={() => void assign(user.id)}>
              <Initials name={user.displayName} />
              {user.displayName}
            </MenuButton>
          ))}
          {users.error !== undefined ? <ErrorLine error={users.error} /> : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MenuButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-start text-sm hover:bg-accent"
    >
      {children}
    </button>
  )
}

function PriorityPicker({ siteId, issue, onChanged }: { siteId: string; issue: Issue; onChanged: () => void }) {
  const { host, t } = useEnv()
  const [open, setOpen] = useState(false)
  const priorities = useLoad(open ? siteId : null, (signal) => host.request("priorities", { siteId }, signal))
  const set = async (priorityId: string) => {
    try {
      await host.request("setPriority", { siteId, key: issue.key, priorityId })
      onChanged()
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className={VALUE}>
        <Lead>
          {issue.priority === null ? (
            <Minus className="size-3.5 text-muted-foreground" aria-hidden />
          ) : (
            <PriorityIcon priority={issue.priority} />
          )}
        </Lead>
        {issue.priority === null ? (
          <span className="text-muted-foreground">{t.noPriority}</span>
        ) : (
          <span className="min-w-0 truncate">{issue.priority.name}</span>
        )}
        <ValueChevron />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {priorities.data === undefined ? (
          priorities.error !== undefined ? (
            <p className="px-3 py-2 text-xs text-destructive">{errorText(priorities.error, t)}</p>
          ) : (
            <p className="px-3 py-2 text-xs text-muted-foreground">{t.loading}</p>
          )
        ) : (
          priorities.data.priorities.map((option) => (
            <DropdownMenuItem key={option.id} onSelect={() => void set(option.id)}>
              <PriorityIcon priority={option} />
              {option.name}
              {option.id === issue.priority?.id ? <Check className="ms-auto" aria-hidden /> : null}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function LabelEditor({ siteId, issue, onChanged }: { siteId: string; issue: Issue; onChanged: () => void }) {
  const { host, t } = useEnv()
  const [adding, setAdding] = useState<string | null>(null)
  const edit = async (change: { add?: string[]; remove?: string[] }) => {
    try {
      await host.request("editLabels", { siteId, key: issue.key, ...change })
      onChanged()
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  const submit = () => {
    const label = (adding ?? "").trim().replace(/\s+/g, "-")
    setAdding(null)
    if (label !== "" && !issue.labels.includes(label)) void edit({ add: [label] })
  }
  return (
    <>
      {issue.labels.map((label) => (
        <span
          key={label}
          className="inline-flex h-6 items-center gap-0.5 rounded-full border border-border bg-background ps-2 pe-0.5 text-xs"
        >
          {label}
          <button
            type="button"
            aria-label={t.removeLabel(label)}
            title={t.removeLabel(label)}
            onClick={() => void edit({ remove: [label] })}
            className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}
      {adding === null ? (
        <button
          type="button"
          onClick={() => setAdding("")}
          className={cn(
            VALUE,
            "text-muted-foreground hover:text-foreground",
            issue.labels.length > 0 && "ms-0 h-6 gap-1 px-1.5 text-xs"
          )}
        >
          {issue.labels.length > 0 ? (
            <Plus className="size-3.5" aria-hidden />
          ) : (
            <Lead>
              <Plus className="size-3.5" aria-hidden />
            </Lead>
          )}
          {t.addLabel}
        </button>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <input
            value={adding}
            autoFocus
            onChange={(event) => setAdding(event.target.value)}
            // Only Enter adds: leaving the field drops the draft.
            onBlur={() => setAdding(null)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                event.stopPropagation()
                setAdding(null)
              }
            }}
            placeholder={t.labelPlaceholder}
            aria-label={t.labelPlaceholder}
            data-decor-part="field"
            className="h-6 w-28 rounded-full border border-input bg-transparent px-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </form>
      )}
    </>
  )
}

function AttachmentRow({ siteId, issueUrl, attachment }: { siteId: string; issueUrl: string; attachment: Attachment }) {
  const { host } = useEnv()
  const thumbnail = useLoad(attachment.isImage ? `${siteId}|${attachment.id}` : null, (signal) =>
    host.request("media", { siteId, attachmentId: attachment.id, thumbnail: true }, signal)
  )
  const image = thumbnail.data?.ok === true ? thumbnail.data.dataUrl : null
  return (
    <button
      type="button"
      onClick={() => host.openUrl(issueUrl)}
      className="flex w-full items-center gap-3 px-3 py-2 text-start hover:bg-muted/40"
    >
      {image !== null ? (
        <img src={image} alt="" className="size-10 shrink-0 rounded-lg border border-border object-cover" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground">
          <Paperclip className="size-4" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{attachment.filename}</span>
        <span className="block text-2xs text-muted-foreground">{formatSize(attachment.size)}</span>
      </span>
    </button>
  )
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const ATTACHMENT_IMAGE = new RegExp(`!\\[([^\\]]*)\\]\\(${ATTACHMENT_URL_PREFIX}(\\d+)\\)`, "g")

/**
 * The Markdown with its attachment images (`![x](jira-attachment:10042)`)
 * as data URLs from the process; one that cannot be shown (too large, not
 * an image) becomes a link to the issue in Jira.
 */
export function useAttachmentMarkdown(siteId: string, markdown: string, issueUrl: string): string {
  const { host } = useEnv()
  const ids = useMemo(
    () => Array.from(new Set(Array.from(markdown.matchAll(ATTACHMENT_IMAGE), (match) => match[2] ?? ""))),
    [markdown]
  )
  const [urls, setUrls] = useState<Record<string, string | null>>({})
  const asked = useRef(new Set<string>())
  useEffect(() => {
    let alive = true
    for (const id of ids) {
      if (id === "" || asked.current.has(id)) continue
      asked.current.add(id)
      const settle = (url: string | null) => {
        if (alive) setUrls((previous) => ({ ...previous, [id]: url }))
      }
      host.request("media", { siteId, attachmentId: id }).then(
        (result) => settle(result.ok ? result.dataUrl : null),
        () => settle(null)
      )
    }
    return () => {
      alive = false
    }
  }, [host, siteId, ids])
  return markdown.replace(ATTACHMENT_IMAGE, (_match, alt: string, id: string) => {
    const url = urls[id]
    if (typeof url === "string") return `![${alt}](${url})`
    const name = alt.trim() === "" ? id : alt
    return url === null ? `[${name}](${issueUrl})` : `*${name}*`
  })
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

function CommentsTab({ siteId, issue }: { siteId: string; issue: Issue }) {
  const { host, t } = useEnv()
  const [comments, setComments] = useState<IssueComment[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [state, setState] = useState<{ loading: boolean; error: unknown }>({ loading: true, error: undefined })
  const [draft, setDraft] = useState("")
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)

  const load = async (from: string | null) => {
    setState({ loading: true, error: undefined })
    try {
      const page = await host.request("comments", { siteId, key: issue.key, cursor: from })
      setComments((previous) => {
        const base = from === null ? [] : previous
        const seen = new Set(base.map((comment) => comment.id))
        return [...base, ...page.comments.filter((comment) => !seen.has(comment.id))]
      })
      setCursor(page.nextCursor)
      setState({ loading: false, error: undefined })
    } catch (error) {
      setState({ loading: false, error })
    }
  }

  useEffect(() => {
    // Once: the panel is remounted for another issue.
    void load(null)
  }, [])

  const post = async () => {
    const body = draft.trim()
    if (body === "") return
    setPosting(true)
    setPostError(null)
    try {
      await host.request("addComment", { siteId, key: issue.key, body })
      setDraft("")
      await load(null)
    } catch (error) {
      setPostError(errorText(error, t))
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className="grid gap-4">
      {comments.length === 0 && !state.loading && state.error === undefined ? (
        <p className="text-sm text-muted-foreground">{t.noComments}</p>
      ) : null}
      {comments.map((comment) => (
        <CommentItem key={comment.id} siteId={siteId} issue={issue} comment={comment} />
      ))}
      {state.error !== undefined ? <ErrorState error={state.error} onRetry={() => void load(cursor)} /> : null}
      {cursor !== null && state.error === undefined ? (
        <Button variant="ghost" size="sm" disabled={state.loading} onClick={() => void load(cursor)}>
          {t.loadMore}
        </Button>
      ) : null}
      <div className="grid gap-2">
        <Textarea
          value={draft}
          placeholder={t.commentPlaceholder}
          onChange={(event) => setDraft(event.target.value)}
          className="min-h-20"
        />
        <ErrorLine error={postError} />
        <div className="flex justify-end">
          <Button size="sm" disabled={posting || draft.trim() === ""} onClick={() => void post()}>
            {t.postComment}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CommentItem({ siteId, issue, comment }: { siteId: string; issue: Issue; comment: IssueComment }) {
  const { host, t, locale } = useEnv()
  const body = useAttachmentMarkdown(siteId, comment.bodyMarkdown, issue.url)
  const copyLink = async () => {
    const link = `${issue.url}?focusedCommentId=${encodeURIComponent(comment.id)}`
    host.toast((await host.copy(link)) ? t.copied : t.copyFailed)
  }
  return (
    <div className="flex items-start gap-3">
      <Initials name={comment.author?.displayName ?? null} className="mt-1.5 size-6" />
      <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-border">
        <div className="flex items-center gap-2 border-b border-border/60 bg-muted/30 px-3 py-1.5 text-2xs text-muted-foreground">
          <span className="font-medium text-foreground">{comment.author?.displayName ?? "—"}</span>
          <span>{relativeTime(comment.created, locale, t)}</span>
          <button
            type="button"
            title={t.copyLink}
            aria-label={t.copyLink}
            onClick={() => void copyLink()}
            className="ms-auto rounded-full p-0.5 hover:bg-muted hover:text-foreground"
          >
            <Link2 className="size-3.5" aria-hidden />
          </button>
        </div>
        <div className="px-3 py-2">
          <Markdown className={BODY_MARKDOWN} onOpenLink={host.openUrl}>
            {body}
          </Markdown>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Subtasks and links
// ---------------------------------------------------------------------------

function LinksTab({ issue, onOpenIssue }: { issue: Issue; onOpenIssue: (key: string) => void }) {
  const { t } = useEnv()
  const done = issue.subtasks.filter((subtask) => subtask.status.category === "done").length
  return (
    <div className="grid gap-6">
      <Section title={t.parent}>
        {issue.parent === null ? (
          <p className="rounded-2xl border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            {t.noParent}
          </p>
        ) : (
          <div className="rounded-2xl border border-border">
            <RelationRow relation={issue.parent} onOpen={onOpenIssue} />
          </div>
        )}
      </Section>
      <Section
        title={t.subtasks}
        aside={issue.subtasks.length > 0 ? <span>{t.subtaskCount(issue.subtasks.length, done)}</span> : undefined}
      >
        {issue.subtasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.none}</p>
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border">
            {issue.subtasks.map((subtask) => (
              <RelationRow key={subtask.key} relation={subtask} onOpen={onOpenIssue} />
            ))}
          </div>
        )}
      </Section>
      <Section title={t.linkedIssues}>
        {issue.links.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.none}</p>
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border">
            {issue.links.map((link) => (
              <RelationRow
                key={`${link.relation}|${link.key}`}
                relation={link}
                prefix={link.relation}
                onOpen={onOpenIssue}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}

function RelationRow({
  relation,
  prefix,
  onOpen,
}: {
  relation: IssueRelation
  prefix?: string
  onOpen: (key: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(relation.key)}
      className={cn("flex w-full items-center gap-3 px-3 py-2 text-start text-sm hover:bg-muted/40")}
    >
      {prefix !== undefined ? <span className="w-20 shrink-0 truncate text-xs text-muted-foreground">{prefix}</span> : null}
      <span className="shrink-0 font-mono text-xs text-muted-foreground">{relation.key}</span>
      <span className="min-w-0 flex-1 truncate">{relation.summary}</span>
      <StatusPill status={relation.status} />
    </button>
  )
}
