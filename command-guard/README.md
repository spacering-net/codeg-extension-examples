# Command guard (`codeg.command-guard`)

Stops dangerous commands before an agent runs them.

What it demonstrates:

- **`permission.request`**: matches the request (title, raw input) against
  the rules in the settings and rejects it, or leaves it to the user (`ask`).
  `onError: "pass"`: a failed guard can still never allow (Codeg turns an
  allow after an error into "ask the user").
- **`hostTool.before`**: the same rules for terminals Codeg opens for the
  agent. `onError: "deny"`: this hook has no "ask", so a broken guard fails
  closed.
- **Status bar item** (`blocked-today`): today's block count, kept in
  `storage`.
- **Settings**: a multiline rule list, an enum, booleans.

Sources (written in wave 1): `src/index.ts`. `pnpm run build command-guard`
assembles the installable package in `command-guard/dist/`.
