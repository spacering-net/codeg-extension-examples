// The current-issue panel (`ui: "declarative"`, beside the chat): its
// json-render spec, and its two requests, `load` and `transition`, whose
// results replace `/view`.
//
// Which issue: the task of this conversation (one this extension made),
// else the issue key in the branch's name — used only when exactly one site
// has a project with that prefix; with several, the panel asks which site.
//
// It follows the window: a `watch` on Codeg's `/codeg/context` (the folder
// and conversation the window shows) loads when the panel first shows and
// again on every switch.
//
// The package has no spec file for it: the process posts this spec, in
// Codeg's language, when it starts and when the language changes.

import type { PanelRequestContext } from "@spacering-net/codeg-extension"
import {
  HostAction,
  createSpec,
  element,
  hostAction,
  state,
  bindState,
  type ActionBinding,
  type Spec,
  type UIElement,
} from "@spacering-net/codeg-extension/spec"

import type { Messages } from "./messages.js"
import { asInput, optObject, optString, reqKey, reqString, type Input } from "./params.js"
import { CURRENT_ISSUE_PANEL, PAGE_PANEL, type PageLaunch } from "./protocol.js"
import {
  findIssueKeys,
  keyPrefix,
  siteFromSource,
  siteName,
  sitesForPrefix,
  toCodegError,
} from "./site.js"
import type { Deps } from "./store.js"
import { ownTasks, taskBrief } from "./sync.js"
import { moveToStatus } from "./writeback.js"

/** The panel's form: what its requests send back (`{$state: "/view/form"}`). */
export interface CurrentIssueForm {
  siteId: string
  key: string
  /** The chosen site's option text, and option text → site id. */
  site: string
  siteChoices: Record<string, string>
  /** The chosen transition's option text, and option text → transition id. */
  transition: string
  transitionChoices: Record<string, string>
}

/** What the panel shows, at `/view` of its state. */
export interface CurrentIssueView {
  status: "idle" | "issue" | "none" | "unconfigured" | "error" | "chooseSite"
  /** The notice's title (`none`, `unconfigured`, `error`, `chooseSite`). */
  title: string
  message: string
  key: string
  /** `WEB-12 · Fix the login redirect`. */
  heading: string
  statusName: string
  /** `Assigned to Ann`. */
  assignee: string
  url: string
  /** What "Insert into message" puts in the message box. */
  draft: string
  hasTask: boolean
  /** `Task running · WEB-12 Fix …`. */
  taskLine: string
  taskId: string
  transitionOptions: string[]
  siteOptions: string[]
  /** A line under the actions (`Moved to Done.`, a transition needing fields). */
  note: string
  needsFields: boolean
  form: CurrentIssueForm
  launchStart: PageLaunch | null
  launchTransition: PageLaunch | null
}

function emptyForm(): CurrentIssueForm {
  return {
    siteId: "",
    key: "",
    site: "",
    siteChoices: {},
    transition: "",
    transitionChoices: {},
  }
}

/** A view with every field present (state refs then always read a value). */
export function emptyView(
  status: CurrentIssueView["status"],
  title = "",
  message = ""
): CurrentIssueView {
  return {
    status,
    title,
    message,
    key: "",
    heading: "",
    statusName: "",
    assignee: "",
    url: "",
    draft: "",
    hasTask: false,
    taskLine: "",
    taskId: "",
    transitionOptions: [],
    siteOptions: [],
    note: "",
    needsFields: false,
    form: emptyForm(),
    launchStart: null,
    launchTransition: null,
  }
}

// ---------------------------------------------------------------------------
// The spec
// ---------------------------------------------------------------------------

const viewStatus = (status: CurrentIssueView["status"]) => ({
  $state: "/view/status",
  eq: status,
})

function shown(el: UIElement, visible: UIElement["visible"]): UIElement {
  return { ...el, visible }
}

function pressed(el: UIElement, on: ActionBinding): UIElement {
  return { ...el, on: { press: on } }
}

function launch(path: string): ActionBinding {
  return { action: HostAction.launchPanel, params: { panel: PAGE_PANEL, launch: state(path) } }
}

