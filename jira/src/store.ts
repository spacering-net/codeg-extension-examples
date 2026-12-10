// What the extension keeps, and the one queue every write goes through.
//
// storage (`storage/*`):
//   sites, projects, global, views   configuration (cached in memory: this
//                                    process is the only writer)
//   task-<taskId>                    TaskRecord: which issue, which stage
//   link-<siteId>-<key>              the ids of the tasks made for an issue
//   wb-<id>                          a writeback (draft `t-<taskId>`, status
//                                    change `s<stage>-<taskId>`)
// secrets (`secrets/*`):
//   token-<siteId>                   the site's API token / PAT
//
// The queue: every operation that writes storage or Jira runs through
// `SerialQueue.run`, one at a time, first in first out. Code running inside
// the queue must not wait for another `run` (it would wait for itself).

import { randomBytes } from "node:crypto"

import type { Codeg } from "@spacering-net/codeg-extension"

import type { Site } from "./jira/client.js"
import type { Messages } from "./messages.js"
import type { Clients } from "./site.js"
import type {
  DraftWriteback,
  FieldValues,
  GlobalConfig,
  HandlingMode,
  PageLayout,
  ProjectConfig,
  SavedView,
  StatusWriteback,
  WorkflowMapping,
} from "./protocol.js"

/** 0 not started, 1 started, 2 waiting for review, 3 done. Only grows. */
export type Stage = 0 | 1 | 2 | 3

/** A task this extension made (`task-<taskId>`). */
export interface TaskRecord {
  taskId: string
  siteId: string
  key: string
  stage: Stage
  mode: HandlingMode | null
  /** Apply the start mapping when it starts. */
  transitionOnStart: boolean
  /** Draft a completion comment when done. */
  writeback: boolean
  createdAt: number
  /** The start dialog's submission that created it (a retry finds it). */
  requestId?: string
}

/** A stored draft: the view plus what publishing needs. */
export interface StoredDraft
  extends Omit<DraftWriteback, "siteDeleted" | "progress" | "issueUrl"> {
  nonce: string
  commentAttemptedAt: number | null
  commentDone: boolean
  linkDone: boolean
  transitionDone: boolean
  choice?: SavedChoice
}

/** The transition the user chose when publishing, kept for a retry. */
export interface SavedChoice {
  transitionId: string
  fields: FieldValues
}

export type StoredStatus = Omit<StatusWriteback, "siteDeleted" | "issueUrl"> & {
  choice?: SavedChoice
}

export type StoredWriteback = StoredDraft | StoredStatus

const SITES = "sites"
const PROJECTS = "projects"
const GLOBAL = "global"
const VIEWS = "views"
const LAYOUT = "layout"
export const WRITEBACK_PREFIX = "wb-"

export const taskKey = (taskId: string) => `task-${taskId}`
export const linkKey = (siteId: string, key: string) => `link-${siteId}-${key}`
export const writebackKey = (id: string) => `${WRITEBACK_PREFIX}${id}`
export const tokenKey = (siteId: string) => `token-${siteId}`
export const draftId = (taskId: string) => `t-${taskId}`
export const statusItemId = (stage: 1 | 2, taskId: string) => `s${stage}-${taskId}`

/** `length` random lowercase letters and digits. */
export function randomId(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
  const bytes = randomBytes(length)
  let out = ""
  for (const byte of bytes) out += alphabet[byte % alphabet.length]
  return out
}

export const NO_WORKFLOW: WorkflowMapping = {
  start: { kind: "none" },
  review: { kind: "none" },
  done: { kind: "none" },
}

export function defaultGlobal(m: Messages): GlobalConfig {
  return {
    commentTemplate: m.defaultCommentTemplate,
    remoteLink: true,
    writebackByDefault: true,
    promptExtra: { all: "", fix: "", plan: "", analyze: "" },
  }
}

/** Runs async jobs one at a time, in the order they were queued. */
export class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve()

  run<T>(job: () => Promise<T>): Promise<T> {
    const next = this.tail.then(() => job())
    this.tail = next.catch(() => undefined)
    return next
  }
}

export class Store {
  private sitesCache: Site[] | undefined
  private projectsCache: ProjectConfig[] | undefined
  private globalCache: GlobalConfig | undefined
  private viewsCache: SavedView[] | undefined

  constructor(
    private readonly codeg: Codeg,
    private readonly messages: () => Messages
  ) {}

  async get<T>(key: string): Promise<T | undefined> {
    const answer = await this.codeg.storage.get({ key })
    return answer.found ? (answer.value as T) : undefined
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.codeg.storage.set({ key, value })
  }

  async delete(key: string): Promise<void> {
    await this.codeg.storage.delete({ key })
  }

  // ---- configuration --------------------------------------------------------

  async sites(): Promise<Site[]> {
    if (this.sitesCache === undefined) {
      const stored = await this.get<unknown>(SITES)
      this.sitesCache = Array.isArray(stored) ? (stored as Site[]) : []
    }
    return this.sitesCache
  }

