// The Jira page's requests (`panels.handle("page", …)`): the server side of
// the contract in `protocol.ts`. Every request about an issue names its
// site; tokens go in (`settings.saveSite`) and never come back out.
// Writes to storage and to Jira go through the serial queue.

import { CodegError, ErrorCode, type CreateTaskParams } from "@spacering-net/codeg-extension"

import { branchHint } from "./branch.js"
import { boardColumns, listBoards } from "./jira/agile.js"
import { JiraError, type JiraClient, type JiraIssue, type Site } from "./jira/client.js"
import { fetchAttachmentImage } from "./jira/media.js"
import {
  asInput,
  checkLabels,
  optBool,
  optObject,
  optString,
  optStringArray,
  reqId,
  reqKey,
  reqString,
  type Input,
} from "./params.js"
import { MODE_DELIVERABLE, issueEnvelope, taskPrompt } from "./prompts.js"
import {
  PAGE_PANEL,
  type AgentOption,
  type BootstrapResult,
  type BranchMode,
  type FolderOption,
  type GlobalConfig,
  type HandlingMode,
  type IssueDetail,
  type IssueRow,
  type IssueSummary,
  type JiraErrorData,
  type PageOutput,
  type PageRequestName,
  type ProjectConfig,
  type QuickFilter,
  type SavedView,
  type SearchQuery,
  type SiteKind,
  type SortKey,
  type TestSiteResult,
  type WorkflowAction,
} from "./protocol.js"
import {
  PROJECT_KEY,
  isIssueKey,
  makeClient,
  normalizeBaseUrl,
  siteInfo,
  siteName,
  toCodegError,
} from "./site.js"
import { SerialQueue, randomId, type Deps, type TaskRecord } from "./store.js"
import { isActive, taskBrief, tasksByIssue } from "./sync.js"
import {
  MAX_COMMENT_CHARS,
  dropWriteback,
  editWriteback,
  listWritebacks,
  pendingCount,
  publishWriteback,
  unsyncedIssues,
} from "./writeback.js"

const MODES: readonly HandlingMode[] = ["fix", "plan", "analyze"]
const BRANCH_MODES: readonly BranchMode[] = ["words", "key", "pinyin"]
const QUICK: readonly QuickFilter[] = ["mine", "reported", "sprint", "open", "all"]
const SORTS: readonly SortKey[] = ["updated", "created", "priority", "key"]
const KINDS: readonly SiteKind[] = ["cloud", "datacenter"]
const TITLE_MAX = 120

function invalid(message: string): CodegError {
  return new CodegError(ErrorCode.InvalidParams, message)
}

function oneOf<T extends string>(values: readonly T[], value: unknown, name: string): T {
  if (typeof value === "string" && (values as readonly string[]).includes(value)) return value as T
  throw invalid(`\`${name}\` must be one of ${values.join(", ")}`)
}

function cut(text: string, max: number): string {
  return Array.from(text).length <= max ? text : `${Array.from(text).slice(0, max - 1).join("")}…`
}

// ---------------------------------------------------------------------------
// JQL
// ---------------------------------------------------------------------------

/** A JQL string literal. */
export function jqlString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
}

