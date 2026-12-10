// @vitest-environment jsdom
//
// The Jira page (the iframe UI) against a fake host: the list, the board's
// drag to transition, the start dialog, the writeback queue and the
// settings. Requests are answered per name; what the page sent is checked
// on the `request` mock.

import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import type { ReactElement } from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import type { FrameContext } from "@spacering-net/codeg-extension/frame"
import type {
  BootstrapResult,
  DraftWriteback,
  GlobalConfig,
  IssueRow,
  PageInput,
  PageOutput,
  PageRequestName,
  SiteInfo,
  StartPreview,
  StatusRef,
  TaskBrief,
  TransitionInfo,
} from "../src/protocol.js"
import { App } from "../src/ui/app.js"
import { BoardView } from "../src/ui/board.js"
import { EnvProvider, type PageEnv } from "../src/ui/common.js"
import type { PageHost } from "../src/ui/host.js"
import { SettingsDialog, newProject } from "../src/ui/settings.js"
import { StartDialog } from "../src/ui/start-dialog.js"
import { stringsFor } from "../src/ui/strings.js"
import { WritebackPanel } from "../src/ui/writebacks.js"

const t = stringsFor("en")

beforeAll(() => {
  // Not in jsdom; Radix measures some controls with it.
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= function () {}
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const TODO: StatusRef = { id: "1", name: "To Do", category: "new" }
const PROGRESS: StatusRef = { id: "3", name: "In Progress", category: "indeterminate" }
const DONE: StatusRef = { id: "10001", name: "Done", category: "done" }
const WONT: StatusRef = { id: "10002", name: "Won't do", category: "done" }

const SITE: SiteInfo = {
  id: "site0001",
  kind: "cloud",
  baseUrl: "https://acme.atlassian.net",
  email: "ada@example.com",
  label: "acme",
  hasToken: true,
}

const GLOBAL: GlobalConfig = {
  commentTemplate: "{summary}\n\n{pr}",
  remoteLink: true,
  writebackByDefault: true,
  promptExtra: { all: "", fix: "", plan: "", analyze: "" },
}

const PROJECT = { ...newProject(SITE.id, "WEB"), folderIds: ["f1"] }

const BOOT: BootstrapResult = {
  sites: [SITE],
  projects: [PROJECT],
  global: GLOBAL,
  views: [],
  writebackCount: 0,
}

const TASK: TaskBrief = {
  id: "task-1",
  title: "Fix WEB-1",
  status: "running",
  archived: false,
  conversationId: null,
  workBranch: "web-1-login-redirect-a1b2c3",
  pullRequestUrl: null,
  updatedAt: Date.parse("2026-12-09T10:00:00.000Z"),
}

function issue(key: string, extra: Partial<IssueRow> = {}): IssueRow {
  return {
    key,
    summary: `Summary of ${key}`,
    status: TODO,
    type: { id: "10004", name: "Bug" },
    priority: { id: "3", name: "Medium" },
    assignee: { id: "u1", displayName: "Ada Lovelace" },
    reporter: { id: "u2", displayName: "Grace Hopper" },
    labels: ["frontend"],
    created: "2026-12-01T10:00:00.000Z",
    updated: "2026-12-09T10:00:00.000Z",
    parentKey: null,
    url: `${SITE.baseUrl}/browse/${key}`,
    tasks: [],
    statusUnsynced: false,
    ...extra,
  }
}

const TO_DONE: TransitionInfo = { id: "31", name: "Done", to: DONE, fields: [] }
const TO_WONT: TransitionInfo = { id: "41", name: "Won't do", to: WONT, fields: [] }
const TO_PROGRESS: TransitionInfo = { id: "21", name: "Start", to: PROGRESS, fields: [] }

const BOARD = {
  boards: () => ({ boards: [{ id: "7", name: "WEB board", type: "scrum" }] }),
  boardColumns: () => ({
    columns: [
      { name: "To Do", statusIds: [TODO.id] },
      { name: "In Progress", statusIds: [PROGRESS.id] },
      { name: "Done", statusIds: [DONE.id, WONT.id] },
    ],
  }),
}

// ---------------------------------------------------------------------------
// The fake host
// ---------------------------------------------------------------------------

type Handlers = {
  [N in PageRequestName]?: (input: PageInput<N>) => PageOutput<N> | Promise<PageOutput<N>>
}

function fakeHost(handlers: Handlers) {
  const request = vi.fn(async (name: PageRequestName, input: unknown): Promise<unknown> => {
    const handler = handlers[name] as unknown as ((input: unknown) => unknown) | undefined
    if (handler === undefined) throw new Error(`unexpected request ${name}`)
    return handler(input)
  })
  const toast = vi.fn()
  const open = vi.fn()
  const openUrl = vi.fn()
  const setPageAction = vi.fn()
  const actionListeners = new Set<(id: string) => void>()
  /** Clicks one of Codeg's header actions above the page. */
  const action = (id: string) => {
    for (const listener of [...actionListeners]) listener(id)
  }
  const host: PageHost = {
    request: request as unknown as PageHost["request"],
    openUrl,
    open,
    toast,
    copy: async () => true,
    context: { theme: { mode: "light" }, locale: "en" } as unknown as FrameContext,
    onContext: () => () => undefined,
    onAction: (listener) => {
      actionListeners.add(listener)
      return () => actionListeners.delete(listener)
    },
    setPageAction,
  }
  return { host, request, toast, open, openUrl, setPageAction, action }
}

function renderIn(host: PageHost, ui: ReactElement) {
  const env: PageEnv = { host, t, locale: "en", sites: [SITE] }
  return render(<EnvProvider value={env}>{ui}</EnvProvider>)
}

/** The element `selector` matches, once it is there. */
function findElement(selector: string): Promise<Element> {
  return waitFor(() => {
    const element = document.querySelector(selector)
    if (element === null) throw new Error(`no ${selector}`)
    return element
  })
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

describe("Jira page", () => {
  it("lists the project's issues with their task chip or Start", async () => {
    const { host, request } = fakeHost({
      bootstrap: () => BOOT,
      "settings.jiraProjects": () => ({ projects: [{ key: "WEB", name: "Web front end" }] }),
      search: () => ({
        issues: [issue("WEB-1", { tasks: [TASK] }), issue("WEB-2")],
        total: 2,
        nextCursor: null,
        jql: "project = WEB AND statusCategory != Done ORDER BY updated DESC",
      }),
    })
    render(<App host={host} />)

    expect(await screen.findByText("Summary of WEB-1")).toBeTruthy()
    expect(screen.getByText("Summary of WEB-2")).toBeTruthy()
    expect(screen.getByRole("button", { name: t.taskChip("running") })).toBeTruthy()
    expect(screen.getAllByRole("button", { name: t.start })).toHaveLength(1)
    expect(request).toHaveBeenCalledWith(
      "search",
      expect.objectContaining({
        siteId: SITE.id,
        projectKey: "WEB",
        quick: "open",
        sort: "updated",
        pageSize: 25,
        cursor: null,
      }),
      expect.anything()
    )
  })

  it("shows the setup state without a site", async () => {
    const { host, setPageAction } = fakeHost({ bootstrap: () => ({ ...BOOT, sites: [], projects: [] }) })
    render(<App host={host} />)
    expect(await screen.findByRole("button", { name: t.connect })).toBeTruthy()
    expect(setPageAction).toHaveBeenCalledWith({ id: "refresh", busy: false, disabled: true })
    expect(setPageAction).toHaveBeenCalledWith({ id: "writebacks", badge: 0, disabled: true })
  })

  it("answers Codeg's header actions and keeps their state", async () => {
    let answer: ((value: PageOutput<"search">) => void) | undefined
    const { host, request, setPageAction, action } = fakeHost({
      bootstrap: () => ({ ...BOOT, writebackCount: 2 }),
      "settings.jiraProjects": () => ({ projects: [{ key: "WEB", name: "Web front end" }] }),
      "settings.options": () => ({ folders: [], agents: [] }),
      "settings.testSite": () => ({
        ok: true,
        displayName: "Ada Lovelace",
        version: "1001.0.0",
        deploymentType: "Cloud",
      }),
      search: () =>
        new Promise<PageOutput<"search">>((resolve) => {
          answer = resolve
        }),
      writebacks: () => ({ items: [], recent: [] }),
    })
    render(<App host={host} />)

    // The badge is the queue's count; refresh spins while the list loads.
    await waitFor(() =>
      expect(setPageAction).toHaveBeenCalledWith({ id: "writebacks", badge: 2, disabled: false })
    )
    await waitFor(() =>
      expect(setPageAction).toHaveBeenLastCalledWith({ id: "refresh", busy: true, disabled: false })
    )
    answer?.({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" })
    expect(await screen.findByText("Summary of WEB-1")).toBeTruthy()
    expect(setPageAction).toHaveBeenLastCalledWith({ id: "refresh", busy: false, disabled: false })

    // Refresh searches again.
    const searches = () => request.mock.calls.filter(([name]) => name === "search").length
    expect(searches()).toBe(1)
    action("refresh")
    await waitFor(() => expect(searches()).toBe(2))
    answer?.({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" })

    // The writeback queue opens; its count goes to the badge.
    action("writebacks")
    await waitFor(() => expect(request).toHaveBeenCalledWith("writebacks", expect.anything(), expect.anything()))
    await waitFor(() =>
      expect(setPageAction).toHaveBeenCalledWith({ id: "writebacks", badge: 0, disabled: false })
    )

    // Settings opens the settings dialog.
    action("settings")
    expect(await screen.findByRole("dialog", { name: t.settingsTitle })).toBeTruthy()
  })

  it("keeps refresh spinning until the board's columns have come", async () => {
    let columns: (() => void) | undefined
    const { host, setPageAction } = fakeHost({
      bootstrap: () => BOOT,
      "settings.jiraProjects": () => ({ projects: [{ key: "WEB", name: "Web front end" }] }),
      search: () => ({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" }),
      ...BOARD,
      boardColumns: () =>
        new Promise<ReturnType<typeof BOARD.boardColumns>>((resolve) => {
          columns = () => resolve(BOARD.boardColumns())
        }),
    })
    render(<App host={host} />)
    await screen.findByText("Summary of WEB-1")
    const refreshes = () =>
      setPageAction.mock.calls.map(([params]) => params).filter((params) => params.id === "refresh")
    const switched = refreshes().length
    fireEvent.mouseDown(screen.getByRole("tab", { name: t.board }))

    await waitFor(() => expect(columns).toBeDefined())
    await waitFor(() =>
      expect(setPageAction).toHaveBeenLastCalledWith({ id: "refresh", busy: true, disabled: false })
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    columns?.()
    await findElement('[data-column="To Do"] [data-issue="WEB-1"]')
    await waitFor(() =>
      expect(setPageAction).toHaveBeenLastCalledWith({ id: "refresh", busy: false, disabled: false })
    )
    // From the first spin after the switch until the columns came, refresh
    // never stopped spinning (not even between the board list and its
    // columns).
    const after = refreshes().slice(switched)
    const first = after.findIndex((params) => params.busy === true)
    expect(first).toBeGreaterThanOrEqual(0)
    expect(after.slice(first, -1).map((params) => params.busy)).not.toContain(false)
  })

  it("moves a card on the board through the transition chooser", async () => {
    const { host, request, toast } = fakeHost({
      bootstrap: () => BOOT,
      "settings.jiraProjects": () => ({ projects: [{ key: "WEB", name: "Web front end" }] }),
      search: () => ({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" }),
      ...BOARD,
      transitions: () => ({ transitions: [TO_PROGRESS, TO_DONE, TO_WONT] }),
      transition: () => ({ done: true }),
    })
    render(<App host={host} />)
    await screen.findByText("Summary of WEB-1")
    fireEvent.mouseDown(screen.getByRole("tab", { name: t.board }))

    const card = await findElement('[data-column="To Do"] [data-issue="WEB-1"]')
    const done = document.querySelector('[data-column="Done"]')
    expect(done).not.toBeNull()
    fireEvent.dragStart(card)
    fireEvent.dragOver(done!)
    fireEvent.drop(done!)

    // Two transitions lead into "Done": the chooser shows them.
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText(t.moveTitle("WEB-1", "Done"))).toBeTruthy()
    const radios = within(dialog).getAllByRole("radio")
    expect(radios).toHaveLength(2)
    fireEvent.click(radios[0]!)
    fireEvent.click(within(dialog).getByRole("button", { name: t.moveTo("Done") }))

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("transition", {
        siteId: SITE.id,
        key: "WEB-1",
        transitionId: TO_DONE.id,
        fields: {},
      })
    )
    expect(toast).toHaveBeenCalledWith(t.moved("Done"), "success")
  })
})

describe("board", () => {
  it("runs the one transition into a column right away", async () => {
    const onTransition = vi.fn()
    const { host, request } = fakeHost({
      ...BOARD,
      search: () => ({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" }),
      transitions: () => ({ transitions: [TO_PROGRESS, TO_DONE] }),
      transition: () => ({ done: true }),
    })
    renderIn(
      host,
      <BoardView
        siteId={SITE.id}
        projectKey="WEB"
        query={{ quick: "open" }}
        refreshKey={0}
        onOpen={vi.fn()}
        onStart={vi.fn()}
        onTransition={onTransition}
        onReAuth={vi.fn()}
      />
    )
    const card = await findElement('[data-column="To Do"] [data-issue="WEB-1"]')
    const column = document.querySelector('[data-column="In Progress"]')!
    fireEvent.dragStart(card)
    fireEvent.drop(column)

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("transition", {
        siteId: SITE.id,
        key: "WEB-1",
        transitionId: TO_PROGRESS.id,
      })
    )
    expect(onTransition).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledWith(
      "search",
      expect.objectContaining({ projectKey: "WEB", pageSize: 100 }),
      expect.anything()
    )
  })

  it("does not keep the previous site's cards while another site loads", async () => {
    const never = () => new Promise<never>(() => undefined)
    const { host, request } = fakeHost({
      boards: ({ siteId }) => (siteId === SITE.id ? BOARD.boards() : never()),
      boardColumns: ({ siteId }) => (siteId === SITE.id ? BOARD.boardColumns() : never()),
      search: ({ siteId }) =>
        siteId === SITE.id ? { issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" } : never(),
    })
    const board = (siteId: string) => (
      <EnvProvider value={{ host, t, locale: "en", sites: [SITE] }}>
        <BoardView
          siteId={siteId}
          projectKey="WEB"
          query={{ quick: "open" }}
          refreshKey={0}
          onOpen={vi.fn()}
          onStart={vi.fn()}
          onTransition={vi.fn()}
          onReAuth={vi.fn()}
        />
      </EnvProvider>
    )
    const { rerender } = render(board(SITE.id))
    await findElement('[data-column="To Do"] [data-issue="WEB-1"]')

    rerender(board("other001"))

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("boards", { siteId: "other001", projectKey: "WEB" }, expect.anything())
    )
    expect(document.querySelector('[data-issue="WEB-1"]')).toBeNull()
    expect(document.querySelector("[data-column]")).toBeNull()
  })

  it("a drag left over from the previous site moves nothing", async () => {
    const { host, request } = fakeHost({
      ...BOARD,
      search: () => ({ issues: [issue("WEB-1")], total: 1, nextCursor: null, jql: "" }),
      transitions: () => ({ transitions: [TO_PROGRESS] }),
      transition: () => ({ done: true }),
    })
    const board = (siteId: string) => (
      <EnvProvider value={{ host, t, locale: "en", sites: [SITE] }}>
        <BoardView
          siteId={siteId}
          projectKey="WEB"
          query={{ quick: "open" }}
          refreshKey={0}
          onOpen={vi.fn()}
          onStart={vi.fn()}
          onTransition={vi.fn()}
          onReAuth={vi.fn()}
        />
      </EnvProvider>
    )
    const { rerender } = render(board(SITE.id))
    // Dragged, then let go outside the board (no drop, no dragend seen).
    fireEvent.dragStart(await findElement('[data-column="To Do"] [data-issue="WEB-1"]'))

    rerender(board("other001"))
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("search", expect.objectContaining({ siteId: "other001" }), expect.anything())
    )
    const column = await findElement('[data-column="In Progress"]')
    await findElement('[data-column="To Do"] [data-issue="WEB-1"]')
    fireEvent.drop(column)

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(request.mock.calls.filter(([name]) => name === "transitions")).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Start dialog
// ---------------------------------------------------------------------------

describe("start dialog", () => {
  const preview: StartPreview = {
    issue: {
      key: "WEB-2",
      summary: "Summary of WEB-2",
      url: `${SITE.baseUrl}/browse/WEB-2`,
      projectKey: "WEB",
      status: TODO,
    },
    mode: "fix",
    folders: [{ id: "f1", name: "acme-web", path: "/work/acme-web", gitBranch: "main" }],
    folderId: "f1",
    agents: [{ agent: "claude-code", name: "Claude Code", models: [] }],
    agent: null,
    branchMode: "words",
    branchHint: "web-2-login-redirect",
    startStatus: "In Progress",
    writeback: true,
    activeTasks: [TASK],
    issueContent: "<issue>Summary of WEB-2</issue>",
  }

  it("warns of an active task, then creates and starts with the prefilled form", async () => {
    const onStarted = vi.fn()
    const created: TaskBrief = { ...TASK, id: "task-2", title: "Fix WEB-2", status: "queued" }
    const { host, request, toast } = fakeHost({
      startPreview: () => preview,
      start: () => ({ task: created, started: true }),
    })
    renderIn(
      host,
      <StartDialog
        siteId={SITE.id}
        issueKey="WEB-2"
        projects={[PROJECT]}
        onClose={vi.fn()}
        onStarted={onStarted}
      />
    )

    fireEvent.click(await screen.findByRole("button", { name: t.createAnyway }))
    expect(screen.getByTestId("branch-hint").textContent).toBe("web-2-login-redirect")
    fireEvent.click(screen.getByRole("button", { name: t.createAndStart }))

    await waitFor(() => expect(onStarted).toHaveBeenCalledWith(created))
    expect(request).toHaveBeenCalledWith("start", {
      siteId: SITE.id,
      key: "WEB-2",
      folderId: "f1",
      mode: "fix",
      startNow: true,
      writeback: true,
      transitionOnStart: true,
      requestId: expect.stringMatching(/^[0-9a-f]{24}$/),
    })
    expect(toast).toHaveBeenCalledWith(t.createdStarted("WEB-2"), "success")
  })

  it("a retry sends the same request id; a changed form a new one", async () => {
    const onStarted = vi.fn()
    const created: TaskBrief = { ...TASK, id: "task-2", title: "Fix WEB-2", status: "queued" }
    let tries = 0
    const { host, request } = fakeHost({
      startPreview: () => ({ ...preview, activeTasks: [] }),
      start: () => {
        tries += 1
        if (tries < 3) throw new Error(`timed out ${tries}`)
        return { task: created, started: true }
      },
    })
    renderIn(
      host,
      <StartDialog siteId={SITE.id} issueKey="WEB-2" projects={[PROJECT]} onClose={vi.fn()} onStarted={onStarted} />
    )

    // "Create", then "Create and start" with the same form: a retry.
    fireEvent.click(await screen.findByRole("button", { name: t.create }))
    await screen.findByText("timed out 1")
    fireEvent.click(screen.getByRole("button", { name: t.createAndStart }))
    await screen.findByText("timed out 2")
    fireEvent.change(document.querySelector("#start-note")!, { target: { value: "Check the OAuth flow." } })
    fireEvent.click(screen.getByRole("button", { name: t.createAndStart }))

    await waitFor(() => expect(onStarted).toHaveBeenCalledWith(created))
    const ids = request.mock.calls
      .filter(([name]) => name === "start")
      .map(([, input]) => (input as { requestId?: string }).requestId)
    expect(ids).toHaveLength(3)
    expect(ids[0]).toBeTruthy()
    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).toBeTruthy()
    expect(ids[2]).not.toBe(ids[0])
  })
})

// ---------------------------------------------------------------------------
// Writeback queue
// ---------------------------------------------------------------------------

describe("writeback queue", () => {
  const draft: DraftWriteback = {
    kind: "draft",
    id: "t-task-1",
    siteId: SITE.id,
    key: "WEB-1",
    issueUrl: `${SITE.baseUrl}/browse/WEB-1`,
    taskId: "task-1",
    taskTitle: "Fix WEB-1",
    createdAt: Date.now() - 60_000,
    siteDeleted: false,
    lastError: null,
    comment: "Fixed the login redirect.",
    pullRequestUrl: null,
    remoteLink: null,
    transition: null,
    deliverable: "changes",
    agent: "Claude Code",
    progress: { comment: "pending", remoteLink: false, transition: false },
    publishedAt: null,
    droppedAt: null,
  }

  function setup() {
    const onCount = vi.fn()
    const fake = fakeHost({
      writebacks: () => ({ items: [draft], recent: [] }),
      publishWriteback: () => ({ result: "published", item: null }),
      editWriteback: (input) => ({ item: { ...draft, comment: input.comment ?? draft.comment } }),
      dropWriteback: () => ({}),
    })
    renderIn(fake.host, <WritebackPanel onCount={onCount} />)
    return { ...fake, onCount }
  }

  it("publishes a draft", async () => {
    const { request, toast, onCount } = setup()
    fireEvent.click(await screen.findByRole("button", { name: t.publish }))
    await waitFor(() => expect(request).toHaveBeenCalledWith("publishWriteback", { id: draft.id }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(t.published("WEB-1"), "success"))
    expect(onCount).toHaveBeenCalledWith(1)
  })

  it("saves an edited comment, then publishes it", async () => {
    const { request } = setup()
    fireEvent.click(await screen.findByRole("button", { name: t.edit }))
    fireEvent.change(screen.getByLabelText(t.commentMarkdown), {
      target: { value: "Fixed the login redirect; see the PR." },
    })
    fireEvent.click(screen.getByRole("button", { name: t.saveAndPublish }))

    await waitFor(() => expect(request).toHaveBeenCalledWith("publishWriteback", { id: draft.id }))
    expect(request).toHaveBeenCalledWith("editWriteback", {
      id: draft.id,
      comment: "Fixed the login redirect; see the PR.",
    })
    const names = request.mock.calls.map(([name]) => name)
    expect(names.indexOf("editWriteback")).toBeLessThan(names.indexOf("publishWriteback"))
  })

  it("drops a draft", async () => {
    const { request } = setup()
    fireEvent.click(await screen.findByRole("button", { name: t.drop }))
    await waitFor(() => expect(request).toHaveBeenCalledWith("dropWriteback", { id: draft.id }))
    expect(request).not.toHaveBeenCalledWith("publishWriteback", expect.anything())
  })
})

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

describe("settings", () => {
  it("adds a site with its token and does not show the token again", async () => {
    const saved: SiteInfo = { ...SITE, id: "site0002" }
    const onSaved = vi.fn()
    const { host, request } = fakeHost({
      "settings.options": () => ({ folders: [], agents: [] }),
      "settings.saveSite": () => ({ site: saved }),
      "settings.testSite": () => ({
        ok: true,
        displayName: "Ada Lovelace",
        version: "1001.0.0",
        deploymentType: "Cloud",
      }),
    })
    renderIn(
      host,
      <SettingsDialog
        boot={{ ...BOOT, sites: [], projects: [] }}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    )

    fireEvent.change(screen.getByLabelText(t.siteUrl), {
      target: { value: "https://acme.atlassian.net" },
    })
    fireEvent.change(screen.getByLabelText(t.email), { target: { value: "ada@example.com" } })
    fireEvent.change(screen.getByLabelText(t.apiToken), { target: { value: "secret-token" } })
    fireEvent.click(screen.getByRole("button", { name: t.saveSite }))

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("settings.saveSite", {
        site: { kind: "cloud", baseUrl: "https://acme.atlassian.net", email: "ada@example.com" },
        token: "secret-token",
      })
    )
    await waitFor(() => expect(screen.queryByDisplayValue("secret-token")).toBeNull())
  })

  it("saves the global settings", async () => {
    const onSaved = vi.fn()
    const onClose = vi.fn()
    const { host, request } = fakeHost({
      "settings.options": () => ({ folders: [], agents: [] }),
      "settings.testSite": () => ({
        ok: true,
        displayName: "Ada Lovelace",
        version: "1001.0.0",
        deploymentType: "Cloud",
      }),
      "settings.saveGlobal": (input) => ({ global: input.global }),
    })
    renderIn(host, <SettingsDialog boot={BOOT} onClose={onClose} onSaved={onSaved} />)

    fireEvent.mouseDown(screen.getByRole("tab", { name: t.tabWriteback }))
    fireEvent.click(await screen.findByRole("switch", { name: t.remoteLink }))
    fireEvent.click(screen.getByRole("button", { name: t.save }))

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("settings.saveGlobal", {
        global: { ...GLOBAL, remoteLink: false },
      })
    )
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(onClose).toHaveBeenCalled()
    expect(request).not.toHaveBeenCalledWith("settings.saveProject", expect.anything())
  })
})

// ---------------------------------------------------------------------------
// The built page (after `pnpm build`)
// ---------------------------------------------------------------------------

const BUILT = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "ui", "page.html")

describe.skipIf(!existsSync(BUILT))("built page", () => {
  it("is one file: styles and script inlined", () => {
    const html = readFileSync(BUILT, "utf8")
    expect(html).toContain('<div id="root"></div>')
    expect(html.indexOf("<style>")).toBeGreaterThan(-1)
    expect(html.indexOf("<style>")).toBeLessThan(html.indexOf("</head>"))
    expect(html.lastIndexOf("<script>")).toBeLessThan(html.lastIndexOf("</body>"))
    expect(html).not.toMatch(/<script[^>]+src=/)
    expect(html).not.toMatch(/<link[^>]+stylesheet/)
  })
})