/** The panel's spec, with its texts in one language. */
export function currentIssueSpec(m: Messages): Spec {
  return createSpec()
    .add("panel", {
      ...element("Card", { title: m.panelTitle }, ["body"]),
      watch: { "/codeg/context": hostAction(HostAction.request, { name: "load", resultPath: "/view" }) },
    })
    .add(
      "body",
      element("Stack", { direction: "vertical", gap: "md" }, [
        "intro",
        "notice",
        "failure",
        "chooser",
        "issue",
        "show",
      ])
    )
    .add("intro", shown(element("Text", { text: m.panelIntro, variant: "muted" }), viewStatus("idle")))
    .add(
      "notice",
      shown(
        element("Alert", { title: state("/view/title"), message: state("/view/message"), type: "info" }),
        { $or: [viewStatus("none"), viewStatus("unconfigured")] }
      )
    )
    .add(
      "failure",
      shown(
        element("Alert", { title: state("/view/title"), message: state("/view/message"), type: "error" }),
        viewStatus("error")
      )
    )
    .add(
      "chooser",
      shown(
        element("Stack", { direction: "vertical", gap: "sm" }, ["chooserNotice", "siteSelect", "chooseLoad"]),
        viewStatus("chooseSite")
      )
    )
    .add(
      "chooserNotice",
      element("Alert", { title: state("/view/title"), message: state("/view/message"), type: "info" })
    )
    .add(
      "siteSelect",
      element("Select", {
        label: m.siteLabel,
        name: "site",
        options: state("/view/siteOptions"),
        placeholder: m.siteLabel,
        value: bindState("/view/form/site"),
      })
    )
    .add(
      "chooseLoad",
      pressed(
        element("Button", { label: m.load, variant: "primary" }),
        hostAction(HostAction.request, { name: "load", input: state("/view/form"), resultPath: "/view" })
      )
    )
    .add(
      "issue",
      shown(
        element("Stack", { direction: "vertical", gap: "sm" }, [
          "heading",
          "meta",
          "task",
          "actions",
          "transitionRow",
          "note",
          "goToPage",
        ]),
        viewStatus("issue")
      )
    )
    .add("heading", element("Heading", { text: state("/view/heading"), level: "h4" }))
    .add(
      "meta",
      element("Stack", { direction: "horizontal", gap: "sm", align: "center" }, ["statusBadge", "assignee"])
    )
    .add("statusBadge", element("Badge", { text: state("/view/statusName"), variant: "secondary" }))
    .add("assignee", element("Text", { text: state("/view/assignee"), variant: "muted" }))
    .add(
      "task",
      shown(
        element("Stack", { direction: "horizontal", gap: "sm", align: "center" }, ["taskLine", "openTask"]),
        { $state: "/view/hasTask", eq: true }
      )
    )
    .add("taskLine", element("Text", { text: state("/view/taskLine"), variant: "caption" }))
    .add(
      "openTask",
      pressed(
        element("Button", { label: m.openTask, variant: "secondary" }),
        hostAction(HostAction.openTask, { taskId: state("/view/taskId") })
      )
    )
    .add(
      "actions",
      element("Stack", { direction: "horizontal", gap: "sm" }, ["open", "start", "draft"])
    )
    .add(
      "open",
      pressed(
        element("Button", { label: m.openInJira, variant: "primary" }),
        hostAction(HostAction.openUrl, { url: state("/view/url") })
      )
    )
    .add(
      "start",
      pressed(element("Button", { label: m.startWork, variant: "secondary" }), launch("/view/launchStart"))
    )
    .add(
      "draft",
      pressed(
        element("Button", { label: m.draftMessage, variant: "secondary" }),
        hostAction(HostAction.draftMessage, { text: state("/view/draft") })
      )
    )
    .add(
      "transitionRow",
      element("Stack", { direction: "horizontal", gap: "sm", align: "end" }, ["transitionSelect", "apply"])
    )
    .add(
      "transitionSelect",
      element("Select", {
        label: m.transitionLabel,
        name: "transition",
        options: state("/view/transitionOptions"),
        placeholder: m.transitionPlaceholder,
        value: bindState("/view/form/transition"),
      })
    )
    .add(
      "apply",
      pressed(
        element("Button", { label: m.apply, variant: "secondary" }),
        hostAction(HostAction.request, { name: "transition", input: state("/view/form"), resultPath: "/view" })
      )
    )
    .add(
      "note",
      shown(element("Text", { text: state("/view/note"), variant: "muted" }), {
        $state: "/view/note",
        neq: "",
      })
    )
    .add(
      "goToPage",
      shown(
        pressed(element("Button", { label: m.goToPage, variant: "primary" }), launch("/view/launchTransition")),
        { $state: "/view/needsFields", eq: true }
      )
    )
    .add(
      "show",
      pressed(
        element("Button", { label: m.reloadIssue, variant: "secondary" }),
        hostAction(HostAction.request, { name: "load", resultPath: "/view" })
      )
    )
    .state({ view: emptyView("idle") })
    .build("panel")
}

