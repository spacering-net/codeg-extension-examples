// The contract between the Jira page (the iframe panel `page`, `src/ui/`)
// and this extension's process: the names of the requests the page sends
// with `request(name, input)`, and the shape of each input and output.
// Types only (plus a few constants), so the frame bundle can import it.
//
// Every request about an issue names its site (`siteId`). The process never
// sends a token to the frame: a site only says whether it has one.

import type { TaskStatus } from "@spacering-net/codeg-extension"

/** The Jira page's panel id (manifest `contributes.panels`). */
export const PAGE_PANEL = "page"
/** The current-issue panel's id. */
export const CURRENT_ISSUE_PANEL = "current-issue"

/**
 * Images inside an issue's Markdown that are attachments of the issue:
 * `![name](jira-attachment:10042)`. The page asks for the bytes with the
 * `media` request; any other image URL is shown as a link, never fetched.
 */
export const ATTACHMENT_URL_PREFIX = "jira-attachment:"
/** The largest image `media` returns. */
export const MEDIA_MAX_BYTES = 512 * 1024

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export type SiteKind = "cloud" | "datacenter"

/** A Jira site as the page sees it (no token). */
export interface SiteInfo {
  /** 8 lowercase letters and digits. */
  id: string
  kind: SiteKind
  /** Origin plus context path, no trailing `/`; never changes. */
  baseUrl: string
  /** Cloud: the account the API token belongs to. */
  email?: string
  label: string
  /** Whether a token is stored for it. */
  hasToken: boolean
}

/** How a task works on an issue. */
export type HandlingMode = "fix" | "plan" | "analyze"

/** How a task's branch name is made from the issue. */
export type BranchMode = "words" | "key" | "pinyin"

/** What happens to the Jira status at one point of a task. */
export type WorkflowAction =
  | { kind: "none" }
  | { kind: "status"; statusId: string; statusName: string }
  | { kind: "ask" }

/** The three points: the task starts running, waits for review, is done. */
export interface WorkflowMapping {
  start: WorkflowAction
  review: WorkflowAction
  done: WorkflowAction
}

/** One project of a site (`projects` in storage). */
export interface ProjectConfig {
  siteId: string
  /** e.g. `WEB`; also the issue key prefix. */
  projectKey: string
  /** Candidate workspace folders, the first is preselected. */
  folderIds: string[]
  mode: HandlingMode
  /** `null`: the folder's own default. */
  agent: string | null
  workflow: WorkflowMapping
  branchMode: BranchMode
}

/** Settings for every site and project. */
export interface GlobalConfig {
  /**
   * The completion comment, Markdown with `{summary}`, `{pr}`, `{files}`,
   * `{branch}`, `{agent}`. A line whose variables are all empty is left out.
   */
  commentTemplate: string
  /** Attach a task's PR to the issue as a remote link. */
  remoteLink: boolean
  /** The start dialog's "write back when done" default. */
  writebackByDefault: boolean
  /** Added after the built-in instruction of each mode (`all` for every one). */
  promptExtra: Record<HandlingMode | "all", string>
}

// ---------------------------------------------------------------------------
// Issues and tasks
// ---------------------------------------------------------------------------

export type StatusCategory = "new" | "indeterminate" | "done" | ""

export interface StatusRef {
  id: string
  name: string
  category: StatusCategory
}

/** A Jira user: `id` is the account id (Cloud) or the user name (Data Center). */
export interface UserRef {
  id: string
  displayName: string
}

export interface NamedRef {
  id: string
  name: string
}

export interface IssueSummary {
  key: string
  summary: string
  status: StatusRef
  type: NamedRef | null
  priority: NamedRef | null
  assignee: UserRef | null
  reporter: UserRef | null
  labels: string[]
  created: string
  updated: string
  parentKey: string | null
  /** The issue's page in Jira. */
  url: string
}

/** A Codeg task this extension created for an issue. */
export interface TaskBrief {
  id: string
  title: string
  status: TaskStatus
  archived: boolean
  conversationId: string | null
  workBranch: string | null
  pullRequestUrl: string | null
  updatedAt: number
}

export interface IssueRow extends IssueSummary {
  tasks: TaskBrief[]
  /** A status change for it waits in the writeback queue. */
  statusUnsynced: boolean
}

export type QuickFilter = "mine" | "reported" | "sprint" | "open" | "all"
export type SortKey = "updated" | "created" | "priority" | "key"

/**
 * What a list shows. With `jql`, only `jql` (and `text`) count; with
 * `filterId`, the filter's JQL is used.
 */
