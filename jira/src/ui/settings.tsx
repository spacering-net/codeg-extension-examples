// The settings dialog (prototype E): sites and their tokens, projects
// (folders, default handling and agent), the workflow mapping of the three
// moments, branch naming, the completion comment and the prompt additions.
// A site is saved on its own ("Save site": its token goes to the process
// and never comes back, the form only says one is saved); the rest is
// saved together with "Save". There is no "publish directly": completion
// comments always wait in Writebacks.

import { useMemo, useRef, useState, type ReactNode } from "react"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
} from "@spacering-net/codeg-extension/ui"
import {
  CircleCheck,
  CircleX,
  Cloud,
  Eye,
  EyeOff,
  Folder,
  Pencil,
  Plug,
  Plus,
  Server,
  Trash2,
  TriangleAlert,
} from "lucide-react"

import type {
  BootstrapResult,
  BranchMode,
  GlobalConfig,
  HandlingMode,
  ProjectConfig,
  SiteInfo,
  SiteInput,
  SiteKind,
  TestSiteResult,
  WorkflowAction,
  WorkflowMapping,
} from "../protocol.js"
import { ErrorLine, Note, errorText, jiraError, useEnv, useLoad } from "./common.js"

export type SettingsTab = "connection" | "projects" | "workflow" | "branch" | "writeback" | "prompts"

const MODES: readonly HandlingMode[] = ["fix", "plan", "analyze"]
const BRANCH_MODES: readonly BranchMode[] = ["words", "key", "pinyin"]
const MOMENTS: readonly (keyof WorkflowMapping)[] = ["start", "review", "done"]
const VARIABLES = ["{summary}", "{pr}", "{files}", "{branch}", "{agent}"]
const DEFAULT_AGENT = "__default"

const projectId = (project: { siteId: string; projectKey: string }) => `${project.siteId}|${project.projectKey}`

export function newProject(siteId: string, projectKey: string): ProjectConfig {
  return {
    siteId,
    projectKey,
    folderIds: [],
    mode: "fix",
    agent: null,
    workflow: { start: { kind: "none" }, review: { kind: "none" }, done: { kind: "none" } },
    branchMode: "words",
  }
}

