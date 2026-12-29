import { spawnSync } from "node:child_process"
import { readFileSync, readdirSync, existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import type { Capability, Extension } from "@spacering-net/codeg-extension"
import { createTestHost } from "@spacering-net/codeg-extension/testing"
import { describe, expect, it, vi } from "vitest"

import commandGuard from "../command-guard/src/index.js"
import jira from "../jira/src/index.js"
import sentry from "../sentry/src/index.js"
import type { IndexFile, Manifest } from "./index-types.js"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/** The entry module of each example with a runtime, by directory. */
const RUNTIMES: Readonly<Record<string, Extension>> = {
  "command-guard": commandGuard,
  jira,
  sentry,
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T
}

const examples = readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => existsSync(join(ROOT, name, "codeg-extension.json")))
  .sort()

describe("examples", () => {
  it("are these", () => {
    expect(examples).toEqual([
      "command-guard",
      "jira",
      "sentry",
      "theme-dusk",
      "theme-sample",
      "theme-winter",
    ])
  })

  it("index.json lists every example with its manifest id and version", () => {
    const index = readJson<IndexFile>(join(ROOT, "index.json"))
    expect(index.format).toBe(1)
    const listed = new Map(index.extensions.map((entry) => [entry.id, entry]))
    for (const name of examples) {
      const manifest = readJson<Manifest>(
        join(ROOT, name, "codeg-extension.json")
      )
      const entry = listed.get(manifest.id)
      expect(entry, manifest.id).toBeDefined()
      expect(entry?.versions.map((v) => v.version)).toContain(manifest.version)
    }
    expect(listed.size).toBe(examples.length)
  })

  it("declare a capability for every hook and event they handle", () => {
    for (const name of examples) {
      const manifest = readJson<Manifest>(
        join(ROOT, name, "codeg-extension.json")
      )
      const capabilities = new Set<string>(manifest.capabilities ?? [])
      for (const hook of manifest.contributes?.hooks ?? []) {
        const needed = {
          "session.open.before": "hooks:session",
          "prompt.before": "hooks:prompt",
          "permission.request": "hooks:permission",
          "hostTool.before": "hooks:hostTool",
          "worktree.create.before": "hooks:workspace",
          "workspace.open.before": "hooks:workspace",
          "conversation.create.before": "hooks:workspace",
        }[hook.event]
        expect(capabilities.has(needed), `${name} ${hook.event}`).toBe(true)
      }
      for (const event of manifest.contributes?.events ?? []) {
        const needed = `events:${event.split(".")[0]}`
        expect(capabilities.has(needed), `${name} ${event}`).toBe(true)
      }
    }
  })

  // Needs the built packages (`pnpm run build`) and a codeg-cli binary:
  // CODEG_CLI=/abs/path/to/codeg-cli. Skipped without it.
  it.skipIf(!process.env.CODEG_CLI)(
    "each example's built package passes codeg-cli extension validate",
    () => {
      const cli = process.env.CODEG_CLI ?? ""
      for (const name of examples) {
        const dist = join(ROOT, name, "dist")
        expect(
          existsSync(join(dist, "codeg-extension.json")),
          `${name}/dist has no package; run \`pnpm run build\` first`
        ).toBe(true)
        const run = spawnSync(cli, ["extension", "validate", dist, "--json"], {
          encoding: "utf8",
        })
        expect(run.error, `${name}: could not run ${cli}`).toBeUndefined()
        expect(run.status, `${name}: ${run.stdout}${run.stderr}`).toBe(0)
        const summary = JSON.parse(run.stdout) as {
          ok: boolean
          issues: unknown[]
        }
        expect(summary.ok, `${name}: ${JSON.stringify(summary.issues)}`).toBe(
          true
        )
      }
    }
  )

  it("each example's handlers run against @spacering-net/codeg-extension/testing", async () => {
    // No example may reach a real service from a test.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 503 }))
    )
    try {
      for (const name of examples) {
        const manifest = readJson<Manifest>(
          join(ROOT, name, "codeg-extension.json")
        )
        const extension = RUNTIMES[name]
        if (manifest.runtime === undefined || manifest.runtime === null) {
          expect(
            extension,
            `${name} has no runtime but an entry`
          ).toBeUndefined()
          continue
        }
        expect(extension, `${name}: add its entry to RUNTIMES`).toBeDefined()
        if (extension === undefined) continue

        const host = createTestHost({
          extension: { id: manifest.id },
          grantedCapabilities: [
            ...(manifest.capabilities ?? []),
          ] as Capability[],
        })
        try {
          const result = await host.load(extension)
          const contributes = manifest.contributes ?? {}
          const sorted = (values: readonly string[] | undefined) =>
            [...(values ?? [])].sort()
          expect(sorted(result.handlers.hooks), `${name} hooks`).toEqual(
            sorted((contributes.hooks ?? []).map((hook) => hook.event))
          )
          expect(sorted(result.handlers.events), `${name} events`).toEqual(
            sorted(contributes.events)
          )
          expect(sorted(result.handlers.tools), `${name} tools`).toEqual(
            sorted((contributes.tools ?? []).map((tool) => tool.id))
          )
          expect(sorted(result.handlers.panels), `${name} panels`).toEqual(
            sorted((contributes.panels ?? []).map((panel) => panel.id))
          )
          expect(sorted(result.handlers.commands), `${name} commands`).toEqual(
            sorted((contributes.commands ?? []).map((command) => command.id))
          )
        } finally {
          await host.unload()
        }
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