export interface SearchQuery {
  projectKey?: string | null
  quick?: QuickFilter
  jql?: string | null
  filterId?: string | null
  /** Status ids. */
  statusIds?: string[]
  /** Issue type ids. */
  typeIds?: string[]
  /** Words, an issue key or an issue URL (the last two find that issue). */
  text?: string
  sort?: SortKey
}

export interface SavedView {
  id: string
  siteId: string
  name: string
  query: SearchQuery
}

export interface Attachment {
  id: string
  filename: string
  mimeType: string
  size: number
  created: string
  author: string | null
  isImage: boolean
}

export interface IssueRelation {
  key: string
  summary: string
  status: StatusRef
}

export interface IssueLinkInfo extends IssueRelation {
  /** e.g. `blocks`, `is blocked by`. */
  relation: string
}

export interface IssueDetail extends IssueSummary {
  /** The description as Markdown (attachment images as `jira-attachment:`). */
  descriptionMarkdown: string
  attachments: Attachment[]
  parent: IssueRelation | null
  subtasks: IssueRelation[]
  links: IssueLinkInfo[]
  commentCount: number
  tasks: TaskBrief[]
  statusUnsynced: boolean
}

export interface IssueComment {
  id: string
  author: UserRef | null
  created: string
  updated: string
  bodyMarkdown: string
}

/** A field a transition's screen has. */
export interface TransitionField {
  id: string
  name: string
  /** Required and without a default: the transition fails without it. */
  required: boolean
  /** Jira's schema type: `string`, `array`, `option`, `resolution`, … */
  schemaType: string
  /** For `array` fields, the items' type. */
  itemsType: string | null
  /** For choice fields. */
  allowedValues: NamedRef[] | null
}

export interface TransitionInfo {
  id: string
  name: string
  to: StatusRef
  fields: TransitionField[]
}

/**
 * Field values for a transition, as Jira's `fields` takes them, e.g.
 * `{resolution: {id: "10000"}, fixVersions: [{id: "10200"}]}`.
 */
export type FieldValues = Record<string, unknown>

/** An open workspace folder. */
export interface FolderOption {
  id: string
  name: string
  path: string
  gitBranch: string | null
}

export interface AgentOption {
  agent: string
  name: string
  models: NamedRef[]
}

// ---------------------------------------------------------------------------
// Writebacks
// ---------------------------------------------------------------------------

interface WritebackCommon {
  /** `t-<taskId>` (draft) or `s<stage>-<taskId>` (status change). */
  id: string
  siteId: string
  key: string
  issueUrl: string
  taskId: string
  taskTitle: string
  createdAt: number
  /** Its site was deleted: it can only be dropped. */
  siteDeleted: boolean
  /** Why the last publish attempt stopped. */
  lastError: string | null
}

/** The completion comment (plus remote link and status change) of a task. */
export interface DraftWriteback extends WritebackCommon {
  kind: "draft"
  /** Markdown; the marker line `Codeg · <nonce>` is added when it is sent. */
  comment: string
  /** The task's PR, when it delivered one. */
  pullRequestUrl: string | null
  /** `null`: no remote link is attached (no PR, or turned off). */
  remoteLink: { url: string; title: string } | null
  transition: { statusId: string; statusName: string } | null
  /**
   * With no `transition`: the project asks for the status every time, so
   * publishing asks for one (`needsInput`, `choose`); choosing "no change"
   * (an edit to `transition: null`) clears it.
   */
  askTransition?: boolean
  deliverable: "changes" | "report"
  agent: string | null
  progress: {
    comment: "pending" | "attempted" | "done"
    remoteLink: boolean
    transition: boolean
  }
  publishedAt: number | null
  droppedAt: number | null
}

/** A status change of a task's start (1) or review (2) to confirm. */
export interface StatusWriteback extends WritebackCommon {
  kind: "status"
  stage: 1 | 2
  /** `null`: "ask every time", the user picks a transition. */
  target: { statusId: string; statusName: string } | null
  reason: "ask" | "noTransition" | "multiple" | "requiredFields" | "error"
}

export type Writeback = DraftWriteback | StatusWriteback

/**
 * What publishing did:
 * - `published`: every step is done (a status change item is removed);
 * - `voided`: the task is past that point already; nothing was sent;
 * - `needsConfirm`: an earlier attempt to send the comment has no known
 *   result and the comment is not on the issue; publish again with
 *   `confirmDuplicate: true` to send it anyway (it may then show twice);
 * - `needsInput`: the status change needs a choice or fields: publish again
 *   with `transitionId` (one of `transitions`) and `fields`;
 * - `error`: a step failed; the done steps are kept, retrying does the rest.
 */
