// Model tools (`contributes.tools`). Every tool takes an optional `site`
// (a site id or address); without it the site is resolved by `site.ts`
// and never guessed.
//
// Results are text: structural facts (keys, ids, counts, URLs) as plain
// lines, and everything Jira users wrote (titles, descriptions, comments,
// labels, names, field names and values) inside one envelope block
// (`envelope.ts`). Writes go through the serial queue.

import { CodegError, ErrorCode } from "@spacering-net/codeg-extension"

import { envelope } from "./envelope.js"
import { JiraError, type JiraClient, type Site } from "./jira/client.js"
import { messagesFor } from "./messages.js"
import {
  asInput,
  checkLabels,
  optObject,
  optString,
  optStringArray,
  reqId,
  reqKey,
  reqString,
  type Input,
} from "./params.js"
import { PROJECT_KEY, resolveSite, toCodegError } from "./site.js"
import type { Deps } from "./store.js"
import { MAX_COMMENT_CHARS } from "./writeback.js"

/** Tool errors are read by agents: English. */
const en = messagesFor("en")

function host(site: Site): string {
  try {
    return new URL(site.baseUrl).host
  } catch {
    return site.baseUrl
  }
}

function wrap(
  site: Site,
  subject: string,
  body: string,
  fields: ReadonlyArray<readonly [string, string]> = []
): string {
  return envelope({ subject, source: `Jira (${host(site)})`, fields, body, cap: 24_000 })
}

