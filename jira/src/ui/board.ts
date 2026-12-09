// The full-page Jira board (an iframe panel, `ui/board.html`). The build
// bundles this file and inlines it, so the panel is a single file that loads
// nothing else.
//
// - Data and status changes go through the extension's process
//   (`request("load")`, `request("move")`): the Jira credentials stay there.
// - "Send to agent" asks the process for the prompt, then creates the
//   conversation and sends the prompt itself (`conversations/create`,
//   `conversations/sendPrompt` are frame-callable), telling the process which
//   issue the conversation is for (`request("dispatched")`).
// - Drag a card onto a column to move it; each card also has a "Move to"
//   list, so it works from the keyboard.

import { connect, type FrameClient } from "@spacering-net/codeg-extension/frame"

import type { BoardColumn, BoardData, DispatchPrompt } from "../index.js"
import type { IssueSummary } from "../jira.js"

/** The agent used when the folder has no default agent. */
const FALLBACK_AGENT = "claude_code"

interface Texts {
  title: string
  folder: string
  noFolder: string
  refresh: string
  loading: string
  loaded: (count: number) => string
  moveTo: string
  moving: (key: string, status: string) => string
  send: string
  sending: (key: string) => string
  sent: (key: string) => string
  denied: (reason: string) => string
  unassigned: string
  pickFolder: string
  empty: string
  connectFailed: string
}

const EN: Texts = {
  title: "Jira",
  folder: "Folder",
  noFolder: "No folder",
  refresh: "Refresh",
  loading: "Loading…",
  loaded: (count) => `${count} issues`,
  moveTo: "Move to",
  moving: (key, status) => `Moving ${key} to ${status}…`,
  send: "Send to agent",
  sending: (key) => `Starting a conversation for ${key}…`,
  sent: (key) => `${key} was sent to an agent.`,
  denied: (reason) => `The prompt was refused: ${reason}`,
  unassigned: "Unassigned",
  pickFolder: "Pick the workspace folder the agent should work in.",
  empty: "No issues.",
  connectFailed: "This page only works inside Codeg.",
}

const ZH_CN: Texts = {
  title: "Jira 看板",
  folder: "目录",
  noFolder: "没有目录",
  refresh: "刷新",
  loading: "加载中…",
  loaded: (count) => `共 ${count} 个 issue`,
  moveTo: "移到",
  moving: (key, status) => `正在把 ${key} 移到「${status}」…`,
  send: "派给 agent",
  sending: (key) => `正在为 ${key} 新开会话…`,
  sent: (key) => `已把 ${key} 派给 agent。`,
  denied: (reason) => `提示词被拒绝：${reason}`,
  unassigned: "未分配",
  pickFolder: "请选择 agent 工作的工作区目录。",
  empty: "没有 issue。",
  connectFailed: "这个页面只能在 Codeg 里打开。",
}

function textsFor(locale: string): Texts {
  return locale === "zh-CN" ? ZH_CN : EN
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Creates an element with text content only (never HTML). */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className !== undefined) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

interface BoardState {
  data: BoardData | undefined
  folders: { id: string; name: string }[]
  /** The folder picked by hand; otherwise the window's folder is used. */
  pickedFolder: string | undefined
  busy: Set<string>
}

class Board {
  private readonly state: BoardState = {
    data: undefined,
    folders: [],
    pickedFolder: undefined,
    busy: new Set(),
  }
  private t: Texts
  private readonly header = el("header")
  private readonly status = el("div")
  private readonly columns = el("div")
  private readonly folderSelect = el("select")
  private readonly refreshButton = el("button")

  constructor(
    private readonly client: FrameClient,
    private readonly root: HTMLElement
  ) {
    this.t = textsFor(client.context.locale)
    this.status.id = "status"
    this.status.setAttribute("role", "status")
    this.columns.id = "columns"
    this.folderSelect.addEventListener("change", () => {
      this.state.pickedFolder = this.folderSelect.value || undefined
    })
    this.refreshButton.type = "button"
    this.refreshButton.addEventListener("click", () => void this.load())
    this.root.replaceChildren(this.header, this.status, this.columns)
    this.renderHeader()
    client.onContext((context) => {
      const next = textsFor(context.locale)
      if (next !== this.t) {
        this.t = next
        this.renderHeader()
        this.renderColumns()
      }
      if (this.state.pickedFolder === undefined) this.renderFolders()
    })
  }

