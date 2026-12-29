# Codeg extensions

Official example extensions for [Codeg](https://github.com/spacering-net/codeg), one per directory,
plus the example index (`index.json`). Built with
[`@spacering-net/codeg-extension`](https://github.com/spacering-net/codeg-extension-sdk).

| Directory                          | Extension             | Shows                                                                                                   |
| ---------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------- |
| [`jira/`](jira/)                   | `codeg.jira`          | sidebar entry with badge, a React iframe page with the SDK's UI kit, declarative panel, board tasks, model tools, `prompt.before` |
| [`command-guard/`](command-guard/) | `codeg.command-guard` | `permission.request`, `hostTool.before`, status bar                                                     |
| [`sentry/`](sentry/)               | `codeg.sentry`        | bundled MCP server, `session.open.before`, status bar, declarative panel                                |
| [`theme-dusk/`](theme-dusk/)       | `codeg.theme-dusk`    | a purely declarative theme and terminal colors                                                          |
| [`theme-sample/`](theme-sample/)   | `codeg.theme-sample`  | a small theme that dresses the whole interface (`decor`), with one drawing: a start for your own        |
| [`theme-winter/`](theme-winter/)   | `codeg.theme-winter`  | everything a theme's `decor` can do: snow, ice, a new conversation page (Codeg 0.61.0 or later)         |

Not covered by an example (see the docs for snippets): agent declarations,
quick messages, automation templates.

Documentation lives in the Codeg docs, under "Extensions".

## Layout and build

Each example directory holds its source: `codeg-extension.json`,
`README.md`, static files (`panels/`, `media/`, `locales/`, `drawings/`) and
TypeScript under `src/`. `pnpm run build` (`scripts/build.mjs`) assembles each one into
an **installable package in its own `dist/`**: the manifest, the static files,
and what the manifest points at, built with esbuild:

- `runtime.main` `dist/index.js` ← `src/index.ts` (Node 20, CommonJS bundle);
- MCP server scripts such as `mcp/server.js` ← `src/mcp/server.ts`;
- iframe panels such as `ui/board.html` ← `src/ui/board.html` with
  `src/ui/board.tsx` (or `.ts`) bundled and inlined (a single self-contained
  file). The script may be React (automatic JSX runtime) and import CSS; a
  `src/ui/board.css` next to it is a Tailwind CSS v4 entry, compiled with
  `@tailwindcss/cli` and inlined with that CSS as one `<style>`. The Jira
  page's `page.css` shows the setup with the SDK's UI kit (`ui/theme.css`).

So paths in a manifest are paths inside `dist/`. To try an example while
developing, link its `dist/` folder: `codeg-cli extension dev jira/dist`.

Each `dist/` also gets a `package.json` (`@spacering-net/codeg-extension-<directory>`, the
manifest's version, no `"type"`), so `npm publish jira/dist` publishes
exactly the installable package. The repository's own `package.json` has no
`"type": "module"` either: a linked `dist/` loads its CommonJS bundles as
CommonJS.

`dist/` is not committed on `main`. Built packages go to a separate branch:
the checkpoints' `fixtures/cp-<n>`, and after publishing, `dist` (tags
`dist-v<version>`), where `github:spacering-net/codeg-extension-examples/<dir>#dist-v<version>`
installs an example.

## Index

`index.json` is an extension index (Codeg › Harness › Extensions › Sources).
Its entries point at the `dist-v<version>` tags
(`…/<dir>/dist#dist-v0.1.0`); the checkpoints' fixture branches rewrite them
to `fixtures/cp-<n>` on that branch's commit only.

## Fixture refs for end-to-end tests

`node scripts/fixture-refs.mjs --cp <n>` adds what the end-to-end tests
(codeg's `scripts/ext-fixtures`) use besides the checkpoint's
`fixtures/cp-<n>` branch: the tags `fixtures/cp-<n>/light` (lightweight) and
`fixtures/cp-<n>/annotated` on it, and a branch `fixtures/cp-<n>-next` (tag
`fixtures/cp-<n>/next`) one commit later, where every built example is one
patch version higher. It uses git's plumbing with a temporary index, so the
working tree and the checked-out branch stay as they are; running it again
changes nothing, and a ref moved by hand is only moved back with `--force`.

## Scripts

| Script                                 | What                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm run build [--strict] [example…]` | assemble the packages into `*/dist`                                                                                            |
| `pnpm run typecheck`                   | `tsc --noEmit`                                                                                                                 |
| `pnpm test`                            | vitest (repository checks and each example's tests, iframe pages in jsdom; set `CODEG_CLI` to a codeg-cli binary to also validate the built packages) |
| `pnpm run ci`                          | all three                                                                                                                      |

## License

MIT
