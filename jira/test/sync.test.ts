// Keeping Jira in step with the board tasks, and the writeback queue.

import { ErrorCode, type CreateTaskParams, type Task, type TaskChangedEvent } from "@spacering-net/codeg-extension"
import type { TestHost } from "@spacering-net/codeg-extension/testing"
import { afterEach, describe, expect, it, vi } from "vitest"

import { adfToMarkdown } from "../src/jira/adf.js"
import type { DraftWriteback, ProjectConfig, PublishOutcome, Writeback } from "../src/protocol.js"
import type { TaskRecord } from "../src/store.js"
import { stageOf } from "../src/writeback.js"
import {
  CLOUD,
  FakeJira,
  FakeTasks,
  json,
  loadJira,
  project,
  stubFetch,
  unloadAll,
  type FetchCall,
} from "./helpers.js"

const TOKEN = "cloud-token-123456"
const ISSUE_URL = `${CLOUD.baseUrl}/browse/WEB-1`
const PR = "https://git.test/acme/web/pull/7"

const WORKFLOW: ProjectConfig["workflow"] = {
  start: { kind: "status", statusId: "3", statusName: "In Progress" },
  review: { kind: "status", statusId: "4", statusName: "In Review" },
  done: { kind: "status", statusId: "5", statusName: "Done" },
}

afterEach(unloadAll)

interface Setup {
  host: TestHost
  fake: FakeJira
  tasks: FakeTasks
  calls: FetchCall[]
}

async function setup(change: Partial<ProjectConfig> = {}): Promise<Setup> {
  const fake = new FakeJira(CLOUD.baseUrl, "cloud")
  fake.addIssue({ key: "WEB-1", summary: "Fix the login redirect" })
  const calls = stubFetch(fake.route)
  const tasks = new FakeTasks()
  const host = await loadJira({
    sites: [CLOUD],
    projects: [project(CLOUD.id, "WEB", { workflow: WORKFLOW, ...change })],
    tokens: { [CLOUD.id]: TOKEN },
    tasks,
  })
  return { host, fake, tasks, calls }
}

function record(taskId: string, change: Partial<TaskRecord> = {}): TaskRecord {
  return {
    taskId,
    siteId: CLOUD.id,
    key: "WEB-1",
    stage: 0,
    mode: "fix",
    transitionOnStart: true,
    writeback: true,
    createdAt: 1,
    ...change,
  }
}

/** A task of ours for WEB-1, with its record. */
function ourTask(s: Setup, id = "t1", change: Partial<Task> = {}, rec: Partial<TaskRecord> = {}): Task {
  s.host.storage.set(`task-${id}`, record(id, rec))
  return s.tasks.add({
    id,
    title: "WEB-1 Fix the login redirect",
    source: { label: "Jira", key: "WEB-1", url: ISSUE_URL },
    ...change,
  })
}

function eventOf(task: Task, status: Task["status"] = task.status): TaskChangedEvent {
  return {
    taskId: task.id,
    folderId: task.folderId,
    change: "updated",
    status,
    createdBy: task.createdBy ?? null,
  }
}

/** Changes a task and delivers its `task.changed`. */
async function move(s: Setup, id: string, change: Partial<Task>): Promise<void> {
  await s.host.emit("task.changed", eventOf(s.tasks.update(id, change)))
}

async function writebacks(s: Setup): Promise<{ items: Writeback[]; recent: DraftWriteback[] }> {
  return (await s.host.requestPanel("page", "writebacks")) as { items: Writeback[]; recent: DraftWriteback[] }
}

function publish(s: Setup, input: Record<string, unknown>): Promise<PublishOutcome> {
  return s.host.requestPanel("page", "publishWriteback", input) as Promise<PublishOutcome>
}

function posted(s: Setup, suffix: string): FetchCall[] {
  return s.calls.filter((call) => call.method === "POST" && call.url.pathname.endsWith(suffix))
}

