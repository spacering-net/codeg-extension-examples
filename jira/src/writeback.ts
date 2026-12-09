// The writeback queue ("待回写"): what this extension would write to Jira
// for a task, waiting for the user to publish or drop it.
//
// - A draft (`t-<taskId>`, one per task, made when the task is done): the
//   completion comment, the PR as a remote link, and the "done" status
//   change. Published step by step; each step is checked first and recorded
//   once done, so a retry only does what is left and never twice.
// - A status change (`s<stage>-<taskId>`) of the start or review point that
//   could not be applied by itself (no transition, several, required
//   fields, "ask every time", an error).
//
// Everything that writes runs in the serial queue (`store.ts`).

import { CodegError, ErrorCode, type Task } from "@spacering-net/codeg-extension"

import { JiraError, type JiraClient, type Site } from "./jira/client.js"
import type {
  DraftWriteback,
  FieldValues,
  PublishOutcome,
  StatusRef,
  TransitionInfo,
  Writeback,
} from "./protocol.js"
import { toCodegError } from "./site.js"
import {
  draftId,
  isPending,
  randomId,
  statusItemId,
  type Deps,
  type Stage,
  type StoredDraft,
  type StoredStatus,
  type SavedChoice,
  type StoredWriteback,
  type TaskRecord,
} from "./store.js"

/** Published and dropped drafts are kept this long, then deleted. */
export const KEEP_DONE_MS = 30 * 24 * 60 * 60_000
/** Jira's limit for a comment is 32 767 characters. */
export const MAX_COMMENT_CHARS = 30_000
/** Comments created this long before the first attempt still count. */
const CLOCK_SKEW_MS = 10 * 60_000
const MARKER_PAGES = 20

/** Where a task stands, from its current snapshot. */
export function stageOf(task: Task): Stage {
  if (task.status === "done" || (task.pullRequest?.url ?? "") !== "") return 3
  if (task.status === "review") return 2
  if (
    task.status === "preparing" ||
    task.status === "running" ||
    task.status === "awaitingInput" ||
    task.status === "merging"
  ) {
    return 1
  }
  return 0
}

// ---------------------------------------------------------------------------
// Moving an issue to a status (check first, then act)
// ---------------------------------------------------------------------------

/** Jira refused the transition request itself; see {@link refused}. */
export class TransitionRefused extends JiraError {}

export type MoveOutcome =
  | { kind: "done"; to: StatusRef }
  | { kind: "already" }
  | {
      kind: "needsInput"
      reason: "choose" | "noTransition" | "multiple" | "requiredFields"
      transitions: TransitionInfo[]
    }

/**
 * Moves an issue to `statusId` (or along `choice.transitionId`). Nothing is
 * done when the issue is there already, when no single transition leads
 * there, or when a required field is missing: the caller is told why.
 */
export async function moveToStatus(
  client: JiraClient,
  key: string,
  statusId: string | null,
  choice: { transitionId?: string; fields?: FieldValues; comment?: string } = {},
  signal?: AbortSignal
): Promise<MoveOutcome> {
  const [current, transitions] = await Promise.all([
    client.issueStatus(key, signal),
    client.transitions(key, signal),
  ])
  if (statusId !== null && current.id === statusId) return { kind: "already" }
  const candidates =
    choice.transitionId !== undefined
      ? transitions.filter((t) => t.id === choice.transitionId)
      : statusId === null
        ? []
        : transitions.filter((t) => t.to.id === statusId)
  if (candidates.length === 0) {
    return {
      kind: "needsInput",
      reason: statusId === null && choice.transitionId === undefined ? "choose" : "noTransition",
      transitions,
    }
  }
  if (candidates.length > 1) {
    return { kind: "needsInput", reason: "multiple", transitions: candidates }
  }
  const transition = candidates[0]!
  if (current.id === transition.to.id) return { kind: "already" }
  const fields = choice.fields ?? {}
  if (transition.fields.some((field) => field.required && !(field.id in fields))) {
    return { kind: "needsInput", reason: "requiredFields", transitions: [transition] }
  }
  try {
    await client.transition(key, transition.id, fields, choice.comment, signal)
  } catch (error) {
    // 408, 409, 429: try again later, like a 5xx.
    if (
      error instanceof JiraError &&
      error.status >= 400 &&
      error.status < 500 &&
      ![408, 409, 429].includes(error.status)
    ) {
      throw new TransitionRefused(error.status, error.message, error.detail, error.fields)
    }
    throw error
  }
  return { kind: "done", to: transition.to }
}