  private say(message: string, error = false): void {
    this.status.textContent = message
    this.status.classList.toggle("error", error)
  }

  /** The folder a dispatched conversation goes to. */
  private folderId(): string | undefined {
    return (
      this.state.pickedFolder ??
      this.client.context.workspace?.folderId ??
      this.state.folders[0]?.id
    )
  }

  private renderHeader(): void {
    const title = el(
      "h1",
      undefined,
      this.state.data?.projectKey
        ? `${this.t.title} · ${this.state.data.projectKey}`
        : this.t.title
    )
    const label = el("label", undefined, this.t.folder)
    this.folderSelect.setAttribute("aria-label", this.t.folder)
    label.append(this.folderSelect)
    this.refreshButton.textContent = this.t.refresh
    this.header.replaceChildren(
      title,
      label,
      el("span", "spacer"),
      this.refreshButton
    )
    this.renderFolders()
  }

  private renderFolders(): void {
    const selected = this.folderId()
    const options = this.state.folders.map((folder) => {
      const option = el("option", undefined, folder.name)
      option.value = folder.id
      option.selected = folder.id === selected
      return option
    })
    if (options.length === 0) {
      const none = el("option", undefined, this.t.noFolder)
      none.value = ""
      options.push(none)
    }
    this.folderSelect.replaceChildren(...options)
  }

  async loadFolders(): Promise<void> {
    if (!this.client.has("folders/list")) return
    try {
      const list = await this.client.call("folders/list", {})
      this.state.folders = list.folders.map((folder) => ({
        id: folder.id,
        name: folder.alias ?? folder.name,
      }))
      this.renderFolders()
    } catch (error) {
      this.say(describe(error), true)
    }
  }

  async load(): Promise<void> {
    this.refreshButton.disabled = true
    this.say(this.t.loading)
    try {
      const data = await this.client.request<BoardData>("load")
      this.state.data = data
      this.renderHeader()
      this.renderColumns()
      if (!data.configured) this.say(data.message ?? "", true)
      else this.say(this.t.loaded(data.issues.length))
    } catch (error) {
      this.say(describe(error), true)
    } finally {
      this.refreshButton.disabled = false
    }
  }

  private renderColumns(): void {
    const data = this.state.data
    if (data === undefined || !data.configured) {
      this.columns.replaceChildren()
      return
    }
    if (data.columns.length === 0) {
      this.columns.replaceChildren(el("div", "empty", this.t.empty))
      return
    }
    this.columns.replaceChildren(
      ...data.columns.map((column) => this.renderColumn(column, data))
    )
  }

  private renderColumn(column: BoardColumn, data: BoardData): HTMLElement {
    const issues = data.issues.filter((issue) => issue.status === column.status)
    const section = el("section", "column")
    section.setAttribute("aria-label", column.status)
    const heading = el("h2")
    heading.append(
      el("span", undefined, column.status),
      el("span", undefined, String(issues.length))
    )
    const cards = el("div", "cards")
    cards.append(...issues.map((issue) => this.renderCard(issue, data)))
    section.append(heading, cards)

    section.addEventListener("dragover", (event) => {
      event.preventDefault()
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move"
      section.classList.add("over")
    })
    section.addEventListener("dragleave", () =>
      section.classList.remove("over")
    )
    section.addEventListener("drop", (event) => {
      event.preventDefault()
      section.classList.remove("over")
      const key = event.dataTransfer?.getData("text/plain") ?? ""
      if (key !== "") void this.move(key, column.status)
    })
    return section
  }

