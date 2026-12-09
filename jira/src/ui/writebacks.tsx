// Writebacks (prototype D): what waits to be written to Jira. A completion
// comment (with its remote link and status change) or a status change the
// sync could not make by itself; nothing is sent until the user publishes
// it here. Publishing answers with what happened (`PublishOutcome`): asking
// to confirm a possible duplicate, or for a transition and its fields.

import { useState, type ReactNode } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Checkbox,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  SIDE_PANEL_CONTENT_CLASS,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
} from "@spacering-net/codeg-extension/ui"
import { Markdown } from "@spacering-net/codeg-extension/ui/markdown"
import { Ban, CircleCheck, Inbox, Pencil, Send } from "lucide-react"

import type {
  DraftWriteback,
  PublishOutcome,
  StatusWriteback,
  TransitionInfo,
  Writeback,
} from "../protocol.js"
import { ErrorState, errorText, Note, useEnv, useLoad } from "./common.js"
import { pullRequestLabel } from "./issue-detail.js"
import { relativeTime } from "./strings.js"
import { TransitionDialog } from "./transition-dialog.js"

const NO_CHANGE = "__none"
/** "Ask every time": no status yet, publishing asks for one. */
const ASK = "__ask"

export function WritebackDrawer({
  count,
  onClose,
  onCount,
}: {
  count: number
  onClose: () => void
  onCount: (count: number) => void
}) {
  const { t } = useEnv()
  return (
    <Drawer open swipeDirection="right" onOpenChange={(open) => (open ? undefined : onClose())}>
      <DrawerContent className={SIDE_PANEL_CONTENT_CLASS}>
        <div className="flex shrink-0 items-start gap-3 border-b border-border/60 px-5 pt-5 pb-4 pr-14">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-muted/40">
            <Inbox className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <DrawerTitle className="flex items-center gap-2 text-base font-medium">
              {t.writebacks}
              {count > 0 ? (
                <span className="rounded-full bg-amber-500/15 px-1.5 text-3xs leading-4 font-medium text-amber-700 tabular-nums dark:text-amber-400">
                  {count}
                </span>
              ) : null}
            </DrawerTitle>
            <DrawerDescription className="text-xs">{t.wbIntro}</DrawerDescription>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <WritebackPanel onCount={onCount} />
        </div>
      </DrawerContent>
    </Drawer>
  )
}