export function SettingsDialog({
  boot,
  initialTab = "connection",
  editSiteId,
  onClose,
  onSaved,
}: {
  boot: BootstrapResult
  initialTab?: SettingsTab
  /** Opens this site's form right away (its token was refused). */
  editSiteId?: string
  onClose: () => void
  /** Something was saved: the page bootstraps again. */
  onSaved: () => void
}) {
  const { host, t } = useEnv()
  const [tab, setTab] = useState<SettingsTab>(initialTab)
  const [sites, setSites] = useState<SiteInfo[]>(boot.sites)
  const [sitesChanged, setSitesChanged] = useState(false)
  const [projects, setProjects] = useState<ProjectConfig[]>(boot.projects)
  const [global, setGlobal] = useState<GlobalConfig>(boot.global)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const options = useLoad("options", (signal) => host.request("settings.options", {}, signal))

  const close = () => {
    if (sitesChanged) onSaved()
    onClose()
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const original = new Map(boot.projects.map((project) => [projectId(project), project]))
      const kept = new Set(projects.map(projectId))
      for (const project of boot.projects) {
        // Projects of a site deleted here are gone with it already.
        if (!kept.has(projectId(project)) && sites.some((site) => site.id === project.siteId)) {
          await host.request("settings.deleteProject", { siteId: project.siteId, projectKey: project.projectKey })
        }
      }
      for (const project of projects) {
        if (!sites.some((site) => site.id === project.siteId)) continue
        const before = original.get(projectId(project))
        if (before === undefined || JSON.stringify(before) !== JSON.stringify(project)) {
          await host.request("settings.saveProject", { project })
        }
      }
      if (JSON.stringify(global) !== JSON.stringify(boot.global)) {
        await host.request("settings.saveGlobal", { global })
      }
      host.toast(t.saved, "success")
      onSaved()
      onClose()
    } catch (failure) {
      setError(errorText(failure, t))
      setSaving(false)
    }
  }

  const updateProject = (id: string, change: Partial<ProjectConfig>) =>
    setProjects((previous) => previous.map((project) => (projectId(project) === id ? { ...project, ...change } : project)))

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="max-w-3xl gap-5">
        <DialogHeader>
          <DialogTitle>{t.settingsTitle}</DialogTitle>
          <DialogDescription>{t.settingsIntro}</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(value) => setTab(value as SettingsTab)} className="gap-4">
          <TabsList className="w-full">
            <TabsTrigger value="connection">{t.tabConnection}</TabsTrigger>
            <TabsTrigger value="projects">{t.tabProjects}</TabsTrigger>
            <TabsTrigger value="workflow">{t.tabWorkflow}</TabsTrigger>
            <TabsTrigger value="branch">{t.tabBranch}</TabsTrigger>
            <TabsTrigger value="writeback">{t.tabWriteback}</TabsTrigger>
            <TabsTrigger value="prompts">{t.tabPrompts}</TabsTrigger>
          </TabsList>

          <TabsContent value="connection">
            <ConnectionTab
              sites={sites}
              projects={projects}
              editSiteId={editSiteId}
              onSaved={(site) => {
                setSites((previous) =>
                  previous.some((s) => s.id === site.id)
                    ? previous.map((s) => (s.id === site.id ? site : s))
                    : [...previous, site]
                )
                setSitesChanged(true)
              }}
              onDeleted={(siteId) => {
                setSites((previous) => previous.filter((s) => s.id !== siteId))
                setProjects((previous) => previous.filter((p) => p.siteId !== siteId))
                setSitesChanged(true)
              }}
            />
          </TabsContent>
          <TabsContent value="projects">
            <ProjectsTab
              sites={sites}
              projects={projects}
              options={options.data}
              onAdd={(project) => setProjects((previous) => [...previous, project])}
              onRemove={(id) => setProjects((previous) => previous.filter((p) => projectId(p) !== id))}
              onChange={updateProject}
            />
          </TabsContent>
          <TabsContent value="workflow">
            <WorkflowTab
              sites={sites}
              projects={projects}
              onChange={updateProject}
              onRemove={(id) => setProjects((previous) => previous.filter((p) => projectId(p) !== id))}
            />
          </TabsContent>
          <TabsContent value="branch">
            <BranchTab sites={sites} projects={projects} onChange={updateProject} />
          </TabsContent>
          <TabsContent value="writeback">
            <WritebackTab global={global} onChange={setGlobal} />
          </TabsContent>
          <TabsContent value="prompts">
            <PromptsTab global={global} onChange={setGlobal} />
          </TabsContent>
        </Tabs>

        <ErrorLine error={error} />

        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            {t.cancel}
          </Button>
          <Button disabled={saving} onClick={() => void save()}>
            {t.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A bordered group of rows. */
function Group({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("divide-y divide-border/60 overflow-hidden rounded-2xl border border-border", className)}>
      {children}
    </div>
  )
}

function siteLabel(site: SiteInfo | undefined, siteId: string): string {
  return site?.label ?? siteId
}

/** Several sites: the project's key is not enough to tell it. */
function projectName(project: ProjectConfig, sites: SiteInfo[]): string {
  return sites.length > 1
    ? `${siteLabel(sites.find((s) => s.id === project.siteId), project.siteId)} · ${project.projectKey}`
    : project.projectKey
}

// ---------------------------------------------------------------------------
// Connection
// ---------------------------------------------------------------------------

