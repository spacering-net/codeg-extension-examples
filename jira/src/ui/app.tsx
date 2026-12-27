// The Jira page (prototype A): the toolbar (site and project, saved views
// and Jira filters, list or board; search, quick filters, status and type,
// JQL, sort), the list or the board, and the dialogs and drawers the page
// opens (issue, start, transition, writebacks, settings). Refresh, the
// writeback queue and settings are Codeg's header actions above the page
// (`onAction`, `ui/setPageAction`). Everything it shows comes from the
// process through `PageHost.request`.

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  cn,
} from "@spacering-net/codeg-extension/ui"
import {
  ArrowUpDown,
  Bookmark,
  BookmarkPlus,
  Braces,
  Check,
  ChevronDown,
  Cloud,
  ExternalLink,
  Funnel,
  KanbanSquare,
  List,
  Search,
  Server,
  Settings2,
  Star,
  Trash2,
  X,
} from "lucide-react"

import type { FrameContext } from "@spacering-net/codeg-extension/frame"
import type {
  BootstrapResult,
  NamedRef,
  PageLaunch,
  PageLayout,
  QuickFilter,
  SavedView,
  SearchQuery,
  SiteInfo,
  SortKey,
  StatusRef,
  TransitionInfo,
} from "../protocol.js"
import { BoardView } from "./board.js"
import {
  EnvProvider,
  ErrorState,
  PILL,
  PILL_ON,
  PILL_SELECT,
  errorText,
  useEnv,
  useLoad,
} from "./common.js"
import type { PageEnv } from "./common.js"
import type { PageHost } from "./host.js"
import { IssueDrawer } from "./issue-detail.js"
import { IssueRowItem, ListFooter, ListSkeleton } from "./issue-list.js"
import { SettingsDialog, type SettingsTab } from "./settings.js"
import { StartDialog } from "./start-dialog.js"
import { stringsFor } from "./strings.js"
import { TransitionDialog } from "./transition-dialog.js"
import { WritebackDrawer } from "./writebacks.js"

const SORTS: readonly SortKey[] = ["updated", "created", "priority", "key"]
const TOGGLES: readonly QuickFilter[] = ["mine", "reported", "sprint"]
const TEXT_DELAY_MS = 300

/** What the list shows, besides the site and the project. */
interface ListQuery {
  quick: QuickFilter
  statusIds: string[]
  typeIds: string[]
  text: string
  sort: SortKey
  jql: string | null
  filterId: string | null
}

const DEFAULT_QUERY: ListQuery = {
  quick: "open",
  statusIds: [],
  typeIds: [],
  text: "",
  sort: "updated",
  jql: null,
  filterId: null,
}

/** The saved view or Jira filter the list shows, while it is unchanged. */
interface ActiveView {
  /** A saved view's id; `null` for a Jira filter. */
  id: string | null
  name: string
}

interface TransitionState {
  siteId: string
  key: string
  transitions: TransitionInfo[]
  initialId?: string
  title?: string
  after: () => void
}

/** The page's `launch` data, if it is one. */
export function readLaunch(data: unknown): PageLaunch | null {
  if (typeof data !== "object" || data === null) return null
  const value = data as Record<string, unknown>
  const { siteId, key, action, transitionId } = value
  if (typeof siteId !== "string" || typeof key !== "string") return null
  if (action === "start") return { siteId, key, action }
  if (action === "transition" && typeof transitionId === "string") {
    return { siteId, key, action, transitionId }
  }
  return null
}

/** A site's name: its label, else its host. */
export function siteName(site: SiteInfo): string {
  if (site.label.trim() !== "") return site.label
  try {
    return new URL(site.baseUrl).host
  } catch {
    return site.baseUrl
  }
}

