// The Jira page's texts, in Codeg's interface language (the frame's
// `context.locale`). English is the reference; Simplified Chinese follows it.
// Messages that come from the process (Jira's errors) are already in the
// user's language.

import type { TaskStatus } from "@spacering-net/codeg-extension"

import type {
  BranchMode,
  HandlingMode,
  QuickFilter,
  SortKey,
  StatusWriteback,
} from "../protocol.js"

const enTaskStatus: Record<TaskStatus, string> = {
  todo: "to do",
  queued: "queued",
  preparing: "preparing",
  running: "running",
  awaitingInput: "waiting for input",
  review: "waiting for review",
  merging: "merging",
  done: "done",
  failed: "failed",
  cancelled: "cancelled",
}

const zhTaskStatus: Record<TaskStatus, string> = {
  todo: "待办",
  queued: "排队中",
  preparing: "准备中",
  running: "进行中",
  awaitingInput: "等待输入",
  review: "待验收",
  merging: "合并中",
  done: "已完成",
  failed: "失败",
  cancelled: "已取消",
}

const en = {
  // Common.
  cancel: "Cancel",
  save: "Save",
  retry: "Retry",
  delete: "Delete",
  edit: "Edit",
  preview: "Preview",
  loading: "Loading…",
  justNow: "just now",
  openInJira: "Open in Jira",
  viewTask: "View task",
  openConversation: "Open conversation",
  copied: "Copied.",
  copyFailed: "Could not copy.",
  unassigned: "Unassigned",
  failed: "Something went wrong.",
  reAuth: "Enter the token again",
  choose: "Choose…",
  /** A task chip: "Task running". */
  taskChip: (status: TaskStatus) =>
    `Task ${enTaskStatus[status]}`,
  taskStatus: (status: TaskStatus) => enTaskStatus[status],

  // The toolbar.
  allProjects: "All projects",
  manageSites: "Manage sites and projects…",
  openProject: "Open the project in Jira",
  views: "Views",
  savedViews: "My saved views",
  jiraFilters: "Jira favourite filters",
  noFilters: "No favourite filters",
  saveView: "Save current view…",
  deleteView: (name: string) => `Delete view “${name}”`,
  saveViewTitle: "Save view",
  viewName: "Name",
  viewSaved: (name: string) => `View “${name}” saved.`,
  writebacks: "Writebacks",
  list: "List",
  board: "Board",
  searchPlaceholder: "Search, or paste WEB-142 / a link",
  clearSearch: "Clear search",
  quick: {
    all: "All",
    open: "Not done",
    mine: "Assigned to me",
    reported: "Reported by me",
    sprint: "Current sprint",
  } satisfies Record<QuickFilter, string>,
  statusFilter: "Status",
  typeFilter: "Type",
  noTypesYet: "Types appear as issues are listed.",
  noStatusesYet: "Statuses appear as issues are listed.",
  clearFilter: "Clear",
  editJql: "Edit as JQL",
  applyJql: "Apply",
  saveAsView: "Save as view",
  exitJql: "Exit JQL",
  sort: {
    updated: "Recently updated",
    created: "Recently created",
    priority: "Priority",
    key: "Key",
  } satisfies Record<SortKey, string>,
  pageSize: "Per page",
  total: (count: number) => `${count} issues`,
  previousPage: "Previous page",
  nextPage: "Next page",

  // Empty and error states.
  setupTitle: "Connect Jira",
  setupBody:
    "Add a site and its token, and the issues are listed here: browse by quick filters, JQL or Jira's favourite filters, hand one to an agent, and review the comment and status written back when it is done. Jira Cloud and Server / Data Center.",
  connect: "Connect Jira",
  noResults: "No issues match.",
  pickProjectForBoard: "Choose a project to see its board.",

  // A row.
  reportedBy: (name: string) => `${name} reported`,
  parentKey: (key: string) => `Parent ${key}`,
  statusUnsynced: "Status not synced",
  start: "Start",

  // The board.
  boardHint:
    "Columns and their statuses come from the Jira board · drop a card in another column to move it with one of its transitions",
  noBoards: "This project has no Jira board.",
  moveTitle: (key: string, column: string) => `Move ${key} to “${column}”`,
  moveChoose: (count: number) =>
    `${count} transitions lead into this column; choose one:`,
  noTransition: (key: string, column: string) =>
    `${key} has no transition into “${column}” from its current status.`,
  move: "Move",
  needs: (fields: string) => `needs: ${fields}`,
  moved: (status: string) => `Moved to “${status}”.`,

  // A transition's fields.
  transitionTitle: (key: string, status: string) =>
    `Move ${key} to “${status}”`,
  transitionIntro: (name: string) =>
    `The transition “${name}” needs the fields below (from Jira's transition screen).`,
  comment: "Comment",
  commentHint: "Sent as ADF on Cloud, wiki markup on Server / Data Center.",
  moveTo: (status: string) => `Move to ${status}`,
  fieldElsewhere: (name: string) =>
    `“${name}” cannot be filled in here; open the issue in Jira.`,
  stillMissing: (fields: string) => `Jira still needs: ${fields}`,

  // The issue panel.
  tabDetails: "Details",
  tabComments: "Comments",
  tabLinks: "Subtasks and links",
  codegTasks: "Codeg tasks",
  fStatus: "Status",
  fAssignee: "Assignee",
  fPriority: "Priority",
  fLabels: "Labels",
  fReporter: "Reporter",
  fCreated: "Created",
  fUpdated: "Updated",
  noPriority: "None",
  assigneeIs: (name: string) => `Assignee: ${name}`,
  updated: (when: string) => `updated ${when}`,
  commentCount: (count: number) =>
    `${count} comment${count === 1 ? "" : "s"}`,
  copyKey: "Copy the key",
  transitions: "Transitions",
  noTransitions: "No transitions from this status.",
  assignToMe: "Assign to me",
  unassign: "Unassign",
  searchPeople: "Search people",
  addLabel: "Add label",
  labelPlaceholder: "New label",
  removeLabel: (label: string) => `Remove ${label}`,
  description: "Description",
  noDescription: "No description.",
  attachments: "Attachments",
  commentPlaceholder: "Write a comment… (Markdown)",
  postComment: "Comment",
  noComments: "No comments yet.",
  loadMore: "Load more",
  copyLink: "Copy link",
  parent: "Parent",
  noParent: "No parent",
  subtasks: "Subtasks",
  subtaskCount: (count: number, done: number) => `${count} · ${done} done`,
  linkedIssues: "Linked issues",
  none: "None",

  // Start work.
  startIntro: (folder: string) =>
    `Creates a to-do task in ${folder}: the agent works in its own worktree, and nothing lands until you accept it.`,
  startIntroNoFolder:
    "Creates a to-do task: the agent works in its own worktree, and nothing lands until you accept it.",
  modes: {
    fix: "Fix",
    plan: "Plan first",
    analyze: "Analyze only",
  } satisfies Record<HandlingMode, string>,
  modeHints: {
    fix: "The agent first checks whether the report holds; only then does it fix it. If it does not (cannot reproduce, works as designed, already fixed…) it stops without changing code and comes back with its findings.",
    plan: "The agent checks whether the report holds and, if so, writes an implementation plan and stops. Once the plan is approved, send the task back to implement it in the same worktree.",
    analyze:
      "An analysis report only (cause, impact, suggested fix); no code changes.",
  } satisfies Record<HandlingMode, string>,
  note: "Note",
  notePlaceholder: "Anything the agent should know (not sent to Jira)",
  folder: "Folder",
  chooseFolder: "Choose a folder",
  noFolders: "No workspace folder is open. Open one in Codeg first.",
  baseBranch: "Base branch",
  baseBranchCurrent: (branch: string | null) =>
    branch === null
      ? "The folder's current branch"
      : `${branch} (the folder's current)`,
  agent: "Agent",
  agentFolderDefault: "The folder's default",
  model: "Model",
  modelDefault: "Default",
  mappedFrom: (project: string, folder: string) =>
    `Preselected from Settings › Projects: ${project} → ${folder}`,
  branch: "Branch",
  branchHint:
    "From the project's branch naming; Codeg adds a 6-character suffix. With the issue key in it, Jira's Development panel links the branch.",
  transitionOnStart: (status: string) =>
    `Move the Jira status to “${status}” when it starts`,
  transitionOnStartHint:
    "Per the project's workflow: when the task starts running, not when it is created.",
  writebackOnDone: "Write a comment back when done",
  writebackOnDoneHint:
    "When the task is done, the agent drafts a comment (with the PR link); it waits in Writebacks until you publish it.",
  issueContent: "Preview the issue content the task carries",
  create: "Create",
  createAndStart: "Create and start",
  created: (key: string) => `Task created for ${key}.`,
  createdStarted: (key: string) => `Task for ${key} created and started.`,
  duplicate: (key: string, title: string, status: string) =>
    `${key} already has an active task: ${title} (${status}). Create another one?`,
  createAnyway: "Create anyway",

  // Writebacks.
  wbIntro:
    "Comments the agent drafted when a task finished wait here; nothing goes to Jira until you publish it.",
  wbEmpty: "Nothing waits to be written back.",
  finished: (when: string, agent: string | null) =>
    agent === null ? `Task finished ${when}` : `Task finished ${when} · ${agent}`,
  commentMarkdown: "Comment (Markdown)",
  attachPr: (url: string) =>
    `Attach the PR ${url} to the issue as a remote link`,
  noChange: "No change",
  changeTo: (status: string) => `Change to “${status}”`,
  presetDone: "Preset from Settings › Workflow, “When done”",
  reportKeepsStatus: "A report task: the status stays as it is by default.",
  drop: "Don't publish",
  cancelEdit: "Cancel edit",
  publish: "Publish",
  saveAndPublish: "Save and publish",
  siteDeleted: "Its Jira site was deleted: it can only be dropped.",
  partlyDone: "Partly done; publishing again does only the rest.",
  stage: {
    1: "When the task started",
    2: "When it waited for review",
  } as Record<1 | 2, string>,
  statusTo: (status: string) => `Change the status to “${status}”`,
  statusAsk: "Change the status",
  reasons: {
    ask: "The workflow says: ask every time.",
    noTransition:
      "There is no transition to the target status from the current one.",
    multiple: "Several transitions lead there; choose one.",
    requiredFields: "The transition needs fields filled in.",
    error: "The last attempt failed.",
  } satisfies Record<StatusWriteback["reason"], string>,
  apply: "Apply",
  published: (key: string) => `Published to ${key}.`,
  voided: "The task is past that point already; nothing was sent.",
  confirmDuplicateTitle: "Send the comment again?",
  confirmDuplicateBody:
    "The last attempt to send it has no known result, and the comment is not on the issue. Sending again may post it twice.",
  sendAnyway: "Send anyway",
  recent: "Recently published",
  notPublished: "Not published",
  chooseTransition: (key: string) => `Change the status of ${key}`,

  // Settings.
  settingsTitle: "Jira settings",
  settingsIntro:
    "Sites, projects, workflow and writeback. Tokens are kept in the extension's secrets, never in settings files.",
  tabConnection: "Connection",
  tabProjects: "Projects",
  tabWorkflow: "Workflow",
  tabBranch: "Branches",
  tabWriteback: "Writeback",
  tabPrompts: "Prompts",
  connected: "Connected",
  testing: "Testing…",
  tokenSaved: "token saved",
  noToken: "no token",
  projectCount: (count: number) =>
    `${count} project${count === 1 ? "" : "s"}`,
  editing: "Editing",
  addSite: "Add site",
  cloud: "Jira Cloud",
  cloudHint: "Email + API token · *.atlassian.net",
  datacenter: "Server / Data Center",
  datacenterHint: "Personal access token (Jira 8.14 and later)",
  siteUrl: "Site URL",
  siteUrlFixed: "A saved site's address cannot change; add a new site instead.",
  email: "Account email",
  apiToken: "API token",
  pat: "Personal access token",
  tokenKeep: "Saved; leave empty to keep it",
  cloudTokenHint:
    "Create one at id.atlassian.com › Security › API tokens. It is kept in the extension's secrets, never in settings files.",
  datacenterTokenHint:
    "Create one in Jira › your avatar › Profile › Personal access tokens. It is kept in the extension's secrets, never in settings files.",
  showToken: "Show the token",
  hideToken: "Hide the token",
  testConnection: "Test connection",
  testOk: (name: string, version: string, type: string) =>
    `Connected as ${name} · Jira ${version} ${type}`.trim(),
  saveSite: "Save site",
  deleteSiteTitle: (label: string) => `Delete ${label}?`,
  deleteSiteBody:
    "Its projects, views and token are deleted too. Its writebacks can then only be dropped.",
  site: "Site",
  projectColumn: "Project · issue key",
  foldersColumn: "Folders",
  modeColumn: "Default handling",
  agentColumn: "Default agent",
  chooseLater: "Choose when starting",
  addProject: "Add a project",
  noProjects: "No project yet: add the Jira projects you work on.",
  removeProject: (key: string) => `Remove ${key}`,
  removeMissingProject: (key: string) => `Remove ${key} from the list`,
  projectRemoved: (key: string) => `${key} removed from the list`,
  missingInJira: "Not found in Jira",
  projectsNote:
    "Starting work looks up the folder by the issue key's project; with several folders, or none, you choose in the start dialog. Without a default agent the folder's own default is used.",
  project: "Project",
  wf: {
    start: "When work starts",
    review: "When it waits for review",
    done: "When done",
  },
  wfHints: {
    start: "The task starts running (not when it is created)",
    review: "The agent finished; the task waits for you to accept it",
    done: "The task was merged, or delivered its PR",
  },
  wfNone: "No change",
  wfAsk: "Ask every time",
  wfStatuses: (project: string) => `Change to a ${project} status`,
  wfNote:
    "Matched by status id, never by name. With no transition to the target status, several of them, or required fields, nothing changes: the issue shows “status not synced” and the change waits in Writebacks. The change when done is part of the completion comment you publish.",
  wfUnset: (key: string) =>
    `${key} has no workflow yet: all three are “No change”.`,
  addProjectFirst: "Add a project first (Projects).",
  noSitesYet: "Add a site first (Connection).",
  branchNaming: "Branch name",
  branchNamingHint:
    "The name of the task's worktree branch. With the issue key in it, Jira's Development panel shows the branch, commits and PR.",
  branchModes: {
    words: "{key}-{English words of the title}",
    key: "{key} only",
    pinyin: "{key}-{pinyin of the title}",
  } satisfies Record<BranchMode, string>,
  branchExamples: {
    words: "WEB-142-fix-login-redirect (only the key when the title has no English word)",
    key: "WEB-142",
    pinyin: "WEB-142-deng-lu-hou-zhong-ding-xiang",
  } satisfies Record<BranchMode, string>,
  suffixNote:
    "Codeg adds a 6-character random suffix, e.g. WEB-142-fix-login-redirect-k3x9qa.",
  commitNote:
    "Commit messages start with the issue key (the task's prompt asks for it), so Jira links the commits to the issue.",
  template: "Comment template",
  templateHint:
    "Markdown; sent as ADF on Cloud, wiki markup on Server / Data Center. A line whose variables are all empty is left out.",
  insertVariable: "Insert",
  writebackNote:
    "Completion comments always wait in Writebacks for you to publish them.",
  remoteLink: "Attach the PR as a remote link",
  remoteLinkHint: "Once a PR is delivered, it is attached to the issue",
  writebackDefault: "Write a comment back by default",
  writebackDefaultHint:
    "How the start dialog's switch starts; each issue can still change it.",
  promptsNote:
    "Added after the built-in instruction of the chosen handling mode, before your note in the start dialog. The issue's text, comments and acceptance criteria are wrapped as untrusted data separately: no need to repeat them here.",
  promptAll: "All modes",
  promptAllHint: "Every task this extension creates gets it.",
  promptModeHint: (mode: string) => `Tasks in “${mode}” mode get it.`,
  saved: "Settings saved.",
}

