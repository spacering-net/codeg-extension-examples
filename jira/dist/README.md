# Jira (`codeg.jira`)

Jira Cloud and Jira Data Center / Server in Codeg, executed through Codeg's
board tasks.

What it demonstrates:

- **A full-page iframe panel with a count badge** (`page`, `ui/page.html`):
  issue lists and details, "start work" turns an issue into a board task
  (`tasks/create` with `source`, `branchHint`, `deliverable`). The badge is
  the number of writebacks waiting (`codeg.nav.setBadge("page", n)`).
- **Task events** (`task.changed`) plus reconciliation keep the issue's status
  in step with the task (start → review → done, per project mapping, checked
  before every write); what cannot be done by itself, and every completion
  comment, waits in the writeback queue for the user to publish or drop.
- **A declarative panel** (`panels/current-issue.json`): the issue of this
  conversation's task, or of the branch; "Start work" and "Open on the Jira
  page" open the page with `codeg.launchPanel`.
- **Model tools**: `get-issue`, `search-issues`, `list-comments`,
  `add-comment`, `list-transitions`, `transition-issue`, `assign-issue`,
  `edit-labels`, `list-fields`. Everything Jira users wrote reaches the agent
  inside an untrusted-data envelope.
- **`prompt.before`**: issue keys in a prompt get their issue as hidden,
  wrapped context.

## Sources

| File                                      | What                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/index.ts`                            | activation: badge, hook, event, the 0.1.x settings import                                |
| `src/protocol.ts`                         | the page's requests and their types (shared with the frame)                              |
| `src/page.ts`                             | the page's request handlers                                                              |
| `src/panel.ts`                            | the current-issue panel's spec and requests; `panels/current-issue.json` is its English version (a test keeps them equal) |
| `src/tools.ts`                            | the model tools                                                                          |
| `src/sync.ts`, `src/writeback.ts`         | task → Jira status sync; the writeback queue and publishing                              |
| `src/store.ts`, `src/site.ts`             | storage, the serial write queue, sites and which site a key is on                        |
| `src/jira/*`                              | the Jira clients (Cloud REST v3 + ADF, Data Center REST v2 + wiki markup), agile, media  |
| `src/envelope.ts`                         | the untrusted-data envelope (a port of Codeg's Forge envelope)                           |
| `src/branch.ts`, `src/prompts.ts`         | branch hints (words / key / pinyin), the task prompt                                     |
| `src/ui/page.html`, `page.tsx`, `page.css` | the page's frame: template, entry (connects, renders), Tailwind CSS v4 entry; built into one `ui/page.html` |
| `src/ui/app.tsx`                          | the page: toolbar (site and project, views and Jira filters, writebacks, list or board, search, quick filters, status and type, JQL, sort), launch actions |
| `src/ui/issue-list.tsx`, `board.tsx`      | the list (rows, cursor pager) and the board (columns from the Jira board, drag to transition) |
| `src/ui/issue-detail.tsx`                 | the issue drawer: fields (status, assignee, priority, labels), description and attachments, comments, links |
| `src/ui/start-dialog.tsx`                 | "start work": mode, note, folder, base branch, agent and model, branch name, status and writeback switches |
| `src/ui/transition-dialog.tsx`            | choosing a transition and filling in its required fields                                 |
| `src/ui/writebacks.tsx`                   | the writeback queue: edit, publish or drop drafts and status changes                     |
| `src/ui/settings.tsx`                     | settings: sites and tokens, projects, workflow, branch names, writeback, prompts          |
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
- The 0.1.x settings (one Cloud site) are imported once into the page's
  settings.
- The page is React with the SDK's UI kit (`/ui`, `/ui/markdown`,
  `/ui/theme.css`; the font comes from Codeg), in Codeg's language
  (English or Chinese, following the frame's `locale`). It opens links, tasks and
  conversations through Codeg (`ui/openUrl`, `ui/open`), and acts on the
  current-issue panel's `launch` data (start, or a transition's form) once
  per launch.

`pnpm run build jira` assembles the installable package in `jira/dist/`.