function commentTexts(s: Setup): string[] {
  return (s.fake.issues.get("WEB-1")?.comments ?? []).map((c) => adfToMarkdown(c.body))
}

const DONE: Partial<Task> = {
  status: "done",
  pullRequest: { url: PR },
  resultSummary: "Fixed the redirect.",
  workBranch: "WEB-1-fix-the-login-redirect-a1b2c3",
  filesChanged: 2,
  additions: 10,
  deletions: 3,
  agent: "claude_code",
}

describe("stages", () => {
  it("come from the task's snapshot", () => {
    const task = (status: Task["status"], pr?: string): Task => ({
      id: "t",
      folderId: "f",
      title: "",
      prompt: "",
      status,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
      ...(pr === undefined ? {} : { pullRequest: { url: pr } }),
    })
    expect(stageOf(task("todo"))).toBe(0)
    expect(stageOf(task("queued"))).toBe(0)
    expect(stageOf(task("failed"))).toBe(0)
    expect(stageOf(task("preparing"))).toBe(1)
    expect(stageOf(task("running"))).toBe(1)
    expect(stageOf(task("awaitingInput"))).toBe(1)
    expect(stageOf(task("merging"))).toBe(1)
    expect(stageOf(task("review"))).toBe(2)
    expect(stageOf(task("done"))).toBe(3)
    expect(stageOf(task("running", PR))).toBe(3)
  })
})