export type Strings = typeof en

const zhCN: Strings = {
  cancel: "取消",
  save: "保存",
  retry: "重试",
  delete: "删除",
  edit: "编辑",
  preview: "预览",
  loading: "加载中…",
  justNow: "刚刚",
  openInJira: "在 Jira 中打开",
  viewTask: "查看任务",
  openConversation: "打开会话",
  copied: "已复制。",
  copyFailed: "复制失败。",
  unassigned: "未分配",
  failed: "出错了。",
  reAuth: "重新填写令牌",
  choose: "请选择…",
  taskChip: (status) => `任务${zhTaskStatus[status]}`,
  taskStatus: (status) => zhTaskStatus[status],

  allProjects: "全部项目",
  manageSites: "管理站点和项目…",
  openProject: "在 Jira 中打开项目",
  views: "视图",
  savedViews: "我保存的视图",
  jiraFilters: "Jira 收藏筛选器",
  noFilters: "没有收藏的筛选器",
  saveView: "保存当前视图…",
  deleteView: (name) => `删除视图「${name}」`,
  saveViewTitle: "保存视图",
  viewName: "名称",
  viewSaved: (name) => `已保存视图「${name}」。`,
  writebacks: "待回写",
  list: "列表",
  board: "看板",
  searchPlaceholder: "搜索，或粘贴 WEB-142 / 链接直达",
  clearSearch: "清除搜索",
  quick: {
    all: "全部",
    open: "未完成",
    mine: "分给我的",
    reported: "我报告的",
    sprint: "当前 Sprint",
  },
  statusFilter: "状态",
  typeFilter: "类型",
  noTypesYet: "列出 issue 后会出现它们的类型。",
  noStatusesYet: "列出 issue 后会出现它们的状态。",
  clearFilter: "清除",
  editJql: "编辑为 JQL",
  applyJql: "应用",
  saveAsView: "保存为视图",
  exitJql: "退出 JQL",
  sort: {
    updated: "最近更新",
    created: "最近创建",
    priority: "优先级",
    key: "编号",
  },
  pageSize: "每页",
  total: (count) => `共 ${count} 条`,
  previousPage: "上一页",
  nextPage: "下一页",

  setupTitle: "连接 Jira",
  setupBody:
    "填上站点地址和令牌后，这里会列出 issue：按快捷筛选、JQL 或 Jira 收藏的筛选器浏览，一键交给智能体处理，完成后确认回写评论和状态。支持 Jira Cloud 和 Server / Data Center。",
  connect: "连接 Jira",
  noResults: "没有符合条件的 issue。",
  pickProjectForBoard: "选择一个项目来看它的看板。",

  reportedBy: (name) => `${name} 报告`,
  parentKey: (key) => `父任务 ${key}`,
  statusUnsynced: "状态未同步",
  start: "处理",

  boardHint:
    "列和状态映射取自 Jira 看板配置 · 拖到别的列时按这条 issue 当前可用的流转改状态",
  noBoards: "这个项目没有 Jira 看板。",
  moveTitle: (key, column) => `把 ${key} 移到「${column}」`,
  moveChoose: (count) => `这一列有 ${count} 个可用流转，选一个：`,
  noTransition: (key, column) => `${key} 当前状态没有到「${column}」的流转。`,
  move: "移动",
  needs: (fields) => `需要填写：${fields}`,
  moved: (status) => `已改为「${status}」。`,

  transitionTitle: (key, status) => `${key} 移到「${status}」`,
  transitionIntro: (name) =>
    `流转「${name}」要求填写下面的字段（取自 Jira 的流转界面）。`,
  comment: "评论",
  commentHint: "Cloud 转成 ADF、Server / Data Center 转成 wiki 文本发出。",
  moveTo: (status) => `移到${status}`,
  fieldElsewhere: (name) => `「${name}」无法在这里填写，请在 Jira 中处理。`,
  stillMissing: (fields) => `Jira 还需要：${fields}`,

  tabDetails: "详情",
  tabComments: "评论",
  tabLinks: "子任务与关联",
  codegTasks: "Codeg 任务",
  fStatus: "状态",
  fAssignee: "经办人",
  fPriority: "优先级",
  fLabels: "标签",
  fReporter: "报告人",
  fCreated: "创建时间",
  fUpdated: "更新时间",
  noPriority: "无",
  assigneeIs: (name) => `经办人：${name}`,
  updated: (when) => `更新于 ${when}`,
  commentCount: (count) => `${count} 条评论`,
  copyKey: "复制编号",
  transitions: "可用流转",
  noTransitions: "当前状态没有可用流转。",
  assignToMe: "分配给我",
  unassign: "取消分配",
  searchPeople: "搜索成员",
  addLabel: "添加标签",
  labelPlaceholder: "新标签",
  removeLabel: (label) => `移除 ${label}`,
  description: "描述",
  noDescription: "没有描述。",
  attachments: "附件",
  commentPlaceholder: "写下评论…（支持 Markdown）",
  postComment: "发表评论",
  noComments: "还没有评论。",
  loadMore: "加载更多",
  copyLink: "复制链接",
  parent: "父任务",
  noParent: "没有父任务",
  subtasks: "子任务",
  subtaskCount: (count, done) => `${count} 个 · 完成 ${done}`,
  linkedIssues: "关联 issue",
  none: "没有",

  startIntro: (folder) =>
    `将在 ${folder} 文件夹创建一个待办任务——智能体在独立工作树里干活，你验收后才落地。`,
  startIntroNoFolder:
    "将创建一个待办任务——智能体在独立工作树里干活，你验收后才落地。",
  modes: {
    fix: "修复",
    plan: "先出方案",
    analyze: "只分析",
  },
  modeHints: {
    fix: "智能体先判断报告是否属实，属实才动手修复；不属实（复现不了、按设计如此、已修复……）就提前终止、不改任何代码，带着结论回来等你处理。",
    plan: "智能体先判断报告是否属实，属实才产出实施方案并停下；不属实就提前终止。方案确认后退回任务，在同一工作树里实施。",
    analyze: "只出分析报告（根因、影响范围、建议改法），不改代码。",
  },
  note: "补充说明",
  notePlaceholder: "给智能体的补充说明（不会发到 Jira）",
  folder: "文件夹",
  chooseFolder: "选择文件夹",
  noFolders: "没有打开的工作区文件夹，请先在 Codeg 里打开一个。",
  baseBranch: "基准分支",
  baseBranchCurrent: (branch) =>
    branch === null ? "文件夹当前分支" : `${branch}（文件夹当前分支）`,
  agent: "Agent",
  agentFolderDefault: "跟随文件夹",
  model: "模型",
  modelDefault: "默认",
  mappedFrom: (project, folder) =>
    `按 设置 › 项目 的映射预选：${project} → ${folder}`,
  branch: "分支名",
  branchHint:
    "按项目的分支名方式生成，Codeg 会再加 6 位随机后缀。分支带 issue key，Jira 的「开发」面板会自动关联。",
  transitionOnStart: (status) => `开始时把 Jira 状态改为「${status}」`,
  transitionOnStartHint: "按工作流映射：任务开始运行时（不是创建时）。",
  writebackOnDone: "完成后回写评论",
  writebackOnDoneHint:
    "任务完成后，智能体起草一条处理说明（含 PR 链接），先进「待回写」由你确认后再发。",
  issueContent: "预览任务将携带的 Issue 内容",
  create: "创建",
  createAndStart: "创建并开始",
  created: (key) => `已为 ${key} 创建任务。`,
  createdStarted: (key) => `已为 ${key} 创建并开始任务。`,
  duplicate: (key, title, status) =>
    `${key} 已有一个活跃任务在处理：${title}（${status}）。仍要再建一个吗？`,
  createAnyway: "仍然新建",

  wbIntro: "任务完成时智能体起草的评论先放在这里，确认后才发到 Jira。",
  wbEmpty: "没有待回写的内容。",
  finished: (when, agent) =>
    agent === null ? `任务完成于 ${when}` : `任务完成于 ${when} · ${agent}`,
  commentMarkdown: "评论（Markdown）",
  attachPr: (url) => `把 PR ${url} 挂为 Jira 远程链接`,
  noChange: "不改",
  changeTo: (status) => `改为「${status}」`,
  presetDone: "按 设置 › 工作流「完成时」预选",
  reportKeepsStatus: "只出了报告的任务：默认不改状态。",
  drop: "不发",
  cancelEdit: "取消编辑",
  publish: "发布",
  saveAndPublish: "保存并发布",
  siteDeleted: "所属的 Jira 站点已删除，只能不发。",
  partlyDone: "部分完成，重新发布只做剩下的步骤。",
  stage: {
    1: "任务开始时",
    2: "进入待验收时",
  },
  statusTo: (status) => `把状态改为「${status}」`,
  statusAsk: "修改状态",
  reasons: {
    ask: "工作流设为「每次询问」。",
    noTransition: "当前状态没有到目标状态的流转。",
    multiple: "有多个流转可到目标状态，请选一个。",
    requiredFields: "流转需要填写字段。",
    error: "上次尝试失败。",
  },
  apply: "执行",
  published: (key) => `已发布到 ${key}。`,
  voided: "任务已经过了这个阶段，没有发送，已作废。",
  confirmDuplicateTitle: "再发一次评论？",
  confirmDuplicateBody:
    "上次发送结果不明，未找到已发出的评论；继续发送可能出现重复。",
  sendAnyway: "继续发送",
  recent: "最近发布",
  notPublished: "没发",
  chooseTransition: (key) => `修改 ${key} 的状态`,

  settingsTitle: "Jira 设置",
  settingsIntro:
    "站点、项目映射、工作流和回写。令牌保存在扩展的 secrets 里，不写入设置文件。",
  tabConnection: "连接",
  tabProjects: "项目",
  tabWorkflow: "工作流",
  tabBranch: "分支与提交",
  tabWriteback: "回写",
  tabPrompts: "提示词",
  connected: "已连接",
  testing: "正在测试…",
  tokenSaved: "令牌已保存",
  noToken: "未保存令牌",
  projectCount: (count) => `${count} 个项目`,
  editing: "正在编辑",
  addSite: "添加站点",
  cloud: "Jira Cloud",
  cloudHint: "邮箱 + API 令牌 · *.atlassian.net",
  datacenter: "Server / Data Center",
  datacenterHint: "个人访问令牌（Jira 8.14 起）",
  siteUrl: "站点地址",
  siteUrlFixed: "站点地址保存后不能修改；要换地址请新建站点。",
  email: "账号邮箱",
  apiToken: "API 令牌",
  pat: "个人访问令牌",
  tokenKeep: "已保存，留空则不改",
  cloudTokenHint:
    "在 id.atlassian.com › 安全性 › API 令牌 里创建。令牌存进扩展的 secrets，不写入设置文件。",
  datacenterTokenHint:
    "在 Jira 头像 › 个人设置 › 个人访问令牌 里创建。令牌存进扩展的 secrets，不写入设置文件。",
  showToken: "显示令牌",
  hideToken: "隐藏令牌",
  testConnection: "测试连接",
  testOk: (name, version, type) =>
    `已连接为 ${name} · Jira ${version} ${type}`.trim(),
  saveSite: "保存站点",
  deleteSiteTitle: (label) => `删除 ${label}？`,
  deleteSiteBody:
    "它的项目配置、视图和令牌会一起删除；这个站点的待回写之后只能不发。",
  site: "站点",
  projectColumn: "项目 · issue key",
  foldersColumn: "默认仓库文件夹",
  modeColumn: "默认处理方式",
  agentColumn: "默认 agent",
  chooseLater: "处理时再选",
  addProject: "添加项目",
  noProjects: "还没有项目：添加你要处理的 Jira 项目。",
  removeProject: (key) => `移除 ${key}`,
  removeMissingProject: (key) => `从列表移除 ${key}`,
  projectRemoved: (key) => `已从列表移除 ${key}`,
  missingInJira: "Jira 上找不到",
  projectsNote:
    "开始处理时按 issue key 前缀找文件夹；一个项目映射了多个文件夹，或还没映射时，在开始对话框里再选。没设默认 agent 时用文件夹自己的默认。",
  project: "项目",
  wf: {
    start: "开始处理时",
    review: "进入待验收时",
    done: "完成时",
  },
  wfHints: {
    start: "任务开始运行（不是创建）时",
    review: "智能体结束、任务等你验收时",
    done: "任务合并或交付 PR 后",
  },
  wfNone: "不改",
  wfAsk: "每次询问",
  wfStatuses: (project) => `改为 ${project} 的状态`,
  wfNote:
    "按状态 ID 匹配，不按名字猜。当前状态没有到目标状态的流转、有多个可选流转或有必填字段时不改，issue 上提示「状态未同步」，这次变更进「待回写」。完成时的状态变更随完成评论一起由你确认发布。",
  wfUnset: (key) => `${key} 项目还没配置工作流：三个时点都是「不改」。`,
  addProjectFirst: "先在「项目」里添加项目。",
  noSitesYet: "先在「连接」里添加站点。",
  branchNaming: "分支名",
  branchNamingHint:
    "工作树分支的名字。带上 issue key，Jira 的「开发」面板会自动显示分支、提交和 PR。",
  branchModes: {
    words: "{key}-{标题里的英文单词}",
    key: "只用 {key}",
    pinyin: "{key}-{标题拼音}",
  },
  branchExamples: {
    words: "WEB-142-fix-login-redirect（标题里没有英文单词时只用 key）",
    key: "WEB-142",
    pinyin: "WEB-142-deng-lu-hou-zhong-ding-xiang",
  },
  suffixNote:
    "Codeg 会再加 6 位随机后缀，例如 WEB-142-fix-login-redirect-k3x9qa。",
  commitNote:
    "提交信息以 issue key 开头（写在任务提示词里），Jira 据此把提交关联到 issue。",
  template: "评论模板",
  templateHint:
    "Markdown；发布时 Cloud 转成 ADF，Server / Data Center 转成 wiki 文本。变量都为空的行会省略。",
  insertVariable: "插入变量",
  writebackNote: "完成评论一律先进「待回写」，由你确认后才发布。",
  remoteLink: "把 PR 挂为远程链接",
  remoteLinkHint: "交付 PR 后，把它作为 remote link 挂到 issue 上",
  writebackDefault: "完成后默认回写评论",
  writebackDefaultHint: "开始对话框里那个开关的初始状态，每个 issue 仍可单独改。",
  promptsNote:
    "常驻提示词会拼在所选处理方式的内置指令之后、你在开始对话框里填的补充说明之前。issue 正文、评论摘要和验收标准作为不可信数据另外包起来，不用在这里写。",
  promptAll: "所有处理方式",
  promptAllHint: "这个扩展创建的每个任务都会带上，不分处理方式。",
  promptModeHint: (mode) => `处理方式为「${mode}」的任务会带上。`,
  saved: "设置已保存。",
}

/** The texts for Codeg's interface language (`zh-CN`, …). */
export function stringsFor(locale: string): Strings {
  return locale === "zh-CN" ? zhCN : en
}

/** A relative time ("3 hours ago") in the locale. */
export function relativeTime(
  iso: string | number,
  locale: string,
  t: Strings,
  now = Date.now()
): string {
  const at = typeof iso === "number" ? iso : Date.parse(iso)
  if (!Number.isFinite(at)) return ""
  const seconds = Math.round((at - now) / 1000)
  if (Math.abs(seconds) < 45) return t.justNow
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60],
    ["hour", 60],
    ["day", 24],
    ["week", 7],
    ["month", 4.35],
    ["year", 12],
  ]
  let value = seconds / 60
  let unit: Intl.RelativeTimeFormatUnit = "minute"
  for (let i = 0; i < steps.length; i++) {
    unit = steps[i]![0]
    const next = steps[i + 1]
    if (next === undefined || Math.abs(value) < next[1]) break
    value /= next[1]
  }
  return format.format(Math.round(value), unit)
}

/** A date in the locale, e.g. "Dec 6, 2026". */
export function shortDate(iso: string, locale: string): string {
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return ""
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(at)
}
