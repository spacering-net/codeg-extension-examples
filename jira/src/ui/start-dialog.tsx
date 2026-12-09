// "Start work" (prototype C): turns an issue into a Codeg board task. The
// process prefills it (`startPreview`: folders, the agent, the branch hint,
// the start status, the writeback default, tasks already working on the
// issue) and creates it (`start`). An issue with an active task asks first.

import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
} from "@spacering-net/codeg-extension/ui"
import { Markdown } from "@spacering-net/codeg-extension/ui/markdown"
import { ChevronRight, CirclePlay, Folder, GitBranch, Info, MessageSquare, Workflow } from "lucide-react"

import type { HandlingMode, ProjectConfig, StartInput, StartPreview, TaskBrief } from "../protocol.js"
import { ErrorLine, ErrorState, errorText, useEnv, useLoad } from "./common.js"

const MODES: readonly HandlingMode[] = ["fix", "plan", "analyze"]
/** A Select's value for "the folder's / agent's default" (Radix needs one). */
const DEFAULT = "__default"

export function StartDialog({
  siteId,
  issueKey,
  projects,
  onClose,
  onStarted,
}: {
  siteId: string
  issueKey: string
  projects: ProjectConfig[]
  onClose: () => void
  /** After the task was created. */
  onStarted: (task: TaskBrief) => void
}) {
  const { host, t } = useEnv()
  const preview = useLoad(`${siteId}|${issueKey}`, (signal) =>
    host.request("startPreview", { siteId, key: issueKey }, signal)
  )
  const [anyway, setAnyway] = useState(false)
  const data = preview.data
  const duplicate = data !== undefined && data.activeTasks.length > 0 && !anyway

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className={cn("gap-5", duplicate ? "max-w-md" : "max-w-xl")}>
        {data === undefined ? (
          <>
            <DialogHeader>
              <DialogTitle>{issueKey}</DialogTitle>
              <DialogDescription>{preview.loading ? t.loading : null}</DialogDescription>
            </DialogHeader>
            {preview.error !== undefined ? (
              <ErrorState error={preview.error} onRetry={preview.reload} />
            ) : (
              <div className="grid gap-3">
                <Skeleton className="h-40 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </div>
            )}
          </>
        ) : duplicate ? (
          <DuplicateStep
            preview={data}
            onCancel={onClose}
            onViewTask={(task) => {
              host.open("task", task.id)
              onClose()
            }}
            onAnyway={() => setAnyway(true)}
          />
        ) : (
          <StartForm
            siteId={siteId}
            preview={data}
            projects={projects}
            onCancel={onClose}
            onStarted={onStarted}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DuplicateStep({
  preview,
  onCancel,
  onViewTask,
  onAnyway,
}: {
  preview: StartPreview
  onCancel: () => void
  onViewTask: (task: TaskBrief) => void
  onAnyway: () => void
}) {
  const { t } = useEnv()
  const task = preview.activeTasks[0]
  const folder = preview.folders.find((f) => f.id === preview.folderId)
  return (
    <>
      <Header preview={preview} folderName={folder?.name ?? null} />
      {task !== undefined ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-muted/30 px-3 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 space-y-1">
            <p>{t.duplicate(preview.issue.key, task.title, t.taskStatus(task.status))}</p>
            {task.workBranch !== null ? (
              <p className="truncate font-mono text-2xs text-muted-foreground">{task.workBranch}</p>
            ) : null}
          </div>
        </div>
      ) : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCancel}>
          {t.cancel}
        </Button>
        {task !== undefined ? (
          <Button variant="secondary" onClick={() => onViewTask(task)}>
            {t.viewTask}
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onAnyway}>
          {t.createAnyway}
        </Button>
      </DialogFooter>
    </>
  )
}

function Header({ preview, folderName }: { preview: StartPreview; folderName: string | null }) {
  const { t } = useEnv()
  return (
    <DialogHeader>
      <DialogTitle className="leading-snug">
        <span className="font-mono">{preview.issue.key}</span> · {preview.issue.summary}
      </DialogTitle>
      <DialogDescription>
        {folderName === null ? t.startIntroNoFolder : t.startIntro(folderName)}
      </DialogDescription>
    </DialogHeader>
  )
}

function StartForm({
  siteId,
  preview,
  projects,
  onCancel,
  onStarted,
}: {
  siteId: string
  preview: StartPreview
  projects: ProjectConfig[]
  onCancel: () => void
  onStarted: (task: TaskBrief) => void
}) {
  const { host, t } = useEnv()
  const [mode, setMode] = useState<HandlingMode>(preview.mode)
  const [note, setNote] = useState("")
  const [noteTab, setNoteTab] = useState<"edit" | "preview">("edit")
  const [folderId, setFolderId] = useState<string | null>(preview.folderId)
  const [baseBranch, setBaseBranch] = useState("")
  const [agent, setAgent] = useState<string | null>(preview.agent)
  const [model, setModel] = useState<string | null>(null)
  const [transitionOnStart, setTransitionOnStart] = useState(true)
  const [writeback, setWriteback] = useState(preview.writeback)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // One id per submitted form: a retry of the same form after a lost answer
  // gets the task the first try made, not a second one; a changed form is
  // a new request. ("Create and start" after "Create" is the same form.)
  const submission = useRef<{ form: string; id: string } | null>(null)

  // A model belongs to an agent.
  useEffect(() => setModel(null), [agent])

  const folder = preview.folders.find((f) => f.id === folderId) ?? null
  const agentOption = preview.agents.find((a) => a.agent === agent)
  const project = projects.find(
    (p) => p.siteId === siteId && p.projectKey === preview.issue.projectKey
  )
  const mapped =
    folder !== null && project !== undefined && project.folderIds.includes(folder.id)

  const submit = async (startNow: boolean) => {
    if (folderId === null) return
    setBusy(true)
    setError(null)
    const form: Omit<StartInput, "startNow" | "requestId"> = {
      siteId,
      key: preview.issue.key,
      folderId,
      mode,
      writeback,
      ...(note.trim() === "" ? {} : { note }),
      ...(agent === null ? {} : { agent }),
      ...(model === null ? {} : { model }),
      ...(baseBranch.trim() === "" ? {} : { baseBranch: baseBranch.trim() }),
      ...(preview.startStatus === null ? {} : { transitionOnStart }),
    }
    const formKey = JSON.stringify(form)
    if (submission.current?.form !== formKey) {
      submission.current = { form: formKey, id: newRequestId() }
    }
    const input: StartInput = { ...form, startNow, requestId: submission.current.id }
    try {
      const result = await host.request("start", input)
      host.toast(
        result.started ? t.createdStarted(preview.issue.key) : t.created(preview.issue.key),
        "success"
      )
      onStarted(result.task)
    } catch (failure) {
      setError(errorText(failure, t))
      setBusy(false)
    }
  }

  return (
    <>
      <Header preview={preview} folderName={folder?.name ?? null} />

      <div className="grid gap-3">
        <div className="overflow-hidden rounded-2xl border border-border">
          <RadioGroup
            value={mode}
            onValueChange={(value) => setMode(value as HandlingMode)}
            className="gap-0"
          >
            {MODES.map((value) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border-b border-border px-3 py-2.5",
                  value === mode && "bg-muted/60"
                )}
              >
                <RadioGroupItem value={value} aria-label={t.modes[value]} className="mt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t.modes[value]}</span>
                  <span className="block text-xs text-muted-foreground">{t.modeHints[value]}</span>
                </span>
              </label>
            ))}
          </RadioGroup>
          <div className="grid gap-2 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="start-note" className="text-xs text-muted-foreground">
                {t.note}
              </Label>
              <Tabs value={noteTab} onValueChange={(value) => setNoteTab(value as "edit" | "preview")}>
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
            {noteTab === "edit" ? (
              <Textarea
                id="start-note"
                value={note}
                placeholder={t.notePlaceholder}
                onChange={(event) => setNote(event.target.value)}
                className="min-h-16"
              />
            ) : (
              <div className="min-h-16 rounded-xl border border-border px-3 py-2">
                <Markdown onOpenLink={host.openUrl}>{note}</Markdown>
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl border border-border px-3 py-3">
          {preview.folders.length === 0 ? (
            <p className="text-xs text-destructive">{t.noFolders}</p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{t.folder}</Label>
              <Select value={folderId ?? ""} onValueChange={(value) => setFolderId(value)}>
                <SelectTrigger className="w-full" aria-label={t.folder}>
                  <SelectValue placeholder={t.chooseFolder} />
                </SelectTrigger>
                <SelectContent>
                  {preview.folders.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      <Folder className="size-3.5" aria-hidden />
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="start-base" className="text-xs text-muted-foreground">
                {t.baseBranch}
              </Label>
              <Input
                id="start-base"
                value={baseBranch}
                placeholder={t.baseBranchCurrent(folder?.gitBranch ?? null)}
                onChange={(event) => setBaseBranch(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{t.agent}</Label>
              <Select
                value={agent ?? DEFAULT}
                onValueChange={(value) => setAgent(value === DEFAULT ? null : value)}
              >
                <SelectTrigger className="w-full" aria-label={t.agent}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DEFAULT}>{t.agentFolderDefault}</SelectItem>
                  {preview.agents.map((option) => (
                    <SelectItem key={option.agent} value={option.agent}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{t.model}</Label>
              <Select
                value={model ?? DEFAULT}
                disabled={agentOption === undefined || agentOption.models.length === 0}
                onValueChange={(value) => setModel(value === DEFAULT ? null : value)}
              >
                <SelectTrigger className="w-full" aria-label={t.model}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DEFAULT}>{t.modelDefault}</SelectItem>
                  {(agentOption?.models ?? []).map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {mapped && folder !== null ? (
            <p className="text-2xs text-muted-foreground">
              {t.mappedFrom(preview.issue.projectKey, folder.name)}
            </p>
          ) : null}
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">{t.branch}</Label>
            <div className="flex h-9 items-center gap-2 rounded-4xl border border-input bg-input/30 px-3 font-mono text-sm">
              <GitBranch className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 truncate" data-testid="branch-hint">
                {preview.branchHint}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t.branchHint}</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border">
          {preview.startStatus !== null ? (
            <SwitchRow
              icon={<Workflow className="size-3.5" aria-hidden />}
              title={t.transitionOnStart(preview.startStatus)}
              hint={t.transitionOnStartHint}
              checked={transitionOnStart}
              onChange={setTransitionOnStart}
            />
          ) : null}
          <SwitchRow
            icon={<MessageSquare className="size-3.5" aria-hidden />}
            title={t.writebackOnDone}
            hint={t.writebackOnDoneHint}
            checked={writeback}
            onChange={setWriteback}
          />
        </div>

        <Collapsible>
          <CollapsibleTrigger className="group flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" aria-hidden />
            {t.issueContent}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <pre className="mt-2 max-h-64 overflow-auto rounded-xl border border-border bg-muted/30 p-3 font-mono text-2xs whitespace-pre-wrap">
              {preview.issueContent}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <ErrorLine error={error} />

      <DialogFooter>
        <Button variant="ghost" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button
          variant="secondary"
          disabled={busy || folderId === null}
          onClick={() => void submit(false)}
        >
          {t.create}
        </Button>
        <Button disabled={busy || folderId === null} onClick={() => void submit(true)}>
          <CirclePlay className="size-4" aria-hidden />
          {t.createAndStart}
        </Button>
      </DialogFooter>
    </>
  )
}

function SwitchRow({
  icon,
  title,
  hint,
  checked,
  onChange,
}: {
  icon: ReactNode
  title: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 border-b border-border px-3 py-2.5 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {icon}
          {title}
        </span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  )
}

function newRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}