/** An issue key named by `text` (the key itself, or an issue URL). */
function keyInText(text: string): string | undefined {
  const trimmed = text.trim()
  const upper = trimmed.toUpperCase()
  if (isIssueKey(upper)) return upper
  const browse = /\/browse\/([A-Za-z][A-Za-z0-9_]+-[0-9]+)(?:[/?#]|$)/.exec(trimmed)
  return browse === null ? undefined : browse[1]?.toUpperCase()
}

const ORDER: Record<SortKey, string> = {
  updated: "ORDER BY updated DESC",
  created: "ORDER BY created DESC",
  priority: "ORDER BY priority DESC, updated DESC",
  key: "ORDER BY key ASC",
}

/** The JQL of a list's query. */
export function buildJql(query: SearchQuery): string {
  const text = query.text?.trim() ?? ""
  const key = text === "" ? undefined : keyInText(text)
  if (key !== undefined) return `key = ${key}`
  const order = ORDER[query.sort ?? "updated"]
  const jql = query.jql?.trim() ?? ""
  if (jql !== "") return jql
  const clauses: string[] = []
  if (query.filterId) {
    if (!/^\d+$/.test(query.filterId)) throw invalid("`filterId` must be a numeric id")
    clauses.push(`filter = ${query.filterId}`)
  }
  if (query.projectKey) {
    if (!PROJECT_KEY.test(query.projectKey)) throw invalid("`projectKey` must be a Jira project key")
    clauses.push(`project = ${jqlString(query.projectKey)}`)
  }
  switch (query.quick ?? "all") {
    case "mine":
      clauses.push("assignee = currentUser() AND statusCategory != Done")
      break
    case "reported":
      clauses.push("reporter = currentUser()")
      break
    case "sprint":
      clauses.push("sprint in openSprints()")
      break
    case "open":
      clauses.push("statusCategory != Done")
      break
    case "all":
      break
  }
  const ids = (list: string[] | undefined, name: string) => {
    for (const id of list ?? []) if (!/^\d+$/.test(id)) throw invalid(`\`${name}\` must hold numeric ids`)
    return list ?? []
  }
  const statusIds = ids(query.statusIds, "statusIds")
  if (statusIds.length > 0) clauses.push(`status in (${statusIds.join(", ")})`)
  const typeIds = ids(query.typeIds, "typeIds")
  if (typeIds.length > 0) clauses.push(`issuetype in (${typeIds.join(", ")})`)
  if (text !== "") clauses.push(`text ~ ${jqlString(text)}`)
  // Jira Cloud refuses a search without any restriction.
  if (clauses.length === 0) clauses.push("updated >= -365d")
  return `${clauses.join(" AND ")} ${order}`
}

function readQuery(input: Input): SearchQuery {
  const query: SearchQuery = {}
  const projectKey = optString(input, "projectKey")
  if (projectKey) query.projectKey = projectKey
  if (input.quick !== undefined && input.quick !== null) query.quick = oneOf(QUICK, input.quick, "quick")
  const jql = optString(input, "jql")
  if (jql) query.jql = jql
  const filterId = optString(input, "filterId")
  if (filterId) query.filterId = filterId
  const statusIds = optStringArray(input, "statusIds")
  if (statusIds) query.statusIds = statusIds
  const typeIds = optStringArray(input, "typeIds")
  if (typeIds) query.typeIds = typeIds
  const text = optString(input, "text")
  if (text) query.text = text
  if (input.sort !== undefined && input.sort !== null) query.sort = oneOf(SORTS, input.sort, "sort")
  return query
}

// ---------------------------------------------------------------------------
// Configuration checks
// ---------------------------------------------------------------------------

function readAction(value: unknown, name: string): WorkflowAction {
  const action = asInput(value)
  switch (action.kind) {
    case "none":
    case "ask":
      return { kind: action.kind }
    case "status": {
      const statusId = reqString(action, "statusId")
      if (!/^\d+$/.test(statusId)) throw invalid(`\`${name}.statusId\` must be a numeric id`)
      return { kind: "status", statusId, statusName: optString(action, "statusName") ?? "" }
    }
    default:
      throw invalid(`\`${name}.kind\` must be none, status or ask`)
  }
}

function readProject(value: unknown): ProjectConfig {
  const input = asInput(value)
  const projectKey = reqString(input, "projectKey").toUpperCase()
  if (!PROJECT_KEY.test(projectKey)) throw invalid("`projectKey` must be a Jira project key like WEB")
  const workflow = asInput(input.workflow)
  const agent = input.agent
  if (agent !== null && agent !== undefined && typeof agent !== "string") {
    throw invalid("`agent` must be an agent id or null")
  }
  return {
    siteId: reqString(input, "siteId"),
    projectKey,
    folderIds: optStringArray(input, "folderIds") ?? [],
    mode: oneOf(MODES, input.mode ?? "fix", "mode"),
    agent: typeof agent === "string" && agent !== "" ? agent : null,
    workflow: {
      start: readAction(workflow.start ?? { kind: "none" }, "workflow.start"),
      review: readAction(workflow.review ?? { kind: "none" }, "workflow.review"),
      done: readAction(workflow.done ?? { kind: "none" }, "workflow.done"),
    },
    branchMode: oneOf(BRANCH_MODES, input.branchMode ?? "words", "branchMode"),
  }
}

function readGlobal(value: unknown, defaults: GlobalConfig): GlobalConfig {
  const input = asInput(value)
  const text = (from: Input, name: string, fallback: string, max: number) => {
    const raw = from[name]
    if (raw === undefined) return fallback
    if (typeof raw !== "string" || raw.length > max) {
      throw invalid(`\`${name}\` must be text of at most ${max} characters`)
    }
    return raw
  }
  const extra = asInput(input.promptExtra)
  return {
    commentTemplate: text(input, "commentTemplate", defaults.commentTemplate, 10_000),
    remoteLink: optBool(input, "remoteLink") ?? defaults.remoteLink,
    writebackByDefault: optBool(input, "writebackByDefault") ?? defaults.writebackByDefault,
    promptExtra: {
      all: text(extra, "all", defaults.promptExtra.all, 10_000),
      fix: text(extra, "fix", defaults.promptExtra.fix, 10_000),
      plan: text(extra, "plan", defaults.promptExtra.plan, 10_000),
      analyze: text(extra, "analyze", defaults.promptExtra.analyze, 10_000),
    },
  }
}

/** A site being saved or tested, checked and normalized. */
function readSite(value: unknown): Site {
  const input = asInput(value)
  const kind = oneOf(KINDS, input.kind, "site.kind")
  const baseUrl = normalizeBaseUrl(reqString(input, "baseUrl"))
  if (baseUrl === undefined) throw invalid("`site.baseUrl` must be an http(s) address")
  const email = optString(input, "email")?.trim() ?? ""
  if (kind === "cloud" && email === "") throw invalid("a Jira Cloud site needs the account email")
  const label = optString(input, "label")?.trim() || new URL(baseUrl).host
  return {
    id: optString(input, "id") ?? "",
    kind,
    baseUrl,
    ...(email === "" ? {} : { email }),
    label: cut(label, 60),
  }
}

// ---------------------------------------------------------------------------
// The handlers
// ---------------------------------------------------------------------------

type Handler<N extends PageRequestName> = (
  input: Input,
  signal: AbortSignal
) => Promise<PageOutput<N>>

export function registerPage(deps: Deps, reconcile: () => Promise<void>): void {
  const { codeg, store, clients, queue } = deps
  const layoutQueue = new SerialQueue()

  /** Runs `fn` with the site's client; Jira failures become readable errors. */
  const onSite = async <T>(
    siteId: string,
    fn: (client: JiraClient, site: Site) => Promise<T>
  ): Promise<T> => {
    const site = await clients.site(siteId)
    try {
      return await fn(await clients.client(siteId), site)
    } catch (error) {
      throw toCodegError(error, site, deps.messages())
    }
  }

  /**
   * `onSite` for a request about one configured project. When Jira refuses
   * it (400 or 404) and the project itself is gone, the error says that
   * (`projectMissing`), not Jira's text about the request.
   */
  const onProject = async <T>(
    siteId: string,
    projectKey: string,
    signal: AbortSignal,
    fn: (client: JiraClient) => Promise<T>
  ): Promise<T> => {
    const site = await clients.site(siteId)
    let client: JiraClient | undefined
    try {
      client = await clients.client(siteId)
      return await fn(client)
    } catch (error) {
      if (client !== undefined && error instanceof JiraError && (error.status === 400 || error.status === 404)) {
        const exists = await client.hasProject(projectKey, signal).catch(() => true)
        if (!exists) {
          const data: JiraErrorData = { reason: "projectMissing", siteId, status: 404, projectKey }
          throw new CodegError(
            ErrorCode.NotFound,
            deps.messages().projectMissing(siteName(site), projectKey),
            data
          )
        }
      }
      throw toCodegError(error, site, deps.messages())
    }
  }

  const folders = async (): Promise<FolderOption[]> =>
    (await codeg.folders.list()).folders
      .filter((folder) => folder.parentId === null || folder.parentId === undefined)
      .map((folder) => ({
        id: folder.id,
        name: folder.alias || folder.name,
        path: folder.path,
        gitBranch: folder.gitBranch ?? null,
      }))

  const agents = async (): Promise<AgentOption[]> =>
    (await codeg.agents.list()).agents
      .filter((agent) => agent.available && agent.enabled)
      .map((agent) => ({
        agent: agent.agent,
        name: agent.name,
        models: agent.models.map((model) => ({ id: model.id, name: model.name })),
      }))

  const rows = async (siteId: string, issues: IssueSummary[]): Promise<IssueRow[]> => {
    const [byIssue, unsynced] = await Promise.all([tasksByIssue(deps), unsyncedIssues(deps)])
    return issues.map((issue) => ({
      ...issue,
      tasks: byIssue.get(`${siteId}|${issue.key}`) ?? [],
      statusUnsynced: unsynced.has(`${siteId}|${issue.key}`),
    }))
  }

  const handlers: { [N in PageRequestName]: Handler<N> } = {
    bootstrap: async (): Promise<BootstrapResult> => {
      // Opening the page also catches up on missed task events.
      void reconcile()
      // Each read is a call to Codeg: all at once, not one after another.
      const [sites, projects, global, views, writebackCount, layout] = await Promise.all([
        store
          .sites()
          .then((list) =>
            Promise.all(list.map(async (site) => siteInfo(site, (await store.token(site.id)) !== undefined)))
          ),
        store.projects(),
        store.global(),
        store.views(),
        pendingCount(deps),
        store.layout(),
      ])
      return { sites, projects, global, views, writebackCount, layout }
    },

    setLayout: async (input) => {
      // A key of its own, written whole: not behind the queue's Jira writes,
      // so a page opened right after reads it; its own queue keeps quick
      // switches in the order they came.
      const layout = input.layout === "board" ? "board" : "list"
      await layoutQueue.run(() => store.saveLayout(layout))
      return {}
    },

    search: async (input, signal) => {
      const siteId = reqString(input, "siteId")
      const query = readQuery(input)
      const jql = buildJql(query)
      const size = input.pageSize
      const maxResults =
        typeof size === "number" && Number.isInteger(size) ? Math.min(100, Math.max(1, size)) : 50
      const run = (client: JiraClient) =>
        client.search({ jql, maxResults, cursor: optString(input, "cursor") ?? null }, signal)
      const page = query.projectKey
        ? await onProject(siteId, query.projectKey.toUpperCase(), signal, run)
        : await onSite(siteId, run)
      return {
        issues: await rows(siteId, page.issues),
        total: page.total,
        nextCursor: page.nextCursor,
        jql,
      }
    },

    boards: async (input, signal) => {
      const projectKey = reqString(input, "projectKey").toUpperCase()
      return {
        boards: await onProject(reqString(input, "siteId"), projectKey, signal, (client) =>
          listBoards(client, projectKey, signal)
        ),
      }
    },

    boardColumns: async (input, signal) => ({
      columns: await onSite(reqString(input, "siteId"), (client) =>
        boardColumns(client, reqId(input, "boardId"), signal)
      ),
    }),

    issue: async (input, signal): Promise<IssueDetail> => {
      const siteId = reqString(input, "siteId")
      const issue: JiraIssue = await onSite(siteId, (client) => client.getIssue(reqKey(input), signal))
      const [row] = await rows(siteId, [issue])
      return {
        key: issue.key,
        summary: issue.summary,
        status: issue.status,
        type: issue.type,
        priority: issue.priority,
        assignee: issue.assignee,
        reporter: issue.reporter,
        labels: issue.labels,
        created: issue.created,
        updated: issue.updated,
        parentKey: issue.parentKey,
        url: issue.url,
        descriptionMarkdown: issue.descriptionMarkdown,
        attachments: issue.attachments,
        parent: issue.parent,
        subtasks: issue.subtasks,
        links: issue.links,
        commentCount: issue.commentCount,
        tasks: row?.tasks ?? [],
        statusUnsynced: row?.statusUnsynced ?? false,
      }
    },

    media: async (input, signal) =>
      onSite(reqString(input, "siteId"), (client) =>
        fetchAttachmentImage(client, reqId(input, "attachmentId"), optBool(input, "thumbnail") ?? false, signal)
      ),

    comments: async (input, signal) => {
      const cursor = optString(input, "cursor")
      const startAt = cursor ? Math.max(0, Number.parseInt(cursor, 10) || 0) : 0
      const page = await onSite(reqString(input, "siteId"), (client) =>
        client.comments(reqKey(input), { startAt, maxResults: 50, newestFirst: true }, signal)
      )
      const next = startAt + page.comments.length
      return {
        comments: page.comments,
        total: page.total,
        nextCursor: page.comments.length > 0 && next < page.total ? String(next) : null,
      }
    },

    addComment: async (input, signal) => {
      const body = reqString(input, "body")
      if (body.length > MAX_COMMENT_CHARS) throw invalid(`the comment is longer than ${MAX_COMMENT_CHARS} characters`)
      return onSite(reqString(input, "siteId"), (client) =>
        queue.run(() => client.addComment(reqKey(input), body, signal))
      )
    },

    transitions: async (input, signal) => ({
      transitions: await onSite(reqString(input, "siteId"), (client) =>
        client.transitions(reqKey(input), signal)
      ),
    }),

    transition: async (input, signal) => {
      const key = reqKey(input)
      const transitionId = reqId(input, "transitionId")
      const fields = optObject(input, "fields") ?? {}
      const comment = optString(input, "comment")
      return onSite(reqString(input, "siteId"), (client) =>
        queue.run(async () => {
          const transition = (await client.transitions(key, signal)).find((t) => t.id === transitionId)
          if (transition === undefined) {
            throw new CodegError(ErrorCode.Conflict, `${key} has no transition ${transitionId} from its current status`)
          }
          const missing = transition.fields.filter((f) => f.required && !(f.id in fields))
          if (missing.length > 0) return { done: false as const, missing }
          await client.transition(key, transitionId, fields, comment, signal)
          return { done: true as const }
        })
      )
    },

    assign: async (input, signal) => {
      const key = reqKey(input)
      const raw = input.assignee
      let user: string | null
      if (raw === null) user = null
      else if (typeof raw === "string" && raw !== "") user = raw
      else throw invalid("`assignee` must be \"me\", a user id or null")
      return onSite(reqString(input, "siteId"), async (client) => {
        const assignee =
          user === "me" ? await client.myself(signal) : user === null ? null : { id: user, displayName: user }
        await queue.run(() => client.assign(key, assignee?.id ?? null, signal))
        return { assignee }
      })
    },

    assignableUsers: async (input, signal) => ({
      users: await onSite(reqString(input, "siteId"), (client) =>
        client.assignableUsers(reqKey(input), optString(input, "query") ?? "", signal)
      ),
    }),

    editLabels: async (input, signal) => {
      const key = reqKey(input)
      const add = checkLabels(optStringArray(input, "add") ?? [])
      const remove = checkLabels(optStringArray(input, "remove") ?? [])
      return {
        labels: await onSite(reqString(input, "siteId"), (client) =>
          queue.run(() => client.editLabels(key, add, remove, signal))
        ),
      }
    },

    priorities: async (input, signal) => ({
      priorities: await onSite(reqString(input, "siteId"), (client) => client.priorities(signal)),
    }),

    setPriority: async (input, signal) => {
      const key = reqKey(input)
      const priorityId = reqId(input, "priorityId")
      await onSite(reqString(input, "siteId"), (client) =>
        queue.run(() => client.setPriority(key, priorityId, signal))
      )
      return {}
    },

    filters: async (input, signal) => ({
      filters: await onSite(reqString(input, "siteId"), (client) => client.favouriteFilters(signal)),
    }),

    saveView: async (input) => {
      const view = asInput(input.view)
      const siteId = reqString(view, "siteId")
      await clients.site(siteId)
      const name = cut(reqString(view, "name").trim(), 80)
      const query = readQuery(asInput(view.query))
      return queue.run(async () => {
        const views = await store.views()
        const id = optString(view, "id")
        const saved: SavedView = {
          id: id !== undefined && views.some((v) => v.id === id) ? id : randomId(8),
          siteId,
          name,
          query,
        }
        await store.saveViews([...views.filter((v) => v.id !== saved.id), saved])
        return { view: saved }
      })
    },

    deleteView: async (input) => {
      const id = reqString(input, "id")
      await queue.run(async () => {
        await store.saveViews((await store.views()).filter((view) => view.id !== id))
      })
      return {}
    },

    startPreview: async (input, signal) => {
      const siteId = reqString(input, "siteId")
      const key = reqKey(input)
      const [issue, site] = await onSite(siteId, async (client, s) => [await client.getIssue(key, signal), s] as const)
      const project = await store.projectFor(siteId, key)
      const global = await store.global()
      const open = await folders()
      const mapped = (project?.folderIds ?? []).filter((id) => open.some((f) => f.id === id))
      const candidates =
        mapped.length > 0 ? mapped.map((id) => open.find((f) => f.id === id)!) : open
      const branchMode = project?.branchMode ?? "words"
      const start = project?.workflow.start
      const byIssue = await tasksByIssue(deps)
      return {
        issue: {
          key: issue.key,
          summary: issue.summary,
          url: issue.url,
          projectKey: key.slice(0, key.lastIndexOf("-")),
          status: issue.status,
        },
        mode:
          input.mode === undefined || input.mode === null
            ? (project?.mode ?? "fix")
            : oneOf(MODES, input.mode, "mode"),
        folders: candidates,
        folderId: mapped[0] ?? (candidates.length === 1 ? (candidates[0]?.id ?? null) : null),
        agents: await agents(),
        agent: project?.agent ?? null,
        branchMode,
        branchHint: branchHint(issue.key, issue.summary, branchMode),
        startStatus: start?.kind === "status" ? start.statusName : null,
        writeback: global.writebackByDefault,
        activeTasks: (byIssue.get(`${siteId}|${issue.key}`) ?? []).filter(isActive),
        issueContent: issueEnvelope(site, issue),
      }
    },

    start: async (input, signal) => {
      const siteId = reqString(input, "siteId")
      const key = reqKey(input)
      const folderId = reqString(input, "folderId")
      const mode = oneOf(MODES, input.mode, "mode")
      const startNow = optBool(input, "startNow") ?? false
      const requestId = optString(input, "requestId")
      if (requestId !== undefined && !/^[\w-]{1,64}$/.test(requestId)) {
        throw invalid("`requestId` must be at most 64 letters, digits, `_` or `-`")
      }
      const global = await store.global()
      const project = await store.projectFor(siteId, key)
      const [issue, site, url] = await onSite(siteId, async (client, s) => [
        await client.getIssue(key, signal),
        s,
        client.browseUrl(key),
      ] as const)
      const note = optString(input, "note")
      const agent = optString(input, "agent") || project?.agent || undefined
      const model = optString(input, "model")
      const baseBranch = optString(input, "baseBranch")
      const params: CreateTaskParams = {
        folderId,
        title: cut(`${issue.key} ${issue.summary}`, TITLE_MAX),
        prompt: taskPrompt({ site, issue, mode, global, ...(note === undefined ? {} : { note }) }),
        ...(agent === undefined ? {} : { agent }),
        ...(model ? { model } : {}),
        ...(baseBranch ? { baseBranch } : {}),
        source: { label: "Jira", key: issue.key, url },
        branchHint: branchHint(issue.key, issue.summary, project?.branchMode ?? "words"),
        deliverable: MODE_DELIVERABLE[mode],
      }
      // Created inside the queue, so the record is written before any event
      // of the task is handled (a folder that processes tasks by itself may
      // start it at once): the user's choices hold. Then start.
      const done = await queue.run(async () => {
        // A retry of a submission that went through (its answer was lost):
        // that task, not another one.
        if (requestId !== undefined) {
          for (const id of await store.links(siteId, issue.key)) {
            if ((await store.taskRecord(id))?.requestId !== requestId) continue
            try {
              return { task: await codeg.tasks.get({ id }), again: true }
            } catch (error) {
              if (!(error instanceof CodegError && error.code === ErrorCode.NotFound)) throw error
            }
          }
        }
        const created = await codeg.tasks.create(params)
        const existing = await store.taskRecord(created.id)
        const record: TaskRecord = {
          taskId: created.id,
          siteId,
          key: issue.key,
          stage: existing?.stage ?? 0,
          mode,
          transitionOnStart: optBool(input, "transitionOnStart") ?? true,
          writeback: optBool(input, "writeback") ?? global.writebackByDefault,
          createdAt: existing?.createdAt ?? Date.now(),
          ...(requestId === undefined ? {} : { requestId }),
        }
        await store.saveTaskRecord(record)
        await store.addLink(siteId, issue.key, created.id)
        return { task: created, again: false }
      })
      const { task } = done
      // Started already, when the first try got that far.
      if (startNow && (!done.again || task.status === "todo")) await codeg.tasks.start({ id: task.id })
      return { task: taskBrief(task), started: startNow }
    },

    writebacks: async () => listWritebacks(deps),

    publishWriteback: async (input) =>
      publishWriteback(deps, {
        id: reqString(input, "id"),
        ...(optBool(input, "confirmDuplicate") === undefined
          ? {}
          : { confirmDuplicate: optBool(input, "confirmDuplicate") === true }),
        ...(input.transitionId === undefined ? {} : { transitionId: reqId(input, "transitionId") }),
        ...(optObject(input, "fields") === undefined ? {} : { fields: optObject(input, "fields") ?? {} }),
      }),

    dropWriteback: async (input) => {
      await dropWriteback(deps, reqString(input, "id"))
      return {}
    },

    editWriteback: async (input) => {
      const transition = input.transition
      let next: { statusId: string; statusName: string } | null | undefined
      if (transition === null) next = null
      else if (transition !== undefined) {
        const value = asInput(transition)
        next = { statusId: reqId(value, "statusId"), statusName: optString(value, "statusName") ?? "" }
      }
      const comment = optString(input, "comment")
      const remoteLink = optBool(input, "remoteLink")
      return {
        item: await editWriteback(deps, {
          id: reqString(input, "id"),
          ...(comment === undefined ? {} : { comment }),
          ...(remoteLink === undefined ? {} : { remoteLink }),
          ...(next === undefined ? {} : { transition: next }),
        }),
      }
    },

    "settings.saveSite": async (input) => {
      const m = deps.messages()
      const site = readSite(input.site)
      const token = optString(input, "token")
      if (token !== undefined && (token.length > 2048 || /\s/.test(token.trim()) )) {
        throw invalid("the token must be at most 2048 characters, without spaces")
      }
      return queue.run(async () => {
        const sites = await store.sites()
        let saved: Site
        if (site.id !== "") {
          const existing = sites.find((s) => s.id === site.id)
          if (existing === undefined) throw new CodegError(ErrorCode.NotFound, m.siteNotFound)
          if (existing.baseUrl !== site.baseUrl) throw new CodegError(ErrorCode.Conflict, m.baseUrlFixed)
          saved = { ...site }
        } else {
          if (sites.some((s) => s.baseUrl === site.baseUrl)) {
            throw new CodegError(ErrorCode.Conflict, m.duplicateBaseUrl(site.baseUrl))
          }
          let id = randomId(8)
          while (sites.some((s) => s.id === id)) id = randomId(8)
          saved = { ...site, id }
        }
        if (token !== undefined && token.trim() !== "") await store.setToken(saved.id, token.trim())
        await store.saveSites([...sites.filter((s) => s.id !== saved.id), saved])
        clients.forget(saved.id)
        return { site: siteInfo(saved, (await store.token(saved.id)) !== undefined) }
      })
    },

    "settings.deleteSite": async (input) => {
      const siteId = reqString(input, "siteId")
      await queue.run(async () => {
        await store.saveSites((await store.sites()).filter((site) => site.id !== siteId))
        await store.saveProjects((await store.projects()).filter((p) => p.siteId !== siteId))
        await store.saveViews((await store.views()).filter((v) => v.siteId !== siteId))
        await store.deleteToken(siteId)
        clients.forget(siteId)
      })
      // Its writebacks stay, marked as of a deleted site (drop only).
      await deps.refreshBadge()
      return {}
    },

    "settings.testSite": async (input, signal): Promise<TestSiteResult> => {
      const m = deps.messages()
      let site: Site
      let client: JiraClient
      if (input.site !== undefined && input.site !== null) {
        site = readSite(input.site)
        const typed = optString(input, "token")?.trim()
        let token = typed || undefined
        if (token === undefined && site.id !== "") {
          // A saved token only goes to the address it was saved for.
          const saved = (await store.sites()).find((s) => s.id === site.id)
          if (saved !== undefined) {
            site = { ...site, baseUrl: saved.baseUrl }
            token = await store.token(site.id)
          }
        }
        if (token === undefined) return { ok: false, reason: "unauthorized", message: m.noToken(site.label) }
        client = makeClient(site, token)
      } else {
        const siteId = reqString(input, "siteId")
        site = await clients.site(siteId)
        try {
          client = await clients.client(siteId)
        } catch (error) {
          return { ok: false, reason: "unauthorized", message: toCodegError(error, site, m).message }
        }
      }
      try {
        const [me, info] = await Promise.all([client.myself(signal), client.serverInfo(signal)])
        return { ok: true, displayName: me.displayName, version: info.version, deploymentType: info.deploymentType }
      } catch (error) {
        const failure = toCodegError(error, site, m)
        const reason = asInput(failure.data).reason
        return {
          ok: false,
          reason:
            reason === "unauthorized" || reason === "forbidden" || reason === "network" ? reason : "error",
          message: failure.message,
        }
      }
    },

    "settings.saveProject": async (input) => {
      const project = readProject(input.project)
      await clients.site(project.siteId)
      return queue.run(async () => {
        const projects = (await store.projects()).filter(
          (p) => !(p.siteId === project.siteId && p.projectKey === project.projectKey)
        )
        await store.saveProjects([...projects, project])
        return { project }
      })
    },

    "settings.deleteProject": async (input) => {
      const siteId = reqString(input, "siteId")
      const projectKey = reqString(input, "projectKey")
      await queue.run(async () => {
        await store.saveProjects(
          (await store.projects()).filter((p) => !(p.siteId === siteId && p.projectKey === projectKey))
        )
      })
      return {}
    },

    "settings.saveGlobal": async (input) => {
      const global = readGlobal(input.global, await store.global())
      await queue.run(() => store.saveGlobal(global))
      return { global }
    },

    "settings.options": async () => {
      const [folderList, agentList] = await Promise.all([folders(), agents()])
      return { folders: folderList, agents: agentList }
    },

    "settings.jiraProjects": async (input, signal) => ({
      projects: await onSite(reqString(input, "siteId"), (client) => client.projects(signal)),
    }),

    "settings.statuses": async (input, signal) => {
      const projectKey = reqString(input, "projectKey").toUpperCase()
      if (!PROJECT_KEY.test(projectKey)) throw invalid("`projectKey` must be a Jira project key")
      return {
        statuses: await onProject(reqString(input, "siteId"), projectKey, signal, (client) =>
          client.projectStatuses(projectKey, signal)
        ),
      }
    },
  }

  codeg.panels.handle(
    PAGE_PANEL,
    Object.fromEntries(
      Object.entries(handlers).map(([name, handler]) => [
        name,
        (input: unknown, context: { signal: AbortSignal }) =>
          (handler as (input: Input, signal: AbortSignal) => Promise<unknown>)(
            asInput(input),
            context.signal
          ),
      ])
    )
  )
}