export function App({ host }: { host: PageHost }) {
  const [context, setContext] = useState<FrameContext>(host.context)
  useEffect(() => host.onContext(setContext), [host])
  const locale = context.locale
  const t = stringsFor(locale)
  const boot = useLoad("bootstrap", (signal) => host.request("bootstrap", {}, signal))
  const sites = boot.data?.sites
  const env = useMemo<PageEnv>(() => ({ host, t, locale, sites: sites ?? [] }), [host, t, locale, sites])

  return (
    <EnvProvider value={env}>
      {/* No background of its own: <body> has Codeg's, clear over a scene. */}
      <div className="flex h-full min-h-0 flex-col text-foreground">
        {boot.data !== undefined ? (
          <Page boot={boot.data} reloadBoot={boot.reload} context={context} />
        ) : boot.error !== undefined ? (
          <ErrorState error={boot.error} onRetry={boot.reload} />
        ) : (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-8 w-72 rounded-full" />
            <Skeleton className="h-8 w-full rounded-full" />
            <ListSkeleton />
          </div>
        )}
      </div>
    </EnvProvider>
  )
}

function Page({
  boot,
  reloadBoot,
  context,
}: {
  boot: BootstrapResult
  reloadBoot: () => void
  context: FrameContext
}) {
  const { host, t } = useEnv()
  const [pickedSite, setPickedSite] = useState<string | null>(boot.sites[0]?.id ?? null)
  const site = boot.sites.find((item) => item.id === pickedSite) ?? boot.sites[0] ?? null
  const siteId = site?.id ?? null
  const [projectKey, setProjectKey] = useState<string | null>(
    () => boot.projects.find((project) => project.siteId === siteId)?.projectKey ?? null
  )
  const [view, setView] = useState<PageLayout>(boot.layout)
  const pickView = (next: PageLayout) => {
    setView(next)
    // Remembered for the next time the page opens; nothing to say if not.
    host.request("setLayout", { layout: next }).catch(() => undefined)
  }
  const [query, setQuery] = useState<ListQuery>(DEFAULT_QUERY)
  const [textDraft, setTextDraft] = useState("")
  const [jqlDraft, setJqlDraft] = useState<string | null>(null)
  const [active, setActive] = useState<ActiveView | null>(null)
  const [pageSize, setPageSize] = useState(25)
  const [refresh, setRefresh] = useState(0)
  const bump = () => setRefresh((n) => n + 1)
  const [boardLoading, setBoardLoading] = useState(false)

  const [detail, setDetail] = useState<{ siteId: string; key: string } | null>(null)
  const [start, setStart] = useState<{ siteId: string; key: string } | null>(null)
  const [transition, setTransition] = useState<TransitionState | null>(null)
  const [writebacksOpen, setWritebacksOpen] = useState(false)
  const [writebackCount, setWritebackCount] = useState(boot.writebackCount)
  useEffect(() => setWritebackCount(boot.writebackCount), [boot.writebackCount])
  const [settings, setSettings] = useState<{ tab?: SettingsTab; editSiteId?: string } | null>(null)
  const [savingView, setSavingView] = useState(false)

  // Refresh, the writeback queue and settings are Codeg's header actions
  // (the manifest's `actions`) above the page. Without a site (the setup
  // state) only settings does something.
  useEffect(
    () =>
      host.onAction((id) => {
        if (id === "refresh") bump()
        else if (id === "writebacks") setWritebacksOpen(true)
        else if (id === "settings") setSettings({})
      }),
    [host]
  )
  // The project shown was taken off the list (here or in the settings): the
  // site's next one.
  useEffect(() => {
    if (projectKey === null) return
    if (boot.projects.some((project) => project.siteId === siteId && project.projectKey === projectKey)) return
    setProjectKey(boot.projects.find((project) => project.siteId === siteId)?.projectKey ?? null)
    // Only a new bootstrap (the configuration) moves the page.
  }, [boot.projects])
  const noSite = boot.sites.length === 0
  useEffect(() => {
    host.setPageAction({ id: "writebacks", badge: writebackCount, disabled: noSite })
  }, [host, writebackCount, noSite])

  const change = (patch: Partial<ListQuery>) => {
    setQuery((previous) => ({ ...previous, ...patch }))
    setActive(null)
  }

  useEffect(() => {
    if (textDraft === query.text) return
    const timer = setTimeout(() => change({ text: textDraft }), TEXT_DELAY_MS)
    return () => clearTimeout(timer)
    // Only the draft starts the wait.
  }, [textDraft])

  const searchQuery: SearchQuery = { ...query, projectKey }

  // The list: Jira pages by cursor, so the cursors of the pages seen are
  // kept, and the list starts over when the query changes.
  const queryKey = JSON.stringify({ siteId, searchQuery, pageSize })
  const [paging, setPaging] = useState<{ key: string; cursors: (string | null)[]; page: number }>({
    key: queryKey,
    cursors: [null],
    page: 0,
  })
  const current = paging.key === queryKey ? paging : { key: queryKey, cursors: [null], page: 0 }
  const cursor = current.cursors[current.page] ?? null
  // Rows of another site (or project) are not shown while this one loads:
  // their keys would act on this site's issues.
  const scope = `${siteId ?? ""}|${projectKey ?? ""}`
  const search = useLoad(
    siteId === null || view !== "list" ? null : JSON.stringify([queryKey, cursor, refresh]),
    (signal) => host.request("search", { ...searchQuery, siteId: siteId ?? "", pageSize, cursor }, signal),
    scope
  )

  const loading = !noSite && (view === "list" ? search.loading : boardLoading)
  useEffect(() => {
    host.setPageAction({ id: "refresh", busy: loading, disabled: noSite })
  }, [host, loading, noSite])

  // Types and statuses seen in the results, for the filters.
  const seen = useRef({ scope: "", types: new Map<string, NamedRef>(), statuses: new Map<string, StatusRef>() })
  if (seen.current.scope !== scope) {
    seen.current = { scope, types: new Map(), statuses: new Map() }
  }
  if (!search.loading) {
    for (const issue of search.data?.issues ?? []) {
      if (issue.type !== null) seen.current.types.set(issue.type.id, issue.type)
      seen.current.statuses.set(issue.status.id, issue.status)
    }
  }

  // The current-issue panel opens the page with an action, once per launch.
  const launched = useRef(new Set<string>())
  const launch = context.launch
  useEffect(() => {
    if (launch === undefined || launch === null || launched.current.has(launch.id)) return
    launched.current.add(launch.id)
    const data = readLaunch(launch.data)
    if (data === null) return
    if (data.action === "start") {
      setStart({ siteId: data.siteId, key: data.key })
      return
    }
    host.request("transitions", { siteId: data.siteId, key: data.key }).then(
      ({ transitions }) => {
        const chosen = transitions.find((item) => item.id === data.transitionId)
        if (chosen === undefined) {
          host.toast(t.noTransitions, "warning")
          return
        }
        setTransition({ siteId: data.siteId, key: data.key, transitions: [chosen], after: bump })
      },
      (error: unknown) => host.toast(errorText(error, t), "error")
    )
    // Once per launch id; `host` and `t` do not change what it does.
  }, [launch])

  if (site === null || siteId === null) {
    return (
      <>
        <Setup onConnect={() => setSettings({ tab: "connection" })} />
        {settings !== null ? (
          <SettingsDialog
            boot={boot}
            initialTab={settings.tab}
            onClose={() => setSettings(null)}
            onSaved={reloadBoot}
          />
        ) : null}
      </>
    )
  }

  const pickSite = (id: string, key: string | null) => {
    setPickedSite(id)
    setProjectKey(key)
    setQuery((previous) => ({ ...previous, statusIds: [], typeIds: [], filterId: null }))
    setActive(null)
  }
  const applyView = (saved: SavedView) => {
    const q = saved.query
    setProjectKey(q.projectKey ?? null)
    setQuery({
      quick: q.quick ?? "all",
      statusIds: q.statusIds ?? [],
      typeIds: q.typeIds ?? [],
      text: q.text ?? "",
      sort: q.sort ?? "updated",
      jql: q.jql ?? null,
      filterId: q.filterId ?? null,
    })
    setTextDraft(q.text ?? "")
    setJqlDraft(q.jql ?? null)
    setActive({ id: saved.id, name: saved.name })
  }
  const applyFilter = (filter: { id: string; name: string }) => {
    setProjectKey(null)
    setQuery({ ...DEFAULT_QUERY, quick: "all", sort: query.sort, filterId: filter.id })
    setTextDraft("")
    setJqlDraft(null)
    setActive({ id: null, name: filter.name })
  }
  const deleteView = async (id: string) => {
    try {
      await host.request("deleteView", { id })
      setActive(null)
      reloadBoot()
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  const reAuth = (id: string) => setSettings({ tab: "connection", editSiteId: id })
  // A configured project the site no longer has: off the list, and the page
  // moves to the site's next project.
  const removeProject = async (id: string, key: string) => {
    try {
      await host.request("settings.deleteProject", { siteId: id, projectKey: key })
      host.toast(t.projectRemoved(key), "success")
      reloadBoot()
    } catch (error) {
      host.toast(errorText(error, t), "error")
    }
  }
  const openTransition = (
    key: string,
    transitions: TransitionInfo[],
    after: () => void,
    title?: string
  ) => setTransition({ siteId, key, transitions, after, title })

  const statusCount = query.statusIds.length

  return (
    <>
      <header className="flex shrink-0 flex-col gap-2 border-b border-border/60 px-4 pt-3 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <SitePicker
            boot={boot}
            site={site}
            projectKey={projectKey}
            onPick={pickSite}
            onManage={() => setSettings({ tab: "projects" })}
          />
          {projectKey !== null ? (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="rounded-full"
              title={t.openProject}
              aria-label={t.openProject}
              onClick={() => host.openUrl(`${site.baseUrl}/browse/${projectKey}`)}
            >
              <ExternalLink className="size-3.5" aria-hidden />
            </Button>
          ) : null}
          <ViewsMenu
            siteId={siteId}
            views={boot.views.filter((item) => item.siteId === siteId)}
            active={active}
            onView={applyView}
            onFilter={applyFilter}
            onSave={() => setSavingView(true)}
            onDelete={(id) => void deleteView(id)}
          />
          <span className="flex-1" />
          <Tabs value={view} onValueChange={(value) => pickView(value === "board" ? "board" : "list")}>
            <TabsList className="h-8">
              <TabsTrigger value="list" className="gap-1.5 px-3 text-[0.8125rem]">
                <List className="size-3.5" aria-hidden />
                {t.list}
                {view === "list" && search.data?.total != null ? (
                  <span className="text-2xs text-muted-foreground tabular-nums">{search.data.total}</span>
                ) : null}
              </TabsTrigger>
              <TabsTrigger value="board" className="gap-1.5 px-3 text-[0.8125rem]">
                <KanbanSquare className="size-3.5" aria-hidden />
                {t.board}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {jqlDraft !== null ? (
          <div className="flex flex-wrap items-center gap-2">
            <InputGroup className="h-8 min-w-64 flex-1 rounded-full">
              <InputGroupAddon>JQL</InputGroupAddon>
              <InputGroupInput
                aria-label="JQL"
                value={jqlDraft}
                onChange={(event) => setJqlDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") change({ jql: jqlDraft.trim() || null, filterId: null })
                }}
                className="font-mono text-xs"
              />
            </InputGroup>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="rounded-full"
              onClick={() => change({ jql: jqlDraft.trim() || null, filterId: null })}
            >
              {t.applyJql}
            </Button>
            <Button type="button" variant="ghost" className={PILL} onClick={() => setSavingView(true)}>
              <BookmarkPlus className="size-3.5" aria-hidden />
              {t.saveAsView}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={cn(PILL, PILL_ON)}
              onClick={() => {
                setJqlDraft(null)
                change({ jql: null })
              }}
            >
              <Braces className="size-3.5" aria-hidden />
              {t.exitJql}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <InputGroup className="h-8 w-72 rounded-full">
              <InputGroupAddon>
                <Search aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                aria-label={t.searchPlaceholder}
                placeholder={t.searchPlaceholder}
                value={textDraft}
                onChange={(event) => setTextDraft(event.target.value)}
              />
              {textDraft !== "" ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t.clearSearch}
                    title={t.clearSearch}
                    onClick={() => setTextDraft("")}
                  >
                    <X aria-hidden />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
            <Select
              value={query.quick === "open" ? "open" : "all"}
              onValueChange={(value) => change({ quick: value === "open" ? "open" : "all" })}
            >
              <SelectTrigger size="sm" className={cn(PILL_SELECT, "bg-muted/70")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.quick.all}</SelectItem>
                <SelectItem value="open">{t.quick.open}</SelectItem>
              </SelectContent>
            </Select>
            {TOGGLES.map((quick) => (
              <Button
                key={quick}
                type="button"
                variant="ghost"
                aria-pressed={query.quick === quick}
                className={cn(PILL, query.quick === quick && PILL_ON)}
                onClick={() => change({ quick: query.quick === quick ? "open" : quick })}
              >
                {t.quick[quick]}
              </Button>
            ))}
            <StatusFilter
              siteId={siteId}
              projectKey={projectKey}
              seen={[...seen.current.statuses.values()]}
              selected={query.statusIds}
              onChange={(statusIds) => change({ statusIds })}
              count={statusCount}
            />
            <ChecklistMenu
              label={t.typeFilter}
              items={[...seen.current.types.values()]}
              empty={t.noTypesYet}
              selected={query.typeIds}
              onChange={(typeIds) => change({ typeIds })}
            />
            <Button
              type="button"
              variant="ghost"
              className={PILL}
              onClick={() => setJqlDraft(query.jql ?? search.data?.jql ?? "")}
            >
              <Braces className="size-3.5" aria-hidden />
              {t.editJql}
            </Button>
            <span className="flex-1" />
            <Select value={query.sort} onValueChange={(value) => change({ sort: value as SortKey })}>
              <SelectTrigger size="sm" className={PILL_SELECT}>
                <ArrowUpDown className="size-3.5 text-muted-foreground" aria-hidden />
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {SORTS.map((sort) => (
                  <SelectItem key={sort} value={sort}>
                    {t.sort[sort]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </header>

      {view === "board" ? (
        <BoardView
          siteId={siteId}
          projectKey={projectKey}
          query={searchQuery}
          refreshKey={refresh}
          onLoading={setBoardLoading}
          onOpen={(key) => setDetail({ siteId, key })}
          onStart={(key) => setStart({ siteId, key })}
          onTransition={openTransition}
          onReAuth={reAuth}
          onRemoveProject={(id, key) => void removeProject(id, key)}
        />
      ) : search.error !== undefined ? (
        <ErrorState
          error={search.error}
          onRetry={search.reload}
          onReAuth={reAuth}
          onRemoveProject={(id, key) => void removeProject(id, key)}
        />
      ) : search.data === undefined ? (
        <ListSkeleton />
      ) : (
        <>
          <div
            className={cn(
              "min-h-0 flex-1 divide-y divide-border/40 overflow-y-auto transition-opacity",
              search.loading && "opacity-60"
            )}
          >
            {search.data.issues.length === 0 ? (
              <p className="px-6 py-16 text-center text-sm text-muted-foreground">{t.noResults}</p>
            ) : (
              search.data.issues.map((issue) => (
                <IssueRowItem
                  key={issue.key}
                  issue={issue}
                  onOpen={() => setDetail({ siteId, key: issue.key })}
                  onStart={() => setStart({ siteId, key: issue.key })}
                />
              ))
            )}
          </div>
          <ListFooter
            page={current.page}
            hasNext={search.data.nextCursor !== null}
            total={search.data.total}
            pageSize={pageSize}
            busy={search.loading}
            onPage={(page) => {
              if (page > current.page) {
                const next = search.data?.nextCursor ?? null
                if (next === null) return
                setPaging({ key: queryKey, cursors: [...current.cursors.slice(0, page), next], page })
              } else {
                setPaging({ ...current, page: Math.max(0, page) })
              }
            }}
            onPageSize={setPageSize}
          />
        </>
      )}

      {detail !== null ? (
        <IssueDrawer
          siteId={detail.siteId}
          issueKey={detail.key}
          onClose={() => setDetail(null)}
          onOpenIssue={(key) => setDetail({ siteId: detail.siteId, key })}
          onStart={(key) => setStart({ siteId: detail.siteId, key })}
          onChanged={bump}
          onTransition={(key, transitions, after, title) =>
            setTransition({ siteId: detail.siteId, key, transitions, after, title })
          }
        />
      ) : null}
      {start !== null ? (
        <StartDialog
          siteId={start.siteId}
          issueKey={start.key}
          projects={boot.projects}
          onClose={() => setStart(null)}
          onStarted={() => {
            setStart(null)
            bump()
          }}
        />
      ) : null}
      {transition !== null ? (
        <TransitionDialog
          issueKey={transition.key}
          transitions={transition.transitions}
          title={transition.title}
          initialId={transition.initialId}
          allowComment
          onClose={() => setTransition(null)}
          onSubmit={async (choice) => {
            const result = await host.request("transition", {
              siteId: transition.siteId,
              key: transition.key,
              transitionId: choice.transitionId,
              fields: choice.fields,
              ...(choice.comment !== undefined ? { comment: choice.comment } : {}),
            })
            if (!result.done) return result.missing
            const target = transition.transitions.find((item) => item.id === choice.transitionId)
            host.toast(t.moved(target?.to.name ?? ""), "success")
            transition.after()
            return null
          }}
        />
      ) : null}
      {writebacksOpen ? (
        <WritebackDrawer
          count={writebackCount}
          onCount={setWritebackCount}
          onClose={() => {
            setWritebacksOpen(false)
            bump()
          }}
        />
      ) : null}
      {settings !== null ? (
        <SettingsDialog
          boot={boot}
          initialTab={settings.tab}
          editSiteId={settings.editSiteId}
          onClose={() => setSettings(null)}
          onSaved={() => {
            reloadBoot()
            bump()
          }}
        />
      ) : null}
      {savingView ? (
        <SaveViewDialog
          onClose={() => setSavingView(false)}
          onSave={async (name) => {
            const query: SearchQuery = { ...searchQuery }
            if (jqlDraft !== null && jqlDraft.trim() !== "") query.jql = jqlDraft.trim()
            const { view: saved } = await host.request("saveView", {
              view: { siteId, name, query },
            })
            host.toast(t.viewSaved(saved.name), "success")
            setActive({ id: saved.id, name: saved.name })
            reloadBoot()
          }}
        />
      ) : null}
    </>
  )
}

function Setup({ onConnect }: { onConnect: () => void }) {
  const { t } = useEnv()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid size-11 place-items-center rounded-2xl border border-border bg-muted/40">
        <KanbanSquare className="size-5" aria-hidden />
      </span>
      <h1 className="text-base font-semibold">{t.setupTitle}</h1>
      <p className="max-w-md text-sm text-balance text-muted-foreground">{t.setupBody}</p>
      <Button type="button" className="rounded-full" onClick={onConnect}>
        {t.connect}
      </Button>
    </div>
  )
}

/** The site and project picker: each site, its configured projects. */
function SitePicker({
  boot,
  site,
  projectKey,
  onPick,
  onManage,
}: {
  boot: BootstrapResult
  site: SiteInfo
  projectKey: string | null
  onPick: (siteId: string, projectKey: string | null) => void
  onManage: () => void
}) {
  const { t } = useEnv()
  const names = useProjectNames(site.id)
  const SiteIcon = site.kind === "cloud" ? Cloud : Server
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" className={PILL} data-testid="site-picker">
          <SiteIcon className="size-3.5" aria-hidden />
          <span className="max-w-48 truncate">{siteName(site)}</span>
          <span className="mx-0.5 h-3.5 w-px bg-border" aria-hidden />
          {projectKey !== null ? (
            <>
              <KeyChip projectKey={projectKey} />
              <span className="max-w-40 truncate">{names.get(projectKey) ?? ""}</span>
            </>
          ) : (
            <span>{t.allProjects}</span>
          )}
          <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-76">
        {boot.sites.map((item, index) => (
          <SiteGroup
            key={item.id}
            site={item}
            first={index === 0}
            projects={boot.projects.filter((project) => project.siteId === item.id).map((p) => p.projectKey)}
            current={item.id === site.id ? projectKey : undefined}
            onPick={(key) => onPick(item.id, key)}
          />
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onManage}>
          <Settings2 aria-hidden />
          {t.manageSites}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SiteGroup({
  site,
  first,
  projects,
  current,
  onPick,
}: {
  site: SiteInfo
  first: boolean
  projects: string[]
  /** The picked project when this is the picked site. */
  current: string | null | undefined
  onPick: (projectKey: string | null) => void
}) {
  const { t } = useEnv()
  const names = useProjectNames(site.id)
  const SiteIcon = site.kind === "cloud" ? Cloud : Server
  return (
    <>
      {first ? null : <DropdownMenuSeparator />}
      <DropdownMenuLabel className="flex items-center gap-1.5 text-2xs">
        <SiteIcon className="size-3" aria-hidden />
        {siteName(site)} · {site.kind === "cloud" ? t.cloud : t.datacenter}
      </DropdownMenuLabel>
      <DropdownMenuItem onSelect={() => onPick(null)}>
        {t.allProjects}
        {current === null ? <Check className="ms-auto" aria-hidden /> : null}
      </DropdownMenuItem>
      {projects.map((key) => (
        <DropdownMenuItem key={key} onSelect={() => onPick(key)}>
          <KeyChip projectKey={key} />
          <span className="min-w-0 truncate">{names.get(key) ?? ""}</span>
          {current === key ? <Check className="ms-auto" aria-hidden /> : null}
        </DropdownMenuItem>
      ))}
    </>
  )
}

function KeyChip({ projectKey }: { projectKey: string }) {
  return (
    <span className="rounded-md bg-muted px-1.5 font-mono text-2xs leading-5 text-muted-foreground">
      {projectKey}
    </span>
  )
}

/** The names of a site's Jira projects (empty until loaded, or on error). */
function useProjectNames(siteId: string): Map<string, string> {
  const { host } = useEnv()
  const loaded = useLoad(`names|${siteId}`, (signal) =>
    host.request("settings.jiraProjects", { siteId }, signal)
  )
  return useMemo(
    () => new Map((loaded.data?.projects ?? []).map((project) => [project.key, project.name])),
    [loaded.data]
  )
}

function ViewsMenu({
  siteId,
  views,
  active,
  onView,
  onFilter,
  onSave,
  onDelete,
}: {
  siteId: string
  views: SavedView[]
  active: ActiveView | null
  onView: (view: SavedView) => void
  onFilter: (filter: { id: string; name: string }) => void
  onSave: () => void
  onDelete: (id: string) => void
}) {
  const { host, t } = useEnv()
  const [open, setOpen] = useState(false)
  const filters = useLoad(open ? `filters|${siteId}` : null, (signal) =>
    host.request("filters", { siteId }, signal)
  )
  const activeId = active?.id ?? null
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" className={cn(PILL, active !== null && PILL_ON)}>
          <Bookmark className="size-3.5" aria-hidden />
          <span className="max-w-48 truncate">{active?.name ?? t.views}</span>
          <ChevronDown className="size-3" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        <DropdownMenuLabel className="flex items-center gap-1.5 text-2xs">
          <Bookmark className="size-3" aria-hidden />
          {t.savedViews}
        </DropdownMenuLabel>
        {views.map((item) => (
          <DropdownMenuItem key={item.id} onSelect={() => onView(item)}>
            <span className="min-w-0 truncate">{item.name}</span>
            {item.id === activeId ? <Check className="ms-auto" aria-hidden /> : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-1.5 text-2xs">
          <Star className="size-3" aria-hidden />
          {t.jiraFilters}
        </DropdownMenuLabel>
        {filters.data === undefined ? (
          filters.error !== undefined ? (
            <p className="px-3 py-1.5 text-xs text-destructive">{errorText(filters.error, t)}</p>
          ) : (
            <Skeleton className="mx-3 my-1.5 h-4 w-40" />
          )
        ) : filters.data.filters.length === 0 ? (
          <p className="px-3 py-1.5 text-xs text-muted-foreground">{t.noFilters}</p>
        ) : (
          filters.data.filters.map((filter) => (
            <DropdownMenuItem key={filter.id} onSelect={() => onFilter(filter)}>
              <span className="min-w-0 truncate">{filter.name}</span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSave}>
          <BookmarkPlus aria-hidden />
          {t.saveView}
        </DropdownMenuItem>
        {active !== null && activeId !== null ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(activeId)}>
            <Trash2 aria-hidden />
            {t.deleteView(active.name)}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The status filter: the project's statuses, or those seen in the list. */
function StatusFilter({
  siteId,
  projectKey,
  seen,
  selected,
  onChange,
  count,
}: {
  siteId: string
  projectKey: string | null
  seen: StatusRef[]
  selected: string[]
  onChange: (ids: string[]) => void
  count: number
}) {
  const { host, t } = useEnv()
  const [open, setOpen] = useState(false)
  const statuses = useLoad(open && projectKey !== null ? `statuses|${siteId}|${projectKey}` : null, (signal) =>
    host.request("settings.statuses", { siteId, projectKey: projectKey ?? "" }, signal)
  )
  const items = projectKey === null ? seen : (statuses.data?.statuses ?? [])
  return (
    <ChecklistMenu
      label={t.statusFilter}
      items={items}
      empty={statuses.loading ? t.loading : t.noStatusesYet}
      selected={selected}
      onChange={onChange}
      open={open}
      onOpenChange={setOpen}
      count={count}
    />
  )
}

/** A filter pill with a checklist menu. */
function ChecklistMenu({
  label,
  items,
  empty,
  selected,
  onChange,
  open,
  onOpenChange,
  count = selected.length,
}: {
  label: string
  items: { id: string; name: string }[]
  empty: string
  selected: string[]
  onChange: (ids: string[]) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  count?: number
}) {
  const { t } = useEnv()
  const toggle = (id: string, on: boolean) =>
    onChange(on ? [...selected, id] : selected.filter((item) => item !== id))
  return (
    <DropdownMenu
      {...(open !== undefined ? { open } : {})}
      {...(onOpenChange !== undefined ? { onOpenChange } : {})}
    >
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" className={cn(PILL, count > 0 && PILL_ON)}>
          <Funnel className="size-3.5" aria-hidden />
          {label}
          {count > 0 ? <span className="text-2xs tabular-nums">{count}</span> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80 w-56 overflow-y-auto">
        {items.length === 0 ? (
          <p className="px-3 py-1.5 text-xs text-muted-foreground">{empty}</p>
        ) : (
          items.map((item) => (
            <DropdownMenuCheckboxItem
              key={item.id}
              checked={selected.includes(item.id)}
              onCheckedChange={(on) => toggle(item.id, on === true)}
              onSelect={(event) => event.preventDefault()}
            >
              {item.name}
            </DropdownMenuCheckboxItem>
          ))
        )}
        {selected.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange([])}>{t.clearFilter}</DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SaveViewDialog({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (name: string) => Promise<void>
}) {
  const { t } = useEnv()
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await onSave(name.trim())
      onClose()
    } catch (failure) {
      setError(errorText(failure, t))
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-sm gap-4">
        <DialogHeader>
          <DialogTitle>{t.saveViewTitle}</DialogTitle>
        </DialogHeader>
        <Input
          aria-label={t.viewName}
          placeholder={t.viewName}
          value={name}
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && name.trim() !== "" && !busy) void save()
          }}
        />
        {error !== null ? <p className="text-xs text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button type="button" disabled={busy || name.trim() === ""} onClick={() => void save()}>
            {t.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
