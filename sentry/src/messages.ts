// Texts the process shows (status bar, panel views, the errors panel's
// spec). English is the reference; other languages fall back to it.

export interface Messages {
  // Status bar.
  newErrors: (count: string) => string
  newErrorsTooltip: (scope: string) => string
  notConfiguredShort: string
  notConfigured: string
  unreachable: (reason: string) => string
  // The errors panel.
  panelTitle: string
  refresh: string
  openInSentry: string
  handToAgent: string
  openConversation: string
  idleTitle: string
  idleMessage: string
  emptyTitle: string
  emptyMessage: string
  failureTitle: string
  allProjects: string
  scope: (projects: string) => string
  detail: (
    culprit: string,
    events: number,
    users: number,
    lastSeen: string
  ) => string
  // Handing an error to an agent.
  noFolder: string
  sentTitle: string
  sent: (shortId: string) => string
  deniedTitle: string
  instruction: (project: string, org: string) => string
}

const en: Messages = {
  newErrors: (count) => `Sentry ${count} new`,
  newErrorsTooltip: (scope) =>
    `Sentry: new errors in the last 24 hours (${scope})`,
  notConfiguredShort: "Sentry —",
  notConfigured:
    "Set the Sentry organization slug and auth token in the extension's settings.",
  unreachable: (reason) => `Sentry could not be read: ${reason}`,
  panelTitle: "Production errors",
  refresh: "Refresh",
  openInSentry: "Open in Sentry",
  handToAgent: "Hand to agent",
  openConversation: "Open the conversation",
  idleTitle: "Sentry",
  idleMessage: "Refresh to list the unresolved errors of the last 24 hours.",
  emptyTitle: "No errors",
  emptyMessage: "No unresolved errors in the last 24 hours.",
  failureTitle: "Sentry could not be read",
  allProjects: "all projects",
  scope: (projects) => `${projects} · last 24 hours`,
  detail: (culprit, events, users, lastSeen) =>
    `${culprit === "" ? "" : `${culprit} · `}${events} events · ${users} users · last seen ${lastSeen}`,
  noFolder: "Open a workspace folder first: the agent works in it.",
  sentTitle: "Handed to an agent",
  sent: (shortId) => `${shortId} was sent to a new conversation.`,
  deniedTitle: "The prompt was refused",
  instruction: (project, org) =>
    [
      `This workspace is bound to the Sentry project "${project}" (organization "${org}").`,
      'The "sentry" MCP server is available for it: list-issues lists its recent errors (it defaults to this project), get-issue reads one issue, get-event reads an event with its stack trace (the latest by default).',
      "Use them when the user asks about production errors or crashes, or when a stack trace would help.",
    ].join(" "),
}

const zhCN: Messages = {
  newErrors: (count) => `Sentry 新增 ${count}`,
  newErrorsTooltip: (scope) => `Sentry：近 24 小时新增的错误（${scope}）`,
  notConfiguredShort: "Sentry —",
  notConfigured: "请在扩展设置里填写 Sentry 组织 slug 和认证令牌。",
  unreachable: (reason) => `读取 Sentry 失败：${reason}`,
  panelTitle: "线上错误",
  refresh: "刷新",
  openInSentry: "在 Sentry 中打开",
  handToAgent: "交给 agent 修",
  openConversation: "打开会话",
  idleTitle: "Sentry",
  idleMessage: "点「刷新」列出近 24 小时未解决的错误。",
  emptyTitle: "没有错误",
  emptyMessage: "近 24 小时没有未解决的错误。",
  failureTitle: "读取 Sentry 失败",
  allProjects: "全部项目",
  scope: (projects) => `${projects} · 近 24 小时`,
  detail: (culprit, events, users, lastSeen) =>
    `${culprit === "" ? "" : `${culprit} · `}${events} 次 · ${users} 人 · 最近 ${lastSeen}`,
  noFolder: "请先打开一个工作区目录：agent 会在里面工作。",
  sentTitle: "已交给 agent",
  sent: (shortId) => `已把 ${shortId} 发到一个新会话。`,
  deniedTitle: "提示词被拒绝",
  instruction: (project, org) =>
    [
      `This workspace is bound to the Sentry project "${project}" (organization "${org}").`,
      'The "sentry" MCP server is available for it: list-issues lists its recent errors (it defaults to this project), get-issue reads one issue, get-event reads an event with its stack trace (the latest by default).',
      "Use them when the user asks about production errors or crashes, or when a stack trace would help.",
    ].join(" "),
}

/** The texts for Codeg's interface language (`zh-CN`, …). */
export function messagesFor(locale: string): Messages {
  return locale === "zh-CN" ? zhCN : en
}
