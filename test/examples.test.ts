import { readFileSync, readdirSync, existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import type { IndexFile, Manifest } from "./index-types.js"
import { describe, expect, it } from "vitest"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T
}

const examples = readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => existsSync(join(ROOT, name, "codeg-extension.json")))
  .sort()

describe("examples", () => {
  it("are the four of the plan", () => {
    expect(examples).toEqual(["command-guard", "jira", "sentry", "theme-dusk"])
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
        }[hook.event]
        expect(capabilities.has(needed), `${name} ${hook.event}`).toBe(true)
      }
      for (const event of manifest.contributes?.events ?? []) {
        const needed = `events:${event.split(".")[0]}`
        expect(capabilities.has(needed), `${name} ${event}`).toBe(true)
      }
    }
  })

  it.todo("each example's built package passes codeg-cli extension validate")
  it.todo("each example's handlers run against @codeg/extension/testing")
})