function ConnectionTab({
  sites,
  projects,
  editSiteId,
  onSaved,
  onDeleted,
}: {
  sites: SiteInfo[]
  projects: ProjectConfig[]
  editSiteId: string | undefined
  onSaved: (site: SiteInfo) => void
  onDeleted: (siteId: string) => void
}) {
  const { host, t } = useEnv()
  // `null`: no form; `""`: a new site; else the id of the site edited.
  const [editing, setEditing] = useState<string | null>(
    editSiteId ?? (sites.length === 0 ? "" : null)
  )
  const [deleting, setDeleting] = useState<SiteInfo | null>(null)

  const remove = async (site: SiteInfo) => {
    try {
      await host.request("settings.deleteSite", { siteId: site.id })
      onDeleted(site.id)
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }

  return (
    <div className="grid gap-3">
      {sites.length > 0 ? (
        <Group>
          {sites.map((site) =>
            editing === site.id ? (
              <SiteForm
                key={site.id}
                site={site}
                onCancel={() => setEditing(null)}
                onSaved={(saved) => {
                  onSaved(saved)
                  setEditing(null)
                }}
              />
            ) : (
              <div key={site.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground">
                  {site.kind === "cloud" ? <Cloud className="size-4" aria-hidden /> : <Server className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{site.label}</span>
                    <span className="shrink-0 rounded-full border border-border px-1.5 text-3xs leading-4">
                      {site.kind === "cloud" ? "Cloud" : "Data Center"}
                    </span>
                  </div>
                  <p className="truncate text-2xs text-muted-foreground">
                    {[
                      site.email,
                      site.hasToken ? t.tokenSaved : t.noToken,
                      t.projectCount(projects.filter((p) => p.siteId === site.id).length),
                    ]
                      .filter((part) => part !== undefined && part !== "")
                      .join(" · ")}
                  </p>
                </div>
                {site.hasToken ? <SiteStatus siteId={site.id} /> : null}
                <Button variant="ghost" size="icon-sm" aria-label={t.edit} onClick={() => setEditing(site.id)}>
                  <Pencil className="size-3.5" aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.delete}
                  className="hover:text-destructive"
                  onClick={() => setDeleting(site)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </div>
            )
          )}
        </Group>
      ) : null}

      {editing === "" ? (
        <Group>
          <SiteForm
            site={null}
            onCancel={() => setEditing(sites.length === 0 ? "" : null)}
            onSaved={(saved) => {
              onSaved(saved)
              setEditing(null)
            }}
          />
        </Group>
      ) : (
        <div>
          <Button variant="secondary" size="sm" onClick={() => setEditing("")}>
            <Plus className="size-3.5" aria-hidden />
            {t.addSite}
          </Button>
        </div>
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => (open ? undefined : setDeleting(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteSiteTitle(deleting?.label ?? "")}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteSiteBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const site = deleting
                setDeleting(null)
                if (site !== null) void remove(site)
              }}
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Whether a saved site's token works. */
function SiteStatus({ siteId }: { siteId: string }) {
  const { host, t } = useEnv()
  const test = useLoad(siteId, (signal) => host.request("settings.testSite", { siteId }, signal))
  if (test.loading) return <span className="text-2xs text-muted-foreground">{t.testing}</span>
  const result = test.data
  if (result === undefined) return null
  return result.ok ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
      {t.connected}
    </span>
  ) : (
    <span className="max-w-48 truncate text-xs text-destructive" title={result.message}>
      {result.message}
    </span>
  )
}

function TestResult({ result }: { result: TestSiteResult }) {
  const { t } = useEnv()
  return result.ok ? (
    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
      <CircleCheck className="size-3.5" aria-hidden />
      {t.testOk(result.displayName, result.version, result.deploymentType)}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs text-destructive">
      <CircleX className="size-3.5 shrink-0" aria-hidden />
      {result.message}
    </span>
  )
}

function SiteForm({
  site,
  onCancel,
  onSaved,
}: {
  /** `null`: a new site. */
  site: SiteInfo | null
  onCancel: () => void
  onSaved: (site: SiteInfo) => void
}) {
  const { host, t } = useEnv()
  const [kind, setKind] = useState<SiteKind>(site?.kind ?? "cloud")
  const [baseUrl, setBaseUrl] = useState(site?.baseUrl ?? "")
  const [email, setEmail] = useState(site?.email ?? "")
  const [token, setToken] = useState("")
  const [showToken, setShowToken] = useState(false)
  const [test, setTest] = useState<TestSiteResult | null>(null)
  const [busy, setBusy] = useState<"test" | "save" | null>(null)
  const [error, setError] = useState<string | null>(null)

  const input = (): SiteInput => ({
    ...(site === null ? {} : { id: site.id, label: site.label }),
    kind,
    baseUrl: baseUrl.trim(),
    ...(kind === "cloud" ? { email: email.trim() } : {}),
  })
  const typedToken = token.trim() === "" ? {} : { token: token.trim() }

  const runTest = async () => {
    setBusy("test")
    setTest(null)
    setError(null)
    try {
      setTest(await host.request("settings.testSite", { site: input(), ...typedToken }))
    } catch (failure) {
      setError(errorText(failure, t))
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    setBusy("save")
    setError(null)
    try {
      const result = await host.request("settings.saveSite", { site: input(), ...typedToken })
      setToken("")
      onSaved(result.site)
    } catch (failure) {
      setError(errorText(failure, t))
      setBusy(null)
    }
  }

  const incomplete =
    baseUrl.trim() === "" ||
    (kind === "cloud" && email.trim() === "") ||
    (token.trim() === "" && site?.hasToken !== true)

  return (
    <div className="grid gap-3 bg-muted/20 px-3 py-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        {site === null ? t.addSite : site.label}
        {site !== null ? <span className="text-2xs font-normal text-muted-foreground">{t.editing}</span> : null}
      </div>
      <RadioGroup value={kind} onValueChange={(value) => setKind(value as SiteKind)} className="grid-cols-2">
        {(["cloud", "datacenter"] as const).map((value) => (
          <label
            key={value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-background px-3 py-2.5",
              value === kind && "border-foreground/40 bg-muted/60"
            )}
          >
            <RadioGroupItem value={value} className="mt-0.5" aria-label={value === "cloud" ? t.cloud : t.datacenter} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{value === "cloud" ? t.cloud : t.datacenter}</span>
              <span className="block text-2xs text-muted-foreground">
                {value === "cloud" ? t.cloudHint : t.datacenterHint}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
      <div className="grid gap-1.5">
        <Label htmlFor="site-url">{t.siteUrl}</Label>
        <Input
          id="site-url"
          value={baseUrl}
          disabled={site !== null}
          placeholder={kind === "cloud" ? "https://your-team.atlassian.net" : "https://jira.example.com"}
          onChange={(event) => setBaseUrl(event.target.value)}
        />
        {site !== null ? <p className="text-2xs text-muted-foreground">{t.siteUrlFixed}</p> : null}
      </div>
      <div className={cn("grid gap-3", kind === "cloud" && "grid-cols-2")}>
        {kind === "cloud" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="site-email">{t.email}</Label>
            <Input id="site-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
        ) : null}
        <div className="grid gap-1.5">
          <Label htmlFor="site-token">{kind === "cloud" ? t.apiToken : t.pat}</Label>
          <InputGroup>
            <InputGroupInput
              id="site-token"
              type={showToken ? "text" : "password"}
              autoComplete="off"
              value={token}
              placeholder={site?.hasToken === true ? t.tokenKeep : ""}
              onChange={(event) => setToken(event.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label={showToken ? t.hideToken : t.showToken}
                onClick={() => setShowToken((value) => !value)}
              >
                {showToken ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </div>
      </div>
      <p className="text-2xs text-muted-foreground">{kind === "cloud" ? t.cloudTokenHint : t.datacenterTokenHint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          disabled={busy !== null || baseUrl.trim() === ""}
          onClick={() => void runTest()}
        >
          <Plug className="size-3.5" aria-hidden />
          {t.testConnection}
        </Button>
        {busy === "test" ? <span className="text-xs text-muted-foreground">{t.testing}</span> : null}
        {test !== null ? <TestResult result={test} /> : null}
      </div>
      <ErrorLine error={error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button size="sm" disabled={busy !== null || incomplete} onClick={() => void save()}>
          {t.saveSite}
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

interface Options {
  folders: { id: string; name: string }[]
  agents: { agent: string; name: string }[]
}

function SiteSelect({
  sites,
  value,
  onChange,
}: {
  sites: SiteInfo[]
  value: string
  onChange: (siteId: string) => void
}) {
  const { t } = useEnv()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={t.site} className="w-auto">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {sites.map((site) => (
          <SelectItem key={site.id} value={site.id}>
            {site.kind === "cloud" ? <Cloud className="size-3.5" aria-hidden /> : <Server className="size-3.5" aria-hidden />}
            {site.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ProjectsTab({
  sites,
  projects,
  options,
  onAdd,
  onRemove,
  onChange,
}: {
  sites: SiteInfo[]
  projects: ProjectConfig[]
  options: Options | undefined
  onAdd: (project: ProjectConfig) => void
  onRemove: (id: string) => void
  onChange: (id: string, change: Partial<ProjectConfig>) => void
}) {
  const { host, t } = useEnv()
  const [picked, setPicked] = useState(sites[0]?.id ?? "")
  const site = sites.find((s) => s.id === picked) ?? sites[0]
  const siteId = site?.id ?? ""
  const jiraProjects = useLoad(
    site === undefined ? null : siteId,
    (signal) => host.request("settings.jiraProjects", { siteId }, signal),
    siteId
  )
  const names = useMemo(
    () => new Map((jiraProjects.data?.projects ?? []).map((project) => [project.key, project.name])),
    [jiraProjects.data]
  )
  if (site === undefined) return <Note>{t.noSitesYet}</Note>
  const rows = projects.filter((project) => project.siteId === siteId)
  // Jira lists up to 100 projects here: under that, a configured key missing
  // from the list is a project the site no longer has.
  const listed = jiraProjects.data?.projects
  const complete =
    jiraProjects.error === undefined && !jiraProjects.loading && listed !== undefined && listed.length < 100
  const addable = (jiraProjects.data?.projects ?? []).filter(
    (project) => !rows.some((row) => row.projectKey === project.key)
  )

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{t.site}</span>
        <SiteSelect sites={sites} value={siteId} onChange={setPicked} />
      </div>
      {rows.length === 0 ? (
        <Note>{t.noProjects}</Note>
      ) : (
        <Group>
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-2 bg-muted/30 px-3 py-1.5 text-2xs text-muted-foreground">
            <span>{t.projectColumn}</span>
            <span>{t.foldersColumn}</span>
            <span>{t.modeColumn}</span>
            <span>{t.agentColumn}</span>
            <span />
          </div>
          {rows.map((project) => {
            const id = projectId(project)
            return (
              <div
                key={id}
                className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-2 px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md bg-muted px-1.5 font-mono text-2xs">{project.projectKey}</span>
                  {complete && !names.has(project.projectKey) ? (
                    <span className="inline-flex min-w-0 items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                      <TriangleAlert className="size-3 shrink-0" aria-hidden />
                      <span className="truncate">{t.missingInJira}</span>
                    </span>
                  ) : (
                    <span className="truncate text-sm">{names.get(project.projectKey) ?? ""}</span>
                  )}
                </span>
                <FolderPicker
                  folders={options?.folders ?? []}
                  value={project.folderIds}
                  onChange={(folderIds) => onChange(id, { folderIds })}
                />
                <Select value={project.mode} onValueChange={(value) => onChange(id, { mode: value as HandlingMode })}>
                  <SelectTrigger size="sm" className="w-full" aria-label={t.modeColumn}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODES.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {t.modes[mode]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={project.agent ?? DEFAULT_AGENT}
                  onValueChange={(value) => onChange(id, { agent: value === DEFAULT_AGENT ? null : value })}
                >
                  <SelectTrigger size="sm" className="w-full" aria-label={t.agentColumn}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DEFAULT_AGENT}>{t.agentFolderDefault}</SelectItem>
                    {project.agent !== null && !(options?.agents ?? []).some((a) => a.agent === project.agent) ? (
                      <SelectItem value={project.agent}>{project.agent}</SelectItem>
                    ) : null}
                    {(options?.agents ?? []).map((agent) => (
                      <SelectItem key={agent.agent} value={agent.agent}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.removeProject(project.projectKey)}
                  className="hover:text-destructive"
                  onClick={() => onRemove(id)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </div>
            )
          })}
        </Group>
      )}
      <div className="flex items-center gap-2">
        <Select value="" onValueChange={(key) => onAdd(newProject(siteId, key))} disabled={addable.length === 0}>
          <SelectTrigger size="sm" className="w-auto" aria-label={t.addProject}>
            <Plus className="size-3.5" aria-hidden />
            <SelectValue placeholder={t.addProject} />
          </SelectTrigger>
          <SelectContent>
            {addable.map((project) => (
              <SelectItem key={project.key} value={project.key}>
                <span className="font-mono text-2xs">{project.key}</span>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {jiraProjects.error !== undefined ? <ErrorLine error={jiraProjects.error} /> : null}
      </div>
      <Note>{t.projectsNote}</Note>
    </div>
  )
}

function FolderPicker({
  folders,
  value,
  onChange,
}: {
  folders: { id: string; name: string }[]
  value: string[]
  onChange: (folderIds: string[]) => void
}) {
  const { t } = useEnv()
  const name = (id: string) => folders.find((folder) => folder.id === id)?.name ?? id
  const first = value[0]
  return (
    <Popover>
      <PopoverTrigger className="flex h-8 w-full min-w-0 items-center gap-1.5 rounded-4xl border border-input bg-input/30 px-3 text-sm hover:bg-input/50">
        <Folder className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className={cn("min-w-0 truncate", first === undefined && "text-muted-foreground")}>
          {first === undefined ? t.chooseLater : name(first)}
        </span>
        {value.length > 1 ? <span className="shrink-0 text-2xs text-muted-foreground">+{value.length - 1}</span> : null}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-1">
        {folders.map((folder) => {
          const checked = value.includes(folder.id)
          return (
            <label key={folder.id} className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-accent">
              <Checkbox
                checked={checked}
                onCheckedChange={(next) =>
                  onChange(next === true ? [...value, folder.id] : value.filter((id) => id !== folder.id))
                }
              />
              <span className="min-w-0 truncate">{folder.name}</span>
            </label>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

// ---------------------------------------------------------------------------
// Workflow
// ---------------------------------------------------------------------------

function actionValue(action: WorkflowAction): string {
  return action.kind === "status" ? `status:${action.statusId}` : action.kind
}

function WorkflowTab({
  sites,
  projects,
  onChange,
  onRemove,
}: {
  sites: SiteInfo[]
  projects: ProjectConfig[]
  onChange: (id: string, change: Partial<ProjectConfig>) => void
  onRemove: (id: string) => void
}) {
  const { host, t } = useEnv()
  const [selected, setSelected] = useState(projects[0] === undefined ? "" : projectId(projects[0]))
  const project = projects.find((p) => projectId(p) === selected) ?? projects[0]
  const statuses = useLoad(project === undefined ? null : projectId(project), (signal) =>
    host.request(
      "settings.statuses",
      { siteId: project?.siteId ?? "", projectKey: project?.projectKey ?? "" },
      signal
    )
  )
  if (project === undefined) return <Note>{t.addProjectFirst}</Note>
  const id = projectId(project)
  const missing = jiraError(statuses.error)?.reason === "projectMissing"
  const unset = projects.filter((p) => MOMENTS.every((moment) => p.workflow[moment].kind === "none"))

  const label = (action: WorkflowAction) =>
    action.kind === "none" ? t.wfNone : action.kind === "ask" ? t.wfAsk : t.changeTo(action.statusName)

  const set = (moment: keyof WorkflowMapping, value: string) => {
    let action: WorkflowAction
    if (value === "none" || value === "ask") action = { kind: value }
    else {
      const statusId = value.slice("status:".length)
      const status = statuses.data?.statuses.find((s) => s.id === statusId)
      action = { kind: "status", statusId, statusName: status?.name ?? statusId }
    }
    onChange(id, { workflow: { ...project.workflow, [moment]: action } })
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{t.project}</span>
        <Select value={id} onValueChange={setSelected}>
          <SelectTrigger size="sm" className="w-auto" aria-label={t.project}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {projects.map((p) => (
              <SelectItem key={projectId(p)} value={projectId(p)}>
                {projectName(p, sites)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {missing ? (
        <Note tone="warning">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-0 flex-1">{errorText(statuses.error, t)}</span>
            <Button size="xs" variant="outline" onClick={() => onRemove(id)}>
              {t.removeMissingProject(project.projectKey)}
            </Button>
          </div>
        </Note>
      ) : (
        <>
          <Group>
            {MOMENTS.map((moment) => {
              const action = project.workflow[moment]
              const known = (statuses.data?.statuses ?? []).some(
                (status) => action.kind === "status" && status.id === action.statusId
              )
              return (
                <div key={moment} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{t.wf[moment]}</p>
                    <p className="text-2xs text-muted-foreground">{t.wfHints[moment]}</p>
                  </div>
                  <Select value={actionValue(action)} onValueChange={(value) => set(moment, value)}>
                    <SelectTrigger size="sm" className="w-48" aria-label={t.wf[moment]}>
                      <SelectValue>{label(action)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="none">{t.wfNone}</SelectItem>
                      <SelectItem value="ask">{t.wfAsk}</SelectItem>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>{t.wfStatuses(project.projectKey)}</SelectLabel>
                        {action.kind === "status" && !known ? (
                          <SelectItem value={actionValue(action)}>{t.changeTo(action.statusName)}</SelectItem>
                        ) : null}
                        {(statuses.data?.statuses ?? []).map((status) => (
                          <SelectItem key={status.id} value={`status:${status.id}`}>
                            {t.changeTo(status.name)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )
            })}
          </Group>
          {statuses.error !== undefined ? <ErrorLine error={statuses.error} /> : null}
        </>
      )}
      <Note>{t.wfNote}</Note>
      {unset.length > 0 ? (
        <Note tone="warning">{unset.map((p) => t.wfUnset(projectName(p, sites))).join(" ")}</Note>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------

function BranchTab({
  sites,
  projects,
  onChange,
}: {
  sites: SiteInfo[]
  projects: ProjectConfig[]
  onChange: (id: string, change: Partial<ProjectConfig>) => void
}) {
  const { t } = useEnv()
  return (
    <div className="grid gap-3">
      <Group>
        <div className="grid gap-0.5 px-3 py-2.5">
          <p className="text-sm font-medium">{t.branchNaming}</p>
          <p className="text-2xs text-muted-foreground">{t.branchNamingHint}</p>
        </div>
        {projects.length === 0 ? (
          <p className="px-3 py-2.5 text-xs text-muted-foreground">{t.addProjectFirst}</p>
        ) : (
          projects.map((project) => {
            const id = projectId(project)
            return (
              <div key={id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{projectName(project, sites)}</span>
                <Select
                  value={project.branchMode}
                  onValueChange={(value) => onChange(id, { branchMode: value as BranchMode })}
                >
                  <SelectTrigger size="sm" className="w-64" aria-label={t.branchNaming}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {BRANCH_MODES.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        <span className="font-mono text-xs">{t.branchModes[mode]}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )
          })
        )}
        <div className="grid gap-1 px-3 py-2.5 text-2xs text-muted-foreground">
          {BRANCH_MODES.map((mode) => (
            <p key={mode}>
              <span className="font-mono text-foreground">{t.branchModes[mode]}</span> → {t.branchExamples[mode]}
            </p>
          ))}
        </div>
      </Group>
      <Note>
        <p>{t.suffixNote}</p>
        <p>{t.commitNote}</p>
      </Note>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Writeback and prompts
// ---------------------------------------------------------------------------

function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-2xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  )
}

function WritebackTab({ global, onChange }: { global: GlobalConfig; onChange: (global: GlobalConfig) => void }) {
  const { t } = useEnv()
  const area = useRef<HTMLTextAreaElement>(null)
  const insert = (variable: string) => {
    const element = area.current
    const text = global.commentTemplate
    const start = element?.selectionStart ?? text.length
    const end = element?.selectionEnd ?? text.length
    onChange({ ...global, commentTemplate: text.slice(0, start) + variable + text.slice(end) })
    requestAnimationFrame(() => {
      element?.focus()
      element?.setSelectionRange(start + variable.length, start + variable.length)
    })
  }
  return (
    <div className="grid gap-3">
      <Group>
        <div className="grid gap-2 px-3 py-2.5">
          <div>
            <Label htmlFor="comment-template" className="text-sm font-medium">
              {t.template}
            </Label>
            <p className="text-2xs text-muted-foreground">{t.templateHint}</p>
          </div>
          <Textarea
            id="comment-template"
            ref={area}
            value={global.commentTemplate}
            onChange={(event) => onChange({ ...global, commentTemplate: event.target.value })}
            className="min-h-28 font-mono text-xs"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-2xs text-muted-foreground">{t.insertVariable}</span>
            {VARIABLES.map((variable) => (
              <Button
                key={variable}
                variant="secondary"
                size="xs"
                className="font-mono"
                onClick={() => insert(variable)}
              >
                {variable}
              </Button>
            ))}
          </div>
        </div>
        <SwitchRow
          title={t.remoteLink}
          hint={t.remoteLinkHint}
          checked={global.remoteLink}
          onChange={(remoteLink) => onChange({ ...global, remoteLink })}
        />
        <SwitchRow
          title={t.writebackDefault}
          hint={t.writebackDefaultHint}
          checked={global.writebackByDefault}
          onChange={(writebackByDefault) => onChange({ ...global, writebackByDefault })}
        />
      </Group>
      <Note>{t.writebackNote}</Note>
    </div>
  )
}

function PromptsTab({ global, onChange }: { global: GlobalConfig; onChange: (global: GlobalConfig) => void }) {
  const { t } = useEnv()
  const keys = ["all", ...MODES] as const
  return (
    <div className="grid gap-3">
      <Note>{t.promptsNote}</Note>
      <Tabs defaultValue="all" className="gap-3">
        <TabsList className="w-full">
          {keys.map((key) => (
            <TabsTrigger key={key} value={key} className="text-xs">
              {key === "all" ? t.promptAll : t.modes[key]}
            </TabsTrigger>
          ))}
        </TabsList>
        {keys.map((key) => (
          <TabsContent key={key} value={key}>
            <Group>
              <div className="grid gap-2 px-3 py-2.5">
                <div>
                  <Label htmlFor={`prompt-${key}`} className="text-sm font-medium">
                    {key === "all" ? t.promptAll : t.modes[key]}
                  </Label>
                  <p className="text-2xs text-muted-foreground">
                    {key === "all" ? t.promptAllHint : t.promptModeHint(t.modes[key])}
                  </p>
                </div>
                <Textarea
                  id={`prompt-${key}`}
                  value={global.promptExtra[key]}
                  onChange={(event) =>
                    onChange({ ...global, promptExtra: { ...global.promptExtra, [key]: event.target.value } })
                  }
                  className="min-h-28"
                />
              </div>
            </Group>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