  async saveSites(sites: Site[]): Promise<void> {
    await this.set(SITES, sites)
    this.sitesCache = sites
  }

  async projects(): Promise<ProjectConfig[]> {
    if (this.projectsCache === undefined) {
      const stored = await this.get<unknown>(PROJECTS)
      this.projectsCache = Array.isArray(stored) ? (stored as ProjectConfig[]) : []
    }
    return this.projectsCache
  }

  async saveProjects(projects: ProjectConfig[]): Promise<void> {
    await this.set(PROJECTS, projects)
    this.projectsCache = projects
  }

  /** The project of an issue key on a site (by its prefix). */
  async projectFor(siteId: string, key: string): Promise<ProjectConfig | undefined> {
    const prefix = key.split("-")[0] ?? ""
    return (await this.projects()).find(
      (project) => project.siteId === siteId && project.projectKey === prefix
    )
  }

  /** The global settings; the defaults until they are saved. */
  async global(): Promise<GlobalConfig> {
    if (this.globalCache === undefined) {
      const stored = await this.get<Partial<GlobalConfig>>(GLOBAL)
      if (stored === undefined) return defaultGlobal(this.messages())
      const defaults = defaultGlobal(this.messages())
      this.globalCache = {
        ...defaults,
        ...stored,
        promptExtra: { ...defaults.promptExtra, ...(stored.promptExtra ?? {}) },
      }
    }
    return this.globalCache
  }

  async saveGlobal(global: GlobalConfig): Promise<void> {
    await this.set(GLOBAL, global)
    this.globalCache = global
  }

  /** How the page shows issues: the one picked last, a list until then. */
  async layout(): Promise<PageLayout> {
    return (await this.get<unknown>(LAYOUT)) === "board" ? "board" : "list"
  }

  async saveLayout(layout: PageLayout): Promise<void> {
    await this.set(LAYOUT, layout)
  }

  async views(): Promise<SavedView[]> {
    if (this.viewsCache === undefined) {
      const stored = await this.get<unknown>(VIEWS)
      this.viewsCache = Array.isArray(stored) ? (stored as SavedView[]) : []
    }
    return this.viewsCache
  }

  async saveViews(views: SavedView[]): Promise<void> {
    await this.set(VIEWS, views)
    this.viewsCache = views
  }

  // ---- tokens -----------------------------------------------------------------

  async token(siteId: string): Promise<string | undefined> {
    const answer = await this.codeg.secrets.get({ key: tokenKey(siteId) })
    return typeof answer.value === "string" && answer.value !== "" ? answer.value : undefined
  }

  async setToken(siteId: string, token: string): Promise<void> {
    await this.codeg.secrets.set({ key: tokenKey(siteId), value: token })
  }

  async deleteToken(siteId: string): Promise<void> {
    await this.codeg.secrets.delete({ key: tokenKey(siteId) })
  }

  // ---- tasks ------------------------------------------------------------------

  taskRecord(taskId: string): Promise<TaskRecord | undefined> {
    return this.get<TaskRecord>(taskKey(taskId))
  }

  saveTaskRecord(record: TaskRecord): Promise<void> {
    return this.set(taskKey(record.taskId), record)
  }

  async links(siteId: string, key: string): Promise<string[]> {
    const stored = await this.get<unknown>(linkKey(siteId, key))
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : []
  }

  async addLink(siteId: string, key: string, taskId: string): Promise<void> {
    const ids = await this.links(siteId, key)
    if (!ids.includes(taskId)) await this.set(linkKey(siteId, key), [...ids, taskId])
  }

  // ---- writebacks -------------------------------------------------------------

  writeback(id: string): Promise<StoredWriteback | undefined> {
    return this.get<StoredWriteback>(writebackKey(id))
  }

  saveWriteback(item: StoredWriteback): Promise<void> {
    return this.set(writebackKey(item.id), item)
  }

  deleteWriteback(id: string): Promise<void> {
    return this.delete(writebackKey(id))
  }

  async writebacks(): Promise<StoredWriteback[]> {
    const { keys } = await this.codeg.storage.keys({ prefix: WRITEBACK_PREFIX })
    const items = await Promise.all(keys.map((key) => this.get<StoredWriteback>(key)))
    return items.filter((item): item is StoredWriteback => item !== undefined)
  }
}

/** Whether a writeback still waits for the user. */
export function isPending(item: StoredWriteback): boolean {
  return item.kind === "status" || (item.publishedAt === null && item.droppedAt === null)
}

/** What the modules of the process share. */
export interface Deps {
  codeg: Codeg
  store: Store
  clients: Clients
  queue: SerialQueue
  /** The texts in Codeg's current language. */
  messages: () => Messages
  /** Sets the sidebar badge to the number of pending writebacks. */
  refreshBadge: () => Promise<void>
}