// ---------------------------------------------------------------------------
// Making items (called inside the queue by sync.ts)
// ---------------------------------------------------------------------------

/** Adds (or replaces) the status change item of a stage. */
export async function addStatusItem(
  deps: Deps,
  record: TaskRecord,
  task: Task,
  stage: 1 | 2,
  target: { statusId: string; statusName: string } | null,
  reason: StoredStatus["reason"],
  lastError: string | null = null
): Promise<void> {
  const item: StoredStatus = {
    kind: "status",
    id: statusItemId(stage, record.taskId),
    siteId: record.siteId,
    key: record.key,
    taskId: record.taskId,
    taskTitle: task.title,
    createdAt: Date.now(),
    lastError,
    stage,
    target,
    reason,
  }
  await deps.store.saveWriteback(item)
}

/** Drops the status change items of stages before `stage`. */
export async function voidStatusItemsBefore(
  deps: Deps,
  taskId: string,
  stage: Stage
): Promise<void> {
  for (const old of [1, 2] as const) {
    if (old >= stage) continue
    if ((await deps.store.writeback(statusItemId(old, taskId))) !== undefined) {
      await deps.store.deleteWriteback(statusItemId(old, taskId))
    }
  }
}

/**
 * A template with its variables filled in. A line whose variables are all
 * empty is left out (no "PR: " without a PR).
 */