describe("status sync", () => {
  it("applies the start mapping once the task runs", async () => {
    const s = await setup()
    ourTask(s)

    await move(s, "t1", { status: "running" })
    await move(s, "t1", { status: "awaitingInput" })

    expect(s.fake.issues.get("WEB-1")?.status).toBe("3")
    expect(s.fake.transitionsDone).toEqual([{ key: "WEB-1", id: "11", fields: undefined }])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 1 })
    expect((await writebacks(s)).items).toEqual([])
  })

  it("leaves the status alone when the start dialog said so", async () => {
    const s = await setup()
    ourTask(s, "t1", {}, { transitionOnStart: false })

    await move(s, "t1", { status: "running" })

    expect(s.fake.transitionsDone).toEqual([])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 1 })
  })

  it("does nothing when the issue is in the status already", async () => {
    const s = await setup()
    s.fake.issues.get("WEB-1")!.status = "3"
    ourTask(s)

    await move(s, "t1", { status: "running" })

    expect(posted(s, "/transitions")).toEqual([])
    expect((await writebacks(s)).items).toEqual([])
  })

  it("queues the change when no transition leads there", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "status", statusId: "9", statusName: "Doing" } } })
    ourTask(s)

    await move(s, "t1", { status: "running" })

    expect((await writebacks(s)).items).toEqual([
      expect.objectContaining({
        kind: "status",
        id: "s1-t1",
        stage: 1,
        reason: "noTransition",
        target: { statusId: "9", statusName: "Doing" },
        issueUrl: ISSUE_URL,
        siteDeleted: false,
      }),
    ])
    expect(s.host.navBadges.get("page")?.count).toBe(1)
  })

  it("queues the change when several transitions lead there", async () => {
    const s = await setup()
    s.fake.transitions.push({ id: "12", name: "Start again", to: "3" })
    ourTask(s)

    await move(s, "t1", { status: "running" })

    expect((await writebacks(s)).items).toEqual([expect.objectContaining({ id: "s1-t1", reason: "multiple" })])
    expect(s.fake.transitionsDone).toEqual([])
  })

  it("queues a transition with required fields, then publishes it with them", async () => {
    const s = await setup()
    s.fake.transitions = [{ id: "11", name: "Start", to: "3", fields: { customfield_1: true } }]
    ourTask(s)

    await move(s, "t1", { status: "running" })
    expect((await writebacks(s)).items).toEqual([expect.objectContaining({ id: "s1-t1", reason: "requiredFields" })])

    const missing = await publish(s, { id: "s1-t1" })
    expect(missing).toMatchObject({ result: "needsInput", reason: "requiredFields" })
    const done = await publish(s, { id: "s1-t1", transitionId: "11", fields: { customfield_1: "x" } })
    expect(done).toEqual({ result: "published", item: null })
    expect(s.fake.transitionsDone).toEqual([{ key: "WEB-1", id: "11", fields: { customfield_1: "x" } }])
    expect((await writebacks(s)).items).toEqual([])
    expect(s.host.navBadges.get("page")?.count).toBe(0)
  })

  it("asks every time when the mapping says so", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" } } })
    ourTask(s)

    await move(s, "t1", { status: "running" })
    expect((await writebacks(s)).items).toEqual([
      expect.objectContaining({ id: "s1-t1", reason: "ask", target: null }),
    ])

    const choose = await publish(s, { id: "s1-t1" })
    expect(choose).toMatchObject({ result: "needsInput", reason: "choose" })
    expect((choose as { transitions: unknown[] }).transitions).toHaveLength(3)
    expect(await publish(s, { id: "s1-t1", transitionId: "21" })).toEqual({ result: "published", item: null })
    expect(s.fake.issues.get("WEB-1")?.status).toBe("4")
  })

  it("queues a failed change with its error instead of retrying it", async () => {
    const s = await setup()
    s.fake.failures.set("GET transitions", 500)
    ourTask(s)

    await move(s, "t1", { status: "running" })

    const [item] = (await writebacks(s)).items
    expect(item).toMatchObject({ id: "s1-t1", reason: "error" })
    expect(item?.lastError).toContain("500")
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 1 })
  })

  it("drops a start change once the task is further along", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" }, review: { kind: "none" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })
    expect((await writebacks(s)).items).toHaveLength(1)

    await move(s, "t1", { status: "review" })

    expect((await writebacks(s)).items).toEqual([])
  })

  it("voids a change published after the task moved on (event not seen yet)", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })
    s.tasks.update("t1", { status: "review" })

    expect(await publish(s, { id: "s1-t1", transitionId: "11" })).toEqual({ result: "voided" })
    expect(s.fake.transitionsDone).toEqual([])
    expect((await writebacks(s)).items).toEqual([])
  })

  it("never goes back: an old event after done changes nothing", async () => {
    const s = await setup()
    const task = ourTask(s, "t1", { ...DONE })

    // The task is done by the time the (late) running event arrives.
    await s.host.emit("task.changed", eventOf(task, "running"))
    await s.host.emit("task.changed", eventOf(task, "running"))

    expect(s.fake.transitionsDone).toEqual([])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 3 })
    expect((await writebacks(s)).items).toEqual([expect.objectContaining({ kind: "draft", id: "t-t1" })])
  })

  it("a rework (back to running) changes nothing", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { status: "review" })
    await move(s, "t1", { status: "running" })

    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["21"])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 2 })
  })
})

