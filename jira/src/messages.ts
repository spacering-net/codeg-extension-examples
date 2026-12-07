// Texts the process shows (panel views, the current-issue panel's spec).
// English is the reference; other languages fall back to it.

export interface Messages {
  notConfigured: string
  // The current-issue panel.
  panelTitle: string
  panelIntro: string
  showIssue: string
  openInJira: string
  draftMessage: string
  copyKey: string
  noticeTitle: string
  failureTitle: string
  noFolder: string
  notRepo: string
  detached: string
  noKeyInBranch: (branch: string, projectKey: string) => string
  branchLine: (branch: string) => string
  assigneeLine: (assignee: string | null) => string
  draft: (key: string, summary: string) => string
  // The board.
  noTransition: (key: string, status: string) => string
  siteChanged: string
}

const en: Messages = {
  notConfigured:
    "Set the Jira site URL, account email, API token and project key in the extension's settings.",
  panelTitle: "Current issue",
  panelIntro: "Shows the Jira issue named by the current branch.",
  showIssue: "Show this branch's issue",
  openInJira: "Open in Jira",
  draftMessage: "Draft a message",
  copyKey: "Copy key",
  noticeTitle: "No issue",
  failureTitle: "Jira could not be read",
  noFolder: "Open a workspace folder first.",
  notRepo: "This folder is not a git repository.",
  detached: "HEAD is detached; check out a branch named after an issue.",
  noKeyInBranch: (branch, projectKey) =>
    `The branch ${branch} names no ${projectKey} issue (e.g. ${projectKey.toLowerCase()}-123-fix-login).`,
  branchLine: (branch) => `Branch ${branch}`,
  assigneeLine: (assignee) =>
    assignee === null ? "Unassigned" : `Assigned to ${assignee}`,
  draft: (key, summary) => `Continue the work on ${key} (${summary}).`,
  noTransition: (key, status) =>
    `No transition of ${key} leads to "${status}" from its current status.`,
  siteChanged:
    "The Jira site changed in the settings; the reply will not be commented back. Send the issue again.",
}

const zhCN: Messages = {
  notConfigured:
    "请在扩展设置里填写 Jira 站点地址、账号邮箱、API 令牌和项目键。",
  panelTitle: "当前 Issue",
  panelIntro: "显示当前分支名里对应的 Jira issue。",
  showIssue: "显示当前分支的 issue",
  openInJira: "在 Jira 中打开",
  draftMessage: "填入输入框",
  copyKey: "复制编号",
  noticeTitle: "没有 issue",
  failureTitle: "读取 Jira 失败",
  noFolder: "请先打开一个工作区目录。",
  notRepo: "这个目录不是 git 仓库。",
  detached: "HEAD 处于分离状态；请检出以 issue 编号命名的分支。",
  noKeyInBranch: (branch, projectKey) =>
    `分支 ${branch} 的名字里没有 ${projectKey} 的 issue 编号（例如 ${projectKey.toLowerCase()}-123-fix-login）。`,
  branchLine: (branch) => `分支 ${branch}`,
  assigneeLine: (assignee) =>
    assignee === null ? "未分配" : `经办人：${assignee}`,
  draft: (key, summary) => `继续处理 ${key}（${summary}）。`,
  noTransition: (key, status) =>
    `${key} 从当前状态没有可以转到「${status}」的流转。`,
  siteChanged:
    "设置里的 Jira 站点变了，回复不会评论回去；请重新派发这个 issue。",
}

/** The texts for Codeg's interface language (`zh-CN`, …). */
export function messagesFor(locale: string): Messages {
  return locale === "zh-CN" ? zhCN : en
}
