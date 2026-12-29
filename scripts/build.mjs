// Builds every example into an installable package in its own `dist/`.
//
//   node scripts/build.mjs [--strict] [example …]
//
// An example's source directory holds `codeg-extension.json`, `README.md`,
// static files (`panels/`, `media/`, `locales/`, `drawings/`) and TypeScript under
// `src/`. `<example>/dist/` becomes the package root Codeg installs (it holds
// `codeg-extension.json`), so every path in the manifest is a path in
// `dist/`. What is built is read from the manifest:
//
// | manifest                                   | source                      | output (in dist/)          |
// |--------------------------------------------|-----------------------------|----------------------------|
// | `runtime.main`, e.g. `dist/index.js`       | `src/index.ts`              | `dist/index.js` (CJS)      |
// | `mcp[].args` ending in `.js`, `mcp/x.js`   | `src/mcp/x.ts`              | `mcp/x.js` (CJS)           |
// | frame panel `entry`, e.g. `ui/board.html`  | `src/ui/board.html` + `.tsx`/`.ts` (+ `.css`) | `ui/board.html`, script and styles inlined |
//
// (A path `dist/…` maps to `src/…`, any other `p.js` to `src/p.ts`.)
// Node bundles are CommonJS because the installed package has no
// package.json saying otherwise. Frame panels are single files: the script
// is bundled as an IIFE and inlined, so the panel loads nothing else
// (plan §8.4, P7a). A frame script may be React (`.tsx`, automatic JSX
// runtime) and may import CSS; a `<name>.css` next to it is a Tailwind CSS
// v4 entry, compiled with `@tailwindcss/cli` (which scans the entry's
// `@source`s). Both CSS results are inlined as one `<style>` before
// `</head>`, the script before `</body>`.
//
// A missing source is a warning (the example is not written yet), or an
// error with --strict. The checkpoint scripts commit every `*/dist` to the
// `fixtures/cp-<n>` branch.
//
// Each `dist/` also gets a `package.json` (name `@spacering-net/codeg-extension-<example>`,
// the manifest's version, no "type", `files` listing every entry of dist/)
// so that `npm publish <example>/dist` publishes exactly the package: npm's
// tarball root `package/` is then the installable package (D87). It also
// makes Node load the bundles as CommonJS when a linked `dist/` sits inside
// another package.

import { execFileSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { build } from "esbuild"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const STATIC_DIRS = ["panels", "media", "locales", "drawings"]
const STATIC_FILES = ["codeg-extension.json", "README.md"]

const args = process.argv.slice(2)
const strict = args.includes("--strict")
const only = args.filter((arg) => !arg.startsWith("--"))

let problems = 0
function warn(message) {
  console.warn(`build: ${message}`)
  if (strict) problems++
}

/** The TypeScript source of a built package path. */
function sourceOf(exampleDir, packagePath) {
  const withoutDist = packagePath.replace(/^dist\//, "")
  return join(exampleDir, "src", withoutDist.replace(/\.(m?js|cjs)$/, ".ts"))
}

async function bundleNode(source, outfile) {
  await build({
    entryPoints: [source],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node20",
    sourcemap: false,
    logLevel: "warning",
  })
}

/** The frame script of a template: `board.tsx`, else `board.ts`. */
function frameScriptOf(template) {
  for (const extension of [".tsx", ".ts"]) {
    const script = template.replace(/\.html$/, extension)
    if (existsSync(script)) return script
  }
  return undefined
}

/** Compiles a Tailwind CSS v4 entry with `@tailwindcss/cli`. */
function tailwind(entry) {
  const bin = join(
    ROOT,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tailwindcss.cmd" : "tailwindcss"
  )
  const dir = mkdtempSync(join(tmpdir(), "codeg-ext-tailwind-"))
  try {
    const out = join(dir, "out.css")
    execFileSync(bin, ["-i", entry, "-o", out, "--minify"], {
      cwd: ROOT,
      stdio: ["ignore", "ignore", "inherit"],
      // A `.cmd` only runs through the shell on Windows.
      shell: process.platform === "win32",
    })
    return readFileSync(out, "utf8")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** `text` with `insert` put right before the first `marker` (or appended). */
function insertBefore(text, marker, insert) {
  // indexOf and slices, not String.replace: `$&`, `$1`… in the bundle would
  // be read as replacement patterns.
  const at = text.indexOf(marker)
  return at === -1
    ? `${text}\n${insert}\n`
    : `${text.slice(0, at)}${insert}\n${text.slice(at)}`
}

async function buildFrame(exampleDir, entry, outDir) {
  const template = join(exampleDir, "src", entry)
  const script = frameScriptOf(template)
  if (script === undefined) {
    warn(`${entry}: no ${template.replace(/\.html$/, ".tsx")} or .ts`)
    return
  }
  const result = await build({
    entryPoints: [script],
    bundle: true,
    write: false,
    // Not written: only names the outputs, so the .js and the .css (from
    // CSS the script imports) can be told apart.
    outdir: join(outDir, ".frame"),
    platform: "browser",
    format: "iife",
    target: "es2020",
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    charset: "utf8",
    loader: { ".woff2": "dataurl" },
    logLevel: "warning",
  })
  const js = result.outputFiles
    .filter((file) => file.path.endsWith(".js"))
    .map((file) => file.text)
    .join("\n")
  const css = result.outputFiles
    .filter((file) => file.path.endsWith(".css"))
    .map((file) => file.text)
  const tailwindEntry = script.replace(/\.tsx?$/, ".css")
  if (existsSync(tailwindEntry)) css.push(tailwind(tailwindEntry))

  let html = existsSync(template)
    ? readFileSync(template, "utf8")
    : '<!doctype html>\n<html>\n<head><meta charset="utf-8"></head>\n<body>\n<div id="root"></div>\n</body>\n</html>\n'
  const styles = css.join("\n").trim()
  if (styles !== "") {
    const style = styles.replace(/<\/style/gi, "<\\/style")
    html = insertBefore(html, "</head>", `<style>${style}</style>`)
  }
  const code = js.replace(/<\/script/gi, "<\\/script")
  html = insertBefore(html, "</body>", `<script>${code}</script>`)
  const target = join(outDir, entry)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, html)
}

async function buildExample(name) {
  const exampleDir = join(ROOT, name)
  const manifest = JSON.parse(
    readFileSync(join(exampleDir, "codeg-extension.json"), "utf8")
  )
  const outDir = join(exampleDir, "dist")
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })

  for (const file of STATIC_FILES) {
    const from = join(exampleDir, file)
    if (existsSync(from)) cpSync(from, join(outDir, file))
  }
  for (const dir of STATIC_DIRS) {
    const from = join(exampleDir, dir)
    if (existsSync(from)) cpSync(from, join(outDir, dir), { recursive: true })
  }

  const main = manifest.runtime?.main
  if (typeof main === "string") {
    const source = sourceOf(exampleDir, main)
    if (existsSync(source)) await bundleNode(source, join(outDir, main))
    else warn(`${name}: runtime.main ${main} has no source ${source}`)
  }

  for (const server of manifest.contributes?.mcp ?? []) {
    for (const arg of server.args ?? []) {
      if (typeof arg !== "string" || !/\.(m?js|cjs)$/.test(arg)) continue
      const source = sourceOf(exampleDir, arg)
      if (existsSync(source)) await bundleNode(source, join(outDir, arg))
      else warn(`${name}: mcp ${server.id} ${arg} has no source ${source}`)
    }
  }

  for (const panel of manifest.contributes?.panels ?? []) {
    if (panel.ui === "frame" && typeof panel.entry === "string") {
      await buildFrame(exampleDir, panel.entry, outDir)
    }
  }
  writeDistPackageJson(name, manifest, outDir)
  console.log(`build: ${name} → ${name}/dist`)
}

/** `dist/package.json`, for `npm publish <example>/dist` (see the top). */
function writeDistPackageJson(name, manifest, outDir) {
  const files = readdirSync(outDir)
    .filter((entry) => entry !== "package.json")
    .sort()
  const description =
    typeof manifest.description?.en === "string"
      ? manifest.description.en
      : undefined
  const distPackage = {
    name: `@spacering-net/codeg-extension-${name}`,
    version: manifest.version,
    ...(description === undefined ? {} : { description }),
    license: "MIT",
    keywords: ["codeg", "codeg-extension"],
    files,
  }
  writeFileSync(
    join(outDir, "package.json"),
    `${JSON.stringify(distPackage, null, 2)}\n`
  )
}

const examples = readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
  .map((entry) => entry.name)
  .filter((name) => existsSync(join(ROOT, name, "codeg-extension.json")))
  .filter((name) => only.length === 0 || only.includes(name))
  .sort()

for (const name of examples) {
  await buildExample(name)
}
if (problems > 0) {
  console.error(`build: ${problems} problem(s) with --strict`)
  process.exit(1)
}
