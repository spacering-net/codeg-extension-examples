// codeg.jira: Jira in Codeg, executed through Codeg's board tasks.
//
// - The Jira page (`page`, an iframe panel) lists and shows issues and
//   turns one into a board task (`tasks/create` with `source`, `branchHint`,
//   `deliverable`); its requests are served by `page.ts`.
// - `task.changed` and reconciliation keep Jira in step with those tasks
//   (`sync.ts`); what needs confirming waits in the writeback queue
//   (`writeback.ts`), whose size is the sidebar badge.
// - The current-issue panel (declarative) shows the issue of this
//   conversation's task or of the branch (`panel.ts`).
// - Model tools read and change issues (`tools.ts`).
// - `prompt.before` adds the issues a prompt mentions, as hidden, wrapped
//   context.
//
// Nothing in `activate` awaits Codeg: host calls made there wait for the
// handshake, so the first work only starts here.

import {
  defineExtension,
  type Codeg,
  type PromptAppend,
  type PromptBeforeOutput,
} from "@spacering-net/codeg-extension"

import { envelope } from "./envelope.js"
import { unref, type JiraIssue, type Site } from "./jira/client.js"
import { messagesFor, type Messages } from "./messages.js"
import { registerPage } from "./page.js"
import { currentIssueSpec, registerCurrentIssuePanel } from "./panel.js"
import { CURRENT_ISSUE_PANEL, PAGE_PANEL, type ProjectConfig } from "./protocol.js"
import {
  Clients,
  PROJECT_KEY,
  findIssueKeys,
  keyPrefix,
  normalizeBaseUrl,
  siteName,
  sitesForPrefix,
} from "./site.js"
import {
  LEGACY_IMPORTED,
  NO_WORKFLOW,
  SerialQueue,
  Store,
  randomId,
  type Deps,
} from "./store.js"
import { makeReconciler, onTaskChanged } from "./sync.js"
import { registerTools } from "./tools.js"
import { pendingCount } from "./writeback.js"

/** How long an issue read for `prompt.before` stays fresh. */
const ISSUE_CACHE_MS = 10 * 60_000
/** How long `prompt.before` waits for Jira (the hook's limit is 3 s). */
const HOOK_BUDGET_MS = 2_000
/** At most this many issues are looked up per prompt. */
const MAX_KEYS_PER_PROMPT = 5
/** Hidden context stays under Codeg's 32 KB per extension. */
const MAX_CONTEXT_BYTES = 30_000
/** A description is cut to this many characters in the hidden context. */
const MAX_DESCRIPTION_CHARS = 8_000

/** Stoppers of every activation in this process. */
const stoppers = new Set<() => void>()

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Resolves with the promise's value, or `undefined` after `ms` or on failure. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), ms)
    unref(timer)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(undefined)
      }
    )
  })
}

/** Joins sections, keeping the whole under `maxBytes` of UTF-8. */
function joinWithin(header: string, sections: string[], maxBytes: number): string {
  let text = header
  for (const section of sections) {
    const next = `${text}\n${section}`
    if (Buffer.byteLength(next, "utf8") > maxBytes) break
    text = next
  }
  return text
}

/**
 * 0.1.x kept one Cloud site in the settings form. When no site exists yet
 * and those settings are complete, they become the first site (token into
 * the secrets) with a project for their project key. Once only.
 */
export async function importLegacySettings(
  deps: Deps,
  values: Readonly<Record<string, unknown>>
): Promise<void> {
  const { store } = deps
  if ((await store.get<boolean>(LEGACY_IMPORTED)) === true) return
  if ((await store.sites()).length > 0) {
    await store.set(LEGACY_IMPORTED, true)
    return
  }
  const text = (key: string) => {
    const value = values[key]
    return typeof value === "string" ? value.trim() : ""
  }
  const baseUrl = normalizeBaseUrl(text("siteUrl"))
  const email = text("email")
  const token = text("apiToken")
  const projectKey = text("projectKey").toUpperCase()
  if (baseUrl === undefined || email === "" || token === "" || !PROJECT_KEY.test(projectKey)) {
    return
  }
  const site: Site = { id: randomId(8), kind: "cloud", baseUrl, email, label: new URL(baseUrl).host }
  await store.setToken(site.id, token)
  await store.saveSites([site])
  const project: ProjectConfig = {
    siteId: site.id,
    projectKey,
    folderIds: [],
    mode: "fix",
    agent: null,
    workflow: NO_WORKFLOW,
    branchMode: "words",
  }
  await store.saveProjects([project])
  await store.set(LEGACY_IMPORTED, true)
  deps.codeg.log.info(`imported the 0.1.x settings as the site ${site.id} (${site.baseUrl})`)
}