describe("whose tasks", () => {
  it("ignores tasks another extension (or copy) made", async () => {
    const s = await setup()
    const other = s.tasks.add({
      id: "x1",
      status: "done",
      source: { label: "Jira", key: "WEB-1", url: ISSUE_URL },
      createdBy: { extension: "codeg.jira", instance: "dev:codeg.jira" },
    })

    await s.host.emit("task.changed", eventOf(other))
    await s.host.requestPanel("page", "bootstrap")
    await vi.waitFor(() => expect(s.host.calls("tasks/list").length).toBeGreaterThan(1))

    expect(s.host.calls("tasks/get").filter((call) => call.params.id === "x1")).toEqual([])
    expect(s.host.storage.has("task-x1")).toBe(false)
    expect((await writebacks(s)).items).toEqual([])
  })

  it("takes the site from the source when the task started before its record", async () => {
    const s = await setup()
    s.tasks.add({ id: "t2", title: "WEB-1 x", source: { label: "Jira", key: "WEB-1", url: ISSUE_URL } })

    await move(s, "t2", { status: "running" })

    expect(s.host.storage.get("task-t2")).toMatchObject({ siteId: CLOUD.id, key: "WEB-1", stage: 1 })
    expect(s.host.storage.get(`link-${CLOUD.id}-WEB-1`)).toEqual(["t2"])
    expect(s.fake.issues.get("WEB-1")?.status).toBe("3")
  })

  it("a task its folder starts at once keeps the choice not to move the issue", async () => {
    const s = await setup()
    s.host.mock("tasks/create", (params: CreateTaskParams) => {
      const task = s.tasks.add({
        id: "t9",
        folderId: params.folderId,
        title: params.title,
        source: params.source ?? null,
        status: "running",
      })
      // Started before `tasks/create` answers.
      void s.host.emit("task.changed", eventOf(task))
      return task
    })

    await s.host.requestPanel("page", "start", {
      siteId: CLOUD.id,
      key: "WEB-1",
      folderId: "f1",
      mode: "fix",
      transitionOnStart: false,
    })

    await vi.waitFor(() =>
      expect(s.host.storage.get("task-t9")).toMatchObject({ stage: 1, transitionOnStart: false })
    )
    expect(s.fake.transitionsDone).toEqual([])
  })

  it("skips a task whose source matches no site exactly", async () => {
    const s = await setup()
    s.tasks.add({ id: "t3", source: { label: "Jira", key: "WEB-1", url: "https://acme.atlassian.net.evil.test/browse/WEB-1" } })

    await move(s, "t3", { status: "running" })

    expect(s.host.storage.has("task-t3")).toBe(false)
    expect(s.fake.transitionsDone).toEqual([])
  })

  it("catches up on a missed event when the page opens", async () => {
    const s = await setup()
    ourTask(s, "t1", { ...DONE }, { stage: 1 })

    await s.host.requestPanel("page", "bootstrap")

    await vi.waitFor(async () => {
      expect((await writebacks(s)).items).toEqual([expect.objectContaining({ id: "t-t1" })])
      expect(s.host.navBadges.get("page")?.count).toBe(1)
    })
  })

  it("handles events for one task one at a time", async () => {
    const s = await setup()
    const task = ourTask(s, "t1", { ...DONE })

    await Promise.all([
      s.host.emit("task.changed", eventOf(task, "review")),
      s.host.emit("task.changed", eventOf(task, "done")),
      s.host.emit("task.changed", eventOf(task, "done")),
    ])

    const { items } = await writebacks(s)
    expect(items).toHaveLength(1)
    expect(s.fake.transitionsDone).toEqual([])
  })
})

