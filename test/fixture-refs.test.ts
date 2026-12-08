import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { afterEach, describe, expect, it } from "vitest"

const SCRIPT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "scripts",
  "fixture-refs.mjs"
)

const scratch: string[] = []

afterEach(() => {
  for (const dir of scratch.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

function git(repo: string, ...args: string[]): string {
  const out = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" })
  if (out.status !== 0) throw new Error(`git ${args.join(" ")}: ${out.stderr}`)
  return out.stdout.trim()
}

/** A repository whose `fixtures/cp-7` holds one built example; HEAD stays on `main`. */
function fixtureRepo(): { repo: string; fixture: string } {
  const repo = mkdtempSync(join(tmpdir(), "fixture-refs-"))
  scratch.push(repo)
  git(repo, "init", "-q", "-b", "main")
  git(repo, "config", "user.name", "test")
  git(repo, "config", "user.email", "test@example.invalid")
  git(repo, "config", "commit.gpgsign", "false")
  writeFileSync(join(repo, "README.md"), "# examples\n")
  git(repo, "add", "README.md")
  git(repo, "commit", "-q", "-m", "main")
  mkdirSync(join(repo, "board", "dist"), { recursive: true })
  writeFileSync(
    join(repo, "board", "dist", "codeg-extension.json"),
    `${JSON.stringify({ format: 1, id: "acme.board", version: "0.1.0" }, null, 2)}\n`
  )
  writeFileSync(
    join(repo, "board", "dist", "package.json"),
    `${JSON.stringify({ name: "@acme/board", version: "0.1.0" }, null, 2)}\n`
  )
  writeFileSync(join(repo, "board", "dist", "README.md"), "# board\n")
  git(repo, "switch", "-q", "-c", "fixtures/cp-7")
  git(repo, "add", "board")
  git(repo, "commit", "-q", "-m", "fixtures")
  const fixture = git(repo, "rev-parse", "HEAD")
  git(repo, "switch", "-q", "main")
  // an untracked file the script must leave alone
  writeFileSync(join(repo, "scratch.txt"), "local\n")
  return { repo, fixture }
}

function run(repo: string, ...extra: string[]) {
  return spawnSync(
    process.execPath,
    [SCRIPT, "--repo", repo, "--cp", "7", ...extra],
    { encoding: "utf8" }
  )
}

describe("fixture-refs", () => {
  it("fixture-refs tags the fixture branch and makes the next commit without touching the worktree", () => {
    const { repo, fixture } = fixtureRepo()
    const before = git(repo, "status", "--porcelain")
    const out = run(repo)
    expect(out.status, out.stderr).toBe(0)

    expect(git(repo, "rev-parse", "refs/tags/fixtures/cp-7/light")).toBe(
      fixture
    )
    expect(
      git(repo, "cat-file", "-t", "refs/tags/fixtures/cp-7/annotated")
    ).toBe("tag")
    expect(
      git(repo, "rev-parse", "refs/tags/fixtures/cp-7/annotated^{commit}")
    ).toBe(fixture)
    const next = git(repo, "rev-parse", "refs/heads/fixtures/cp-7-next")
    expect(git(repo, "rev-parse", "refs/tags/fixtures/cp-7/next")).toBe(next)
    expect(git(repo, "rev-parse", `${next}^`)).toBe(fixture)
    const manifest = JSON.parse(
      git(repo, "show", `${next}:board/dist/codeg-extension.json`)
    ) as { id: string; version: string }
    expect(manifest).toMatchObject({ id: "acme.board", version: "0.1.1" })
    const pkg = JSON.parse(
      git(repo, "show", `${next}:board/dist/package.json`)
    ) as { version: string }
    expect(pkg.version).toBe("0.1.1")
    // nothing else changed in the next commit
    expect(git(repo, "diff", "--name-only", fixture, next).split("\n")).toEqual(
      ["board/dist/codeg-extension.json", "board/dist/package.json"]
    )

    // the checkout is where it was
    expect(git(repo, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main")
    expect(git(repo, "status", "--porcelain")).toBe(before)
  })

  it("fixture-refs is idempotent and refuses to move a ref that points elsewhere", () => {
    const { repo } = fixtureRepo()
    expect(run(repo).status).toBe(0)
    const next = git(repo, "rev-parse", "refs/heads/fixtures/cp-7-next")
    const annotated = git(
      repo,
      "rev-parse",
      "refs/tags/fixtures/cp-7/annotated"
    )

    // a second run makes the same objects and moves nothing
    const again = run(repo)
    expect(again.status, again.stderr).toBe(0)
    expect(git(repo, "rev-parse", "refs/heads/fixtures/cp-7-next")).toBe(next)
    expect(git(repo, "rev-parse", "refs/tags/fixtures/cp-7/annotated")).toBe(
      annotated
    )

    // a ref moved by hand is not moved back without --force
    const main = git(repo, "rev-parse", "main")
    git(repo, "update-ref", "refs/tags/fixtures/cp-7/light", main)
    const refused = run(repo)
    expect(refused.status).toBe(1)
    expect(refused.stderr).toContain("--force")
    expect(git(repo, "rev-parse", "refs/tags/fixtures/cp-7/light")).toBe(main)
    expect(run(repo, "--force").status).toBe(0)
    expect(git(repo, "rev-parse", "refs/tags/fixtures/cp-7/light")).not.toBe(
      main
    )

    // a branch checked out in a worktree is never moved, not even with --force
    git(repo, "update-ref", "refs/heads/fixtures/cp-7-next", main)
    const linked = mkdtempSync(join(tmpdir(), "fixture-refs-worktree-"))
    scratch.push(linked)
    rmSync(linked, { recursive: true, force: true })
    git(repo, "worktree", "add", "-q", linked, "fixtures/cp-7-next")
    const checkedOut = run(repo, "--force")
    expect(checkedOut.status).toBe(1)
    expect(checkedOut.stderr).toContain("checked out")
    expect(git(repo, "rev-parse", "refs/heads/fixtures/cp-7-next")).toBe(main)
  })
})
