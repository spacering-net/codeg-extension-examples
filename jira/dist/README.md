# Jira (`codeg.jira`)

Jira Cloud and Jira Data Center / Server in Codeg, executed through Codeg's
board tasks.

What it demonstrates:

- **A full-page iframe panel with a count badge** ("Jira Workbench", `page`,
  `ui/page.html`):
  issue lists and details, "start work" turns an issue into a board task
  (`tasks/create` with `source`, `branchHint`, `deliverable`). The badge is
  the number of writebacks waiting (`codeg.nav.setBadge("page", n)`).
- **Page header actions** (API 1.3, the page panel's `actions`): refresh, the
  writeback queue and settings sit in Codeg's top-right corner; the page
  hears their clicks with `onAction` and sets the queue's count as a badge
  and refresh's spinner with `ui/setPageAction`.
- **Task events** (`task.changed`) plus reconciliation keep the issue's status
  in step with the task (start → review → done, per space mapping, checked
  before every write); what cannot be done by itself, and every completion
  comment, waits in the writeback queue for the user to publish or drop.
- **A declarative panel** "Jira" beside the chat (its spec is posted by the
  process in Codeg's language, `src/panel.ts`):
  the issue of this conversation's task, or of the branch, loaded again on
  every switch of folder or conversation (a `watch` on Codeg's
  `/codeg/context`); "Start work" and "Open on the Jira page" open the page
  with `codeg.launchPanel`.
- **Model tools**: `get-issue`, `search-issues`, `list-comments`,
  `add-comment`, `list-transitions`, `transition-issue`, `assign-issue`,
  `edit-labels`, `list-fields`. Everything Jira users wrote reaches the agent
  inside an untrusted-data envelope.
- **`prompt.before`**: issue keys in a prompt get their issue as hidden,
  wrapped context.

## Sources

| File                                      | What                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/index.ts`                            | activation: badge, hook, event                                                           |
| `src/protocol.ts`                         | the page's requests and their types (shared with the frame)                              |
| `src/page.ts`                             | the page's request handlers                                                              |
| `src/panel.ts`                            | the current-issue panel's spec (posted by the process; the package has none) and requests |
| `src/tools.ts`                            | the model tools                                                                          |
| `src/sync.ts`, `src/writeback.ts`         | task → Jira status sync; the writeback queue and publishing                              |
| `src/store.ts`, `src/site.ts`             | storage, the serial write queue, sites and which site a key is on                        |
| `src/jira/*`                              | the Jira clients (Cloud REST v3 + ADF, Data Center REST v2 + wiki markup), agile, media  |
| `src/envelope.ts`                         | the untrusted-data envelope (a port of Codeg's Forge envelope)                           |
| `src/branch.ts`, `src/prompts.ts`         | branch hints (words / key / pinyin), the task prompt                                     |
| `src/ui/page.html`, `page.tsx`, `page.css` | the page's frame: template, entry (connects, renders), Tailwind CSS v4 entry; built into one `ui/page.html` |
| `src/ui/app.tsx`                          | the page: toolbar (site and space, views and Jira filters, list or board, search, quick filters, status and type, JQL, sort), header actions, launch actions |
| `src/ui/issue-list.tsx`, `board.tsx`      | the list (rows, cursor pager) and the board (columns from the Jira board, drag to transition) |
| `src/ui/issue-detail.tsx`                 | the issue drawer: fields (status, assignee, priority, labels), description and attachments, comments, links |
| `src/ui/start-dialog.tsx`                 | "start work": mode, note, folder, branch name, status and writeback switches (agent and model are the folder's task settings; the base branch is what the folder has checked out) |
| `src/ui/transition-dialog.tsx`            | choosing a transition and filling in its required fields                                 |
| `src/ui/writebacks.tsx`                   | the writeback queue: edit, publish or drop drafts and status changes                     |
| `src/ui/settings.tsx`                     | settings: sites and tokens, spaces, workflow, branch names, writeback, prompts            |
| `src/ui/host.ts`, `common.tsx`, `strings.ts` | the page's host interface (requests, window methods, toasts), shared pieces, English and Chinese texts |
| `test/*.test.ts`                          | against `@spacering-net/codeg-extension/testing`, Jira and board tasks faked             |
| `test/page.test.tsx`                      | the page in jsdom against a fake host                                                    |

Notes:

- API tokens / personal access tokens live in the extension's secrets
  (`token-<siteId>`); they never go to the page, into storage or into logs.
- A site's address cannot change once saved; tool calls and the panel never
  guess a site when an issue key could be on more than one.
- `prompt.before` waits at most 2 s for Jira (the hook's limit is 3 s); what
  is not there by then is skipped, and cached for the next prompt.
- Sites, spaces (Jira Cloud's name for projects; Data Center still calls
  them projects) and everything else are configured on the page (its
  settings); the extension has no settings form of its own. A configured
  space the site no longer has is named as such, with a way to take it off
  the list. The page opens in the layout picked last (list or board).
- Node's own `fetch` goes through Codeg's proxy only when the process has
  `NODE_USE_ENV_PROXY=1` (Node 24, and 22.21 on), which Codeg sets for extension
  processes when the proxy is an HTTP(S) one.
- The page is React with the SDK's UI kit (`/ui`, `/ui/markdown`,
  `/ui/theme.css`; the font comes from Codeg), in Codeg's language
  (English or Chinese, following the frame's `locale`). It opens links, tasks and
  conversations through Codeg (`ui/openUrl`, `ui/open`), and acts on the
  current-issue panel's `launch` data (start, or a transition's form) once
  per launch.

`pnpm run build jira` assembles the installable package in `jira/dist/`.
