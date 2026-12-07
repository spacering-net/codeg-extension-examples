# Jira (`codeg.jira`)

Brings a Jira project into Codeg.

What it demonstrates:

- **Sidebar entry with a count badge**: the `board` panel declares
  `nav: {badge: true}`; the process sets "assigned to me" with
  `codeg.nav.setBadge("board", n)`.
- **iframe panel** (`ui: "frame"`, `ui/board.html`): the full-page board,
  drag to change status, "Dispatch to agent" on a card starts a conversation
  (`@codeg/extension/frame`, `conversations/create` + `conversations/sendPrompt`).
- **Declarative panel** (`panels/current-issue.json`): the right-hand panel
  shows the issue of the current branch (`git/head`), with json-render.
- **Model tools**: `search-issues`, `get-issue`, `add-comment`, exposed to
  agents through codeg-mcp.
- **`prompt.before`**: issue keys like `PROJ-123` in a prompt get their title
  appended, the body as hidden context.
- **`turn.completed`**: when `commentOnTurnCompleted` is on, the agent's
  conclusion is posted back to the issue.
- **Settings** with a secret (`apiToken`).

Sources (written in wave 1): `src/index.ts` (process), `src/ui/board.html` and
`src/ui/board.ts` (iframe panel), `panels/current-issue.json`.
`pnpm run build jira` assembles the installable package in `jira/dist/`.
