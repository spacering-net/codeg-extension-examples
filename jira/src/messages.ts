// Texts the process shows: the current-issue panel, errors the page and the
// panel display, `prompt.before`'s visible line, the default comment
// template. English is the reference; other languages fall back to it.
// (Tool results and errors for agents stay in English.)

import type { TaskStatus } from "@spacering-net/codeg-extension"

export interface Messages {
  // Errors.
  noSites: string
  siteNotFound: string
  siteDeleted: string
  noToken: (site: string) => string
  unauthorized: (site: string) => string
  forbidden: (site: string) => string
  unreachable: (site: string) => string
  issueNotFound: (key: string) => string
  jiraFailed: (site: string, detail: string) => string
  projectMissing: (site: string, key: string) => string
  baseUrlFixed: string
  duplicateBaseUrl: (url: string) => string
  // prompt.before.
  attached: (keys: string[]) => string
  // The completion comment.
  defaultCommentTemplate: string
  filesLine: (files: number, additions: number, deletions: number) => string
  // The current-issue panel.
  panelTitle: string
  panelIntro: string
  reloadIssue: string
  openInJira: string
  startWork: string
  draftMessage: string
  noticeTitle: string
  failureTitle: string
  noFolder: string
  notRepo: string
  detached: string
  noKeyInBranch: (branch: string) => string
  chooseSiteTitle: string
  chooseSiteMessage: (key: string) => string
  siteLabel: string
  load: string
  assigneeLine: (assignee: string | null) => string
  taskLine: (status: TaskStatus, title: string) => string
  openTask: string
  transitionLabel: string
  transitionPlaceholder: string
  apply: string
  needsFields: (transition: string) => string
  goToPage: string
  moved: (status: string) => string
  draft: (key: string, summary: string) => string
}