function activateJira(codeg: Codeg): void {
  let m: Messages = messagesFor(codeg.locale)
  const messages = () => m
  const store = new Store(codeg, messages)
  const clients = new Clients(store, messages)
  const queue = new SerialQueue()
  const deps: Deps = {
    codeg,
    store,
    clients,
    queue,
    messages,
    refreshBadge: async () => {
      try {
        codeg.nav.setBadge(PAGE_PANEL, await pendingCount(deps))
      } catch (error) {
        codeg.log.warn("could not count the writebacks", { error: describe(error) })
      }
    },
    imported: Promise.resolve(),
  }
  const reconcile = makeReconciler(deps)

  // Codeg's interface language changed: later answers use the new one, and
  // the panel's labels are replaced.
  codeg.onDidChangeLocale((locale) => {
    m = messagesFor(locale)
    codeg.panels.post(CURRENT_ISSUE_PANEL, { spec: currentIssueSpec(m) })
  })

  // ---- prompt.before --------------------------------------------------------

  const issueCache = new Map<string, { issue: JiraIssue | null; at: number }>()
  const issueLoads = new Map<string, Promise<JiraIssue | null>>()

  /** An issue, from the cache when fresh; `null` when it cannot be read. */
  const loadIssue = (site: Site, key: string): Promise<JiraIssue | null> => {
    const id = `${site.id}|${key}`
    const cached = issueCache.get(id)
    if (cached !== undefined && Date.now() - cached.at < ISSUE_CACHE_MS) {
      return Promise.resolve(cached.issue)
    }
    const pending = issueLoads.get(id)
    if (pending !== undefined) return pending
    const load = clients
      .client(site.id)
      .then((client) => client.getIssue(key))
      .then(
        (issue) => {
          issueCache.set(id, { issue, at: Date.now() })
          return issue
        },
        (error: unknown) => {
          codeg.log.debug(`could not read ${key}`, { error: describe(error) })
          return null
        }
      )
      .finally(() => issueLoads.delete(id))
    issueLoads.set(id, load)
    return load
  }

  codeg.hooks.on("prompt.before", async (input) => {
    // A task's prompt already carries its issue; so do this extension's own.
    if (input.origin.kind === "task") return undefined
    if (input.origin.kind === "extension" && input.origin.instance === codeg.extension.instance) {
      return undefined
    }
    await deps.imported
    const sites = await store.sites()
    const projects = await store.projects()
    if (sites.length === 0 || projects.length === 0) return undefined
    const prefixes = new Set(projects.map((project) => project.projectKey))
    // A prefix on more than one site is skipped: which one is not guessed.
    const found: { site: Site; key: string }[] = []
    for (const key of findIssueKeys(input.text, prefixes)) {
      const candidates = sitesForPrefix(sites, projects, keyPrefix(key))
      if (candidates.length === 1) found.push({ site: candidates[0]!, key })
      if (found.length === MAX_KEYS_PER_PROMPT) break
    }
    if (found.length === 0) return undefined
    // Jira is slow at times: what is not here within the budget is skipped
    // (the load goes on and is cached for the next prompt).
    const loaded = await within(
      Promise.all(found.map(({ site, key }) => loadIssue(site, key).then((issue) => ({ site, issue })))),
      HOOK_BUDGET_MS
    )
    const issues = (loaded ?? []).filter(
      (entry): entry is { site: Site; issue: JiraIssue } => entry.issue !== null
    )
    if (issues.length === 0) return undefined
    const sections = issues.map(({ site, issue }) => {
      const description = issue.descriptionMarkdown
      return `Jira issue ${issue.key}: ${issue.url}${envelope({
        subject: `Jira issue ${issue.key}`,
        source: `Jira (${siteName(site)})`,
        fields: [
          ["Title", issue.summary],
          ["Status", issue.status.name],
          ["Assignee", issue.assignee?.displayName ?? "unassigned"],
        ],
        body:
          description.length > MAX_DESCRIPTION_CHARS
            ? `${description.slice(0, MAX_DESCRIPTION_CHARS)}…`
            : description,
      })}`
    })
    const append: PromptAppend[] = [
      { text: m.attached(issues.map(({ issue }) => issue.key)), visible: true },
      {
        text: joinWithin("Jira issues mentioned in this prompt:", sections, MAX_CONTEXT_BYTES),
        visible: false,
      },
    ]
    const output: PromptBeforeOutput = { append }
    return output
  })

  // ---- task.changed ------------------------------------------------------------

  codeg.events.on("task.changed", (event) => onTaskChanged(deps, event))

  // ---- panels and tools ------------------------------------------------------

  registerPage(deps, reconcile)
  registerCurrentIssuePanel(deps)
  registerTools(deps)

  // The panel has no spec in the package: this one, in Codeg's language, is
  // the first it draws, so its first load (a watch on /codeg/context) is not
  // dropped by a spec replaced while it runs.
  codeg.panels.post(CURRENT_ISSUE_PANEL, { spec: currentIssueSpec(m) })

  // Started, not awaited (see the top of the file): import the 0.1.x
  // settings, catch up on the tasks, set the badge.
  let stopped = false
  stoppers.add(() => {
    stopped = true
  })
  // Requests wait for the import (`deps.imported`): a first read must not
  // find no sites while the 0.1.x site is being imported.
  deps.imported = queue
    .run(() => importLegacySettings(deps, codeg.settings.initial))
    .catch((error: unknown) => {
      codeg.log.warn("could not import the 0.1.x settings", { error: describe(error) })
    })
  void deps.imported.then(() => (stopped ? undefined : reconcile()))
}

export default defineExtension({
  activate(codeg) {
    activateJira(codeg)
  },
  deactivate() {
    for (const stop of stoppers) stop()
    stoppers.clear()
  },
})
