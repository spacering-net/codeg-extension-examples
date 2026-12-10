// Keeping Jira in step with the tasks this extension made.
//
// Inputs: `task.changed` (only tasks whose `createdBy.instance` is this
// extension's instance) and reconciliation (on activation and when the Jira
// page opens: every task of ours, to make up for missed events). Both run
// in the serial queue and always read the task's current snapshot
// (`tasks/get`).
//
// Stages only move forward, and only the latest is acted on: 1 started →
// the start mapping, 2 waiting for review → the review mapping, 3 done (or
// a PR delivered) → a draft in the writeback queue. A stage skipped on the
// way is not replayed, and a task going back (rework) changes nothing.

import {
  CodegError,
  ErrorCode,
  type Task,
  type TaskChangedEvent,
} from "@spacering-net/codeg-extension"

import type { TaskBrief } from "./protocol.js"
import { isIssueKey, siteFromSource, toCodegError } from "./site.js"
import type { Deps, Stage, TaskRecord } from "./store.js"
import {
  addStatusItem,
  cleanupOld,
  createDraft,
  moveToStatus,
  stageOf,
  voidStatusItemsBefore,
} from "./writeback.js"

const MAX_TASK_PAGES = 50

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function taskBrief(task: Task): TaskBrief {
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    archived: task.archived,
    conversationId: task.conversationId ?? null,
    workBranch: task.workBranch ?? null,
    pullRequestUrl: task.pullRequest?.url ?? null,
    updatedAt: task.updatedAt,
  }
}

/** Not done, cancelled or archived. */
export function isActive(task: TaskBrief): boolean {
  return !task.archived && task.status !== "done" && task.status !== "cancelled"
}

/** Every task this extension created (archived ones too). */
export async function ownTasks(deps: Deps): Promise<Task[]> {
  const instance = deps.codeg.extension.instance
  const out: Task[] = []
  let cursor: string | undefined
  for (let page = 0; page < MAX_TASK_PAGES; page++) {
    const list = await deps.codeg.tasks.list({
      includeArchived: true,
      limit: 200,
      ...(cursor === undefined ? {} : { cursor }),
    })
    for (const task of list.tasks) {
      if (task.createdBy?.instance === instance) out.push(task)
    }
    if (typeof list.nextCursor !== "string" || list.nextCursor === "") break
    cursor = list.nextCursor
  }
  return out
}

/** Our tasks by `siteId|key` (from their source), newest first. */
export async function tasksByIssue(deps: Deps): Promise<Map<string, TaskBrief[]>> {
  const sites = await deps.store.sites()
  const byIssue = new Map<string, TaskBrief[]>()
  for (const task of await ownTasks(deps)) {
    const site = siteFromSource(sites, task.source)
    if (site === undefined || !task.source) continue
    const id = `${site.id}|${task.source.key}`
    const list = byIssue.get(id) ?? []
    list.push(taskBrief(task))
    byIssue.set(id, list)
  }
  for (const list of byIssue.values()) list.sort((a, b) => b.updatedAt - a.updatedAt)
  return byIssue
}

async function applyWorkflow(
  deps: Deps,
  record: TaskRecord,
  task: Task,
  stage: 1 | 2
): Promise<void> {
  if (stage === 1 && !record.transitionOnStart) return
  const project = await deps.store.projectFor(record.siteId, record.key)
  const action = project?.workflow[stage === 1 ? "start" : "review"]
  if (action === undefined || action.kind === "none") return
  if (action.kind === "ask") {
    await addStatusItem(deps, record, task, stage, null, "ask")
    return
  }
  const target = { statusId: action.statusId, statusName: action.statusName }
  try {
    const client = await deps.clients.client(record.siteId)
    const outcome = await moveToStatus(client, record.key, action.statusId)
    if (outcome.kind === "needsInput") {
      await addStatusItem(
        deps,
        record,
        task,
        stage,
        target,
        outcome.reason === "choose" ? "noTransition" : outcome.reason
      )
    }
  } catch (error) {
    const site = (await deps.store.sites()).find((s) => s.id === record.siteId)
    const message = toCodegError(error, site, deps.messages()).message
    deps.codeg.log.warn(`could not move ${record.key} for task ${record.taskId}`, {
      error: message,
    })
    await addStatusItem(deps, record, task, stage, target, "error", message)
  }
}