describe("drafts", () => {
  it("PR, then review, then done: one draft", async () => {
    const s = await setup()
    ourTask(s)

    await move(s, "t1", { ...DONE, status: "review" })
    await move(s, "t1", { status: "done", resultSummary: "Changed later." })

    const { items } = await writebacks(s)
    expect(items).toHaveLength(1)
    const draft = items[0] as DraftWriteback
    expect(draft).toMatchObject({
      kind: "draft",
      id: "t-t1",
      key: "WEB-1",
      issueUrl: ISSUE_URL,
      pullRequestUrl: PR,
      remoteLink: { url: PR, title: "Codeg PR · WEB-1 Fix the login redirect" },
      transition: { statusId: "5", statusName: "Done" },
      deliverable: "changes",
      progress: { comment: "pending", remoteLink: false, transition: false },
    })
    expect(draft.comment).toBe(
      [
        "Fixed the redirect.",
        "",
        `- PR: ${PR}`,
        "- Branch: WEB-1-fix-the-login-redirect-a1b2c3",
        "- Changes: 2 files (+10 −3)",
        "- Agent: claude_code",
      ].join("\n")
    )
    // The review mapping was skipped (the task went straight to "PR delivered").
    expect(s.fake.transitionsDone).toEqual([])
  })

  it("leaves out the lines of what the task does not have", async () => {
    const s = await setup()
    ourTask(s)

    await move(s, "t1", { status: "done", resultSummary: "Done." })

    const draft = (await writebacks(s)).items[0] as DraftWriteback
    expect(draft.comment).toBe("Done.")
    expect(draft.remoteLink).toBeNull()
  })

  it("a report task gets no status change", async () => {
    const s = await setup()
    ourTask(s, "t1", { deliverable: "report" })

    await move(s, "t1", { status: "done", resultSummary: "The plan." })

    expect((await writebacks(s)).items[0]).toMatchObject({ deliverable: "report", transition: null })
  })

  it("\"ask every time\" at completion asks for the status when publishing", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, done: { kind: "ask" } } })
    ourTask(s)
    ourTask(s, "t2")
    await move(s, "t1", { status: "done", resultSummary: "Done." })
    await move(s, "t2", { status: "done", resultSummary: "Done too." })
    const { items } = await writebacks(s)
    expect(items).toHaveLength(2)
    for (const item of items) expect(item).toMatchObject({ transition: null, askTransition: true })

    const asked = await publish(s, { id: "t-t1" })
    expect(asked).toMatchObject({ result: "needsInput", reason: "choose" })
    expect(s.fake.transitionsDone).toEqual([])
    expect(await publish(s, { id: "t-t1", transitionId: "31" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["31"])

    // "No change", chosen: published without one.
    await s.host.requestPanel("page", "editWriteback", { id: "t-t2", transition: null })
    expect(await publish(s, { id: "t-t2" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["31"])
  })

  it("\"ask every time\": a retry after a lost answer does not ask again", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, done: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "done", resultSummary: "Done." })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "needsInput", reason: "choose" })
    // Jira makes the move, but its answer is lost once.
    let lose = true
    stubFetch((call) => {
      const answer = s.fake.route(call)
      if (lose && call.method === "POST" && call.url.pathname.endsWith("/transitions")) {
        lose = false
        return json({}, 504)
      }
      return answer
    })

    expect(await publish(s, { id: "t-t1", transitionId: "31" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["31"])
  })

  it("\"ask every time\" at start: a retry after a lost answer does not ask again", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })
    let lose = true
    stubFetch((call) => {
      const answer = s.fake.route(call)
      if (lose && call.method === "POST" && call.url.pathname.endsWith("/transitions")) {
        lose = false
        return json({}, 504)
      }
      return answer
    })

    expect(await publish(s, { id: "s1-t1", transitionId: "11" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "s1-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["11"])
  })

  it("a retry repeats the latest chosen transition, with its fields", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" }, done: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })

    // Chose "Start", it failed; chose "Review", it failed; a plain retry.
    s.fake.failures.set("POST transitions", 503)
    expect(await publish(s, { id: "s1-t1", transitionId: "11" })).toMatchObject({ result: "error" })
    s.fake.failures.set("POST transitions", 503)
    expect(await publish(s, { id: "s1-t1", transitionId: "21" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "s1-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["21"])

    // The done draft: the fields given with the choice are sent again.
    s.fake.transitions = [{ id: "31", name: "Finish", to: "5", fields: { resolution: true } }]
    await move(s, "t1", { status: "done", resultSummary: "Done." })
    s.fake.failures.set("POST transitions", 503)
    expect(
      await publish(s, { id: "t-t1", transitionId: "31", fields: { resolution: { name: "Fixed" } } })
    ).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.at(-1)).toEqual({ key: "WEB-1", id: "31", fields: { resolution: { name: "Fixed" } } })
  })

  it("a choice Jira refused (4xx) is not replayed: the user chooses again", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" }, done: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })

    s.fake.failures.set("POST transitions", 400)
    expect(
      await publish(s, { id: "s1-t1", transitionId: "11", fields: { resolution: { name: "Bad" } } })
    ).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "s1-t1" })).toMatchObject({ result: "needsInput", reason: "choose" })

    await move(s, "t1", { status: "done", resultSummary: "Done." })
    s.fake.failures.set("POST transitions", 400)
    expect(
      await publish(s, { id: "t-t1", transitionId: "31", fields: { resolution: { name: "Bad" } } })
    ).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "needsInput", reason: "choose" })
    expect(s.fake.transitionsDone).toEqual([])
  })

  it("keeps a saved choice when a check (429) or another step (403) fails", async () => {
    const s = await setup({ workflow: { ...WORKFLOW, start: { kind: "ask" }, done: { kind: "ask" } } })
    ourTask(s)
    await move(s, "t1", { status: "running" })

    s.fake.failures.set("POST transitions", 503)
    expect(await publish(s, { id: "s1-t1", transitionId: "11" })).toMatchObject({ result: "error" })
    s.fake.failures.set("GET transitions", 429)
    expect(await publish(s, { id: "s1-t1" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "s1-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.map((t) => t.id)).toEqual(["11"])

    // The draft: its PR link turned on after the choice; Jira refuses it.
    s.fake.transitions = [{ id: "31", name: "Finish", to: "5", fields: { resolution: true } }]
    await move(s, "t1", { ...DONE })
    await s.host.requestPanel("page", "editWriteback", { id: "t-t1", remoteLink: false })
    s.fake.failures.set("POST transitions", 503)
    expect(
      await publish(s, { id: "t-t1", transitionId: "31", fields: { resolution: { name: "Fixed" } } })
    ).toMatchObject({ result: "error" })
    await s.host.requestPanel("page", "editWriteback", { id: "t-t1", remoteLink: true })
    s.fake.failures.set("POST remotelink", 403)
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })
    expect(s.fake.transitionsDone.at(-1)).toEqual({ key: "WEB-1", id: "31", fields: { resolution: { name: "Fixed" } } })
  })

  it("none when the start dialog turned writeback off", async () => {
    const s = await setup()
    ourTask(s, "t1", {}, { writeback: false })

    await move(s, "t1", { ...DONE })

    expect((await writebacks(s)).items).toEqual([])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 3 })
  })

  it("publishes comment, link and status, each once", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })

    const outcome = await publish(s, { id: "t-t1" })

    expect(outcome).toMatchObject({
      result: "published",
      item: { progress: { comment: "done", remoteLink: true, transition: true } },
    })
    const [comment] = commentTexts(s)
    expect(commentTexts(s)).toHaveLength(1)
    expect(comment).toContain("Fixed the redirect.")
    expect(comment).toMatch(/Codeg · [a-z0-9]{10}$/)
    expect(s.fake.remoteLinks.get(PR)).toEqual({ key: "WEB-1", url: PR })
    expect(s.fake.issues.get("WEB-1")?.status).toBe("5")
    const lists = await writebacks(s)
    expect(lists.items).toEqual([])
    expect(lists.recent).toEqual([expect.objectContaining({ id: "t-t1", publishedAt: expect.any(Number) })])
    expect(s.host.navBadges.get("page")?.count).toBe(0)
    await expect(publish(s, { id: "t-t1" })).rejects.toMatchObject({ code: ErrorCode.NotFound })
  })

  it("a partial publish retries only what is left", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })
    s.fake.failures.set("POST transitions", 500)

    const failed = await publish(s, { id: "t-t1" })
    expect(failed).toMatchObject({
      result: "error",
      item: { progress: { comment: "done", remoteLink: true, transition: false } },
    })
    expect(s.host.navBadges.get("page")?.count).toBe(1)

    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })
    expect(commentTexts(s)).toHaveLength(1)
    expect(posted(s, "/remotelink")).toHaveLength(1)
    expect(s.fake.transitionsDone).toHaveLength(1)
  })

  it("does not move an issue that is there already", async () => {
    const s = await setup()
    s.fake.issues.get("WEB-1")!.status = "5"
    ourTask(s)
    await move(s, "t1", { ...DONE })

    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })
    expect(posted(s, "/transitions")).toEqual([])
  })

  it("a comment that landed although the answer was lost is not sent again", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })
    let lose = true
    const calls = stubFetch((call) => {
      if (lose && call.method === "POST" && call.url.pathname.endsWith("/comment")) {
        lose = false
        s.fake.route(call)
        return json({ errorMessages: ["bad gateway"] }, 502)
      }
      return undefined
    }, s.fake.route)

    expect(await publish(s, { id: "t-t1" })).toMatchObject({
      result: "error",
      item: { progress: { comment: "attempted" } },
    })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "published" })

    expect(commentTexts(s)).toHaveLength(1)
    expect(calls.filter((call) => call.method === "POST" && call.url.pathname.endsWith("/comment"))).toHaveLength(1)
  })

  it("asks before sending again when an earlier attempt's outcome is unknown", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })
    s.fake.failures.set("POST comment", 500)

    expect(await publish(s, { id: "t-t1" })).toMatchObject({ result: "error" })
    expect(await publish(s, { id: "t-t1" })).toMatchObject({
      result: "needsConfirm",
      item: { progress: { comment: "attempted" } },
    })
    expect(commentTexts(s)).toHaveLength(0)
    expect(await publish(s, { id: "t-t1", confirmDuplicate: true })).toMatchObject({ result: "published" })
    expect(commentTexts(s)).toHaveLength(1)
  })

  it("edits a draft until its comment was tried", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })

    const edited = (await s.host.requestPanel("page", "editWriteback", {
      id: "t-t1",
      comment: "Shorter.",
      remoteLink: false,
      transition: null,
    })) as { item: DraftWriteback }
    expect(edited.item).toMatchObject({ comment: "Shorter.", remoteLink: null, transition: null })

    s.fake.failures.set("POST comment", 500)
    await publish(s, { id: "t-t1" })
    await expect(
      s.host.requestPanel("page", "editWriteback", { id: "t-t1", comment: "Other." })
    ).rejects.toMatchObject({ code: ErrorCode.Conflict })
  })

  it("drops a draft: no longer counted, kept in the recent list", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })

    await s.host.requestPanel("page", "dropWriteback", { id: "t-t1" })

    const lists = await writebacks(s)
    expect(lists.items).toEqual([])
    expect(lists.recent).toEqual([expect.objectContaining({ id: "t-t1", droppedAt: expect.any(Number) })])
    expect(s.host.navBadges.get("page")?.count).toBe(0)
    expect(commentTexts(s)).toEqual([])
  })

  it("a deleted site's items cannot be published, only dropped", async () => {
    const s = await setup()
    ourTask(s)
    await move(s, "t1", { ...DONE })

    await s.host.requestPanel("page", "settings.deleteSite", { siteId: CLOUD.id })

    expect((await writebacks(s)).items).toEqual([expect.objectContaining({ id: "t-t1", siteDeleted: true, issueUrl: "" })])
    await expect(publish(s, { id: "t-t1" })).rejects.toMatchObject({ code: ErrorCode.Conflict })
    expect(commentTexts(s)).toEqual([])
    expect(s.host.secrets.has(`token-${CLOUD.id}`)).toBe(false)
    await s.host.requestPanel("page", "dropWriteback", { id: "t-t1" })
    expect((await writebacks(s)).items).toEqual([])
  })

  it("a deleted site's task only records its stage", async () => {
    const s = await setup()
    ourTask(s)
    await s.host.requestPanel("page", "settings.deleteSite", { siteId: CLOUD.id })

    await move(s, "t1", { ...DONE })

    expect((await writebacks(s)).items).toEqual([])
    expect(s.host.storage.get("task-t1")).toMatchObject({ stage: 3 })
  })
})
