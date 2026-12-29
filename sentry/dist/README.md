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

## Sources

| File                                             | What                                                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                                   | the process: hook, status bar, panel requests                                                                                      |
| `src/bindings.ts`                                | the `projectBindings` setting                                                                                                      |
| `src/sentry.ts`                                  | a small Sentry API client (`fetch`, Bearer token), shared with the MCP server                                                      |
| `src/mcp/protocol.ts`                            | the MCP server: a minimal stdio MCP (JSON-RPC per line) with `list-issues`, `get-issue`, `get-event`; no MCP SDK                   |
| `src/mcp/server.ts`                              | its stdio wiring (`mcp/server.js` in the package)                                                                                  |
| `src/panel.ts`                                   | the errors panel's spec, built with `@spacering-net/codeg-extension/spec`; `panels/errors.json` is its English version (a test keeps them equal) |
| `src/messages.ts`                                | English and Simplified Chinese texts                                                                                               |
| `test/sentry.test.ts`, `test/mcp-server.test.ts` | the handlers and the MCP protocol, Sentry mocked                                                                                   |

Notes:

- The token never passes through the extension's process on its way to the
  MCP server: Codeg sets `SENTRY_AUTH_TOKEN` from the manifest's
  `${setting:token}`. The hook only adds `SENTRY_PROJECT`.
- The MCP server serves only the workspace's bound project, which the hook
  passes as `SENTRY_PROJECT` (and which must still be in `projectBindings`,
  passed as `SENTRY_PROJECT_BINDINGS`); without it its tools answer an
  error. Results and issues of other projects are dropped or refused.
  Codeg starts declared servers enabled, so a failed hook exposes nothing;
  the hook stays `onError: "pass"` so a Sentry outage never blocks starting
  an agent. (Needs Codeg to pass the hook's MCP env to the server.)
- A workspace is bound when the session's working directory or its folder
  is a bound path or inside one.
- The panel has no "on open" trigger: it shows the last list, the process
  fills it once at start, and "Refresh" lists the errors of the window's
  folder's project.
- "Hand to agent" uses the folder's default agent, or Claude Code.

`pnpm run build sentry` assembles the installable package in `sentry/dist/`.