// ---------------------------------------------------------------------------
// The requests
// ---------------------------------------------------------------------------

/** Option texts made unique (the select's value is the text). */
function choices<T>(items: T[], text: (item: T) => string, id: (item: T) => string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const item of items) {
    let label = text(item)
    if (Object.hasOwn(out, label)) label = `${label} (#${id(item)})`
    out[label] = id(item)
  }
  return out
}

async function issueView(
  deps: Deps,
  siteId: string,
  key: string,
  conversationId: string | null,
  signal: AbortSignal,
  note = "",
  needsFields: { transitionId: string } | null = null
): Promise<CurrentIssueView> {
  const m = deps.messages()
  const site = await deps.clients.site(siteId)
  try {
    const client = await deps.clients.client(siteId)
    const [issue, transitions, tasks] = await Promise.all([
      client.getIssue(key, signal),
      client.transitions(key, signal),
      ownTasks(deps),
    ])
    const mine = tasks
      .filter((task) => {
        const from = siteFromSource([site], task.source)
        return from !== undefined && task.source?.key === key
      })
      .map(taskBrief)
      .sort(
        (a, b) =>
          Number(b.conversationId === conversationId) - Number(a.conversationId === conversationId) ||
          b.updatedAt - a.updatedAt
      )
    const task = mine[0]
    const transitionChoices = choices(transitions, (t) => `${t.name} → ${t.to.name}`, (t) => t.id)
    return {
      ...emptyView("issue"),
      key: issue.key,
      heading: `${issue.key} · ${issue.summary}`,
      statusName: issue.status.name,
      assignee: m.assigneeLine(issue.assignee?.displayName ?? null),
      url: issue.url,
      draft: m.draft(issue.key, issue.summary),
      hasTask: task !== undefined,
      taskLine: task === undefined ? "" : m.taskLine(task.status, task.title),
      taskId: task?.id ?? "",
      transitionOptions: Object.keys(transitionChoices),
      note,
      needsFields: needsFields !== null,
      form: { ...emptyForm(), siteId, key: issue.key, transitionChoices },
      launchStart: { siteId, key: issue.key, action: "start" },
      launchTransition:
        needsFields === null
          ? null
          : { siteId, key: issue.key, action: "transition", transitionId: needsFields.transitionId },
    }
  } catch (error) {
    return emptyView("error", m.failureTitle, toCodegError(error, site, m).message)
  }
}