function cut(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

/**
 * A failure as the agent reads it. What Jira said (a workflow validator's
 * text, say) is Jira users' text: in the envelope; the status and the
 * field ids stay outside.
 */
export function toolError(error: unknown, site: Site): CodegError {
  if (!(error instanceof JiraError) || error.detail === "") return toCodegError(error, site, en)
  const fields = error.fields.length === 0 ? "" : ` (fields: ${error.fields.join(", ")})`
  const plain = toCodegError(new JiraError(error.status, `Jira answered ${error.status}${fields}`), site, en)
  // A refused token: the message says what to do.
  if (error.status === 401 || error.status === 403) return plain
  return new CodegError(
    plain.code,
    `${plain.message}${wrap(site, "Jira's error message", error.detail)}`,
    plain.data
  )
}

type Handler = (
  input: Input,
  target: { site: Site; client: JiraClient },
  signal: AbortSignal
) => Promise<string>

export function registerTools(deps: Deps): void {
  const { codeg, store, clients, queue } = deps

  const tool = (id: string, keyOf: (input: Input) => string | undefined, handler: Handler) => {
    codeg.tools.handle(id, async (raw, { signal }) => {
      await deps.imported
      const input = asInput(raw)
      const site = resolveSite(
        await store.sites(),
        await store.projects(),
        optString(input, "site"),
        keyOf(input)
      )
      try {
        const client = await clients.client(site.id)
        return await handler(input, { site, client }, signal)
      } catch (error) {
        throw toolError(error, site)
      }
    })
  }
  const byKey = (input: Input) => reqKey(input)

  tool("get-issue", byKey, async (input, { site, client }, signal) => {
    const issue = await client.getIssue(reqKey(input), signal)
    const body = [`Description:\n${issue.descriptionMarkdown || "(none)"}`]
    if (issue.acceptanceMarkdown !== "") {
      body.push(`Acceptance criteria:\n${issue.acceptanceMarkdown}`)
    }
    const recent = issue.comments.slice(-5)
    if (recent.length > 0) {
      body.push(
        `Recent comments (oldest first):\n${recent
          .map(
            (c) =>
              `Comment ${c.id} by ${c.author?.displayName ?? "unknown"}, ${c.created}:\n${cut(c.bodyMarkdown, 1_500)}`
          )
          .join("\n\n")}`
      )
    }
    return [
      `Jira issue ${issue.key} on site ${site.id} (${site.baseUrl})`,
      `URL: ${issue.url}`,
      `Status id: ${issue.status.id} (category: ${issue.status.category || "unknown"})`,
      `Comments: ${issue.commentCount} · Attachments: ${issue.attachments.length}`,
      issue.parent === null ? "Parent: none" : `Parent: ${issue.parent.key}`,
      `Subtasks: ${issue.subtasks.map((s) => s.key).join(", ") || "none"}`,
      wrap(site, `Jira issue ${issue.key}`, body.join("\n\n"), [
        ["Title", issue.summary],
        ["Type", issue.type?.name ?? ""],
        ["Priority", issue.priority?.name ?? ""],
        ["Status", issue.status.name],
        ["Assignee", issue.assignee?.displayName ?? "unassigned"],
        ["Reporter", issue.reporter?.displayName ?? ""],
        ["Labels", issue.labels.join(", ")],
      ]),
    ].join("\n")
  })

  tool("search-issues", () => undefined, async (input, { site, client }, signal) => {
    const jql = reqString(input, "jql")
    const requested = input.maxResults
    const maxResults =
      typeof requested === "number" && Number.isInteger(requested)
        ? Math.min(50, Math.max(1, requested))
        : 20
    const page = await client.search(
      { jql, maxResults, cursor: optString(input, "cursor") ?? null },
      signal
    )
    const lines = page.issues.map(
      (issue) =>
        `${issue.key} | ${issue.status.name} | ${issue.assignee?.displayName ?? "unassigned"} | ${issue.summary}`
    )
    return [
      `${page.issues.length} issue(s) on site ${site.id}${page.total === null ? "" : ` (total ${page.total})`}.`,
      page.nextCursor === null ? "Last page." : `Next page: call again with cursor "${page.nextCursor}".`,
      ...page.issues.map(
        (issue) => `- ${issue.key}: status id ${issue.status.id} (${issue.status.category || "unknown"}) ${issue.url}`
      ),
      wrap(site, "Jira search results", lines.join("\n") || "(no issues)"),
    ].join("\n")
  })

  tool("list-comments", byKey, async (input, { site, client }, signal) => {
    const key = reqKey(input)
    const requested = input.maxResults
    const maxResults =
      typeof requested === "number" && Number.isInteger(requested)
        ? Math.min(50, Math.max(1, requested))
        : 20
    const { comments, total } = await client.comments(
      key,
      { startAt: 0, maxResults, newestFirst: true },
      signal
    )
    return [
      `${comments.length} of ${total} comment(s) of ${key}, newest first.`,
      wrap(
        site,
        `Comments of ${key}`,
        comments
          .map(
            (c) =>
              `Comment ${c.id} by ${c.author?.displayName ?? "unknown"}, ${c.created}:\n${cut(c.bodyMarkdown, 3_000)}`
          )
          .join("\n\n") || "(no comments)"
      ),
    ].join("\n")
  })

  tool("add-comment", byKey, async (input, { client }, signal) => {
    const key = reqKey(input)
    const body = reqString(input, "body")
    if (body.length > MAX_COMMENT_CHARS) {
      throw new CodegError(ErrorCode.InvalidParams, `\`body\` is longer than ${MAX_COMMENT_CHARS} characters`)
    }
    const comment = await queue.run(() => client.addComment(key, body, signal))
    return `Added comment ${comment.id} to ${key} (${client.browseUrl(key)}).`
  })

  tool("list-transitions", byKey, async (input, { site, client }, signal) => {
    const key = reqKey(input)
    const [status, transitions] = await Promise.all([
      client.issueStatus(key, signal),
      client.transitions(key, signal),
    ])
    const structure = transitions.map((t) => {
      const required = t.fields.filter((f) => f.required).map((f) => f.id)
      return `- transition ${t.id} → status id ${t.to.id} (${t.to.category || "unknown"}); required fields: ${required.join(", ") || "none"}`
    })
    const names = transitions.map((t) => {
      const fields = t.fields.map((f) => {
        const allowed =
          f.allowedValues === null
            ? ""
            : ` (allowed: ${f.allowedValues.map((v) => `${v.id}=${v.name}`).join(", ")})`
        return `  field ${f.id}: ${f.name}, ${f.schemaType}${f.required ? ", required" : ""}${allowed}`
      })
      return [`Transition ${t.id}: ${t.name} → ${t.to.name}`, ...fields].join("\n")
    })
    return [
      `Transitions of ${key} (current status id ${status.id}):`,
      ...(structure.length === 0 ? ["- none"] : structure),
      wrap(site, `Transitions of ${key}`, names.join("\n") || "(none)", [
        ["Current status", status.name],
      ]),
    ].join("\n")
  })

  tool("transition-issue", byKey, async (input, { client }, signal) => {
    const key = reqKey(input)
    const transitionId = reqId(input, "transitionId")
    const fields = optObject(input, "fields") ?? {}
    const transitions = await client.transitions(key, signal)
    const transition = transitions.find((t) => t.id === transitionId)
    if (transition === undefined) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        `${key} has no transition ${transitionId} from its current status; available: ${
          transitions.map((t) => t.id).join(", ") || "none"
        } (see list-transitions)`
      )
    }
    const missing = transition.fields.filter((f) => f.required && !(f.id in fields))
    if (missing.length > 0) {
      throw new CodegError(
        ErrorCode.InvalidParams,
        `transition ${transitionId} of ${key} needs these fields: ${missing
          .map((f) => f.id)
          .join(", ")}; pass them in \`fields\` (see list-transitions for allowed values)`
      )
    }
    await queue.run(() => client.transition(key, transitionId, fields, undefined, signal))
    return `${key}: transition ${transitionId} done; status id is now ${transition.to.id}.`
  })

  tool("assign-issue", byKey, async (input, { client }, signal) => {
    const key = reqKey(input)
    const raw = input.assignee
    let assignee: string | null
    if (raw === null) assignee = null
    else if (typeof raw === "string" && raw.trim() !== "") {
      assignee = raw === "me" ? (await client.myself(signal)).id : raw
    } else {
      throw new CodegError(ErrorCode.InvalidParams, "`assignee` must be a user id, \"me\" or null")
    }
    await queue.run(() => client.assign(key, assignee, signal))
    return assignee === null ? `${key} is unassigned now.` : `${key} is assigned to user id ${assignee}.`
  })

  tool("edit-labels", byKey, async (input, { site, client }, signal) => {
    const key = reqKey(input)
    const add = checkLabels(optStringArray(input, "add") ?? [])
    const remove = checkLabels(optStringArray(input, "remove") ?? [])
    if (add.length === 0 && remove.length === 0) {
      throw new CodegError(ErrorCode.InvalidParams, "give `add` or `remove`")
    }
    const labels = await queue.run(() => client.editLabels(key, add, remove, signal))
    return [
      `${key}: labels updated (${labels.length} now).`,
      wrap(site, `Labels of ${key}`, labels.join(", ") || "(none)"),
    ].join("\n")
  })

  tool(
    "list-fields",
    (input) => `${(optString(input, "projectKey") ?? "").toUpperCase()}-1`,
    async (input, { site, client }, signal) => {
      const projectKey = reqString(input, "projectKey").toUpperCase()
      if (!PROJECT_KEY.test(projectKey)) {
        throw new CodegError(ErrorCode.InvalidParams, "`projectKey` must be a Jira project key like PROJ")
      }
      const issueType = optString(input, "issueType")
      const types = await client.issueTypes(projectKey, signal)
      if (issueType === undefined || issueType === "") {
        return [
          `Issue types of ${projectKey}: ${types.map((t) => t.id).join(", ") || "none"}. Call again with \`issueType\` for its fields.`,
          wrap(site, `Issue types of ${projectKey}`, types.map((t) => `${t.id}: ${t.name}`).join("\n")),
        ].join("\n")
      }
      const type = types.find((t) => t.id === issueType || t.name.toLowerCase() === issueType.toLowerCase())
      if (type === undefined) {
        throw new CodegError(
          ErrorCode.InvalidParams,
          `${projectKey} has no issue type "${issueType}"; ids: ${types.map((t) => t.id).join(", ")}`
        )
      }
      const fields = await client.createFields(projectKey, type.id, signal)
      return [
        `Fields of issue type ${type.id} in ${projectKey}:`,
        ...fields.map(
          (f) => `- ${f.id}: ${f.schemaType}${f.itemsType === null ? "" : ` of ${f.itemsType}`}${f.required ? ", required" : ""}`
        ),
        wrap(
          site,
          `Fields of ${projectKey}`,
          fields
            .map((f) => {
              const allowed =
                f.allowedValues === null
                  ? ""
                  : ` (allowed: ${f.allowedValues.slice(0, 50).map((v) => `${v.id}=${v.name}`).join(", ")})`
              return `${f.id}: ${f.name}${allowed}`
            })
            .join("\n")
        ),
      ].join("\n")
    }
  )
}