export function renderTemplate(template: string, vars: Readonly<Record<string, string>>): string {
  const out: string[] = []
  for (const line of template.replace(/\r\n?/g, "\n").split("\n")) {
    const used = [...line.matchAll(/\{(\w+)\}/g)]
      .map((match) => match[1] ?? "")
      .filter((name) => Object.hasOwn(vars, name))
    if (used.length > 0 && used.every((name) => vars[name] === "")) continue
    out.push(
      line.replace(/\{(\w+)\}/g, (whole, name: string) =>
        Object.hasOwn(vars, name) ? (vars[name] ?? "") : whole
      )
    )
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim()
}

export function remoteLinkTitle(taskTitle: string): string {
  return `Codeg PR · ${taskTitle}`.slice(0, 255)
}

/** The draft of a done task, unless it has one (published or not). */
export async function createDraft(deps: Deps, record: TaskRecord, task: Task): Promise<void> {
  const id = draftId(record.taskId)
  if ((await deps.store.writeback(id)) !== undefined) return
  const m = deps.messages()
  const global = await deps.store.global()
  const project = await deps.store.projectFor(record.siteId, record.key)
  const deliverable = task.deliverable ?? "changes"
  const done = project?.workflow.done
  const pullRequestUrl = task.pullRequest?.url || null
  const files =
    typeof task.filesChanged === "number" && task.filesChanged > 0
      ? m.filesLine(task.filesChanged, task.additions ?? 0, task.deletions ?? 0)
      : ""
  const comment = renderTemplate(global.commentTemplate, {
    summary: (task.resultSummary ?? "").trim(),
    pr: pullRequestUrl ?? "",
    files,
    branch: task.workBranch ?? "",
    agent: task.agent ?? "",
  }).slice(0, MAX_COMMENT_CHARS)
  const draft: StoredDraft = {
    kind: "draft",
    id,
    siteId: record.siteId,
    key: record.key,
    taskId: record.taskId,
    taskTitle: task.title,
    createdAt: Date.now(),
    lastError: null,
    comment,
    pullRequestUrl,
    remoteLink:
      global.remoteLink && pullRequestUrl !== null
        ? { url: pullRequestUrl, title: remoteLinkTitle(task.title) }
        : null,
    // A report (plan, analysis) did not solve the issue: no status change
    // by default.
    transition:
      deliverable !== "report" && done?.kind === "status"
        ? { statusId: done.statusId, statusName: done.statusName }
        : null,
    askTransition: deliverable !== "report" && done?.kind === "ask",
    deliverable,
    agent: task.agent ?? null,
    publishedAt: null,
    droppedAt: null,
    nonce: randomId(10),
    commentAttemptedAt: null,
    commentDone: false,
    linkDone: false,
    transitionDone: false,
  }
  await deps.store.saveWriteback(draft)
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

export function toView(item: StoredWriteback, sites: readonly Site[]): Writeback {
  if (item.kind === "draft") return draftView(item, sites)
  const site = sites.find((candidate) => candidate.id === item.siteId)
  // The saved choice (its field values too) stays in the process.
  const { choice: _choice, ...view } = item
  return {
    ...view,
    siteDeleted: site === undefined,
    issueUrl: site === undefined ? "" : `${site.baseUrl}/browse/${encodeURIComponent(item.key)}`,
  }
}

function draftView(item: StoredDraft, sites: readonly Site[]): DraftWriteback {
  const site = sites.find((candidate) => candidate.id === item.siteId)
  const siteDeleted = site === undefined
  const issueUrl = site === undefined ? "" : `${site.baseUrl}/browse/${encodeURIComponent(item.key)}`
  return {
    kind: "draft",
    id: item.id,
    siteId: item.siteId,
    key: item.key,
    issueUrl,
    taskId: item.taskId,
    taskTitle: item.taskTitle,
    createdAt: item.createdAt,
    siteDeleted,
    lastError: item.lastError,
    comment: item.comment,
    pullRequestUrl: item.pullRequestUrl,
    remoteLink: item.remoteLink,
    transition: item.transition,
    askTransition: item.askTransition === true,
    deliverable: item.deliverable,
    agent: item.agent,
    progress: {
      comment: item.commentDone
        ? "done"
        : item.commentAttemptedAt !== null
          ? "attempted"
          : "pending",
      remoteLink: item.linkDone,
      transition: item.transitionDone,
    },
    publishedAt: item.publishedAt,
    droppedAt: item.droppedAt,
  }
}

export async function listWritebacks(
  deps: Deps,
  now = Date.now()
): Promise<{ items: Writeback[]; recent: DraftWriteback[] }> {
  const sites = await deps.store.sites()
  const all = await deps.store.writebacks()
  const items = all
    .filter(isPending)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((item) => toView(item, sites))
  const recent = all
    .filter((item): item is StoredDraft => item.kind === "draft" && !isPending(item))
    .filter((item) => now - (item.publishedAt ?? item.droppedAt ?? 0) < KEEP_DONE_MS)
    .sort((a, b) => (b.publishedAt ?? b.droppedAt ?? 0) - (a.publishedAt ?? a.droppedAt ?? 0))
    .map((item) => draftView(item, sites))
  return { items, recent }
}

export async function pendingCount(deps: Deps): Promise<number> {
  return (await deps.store.writebacks()).filter(isPending).length
}

/** `siteId|key` of the issues with a status change waiting. */
export async function unsyncedIssues(deps: Deps): Promise<Set<string>> {
  const items = await deps.store.writebacks()
  return new Set(
    items.filter((item) => item.kind === "status").map((item) => `${item.siteId}|${item.key}`)
  )
}

/** Deletes published and dropped drafts older than 30 days (inside the queue). */
export async function cleanupOld(deps: Deps, now = Date.now()): Promise<void> {
  for (const item of await deps.store.writebacks()) {
    if (item.kind !== "draft" || isPending(item)) continue
    if (now - (item.publishedAt ?? item.droppedAt ?? now) >= KEEP_DONE_MS) {
      await deps.store.deleteWriteback(item.id)
    }
  }
}

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------

/** The line at the end of every completion comment; its nonce finds it again. */
export function markerLine(nonce: string): string {
  return `Codeg · ${nonce}`
}

export function commentBody(item: StoredDraft): string {
  const text = item.comment.trim()
  return text === "" ? markerLine(item.nonce) : `${text}\n\n${markerLine(item.nonce)}`
}

/**
 * Whether a comment with the draft's marker is on the issue: the comments
 * newest first, back to (a little before) the first attempt. Best effort.
 */
async function markerPosted(client: JiraClient, item: StoredDraft, since: number): Promise<boolean> {
  const threshold = since - CLOCK_SKEW_MS
  const marker = markerLine(item.nonce)
  let startAt = 0
  for (let page = 0; page < MARKER_PAGES; page++) {
    const { comments, total } = await client.comments(item.key, {
      startAt,
      maxResults: 50,
      newestFirst: true,
    })
    if (comments.some((comment) => comment.bodyMarkdown.includes(marker))) return true
    if (comments.length === 0) return false
    const oldest = Date.parse(comments[comments.length - 1]?.created ?? "")
    if (Number.isFinite(oldest) && oldest < threshold) return false
    startAt += comments.length
    if (startAt >= total) return false
  }
  return false
}

/**
 * The transition the user chose now, with the status it leads to. Saved on
 * the item before it runs (replacing an earlier choice): a retry (the
 * answer may have been lost) repeats it with the same fields, or finds the
 * issue there already, instead of asking again.
 */
async function newChoice(
  client: JiraClient,
  key: string,
  input: PublishInput
): Promise<{ target: { statusId: string; statusName: string }; choice: SavedChoice } | null> {
  if (input.transitionId === undefined) return null
  const chosen = (await client.transitions(key)).find((t) => t.id === input.transitionId)
  if (chosen === undefined) return null
  return {
    target: { statusId: chosen.to.id, statusName: chosen.to.name },
    choice: { transitionId: chosen.id, fields: input.fields ?? {} },
  }
}

/**
 * Jira refused the transition itself (a 4xx such as a field value it
 * rejects): nothing was applied, so a saved choice is not replayed; the
 * user chooses again. Errors of other steps or checks keep the choice.
 */
function refused(error: unknown): boolean {
  return error instanceof TransitionRefused
}

/** The transition to make: the one given now, else the saved choice. */
function moveChoice(input: PublishInput, saved: SavedChoice | undefined): SavedChoice | { fields?: FieldValues } {
  if (input.transitionId === undefined) return saved ?? {}
  return { transitionId: input.transitionId, ...(input.fields === undefined ? {} : { fields: input.fields }) }
}

export interface PublishInput {
  id: string
  confirmDuplicate?: boolean
  transitionId?: string
  fields?: FieldValues
}

async function load(deps: Deps, id: string): Promise<StoredWriteback> {
  const item = await deps.store.writeback(id)
  if (item === undefined || !isPending(item)) {
    throw new CodegError(ErrorCode.NotFound, `no pending writeback ${id}`)
  }
  return item
}

async function publishStatus(
  deps: Deps,
  site: Site,
  client: JiraClient,
  item: StoredStatus,
  input: PublishInput,
  sites: readonly Site[]
): Promise<PublishOutcome> {
  // The task may be further along by now (its events may not have arrived):
  // an older point's status change is then void.
  let task: Task | undefined
  try {
    task = await deps.codeg.tasks.get({ id: item.taskId })
  } catch (error) {
    if (!(error instanceof CodegError && error.code === ErrorCode.NotFound)) throw error
  }
  if (task !== undefined && stageOf(task) > item.stage) {
    await deps.store.deleteWriteback(item.id)
    return { result: "voided" }
  }
  try {
    const picked = await newChoice(client, item.key, input)
    if (picked !== null) {
      item = { ...item, ...picked }
      await deps.store.saveWriteback(item)
    }
    const outcome = await moveToStatus(
      client,
      item.key,
      item.target?.statusId ?? null,
      moveChoice(input, item.choice)
    )
    if (outcome.kind === "needsInput") {
      return {
        result: "needsInput",
        item: toView(item, sites),
        reason: outcome.reason,
        transitions: outcome.transitions,
      }
    }
  } catch (error) {
    const message = toCodegError(error, site, deps.messages()).message
    const { choice, ...rest } = item
    const failed: StoredStatus =
      choice !== undefined && refused(error)
        ? { ...rest, target: null, lastError: message }
        : { ...item, lastError: message }
    await deps.store.saveWriteback(failed)
    return { result: "error", item: toView(failed, sites), message }
  }
  await deps.store.deleteWriteback(item.id)
  return { result: "published", item: null }
}

async function publishDraft(
  deps: Deps,
  site: Site,
  client: JiraClient,
  stored: StoredDraft,
  input: PublishInput,
  sites: readonly Site[]
): Promise<PublishOutcome> {
  let item = stored
  const save = async (next: StoredDraft) => {
    item = next
    await deps.store.saveWriteback(item)
  }
  try {
    if (!item.commentDone) {
      if (item.commentAttemptedAt !== null) {
        if (await markerPosted(client, item, item.commentAttemptedAt)) {
          await save({ ...item, commentDone: true })
        } else if (input.confirmDuplicate !== true) {
          // An earlier attempt may still have landed after the check.
          return { result: "needsConfirm", item: toView(item, sites) }
        }
      }
      if (!item.commentDone) {
        await save({ ...item, commentAttemptedAt: Date.now() })
        await client.addComment(item.key, commentBody(item))
        await save({ ...item, commentDone: true })
      }
    }
    if (item.remoteLink !== null && !item.linkDone) {
      // Jira keeps one link per globalId: sending it again only updates it.
      await client.addRemoteLink(item.key, {
        globalId: item.remoteLink.url,
        url: item.remoteLink.url,
        title: item.remoteLink.title,
      })
      await save({ ...item, linkDone: true })
    }
    if ((item.transition !== null || item.askTransition === true) && !item.transitionDone) {
      // No target ("ask every time"): the user picks the transition.
      const picked = await newChoice(client, item.key, input)
      if (picked !== null) await save({ ...item, transition: picked.target, choice: picked.choice })
      const outcome = await moveToStatus(
        client,
        item.key,
        item.transition?.statusId ?? null,
        moveChoice(input, item.choice)
      )
      if (outcome.kind === "needsInput") {
        return {
          result: "needsInput",
          item: toView(item, sites),
          reason: outcome.reason,
          transitions: outcome.transitions,
        }
      }
      await save({ ...item, transitionDone: true })
    }
  } catch (error) {
    const message = toCodegError(error, site, deps.messages()).message
    const { choice, ...rest } = item
    await save(
      choice !== undefined && refused(error)
        ? { ...rest, transition: null, askTransition: true, lastError: message }
        : { ...item, lastError: message }
    )
    return { result: "error", item: toView(item, sites), message }
  }
  await save({ ...item, publishedAt: Date.now(), lastError: null })
  return { result: "published", item: toView(item, sites) }
}

export function publishWriteback(deps: Deps, input: PublishInput): Promise<PublishOutcome> {
  return deps.queue.run(async () => {
    const item = await load(deps, input.id)
    const sites = await deps.store.sites()
    const site = sites.find((candidate) => candidate.id === item.siteId)
    if (site === undefined) {
      throw new CodegError(ErrorCode.Conflict, deps.messages().siteDeleted)
    }
    const client = await deps.clients.client(site.id)
    const outcome =
      item.kind === "status"
        ? await publishStatus(deps, site, client, item, input, sites)
        : await publishDraft(deps, site, client, item, input, sites)
    await deps.refreshBadge()
    return outcome
  })
}

export function dropWriteback(deps: Deps, id: string): Promise<void> {
  return deps.queue.run(async () => {
    const item = await load(deps, id)
    if (item.kind === "status") await deps.store.deleteWriteback(id)
    else await deps.store.saveWriteback({ ...item, droppedAt: Date.now() })
    await deps.refreshBadge()
  })
}

export interface EditInput {
  id: string
  comment?: string
  remoteLink?: boolean
  transition?: { statusId: string; statusName: string } | null
}

export function editWriteback(deps: Deps, input: EditInput): Promise<Writeback> {
  return deps.queue.run(async () => {
    const item = await load(deps, input.id)
    if (item.kind !== "draft") {
      throw new CodegError(ErrorCode.InvalidParams, "only drafts can be edited")
    }
    let next: StoredDraft = { ...item }
    if (input.comment !== undefined && input.comment !== item.comment) {
      // Once a send was tried, the text may be on the issue already.
      if (item.commentAttemptedAt !== null) {
        throw new CodegError(ErrorCode.Conflict, "the comment was already sent (or tried); it cannot change")
      }
      if (input.comment.length > MAX_COMMENT_CHARS) {
        throw new CodegError(ErrorCode.InvalidParams, `the comment is longer than ${MAX_COMMENT_CHARS} characters`)
      }
      next = { ...next, comment: input.comment }
    }
    if (input.remoteLink !== undefined && !item.linkDone) {
      next = {
        ...next,
        remoteLink:
          input.remoteLink && item.pullRequestUrl !== null
            ? { url: item.pullRequestUrl, title: remoteLinkTitle(item.taskTitle) }
            : null,
      }
    }
    if (input.transition !== undefined) {
      if (item.transitionDone) {
        throw new CodegError(ErrorCode.Conflict, "the status change was already made")
      }
      // A transition chosen for the earlier status no longer applies.
      const { choice: _old, ...rest } = next
      next = { ...rest, transition: input.transition, askTransition: false }
    }
    await deps.store.saveWriteback(next)
    return toView(next, await deps.store.sites())
  })
}