/** The queue itself (the drawer's body). */
export function WritebackPanel({ onCount }: { onCount: (count: number) => void }) {
  const { host, t, locale } = useEnv()
  const list = useLoad("writebacks", async (signal) => {
    const result = await host.request("writebacks", {}, signal)
    onCount(result.items.length)
    return result
  })
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Writeback | null>(null)
  const [input, setInput] = useState<{ item: Writeback; transitions: TransitionInfo[] } | null>(null)

  const publish = async (
    item: Writeback,
    extra: { confirmDuplicate?: boolean; transitionId?: string; fields?: Record<string, unknown> } = {}
  ) => {
    setBusy(item.id)
    let outcome: PublishOutcome
    try {
      outcome = await host.request("publishWriteback", { id: item.id, ...extra })
    } catch (error) {
      host.toast(errorText(error, t), "error")
      setBusy(null)
      return
    }
    setBusy(null)
    switch (outcome.result) {
      case "published":
        host.toast(t.published(item.key), "success")
        break
      case "voided":
        host.toast(t.voided, "info")
        break
      case "needsConfirm":
        setConfirm(outcome.item)
        return
      case "needsInput":
        setInput({ item: outcome.item, transitions: outcome.transitions })
        return
      case "error":
        host.toast(outcome.message, "error")
        break
    }
    list.reload()
  }

  const drop = async (item: Writeback) => {
    setBusy(item.id)
    try {
      await host.request("dropWriteback", { id: item.id })
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
    setBusy(null)
    list.reload()
  }

  const data = list.data
  if (data === undefined) {
    return list.error !== undefined ? (
      <ErrorState error={list.error} onRetry={list.reload} />
    ) : (
      <div className="grid gap-3">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      {data.items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t.wbEmpty}</p>
      ) : null}
      {data.items.map((item) =>
        item.kind === "draft" ? (
          <DraftCard
            key={item.id}
            item={item}
            busy={busy === item.id}
            onPublish={() => void publish(item)}
            onDrop={() => void drop(item)}
            onChanged={list.reload}
          />
        ) : (
          <StatusCard
            key={item.id}
            item={item}
            busy={busy === item.id}
            onPublish={() => void publish(item)}
            onDrop={() => void drop(item)}
          />
        )
      )}

      {data.recent.length > 0 ? (
        <section className="grid gap-2">
          <h3 className="text-xs text-muted-foreground">{t.recent}</h3>
          <div className="divide-y divide-border/60 rounded-2xl border border-border">
            {data.recent.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => host.openUrl(item.issueUrl)}
                className="flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-muted/40"
              >
                {item.publishedAt !== null ? (
                  <CircleCheck className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <Ban className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{item.key}</span>
                <span className="min-w-0 flex-1 truncate">{item.taskTitle}</span>
                <span className="shrink-0 text-2xs text-muted-foreground">
                  {item.publishedAt === null ? `${t.notPublished} · ` : ""}
                  {relativeTime(item.publishedAt ?? item.droppedAt ?? item.createdAt, locale, t)}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => (open ? undefined : setConfirm(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.confirmDuplicateTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.confirmDuplicateBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const item = confirm
                setConfirm(null)
                if (item !== null) void publish(item, { confirmDuplicate: true })
              }}
            >
              {t.sendAnyway}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {input !== null ? (
        <TransitionDialog
          issueKey={input.item.key}
          transitions={input.transitions}
          allowComment={false}
          onSubmit={async (choice) => {
            const current = input
            setInput(null)
            await publish(current.item, { transitionId: choice.transitionId, fields: choice.fields })
            return null
          }}
          onClose={() => setInput((current) => (current === input ? null : current))}
        />
      ) : null}
    </div>
  )
}

function CardFrame({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border", muted && "opacity-80")}>{children}</div>
  )
}

function CardHead({ item, meta }: { item: Writeback; meta: string }) {
  return (
    <div className="grid gap-0.5 px-3 pt-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{item.key}</span>
        <span className="min-w-0 truncate text-sm font-medium">{item.taskTitle}</span>
      </div>
      <p className="text-2xs text-muted-foreground">{meta}</p>
    </div>
  )
}

function CardFoot({
  hint,
  error,
  children,
}: {
  hint: string | null
  error: string | null
  children: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-3 py-2.5">
      <div className="min-w-0 flex-1 text-2xs">
        {error !== null ? <p className="text-destructive">{error}</p> : null}
        {hint !== null ? <p className="text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </div>
  )
}

function DraftCard({
  item,
  busy,
  onPublish,
  onDrop,
  onChanged,
}: {
  item: DraftWriteback
  busy: boolean
  onPublish: () => void
  onDrop: () => void
  onChanged: () => void
}) {
  const { host, t, locale } = useEnv()
  const [editing, setEditing] = useState<string | null>(null)
  const [editTab, setEditTab] = useState<"edit" | "preview">("edit")
  const [statusOpen, setStatusOpen] = useState(false)
  const projectKey = item.key.slice(0, item.key.lastIndexOf("-"))
  const statuses = useLoad(
    statusOpen && !item.siteDeleted ? `${item.siteId}|${projectKey}` : null,
    (signal) => host.request("settings.statuses", { siteId: item.siteId, projectKey }, signal)
  )
  const commentSent = item.progress.comment === "done"
  const started =
    item.progress.comment !== "pending" || item.progress.remoteLink || item.progress.transition

  const edit = async (change: {
    comment?: string
    remoteLink?: boolean
    transition?: { statusId: string; statusName: string } | null
  }): Promise<boolean> => {
    try {
      await host.request("editWriteback", { id: item.id, ...change })
      onChanged()
      return true
    } catch (error) {
      host.toast(errorText(error, t), "error")
      return false
    }
  }

  const prLink = item.remoteLink?.url ?? item.pullRequestUrl
  const hint = item.siteDeleted
    ? t.siteDeleted
    : started
      ? t.partlyDone
      : item.deliverable === "report" && item.transition === null
        ? t.reportKeepsStatus
        : item.transition !== null
          ? t.presetDone
          : null

  return (
    <CardFrame>
      <CardHead item={item} meta={t.finished(relativeTime(item.createdAt, locale, t), item.agent)} />
      <div className="px-3 py-2.5">
        {editing === null ? (
          <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
            <Markdown onOpenLink={host.openUrl}>{item.comment}</Markdown>
          </div>
        ) : (
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{t.commentMarkdown}</span>
              <Tabs value={editTab} onValueChange={(value) => setEditTab(value as "edit" | "preview")}>
                <TabsList className="h-7">
                  <TabsTrigger value="edit" className="px-2 text-xs">
                    {t.edit}
                  </TabsTrigger>
                  <TabsTrigger value="preview" className="px-2 text-xs">
                    {t.preview}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            {editTab === "edit" ? (
              <Textarea
                aria-label={t.commentMarkdown}
                value={editing}
                onChange={(event) => setEditing(event.target.value)}
                className="min-h-32 font-mono text-xs"
              />
            ) : (
              <div className="min-h-32 rounded-xl border border-border px-3 py-2">
                <Markdown onOpenLink={host.openUrl}>{editing}</Markdown>
              </div>
            )}
            <p className="text-2xs text-muted-foreground">{t.commentHint}</p>
          </div>
        )}
      </div>

      {prLink !== null ? (
        <label className="flex items-center gap-2.5 border-t border-border/60 px-3 py-2 text-xs">
          <Checkbox
            checked={item.remoteLink !== null}
            disabled={item.siteDeleted || item.progress.remoteLink}
            onCheckedChange={(checked) => void edit({ remoteLink: checked === true })}
          />
          <span className="min-w-0 truncate">{t.attachPr(pullRequestLabel(prLink))}</span>
        </label>
      ) : null}

      <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2 text-xs">
        <span className="text-muted-foreground">{t.fStatus}</span>
        <Select
          value={item.transition?.statusId ?? (item.askTransition === true ? ASK : NO_CHANGE)}
          open={statusOpen}
          onOpenChange={setStatusOpen}
          disabled={item.siteDeleted || item.progress.transition}
          onValueChange={(value) => {
            if (value === NO_CHANGE) {
              void edit({ transition: null })
              return
            }
            const status = statuses.data?.statuses.find((s) => s.id === value)
            if (status !== undefined) void edit({ transition: { statusId: status.id, statusName: status.name } })
          }}
        >
          <SelectTrigger size="sm" className="ms-auto h-7 w-auto gap-1 rounded-full px-2.5 text-xs">
            <SelectValue>
              {item.transition !== null
                ? t.changeTo(item.transition.statusName)
                : item.askTransition === true
                  ? t.wfAsk
                  : t.noChange}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value={NO_CHANGE}>{t.noChange}</SelectItem>
            {item.transition !== null &&
            !(statuses.data?.statuses ?? []).some((s) => s.id === item.transition?.statusId) ? (
              <SelectItem value={item.transition.statusId}>{t.changeTo(item.transition.statusName)}</SelectItem>
            ) : null}
            {(statuses.data?.statuses ?? []).map((status) => (
              <SelectItem key={status.id} value={status.id}>
                {t.changeTo(status.name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <CardFoot hint={hint} error={item.lastError}>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onDrop}>
          {t.drop}
        </Button>
        {item.siteDeleted ? null : editing === null ? (
          <>
            {commentSent ? null : (
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => setEditing(item.comment)}>
                <Pencil className="size-3.5" aria-hidden />
                {t.edit}
              </Button>
            )}
            <Button size="sm" disabled={busy} onClick={onPublish}>
              <Send className="size-3.5" aria-hidden />
              {t.publish}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => setEditing(null)}>
              {t.cancelEdit}
            </Button>
            <Button
              size="sm"
              disabled={busy || editing.trim() === ""}
              onClick={async () => {
                if (await edit({ comment: editing })) {
                  setEditing(null)
                  onPublish()
                }
              }}
            >
              {t.saveAndPublish}
            </Button>
          </>
        )}
      </CardFoot>
    </CardFrame>
  )
}

function StatusCard({
  item,
  busy,
  onPublish,
  onDrop,
}: {
  item: StatusWriteback
  busy: boolean
  onPublish: () => void
  onDrop: () => void
}) {
  const { t, locale } = useEnv()
  return (
    <CardFrame>
      <CardHead item={item} meta={`${t.stage[item.stage]} · ${relativeTime(item.createdAt, locale, t)}`} />
      <div className="px-3 py-2.5">
        <Note>
          <p className="font-medium text-foreground">
            {item.target === null ? t.statusAsk : t.statusTo(item.target.statusName)}
          </p>
          <p>{t.reasons[item.reason]}</p>
        </Note>
      </div>
      <CardFoot hint={item.siteDeleted ? t.siteDeleted : null} error={item.lastError}>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onDrop}>
          {t.drop}
        </Button>
        {item.siteDeleted ? null : (
          <Button size="sm" disabled={busy} onClick={onPublish}>
            {t.apply}
          </Button>
        )}
      </CardFoot>
    </CardFrame>
  )
}