const enTask: Record<TaskStatus, string> = {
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

const zhTask: Record<TaskStatus, string> = {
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

const en: Messages = {
  noSites: "Connect a Jira site first: open the Jira page and its settings.",
  siteNotFound: "That Jira site is not configured.",
  siteDeleted: "The Jira site of this item was deleted; it can only be dropped.",
  noToken: (site) => `No token is saved for ${site}; enter it in the Jira settings.`,
  unauthorized: (site) =>
    `${site} refused the token (401): it expired or was revoked. Enter it again in the Jira settings.`,
  forbidden: (site) =>
    `${site} answered 403: the account lacks the permission for this. The token was kept.`,
  unreachable: (site) => `Could not reach ${site}. Check the network and the site address.`,
  issueNotFound: (key) => `${key} does not exist, or the account cannot see it.`,
  jiraFailed: (site, detail) => `${site}: ${detail}`,
  projectMissing: (site, key) =>
    `${site} has no project ${key}: it may have been deleted or renamed, or this account cannot see it.`,
  baseUrlFixed: "A site's address cannot change; add a new site instead.",
  duplicateBaseUrl: (url) => `A site with the address ${url} already exists.`,
  attached: (keys) => `Jira attached: ${keys.join(", ")}`,
  defaultCommentTemplate: "{summary}\n\n- PR: {pr}\n- Branch: {branch}\n- Changes: {files}\n- Agent: {agent}",
  filesLine: (files, additions, deletions) =>
    `${files} file${files === 1 ? "" : "s"} (+${additions} −${deletions})`,
  panelTitle: "Current issue",
  panelIntro: "Shows the Jira issue of this conversation's task, or of the current branch.",
  reloadIssue: "Refresh",
  openInJira: "Open in Jira",
  startWork: "Start work",
  draftMessage: "Insert into message",
  noticeTitle: "No issue",
  failureTitle: "Jira could not be read",
  noFolder: "Open a workspace folder first.",
  notRepo: "This folder is not a git repository.",
  detached: "HEAD is detached; check out a branch named after an issue.",
  noKeyInBranch: (branch) =>
    `The branch ${branch} names no issue of a configured Jira project (e.g. WEB-123-fix-login).`,
  chooseSiteTitle: "Several Jira sites",
  chooseSiteMessage: (key) => `${key} could be on more than one site. Choose one.`,
  siteLabel: "Site",
  load: "Show",
  assigneeLine: (assignee) => (assignee === null ? "Unassigned" : `Assigned to ${assignee}`),
  taskLine: (status, title) => `Task ${enTask[status]} · ${title}`,
  openTask: "View task",
  transitionLabel: "Change status",
  transitionPlaceholder: "Choose a transition",
  apply: "Apply",
  needsFields: (transition) =>
    `"${transition}" needs fields filled in. Open it on the Jira page.`,
  goToPage: "Open on the Jira page",
  moved: (status) => `Moved to ${status}.`,
  draft: (key, summary) => `${key} ${summary}`,
}

const zhCN: Messages = {
  noSites: "请先连接 Jira 站点：打开 Jira 页，在设置里添加。",
  siteNotFound: "没有配置这个 Jira 站点。",
  siteDeleted: "这条回写所属的 Jira 站点已删除，只能不发。",
  noToken: (site) => `${site} 还没有保存令牌，请在 Jira 设置里填写。`,
  unauthorized: (site) => `${site} 拒绝了令牌（401）：令牌已失效或被撤销。请在 Jira 设置里重新填写。`,
  forbidden: (site) => `${site} 返回 403：账号没有这项权限。令牌已保留。`,
  unreachable: (site) => `无法连接 ${site}，请检查网络和站点地址。`,
  issueNotFound: (key) => `${key} 不存在，或账号没有权限查看。`,
  jiraFailed: (site, detail) => `${site}：${detail}`,
  projectMissing: (site, key) => `${site} 上找不到项目 ${key}：可能已被删除、改了键，或这个账号看不到它。`,
  baseUrlFixed: "站点地址建好后不能修改；要换地址请新建站点。",
  duplicateBaseUrl: (url) => `已经有地址为 ${url} 的站点。`,
  attached: (keys) => `已附加 Jira：${keys.join("、")}`,
  defaultCommentTemplate: "{summary}\n\n- PR：{pr}\n- 分支：{branch}\n- 改动：{files}\n- 智能体：{agent}",
  filesLine: (files, additions, deletions) => `${files} 个文件（+${additions} −${deletions}）`,
  panelTitle: "当前 Issue",
  panelIntro: "显示本会话所属任务的 Jira issue，或当前分支名里的 issue。",
  reloadIssue: "刷新",
  openInJira: "在 Jira 中打开",
  startWork: "开始处理",
  draftMessage: "插入到输入框",
  noticeTitle: "没有 issue",
  failureTitle: "读取 Jira 失败",
  noFolder: "请先打开一个工作区目录。",
  notRepo: "这个目录不是 git 仓库。",
  detached: "HEAD 处于分离状态；请检出以 issue 编号命名的分支。",
  noKeyInBranch: (branch) =>
    `分支 ${branch} 的名字里没有已配置 Jira 项目的 issue 编号（例如 WEB-123-fix-login）。`,
  chooseSiteTitle: "多个 Jira 站点",
  chooseSiteMessage: (key) => `${key} 可能在多个站点上，请选择一个。`,
  siteLabel: "站点",
  load: "显示",
  assigneeLine: (assignee) => (assignee === null ? "未分配" : `经办人：${assignee}`),
  taskLine: (status, title) => `任务${zhTask[status]} · ${title}`,
  openTask: "查看任务",
  transitionLabel: "改状态",
  transitionPlaceholder: "选择流转",
  apply: "应用",
  needsFields: (transition) => `「${transition}」这次流转需要填写字段，请去 Jira 页处理。`,
  goToPage: "去 Jira 页处理",
  moved: (status) => `已改为「${status}」。`,
  draft: (key, summary) => `${key} ${summary}`,
}

/** The texts for Codeg's interface language (`zh-CN`, …). */
export function messagesFor(locale: string): Messages {
  return locale === "zh-CN" ? zhCN : en
}
