# Jira (`codeg.jira`)

Brings a Jira project into Codeg.

What it demonstrates:

- **Sidebar entry with a count badge**: the `board` panel declares
  `nav: {badge: true}`; the process sets "assigned to me" with
  `codeg.nav.setBadge("board", n)`.
- **iframe panel** (`ui: "frame"`, `ui/board.html`): the full-page board,
  drag to change status, "Dispatch to agent" on a card starts a conversation
  (`@spacering-net/codeg-extension/frame`, `conversations/create` + `conversations/sendPrompt`).
- **Declarative panel** (`panels/current-issue.json`): the right-hand panel
  shows the issue of the current branch (`git/head`), with json-render.
- **Model tools**: `search-issues`, `get-issue`, `add-comment`, exposed to
  agents through codeg-mcp.
- **`prompt.before`**: issue keys like `PROJ-123` in a prompt get their title
  appended, the body as hidden context.
- **`turn.completed`**: when `commentOnTurnCompleted` is on, the agent's
  conclusion is posted back to the issue.
- **Settings** with a secret (`apiToken`).

## Sources

| File                                   | What                                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/index.ts`                         | the process: badge, hook, event, tools, panel requests                                                                                           |
| `src/jira.ts`, `src/adf.ts`            | a small Jira Cloud REST v3 client (`fetch`, Basic auth with the API token), ADF ↔ text                                                           |
| `src/config.ts`                        | the settings, issue keys, JQL                                                                                                                    |
| `src/panel.ts`                         | the current-issue panel's spec, built with `@spacering-net/codeg-extension/spec`; `panels/current-issue.json` is its English version (a test keeps them equal) |
| `src/messages.ts`                      | English and Simplified Chinese texts                                                                                                             |
| `src/ui/board.html`, `src/ui/board.ts` | the iframe board (`@spacering-net/codeg-extension/frame`), bundled into one file                                                                               |
| `test/jira.test.ts`                    | the handlers against `@spacering-net/codeg-extension/testing`, Jira mocked                                                                                     |

Notes:

- The API token is a secret setting: the process gets it with the settings
  and keeps it in memory only (never logged, never stored).
- `prompt.before` waits at most 2 s for Jira (the hook's limit is 3 s); what
  is not there by then is skipped, and cached for the next prompt.
- The board has no "open in Jira" link: the iframe is sandboxed without
  popups. The current-issue panel has one (`codeg.openUrl`).
- "Send to agent" uses the folder's default agent, or Claude Code.

`pnpm run build jira` assembles the installable package in `jira/dist/`.