  private renderCard(issue: IssueSummary, data: BoardData): HTMLElement {
    const card = el("article", "card")
    card.draggable = true
    card.tabIndex = 0
    card.classList.toggle("busy", this.state.busy.has(issue.key))
    card.addEventListener("dragstart", (event) => {
      event.dataTransfer?.setData("text/plain", issue.key)
      if (event.dataTransfer !== null) event.dataTransfer.effectAllowed = "move"
    })

    const move = el("select")
    move.setAttribute("aria-label", `${this.t.moveTo} (${issue.key})`)
    const placeholder = el("option", undefined, this.t.moveTo)
    placeholder.value = ""
    move.append(placeholder)
    for (const column of data.columns) {
      if (column.status === issue.status) continue
      const option = el("option", undefined, column.status)
      option.value = column.status
      move.append(option)
    }
    move.addEventListener("change", () => {
      if (move.value !== "") void this.move(issue.key, move.value)
    })

    const send = el("button", "primary", this.t.send)
    send.type = "button"
    send.disabled = this.state.busy.has(issue.key)
    send.addEventListener("click", () => void this.dispatch(issue.key))

    const actions = el("div", "actions")
    actions.append(move, send)
    card.append(
      el(
        "div",
        "key",
        issue.issueType === null
          ? issue.key
          : `${issue.key} · ${issue.issueType}`
      ),
      el("div", "summary", issue.summary),
      el("div", "assignee", issue.assignee ?? this.t.unassigned),
      actions
    )
    return card
  }

  private async move(key: string, status: string): Promise<void> {
    const data = this.state.data
    const issue = data?.issues.find((candidate) => candidate.key === key)
    if (data === undefined || issue === undefined || issue.status === status) {
      return
    }
    const before = {
      status: issue.status,
      statusCategory: issue.statusCategory,
    }
    // Show the move right away; undo it if Jira refuses.
    issue.status = status
    issue.statusCategory =
      data.columns.find((column) => column.status === status)?.category ??
      issue.statusCategory
    this.state.busy.add(key)
    this.renderColumns()
    this.say(this.t.moving(key, status))
    try {
      await this.client.request("move", { key, status })
      this.state.busy.delete(key)
      await this.load()
    } catch (error) {
      issue.status = before.status
      issue.statusCategory = before.statusCategory
      this.state.busy.delete(key)
      this.renderColumns()
      this.say(describe(error), true)
    }
  }

  private async dispatch(key: string): Promise<void> {
    const folderId = this.folderId()
    if (folderId === undefined || folderId === "") {
      this.say(this.t.pickFolder, true)
      return
    }
    this.state.busy.add(key)
    this.renderColumns()
    this.say(this.t.sending(key))
    try {
      const prompt = await this.client.request<DispatchPrompt>(
        "dispatch-prompt",
        { key }
      )
      const folder = await this.client.call("folders/get", { id: folderId })
      const created = await this.client.call("conversations/create", {
        folderId,
        agent: folder.defaultAgent ?? FALLBACK_AGENT,
        title: prompt.title,
      })
      // Recorded before sending, so the turn's end finds it.
      await this.client.request("dispatched", {
        conversationId: created.id,
        key,
        site: prompt.site,
      })
      const sent = await this.client.call("conversations/sendPrompt", {
        id: created.id,
        text: prompt.text,
      })
      if (sent.kind === "denied") {
        this.say(this.t.denied(sent.reason), true)
        return
      }
      this.say(this.t.sent(key))
      if (this.client.has("notify/toast")) {
        void this.client
          .call("notify/toast", {
            message: this.t.sent(key),
            tone: "success",
            open: { kind: "conversation", conversationId: created.id },
          })
          .catch(() => undefined)
      }
    } catch (error) {
      this.say(describe(error), true)
    } finally {
      this.state.busy.delete(key)
      this.renderColumns()
    }
  }
}

async function main(): Promise<void> {
  const root = document.getElementById("app")
  if (root === null) return
  let client: FrameClient
  try {
    client = await connect()
  } catch (error) {
    root.replaceChildren(
      el(
        "div",
        "empty",
        `${textsFor(navigator.language).connectFailed} (${describe(error)})`
      )
    )
    return
  }
  const board = new Board(client, root)
  await Promise.all([board.loadFolders(), board.load()])
}

void main()