/**
 * Brings one task's issue up to date (inside the queue). Without a record
 * (the task started before `start` wrote it, or the record was lost) the
 * site is found from the task's source URL, exactly, or the task is skipped.
 */
export async function handleTaskLocked(deps: Deps, taskId: string): Promise<void> {
  let task: Task
  try {
    task = await deps.codeg.tasks.get({ id: taskId })
  } catch (error) {
    if (error instanceof CodegError && error.code === ErrorCode.NotFound) return
    throw error
  }
  if (task.createdBy?.instance !== deps.codeg.extension.instance) return
  let record = await deps.store.taskRecord(taskId)
  if (record === undefined) {
    const source = task.source
    const site = siteFromSource(await deps.store.sites(), source)
    if (site === undefined || !source || !isIssueKey(source.key)) {
      deps.codeg.log.info(`task ${taskId}: no configured site matches its source; skipped`)
      return
    }
    record = {
      taskId,
      siteId: site.id,
      key: source.key,
      stage: 0,
      mode: null,
      transitionOnStart: true,
      writeback: (await deps.store.global()).writebackByDefault,
      createdAt: Date.now(),
    }
    await deps.store.saveTaskRecord(record)
    await deps.store.addLink(site.id, source.key, taskId)
  }
  const stage: Stage = stageOf(task)
  if (stage <= record.stage) return
  if (!(await deps.store.sites()).some((site) => site.id === record?.siteId)) {
    // Its site was deleted: nothing to write to.
    await deps.store.saveTaskRecord({ ...record, stage })
    return
  }
  await voidStatusItemsBefore(deps, taskId, stage)
  if (stage === 3) {
    if (record.writeback) await createDraft(deps, record, task)
  } else if (stage === 1 || stage === 2) {
    await applyWorkflow(deps, record, task, stage)
  }
  await deps.store.saveTaskRecord({ ...record, stage })
}

/** `task.changed`: queued; failures are logged. */
export async function onTaskChanged(deps: Deps, event: TaskChangedEvent): Promise<void> {
  if (event.createdBy?.instance !== deps.codeg.extension.instance) return
  if (event.change === "deleted") return
  try {
    await deps.queue.run(() => handleTaskLocked(deps, event.taskId))
  } catch (error) {
    deps.codeg.log.warn(`could not sync task ${event.taskId}`, { error: describe(error) })
  }
  await deps.refreshBadge()
}

/** Goes over every task of ours; one run at a time per process. */
export function makeReconciler(deps: Deps): () => Promise<void> {
  const once = async (): Promise<void> => {
    const tasks = await ownTasks(deps)
    for (const task of tasks) {
      try {
        await deps.queue.run(async () => {
          const record = await deps.store.taskRecord(task.id)
          // The list's snapshot says nothing new: skip the `tasks/get`.
          if (record !== undefined && stageOf(task) <= record.stage) return
          await handleTaskLocked(deps, task.id)
        })
      } catch (error) {
        deps.codeg.log.warn(`could not sync task ${task.id}`, { error: describe(error) })
      }
    }
    await deps.queue.run(() => cleanupOld(deps))
    await deps.refreshBadge()
  }
  // A call while a run is going on queues one more run after it (that run
  // may have listed the tasks already); calls while that one waits join it.
  let last: Promise<void> = Promise.resolve()
  let next: Promise<void> | undefined
  return () => {
    if (next === undefined) {
      next = last
        .then(() => {
          next = undefined
          return once()
        })
        .catch((error: unknown) => {
          deps.codeg.log.warn("could not reconcile the tasks", { error: describe(error) })
        })
      last = next
    }
    return next
  }
}