export type PublishOutcome =
  | { result: "published"; item: Writeback | null }
  | { result: "voided" }
  | { result: "needsConfirm"; item: Writeback }
  | {
      result: "needsInput"
      item: Writeback
      reason: "choose" | "noTransition" | "multiple" | "requiredFields"
      transitions: TransitionInfo[]
    }
  | { result: "error"; item: Writeback; message: string }

// ---------------------------------------------------------------------------
// The requests
// ---------------------------------------------------------------------------

/** How the page shows issues. */
export type PageLayout = "list" | "board"

export interface BootstrapResult {
  sites: SiteInfo[]
  projects: ProjectConfig[]
  global: GlobalConfig
  views: SavedView[]
  writebackCount: number
  /** The layout picked last. */
  layout: PageLayout
}

export interface SearchInput extends SearchQuery {
  siteId: string
  /** `nextCursor` of the previous page; omit for the first. */
  cursor?: string | null
  /** 1–100, default 50. */
  pageSize?: number
}

export interface SearchResult {
  issues: IssueRow[]
  /** `null` when Jira did not say. */
  total: number | null
  nextCursor: string | null
  /** The JQL that was run ("edit as JQL" starts from it). */
  jql: string
}

export type MediaResult =
  | { ok: true; dataUrl: string; mimeType: string }
  | { ok: false; reason: "tooLarge" | "notImage" | "notFound" }

export interface StartPreview {
  issue: {
    key: string
    summary: string
    url: string
    projectKey: string
    status: StatusRef
  }
  mode: HandlingMode
  folders: FolderOption[]
  /** Preselected: the project's first folder that is open. */
  folderId: string | null
  agents: AgentOption[]
  /** The project's default agent; `null` = the folder's. */
  agent: string | null
  branchMode: BranchMode
  /** What `start` will pass as the branch hint (Codeg adds a suffix). */
  branchHint: string
  /** The status the issue moves to when the task starts, if mapped. */
  startStatus: string | null
  writeback: boolean
  /** Tasks for this issue that are not done, cancelled or archived. */
  activeTasks: TaskBrief[]
  /** The issue content the task's prompt will carry (wrapped). */
  issueContent: string
}

export interface StartInput {
  siteId: string
  key: string
  folderId: string
  mode: HandlingMode
  /** The user's own note (not wrapped). */
  note?: string
  agent?: string | null
  model?: string | null
  baseBranch?: string | null
  /** Queue it right away (`tasks/start`); otherwise it stays in to-do. */
  startNow: boolean
  /** Apply the start status mapping when it starts (default `true`). */
  transitionOnStart?: boolean
  /** Draft a completion comment when done (default: the global setting). */
  writeback?: boolean
  /**
   * One per submission of the dialog, the same on a retry: a retry of a
   * request that created its task returns that task.
   */
  requestId?: string
}

export type TestSiteResult =
  | { ok: true; displayName: string; version: string; deploymentType: string }
  | {
      ok: false
      reason: "unauthorized" | "forbidden" | "network" | "error"
      message: string
    }

export interface SiteInput {
  /** Omit to add a site. */
  id?: string
  kind: SiteKind
  /** Fixed once the site exists. */
  baseUrl: string
  email?: string
  label?: string
}

