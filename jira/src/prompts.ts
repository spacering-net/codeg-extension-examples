// The prompt of a task made from an issue: the mode's instruction, the
// user's standing additions (settings) and note (start dialog) — both the
// user's own words, not wrapped — then the issue's content, wrapped as
// external data (`envelope.ts`).

import { envelope } from "./envelope.js"
import type { TaskDeliverable } from "@spacering-net/codeg-extension"
import type { JiraIssue, Site } from "./jira/client.js"
import type { GlobalConfig, HandlingMode } from "./protocol.js"

/** What each mode delivers: only "fix" changes code. */
export const MODE_DELIVERABLE: Record<HandlingMode, TaskDeliverable> = {
  fix: "changes",
  plan: "report",
  analyze: "report",
}

const INSTRUCTIONS: Record<HandlingMode, (key: string) => string> = {
  fix: (key) =>
    `Work on the Jira issue ${key} (its content is below). First check whether the report holds. ` +
    "If it does, fix it in this worktree, with tests where they make sense. If it does not " +
    "(you cannot reproduce it, it works as designed, it is already fixed …), stop early without " +
    "changing any code and report your conclusion. When you are done, summarize what you " +
    "changed, or why you changed nothing.",
  plan: (key) =>
    `Plan the work on the Jira issue ${key} (its content is below). First check whether the report ` +
    "holds. If it does, write an implementation plan — what to change and where, the risks, the " +
    "tests — and stop: do not change any code. If it does not, stop early and report your " +
    "conclusion.",
  analyze: (key) =>
    `Analyze the Jira issue ${key} (its content is below): the root cause, the impact and a ` +
    "suggested fix. Do not change any code; your report is the result.",
}

/** At most this many characters of each comment go into the prompt. */
const COMMENT_CHARS = 600

function host(site: Site): string {
  try {
    return new URL(site.baseUrl).host
  } catch {
    return site.baseUrl
  }
}

/** The issue's content as one envelope block. */
export function issueEnvelope(site: Site, issue: JiraIssue): string {
  const parts = [issue.descriptionMarkdown.trim() || "(no description)"]
  if (issue.acceptanceMarkdown !== "") {
    parts.push(`Acceptance criteria:\n${issue.acceptanceMarkdown}`)
  }
  if (issue.comments.length > 0) {
    const comments = issue.comments.map((comment) => {
      const body = comment.bodyMarkdown.trim()
      const cut = body.length > COMMENT_CHARS ? `${body.slice(0, COMMENT_CHARS)}…` : body
      return `— ${comment.author?.displayName ?? "unknown"}, ${comment.created}:\n${cut}`
    })
    parts.push(`Recent comments (oldest first):\n${comments.join("\n\n")}`)
  }
  return envelope({
    subject: `Jira issue ${issue.key}`,
    source: `Jira (${host(site)})`,
    fields: [
      ["Title", issue.summary],
      ["Type", issue.type?.name ?? ""],
      ["Priority", issue.priority?.name ?? ""],
      ["Status", issue.status.name],
      ["Labels", issue.labels.join(", ")],
      ["Reporter", issue.reporter?.displayName ?? ""],
    ],
    body: `Description:\n${parts.join("\n\n")}`,
  })
}

export interface TaskPromptInput {
  site: Site
  issue: JiraIssue
  mode: HandlingMode
  global: GlobalConfig
  /** The user's note from the start dialog. */
  note?: string
}

export function taskPrompt(input: TaskPromptInput): string {
  const { issue, mode, global } = input
  const blocks = [INSTRUCTIONS[mode](issue.key), `Issue: ${issue.url}`]
  for (const extra of [global.promptExtra.all, global.promptExtra[mode]]) {
    if (extra.trim() !== "") blocks.push(extra.trim())
  }
  if (input.note !== undefined && input.note.trim() !== "") {
    blocks.push(`Note from the user:\n${input.note.trim()}`)
  }
  if (MODE_DELIVERABLE[mode] === "changes") {
    blocks.push(`Start every commit message with ${issue.key} (Jira links commits by it).`)
  }
  return `${blocks.join("\n\n")}\n${issueEnvelope(input.site, issue)}`
}