async function load(deps: Deps, form: Input, context: PanelRequestContext): Promise<CurrentIssueView> {
  const m = deps.messages()
  const sites = await deps.store.sites()
  if (sites.length === 0) return emptyView("unconfigured", m.noticeTitle, m.noSites)
  const conversationId = context.where.conversationId ?? null

  // The site chooser's answer.
  const chosen = optString(form, "site")
  const siteChoices = optObject(form, "siteChoices")
  const chosenId = chosen === undefined ? undefined : siteChoices?.[chosen]
  const formKey = optString(form, "key")
  if (typeof chosenId === "string" && formKey !== undefined) {
    return issueView(deps, chosenId, reqKey(form), conversationId, context.signal)
  }

  try {
    // 1. The task of this conversation.
    if (conversationId !== null && conversationId !== "") {
      const task = (await ownTasks(deps))
        .filter((candidate) => candidate.conversationId === conversationId)
        .sort((a, b) => b.updatedAt - a.updatedAt)[0]
      if (task !== undefined) {
        const record = await deps.store.taskRecord(task.id)
        const site = record === undefined ? siteFromSource(sites, task.source) : undefined
        const siteId = record?.siteId ?? site?.id
        const key = record?.key ?? task.source?.key
        if (siteId !== undefined && key !== undefined && sites.some((s) => s.id === siteId)) {
          return issueView(deps, siteId, key, conversationId, context.signal)
        }
      }
    }

    // 2. The branch's name.
    const folderId = context.where.folderId
    if (typeof folderId !== "string" || folderId === "") {
      return emptyView("none", m.noticeTitle, m.noFolder)
    }
    const head = await deps.codeg.git.head({ folderId }, { signal: context.signal })
    if (!head.isRepo) return emptyView("none", m.noticeTitle, m.notRepo)
    const branch = head.branch
    if (typeof branch !== "string" || branch === "") {
      return emptyView("none", m.noticeTitle, m.detached)
    }
    const projects = await deps.store.projects()
    const prefixes = new Set(projects.map((project) => project.projectKey))
    const key = findIssueKeys(branch, prefixes, true)[0]
    if (key === undefined) return emptyView("none", m.noticeTitle, m.noKeyInBranch(branch))
    const candidates = sitesForPrefix(sites, projects, keyPrefix(key))
    if (candidates.length === 1) {
      return issueView(deps, candidates[0]!.id, key, conversationId, context.signal)
    }
    const options = choices(
      candidates,
      (site) => `${siteName(site)} · ${site.baseUrl}`,
      (site) => site.id
    )
    return {
      ...emptyView("chooseSite", m.chooseSiteTitle, m.chooseSiteMessage(key)),
      key,
      siteOptions: Object.keys(options),
      form: { ...emptyForm(), key, siteChoices: options },
    }
  } catch (error) {
    return emptyView("error", m.failureTitle, toCodegError(error, undefined, m).message)
  }
}

async function transition(deps: Deps, form: Input, context: PanelRequestContext): Promise<CurrentIssueView> {
  const m = deps.messages()
  const siteId = reqString(form, "siteId")
  const key = reqKey(form)
  const conversationId = context.where.conversationId ?? null
  const chosen = optString(form, "transition")
  const transitionId = chosen === undefined ? undefined : optObject(form, "transitionChoices")?.[chosen]
  if (typeof transitionId !== "string") {
    return issueView(deps, siteId, key, conversationId, context.signal, m.transitionPlaceholder)
  }
  const site = await deps.clients.site(siteId)
  try {
    const client = await deps.clients.client(siteId)
    const outcome = await deps.queue.run(() =>
      moveToStatus(client, key, null, { transitionId }, context.signal)
    )
    if (outcome.kind === "needsInput" && outcome.reason === "requiredFields") {
      const name = outcome.transitions[0]?.name ?? chosen ?? ""
      return issueView(deps, siteId, key, conversationId, context.signal, m.needsFields(name), {
        transitionId,
      })
    }
    const note = outcome.kind === "done" ? m.moved(outcome.to.name) : ""
    return issueView(deps, siteId, key, conversationId, context.signal, note)
  } catch (error) {
    return emptyView("error", m.failureTitle, toCodegError(error, site, m).message)
  }
}

export function registerCurrentIssuePanel(deps: Deps): void {
  deps.codeg.panels.handle(CURRENT_ISSUE_PANEL, {
    load: async (input, context) => {
      await deps.imported
      return load(deps, asInput(input), context)
    },
    transition: async (input, context) => {
      await deps.imported
      return transition(deps, asInput(input), context)
    },
  })
}
