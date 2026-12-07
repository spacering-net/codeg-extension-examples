# Sentry (`codeg.sentry`)

Shows new production errors and hands them to an agent.

What it demonstrates:

- **Bundled MCP server** (`contributes.mcp`, `mcp/server.js`): Sentry tools
  for agents, its token taken from the settings (`${setting:token}`).
- **`session.open.before`**: turns the MCP server on only in workspaces bound
  to a Sentry project (`projectBindings`), and adds an instruction naming the
  project.
- **Status bar item** (`new-errors-24h`): new errors in the last 24 hours.
- **Declarative panel** (`panels/errors.json`): the error list, with "Hand to
  agent" starting a conversation.

Sources (written in wave 1): `src/index.ts` (process), `src/mcp/server.ts`
(MCP server), `panels/errors.json`. `pnpm run build sentry` assembles the
installable package in `sentry/dist/`.
