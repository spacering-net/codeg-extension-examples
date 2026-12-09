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

## Rules

One rule per line, `deny <pattern>` or `ask <pattern>`; `#` starts a comment.
A pattern is a JavaScript regular expression searched for in each command
line the request may run (not anchored). A deny rule wins over an ask rule.
Lines that are not rules, or whose pattern does not compile, are skipped and
written to the extension's log.

What is matched:

- permission requests: the command fields of the agent's raw input
  (`command`, `cmd`, `script`…, at any depth; an argv such as
  `["bash", "-lc", "…"]` is matched as a whole and by its script), the raw
  input itself when it is text, and the title of any call that may run a
  command (with backticks removed). For such a call every text of its raw
  input is matched too, whatever its key, so an unfamiliar agent is still
  checked (its description text can trigger a rule as well).
- terminals Codeg opens: the command with its arguments, and a shell's `-c`
  script.

A deny rejects the request with the agent's own reject option
(`reject_once`, else `reject_always`); when the agent offers none, the hook
fails on purpose, so Codeg can no longer allow the request (not even through
another extension) and asks the user. Rules are a guard rail, not a sandbox: a command can always be
written in a way no pattern foresees. An `ask` hands the request to the
user, but another extension may still allow it (Codeg takes the first
rejection, else the first allow).

## Sources

| File                         | What                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `src/index.ts`               | the hooks, today's count (status bar, storage, toast) |
| `src/rules.ts`               | parsing the rules, extracting command lines, matching |
| `test/command-guard.test.ts` | the hooks against `@spacering-net/codeg-extension/testing`          |

`pnpm run build command-guard` assembles the installable package in
`command-guard/dist/`.