/** Each request of the Jira page: its input and its output. */
export interface PageRequests {
  bootstrap: { input: Record<string, never>; output: BootstrapResult }
  /** Remembers the layout for the next time the page opens. */
  setLayout: { input: { layout: PageLayout }; output: Record<string, never> }
  search: { input: SearchInput; output: SearchResult }
  boards: {
    input: { siteId: string; projectKey: string }
    output: { boards: { id: string; name: string; type: string }[] }
  }
  boardColumns: {
    input: { siteId: string; boardId: string }
    output: { columns: { name: string; statusIds: string[] }[] }
  }
  issue: { input: { siteId: string; key: string }; output: IssueDetail }
  media: {
    input: { siteId: string; attachmentId: string; thumbnail?: boolean }
    output: MediaResult
  }
  /** Newest first, 50 a page. */
  comments: {
    input: { siteId: string; key: string; cursor?: string | null }
    output: {
      comments: IssueComment[]
      total: number
      nextCursor: string | null
    }
  }
  addComment: {
    input: { siteId: string; key: string; body: string }
    output: { id: string }
  }
  transitions: {
    input: { siteId: string; key: string }
    output: { transitions: TransitionInfo[] }
  }
  /**
   * Runs a transition. Without every required field it does nothing and
   * answers `done: false` with the fields that are missing.
   */
  transition: {
    input: {
      siteId: string
      key: string
      transitionId: string
      fields?: FieldValues
      /** Markdown, added as a comment with the transition. */
      comment?: string
    }
    output: { done: true } | { done: false; missing: TransitionField[] }
  }
  assign: {
    /** `"me"`, a user's `id`, or `null` to unassign. */
    input: { siteId: string; key: string; assignee: string | null }
    output: { assignee: UserRef | null }
  }
  assignableUsers: {
    input: { siteId: string; key: string; query: string }
    output: { users: UserRef[] }
  }
  editLabels: {
    input: { siteId: string; key: string; add?: string[]; remove?: string[] }
    output: { labels: string[] }
  }
  priorities: {
    input: { siteId: string }
    output: { priorities: NamedRef[] }
  }
  setPriority: {
    input: { siteId: string; key: string; priorityId: string }
    output: Record<string, never>
  }
  filters: {
    input: { siteId: string }
    output: { filters: { id: string; name: string; jql: string }[] }
  }
  saveView: {
    input: { view: Omit<SavedView, "id"> & { id?: string } }
    output: { view: SavedView }
  }
  deleteView: { input: { id: string }; output: Record<string, never> }
  startPreview: {
    input: { siteId: string; key: string; mode?: HandlingMode }
    output: StartPreview
  }
  start: {
    input: StartInput
    output: { task: TaskBrief; started: boolean }
  }
  writebacks: {
    input: Record<string, never>
    /** `recent`: published or dropped drafts of the last 30 days. */
    output: { items: Writeback[]; recent: DraftWriteback[] }
  }
  publishWriteback: {
    input: {
      id: string
      confirmDuplicate?: boolean
      transitionId?: string
      fields?: FieldValues
    }
    output: PublishOutcome
  }
  dropWriteback: { input: { id: string }; output: Record<string, never> }
  /** Only for drafts; the comment only until it was sent. */
  editWriteback: {
    input: {
      id: string
      comment?: string
      remoteLink?: boolean
      transition?: { statusId: string; statusName: string } | null
    }
    output: { item: Writeback }
  }
  "settings.saveSite": {
    /** `token` is stored as a secret and never sent back. */
    input: { site: SiteInput; token?: string }
    output: { site: SiteInfo }
  }
  "settings.deleteSite": {
    input: { siteId: string }
    output: Record<string, never>
  }
  /** Tests a saved site, or one being edited (then `token` may be new). */
  "settings.testSite": {
    input: { siteId?: string; site?: SiteInput; token?: string }
    output: TestSiteResult
  }
  "settings.saveProject": {
    input: { project: ProjectConfig }
    output: { project: ProjectConfig }
  }
  "settings.deleteProject": {
    input: { siteId: string; projectKey: string }
    output: Record<string, never>
  }
  "settings.saveGlobal": {
    input: { global: GlobalConfig }
    output: { global: GlobalConfig }
  }
  /** The open folders and the agents, for the project settings. */
  "settings.options": {
    input: Record<string, never>
    output: { folders: FolderOption[]; agents: AgentOption[] }
  }
  "settings.jiraProjects": {
    input: { siteId: string }
    output: { projects: { key: string; name: string }[] }
  }
  "settings.statuses": {
    input: { siteId: string; projectKey: string }
    output: { statuses: StatusRef[] }
  }
}

export type PageRequestName = keyof PageRequests
export type PageInput<N extends PageRequestName> = PageRequests[N]["input"]
export type PageOutput<N extends PageRequestName> = PageRequests[N]["output"]

/**
 * The `launch` data the current-issue panel opens the page with
 * (`codeg.launchPanel`): open the start dialog of an issue, or a
 * transition's field form.
 */
export type PageLaunch =
  | { siteId: string; key: string; action: "start" }
  | {
      siteId: string
      key: string
      action: "transition"
      transitionId: string
    }

/**
 * `CodegError.data` of a failed request that Jira refused or could not be
 * reached for; the message is already in the user's language.
 */
export interface JiraErrorData {
  /** `projectMissing`: the request was about a configured project that the
   *  site no longer has (deleted, renamed, or out of this account's sight). */
  reason: "unauthorized" | "forbidden" | "notFound" | "network" | "jira" | "projectMissing"
  siteId: string | null
  status: number
  /** With `projectMissing`: the project's key. */
  projectKey?: string
}
