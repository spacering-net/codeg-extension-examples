// Adds the refs the end-to-end tests use to a checkpoint's fixture branch
// (Codeg's extensions plan §11.9; the fake GitHub of codeg's
// scripts/ext-fixtures serves this branch and the tags on it):
//
//   node scripts/fixture-refs.mjs --cp <n> [--repo <path>] [--force]
//
// - tag `fixtures/cp-<n>/light`: lightweight, at `fixtures/cp-<n>`;
// - tag `fixtures/cp-<n>/annotated`: annotated, at `fixtures/cp-<n>`;
// - branch `fixtures/cp-<n>-next`: one commit on top of `fixtures/cp-<n>`
//   where every built example (`<dir>/dist/codeg-extension.json`) and its
//   `dist/package.json` are one patch version higher, nothing else changed:
//   the "next release" for update checks and settings migration;
// - tag `fixtures/cp-<n>/next`: lightweight, at that commit.
//
// Made with git's plumbing and a temporary index: the working tree, the
// index and the checked-out branch are not touched. Author, committer and
// tagger are fixed and dated one minute after the fixture commit, so running
// it again makes the same objects. A ref that already points where it should
// is left alone; one that points elsewhere is an error unless --force.

import { execFileSync } from "node:child_process"
import { realpathSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"

const IDENTITY_NAME = "Codeg fixtures"
const IDENTITY_EMAIL = "fixtures@codeg.invalid"

/** `git -C repo …`, trimmed stdout. */
function git(repo, args, { input, env } = {}) {
  return execFileSync("git", ["-C", repo, ...args], {
    input,
    env: env ? { ...process.env, ...env } : process.env,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  })
    .toString("utf8")
    .replace(/\n$/, "")
}

/** The object a ref points at, or null. */
function refValue(repo, ref) {
  try {
    return git(repo, ["rev-parse", "--verify", "--quiet", ref]) || null
  } catch {
    return null
  }
}

/** `1.2.3` → `1.2.4` (a prerelease or build suffix is dropped). */
export function nextPatch(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version))
  if (!match) throw new Error(`not a version: ${version}`)
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`
}

/** The JSON at `path` of `commit` with `version` replaced; null when there is no such file. */
function bumped(repo, commit, path, version) {
  let text
  try {
    text = git(repo, ["show", `${commit}:${path}`])
  } catch {
    return null
  }
  const value = JSON.parse(text)
  value.version = version
  return `${JSON.stringify(value, null, 2)}\n`
}

/** The branches (`refs/heads/…`) checked out in any worktree of `repo`. */
function checkedOut(repo) {
  return new Set(
    git(repo, ["worktree", "list", "--porcelain"])
      .split("\n")
      .filter((line) => line.startsWith("branch "))
      .map((line) => line.slice("branch ".length))
  )
}

/**
 * Points `ref` at `value`: skipped when it already does, refused when it
 * points elsewhere unless `force`, and always refused for a branch checked
 * out in a worktree (moving it would leave that worktree's files behind).
 */
function setRef(repo, ref, value, force, log) {
  const current = refValue(repo, ref)
  if (current === value) {
    log.push({ ref, value, action: "unchanged" })
    return
  }
  if (current && checkedOut(repo).has(ref)) {
    throw new Error(
      `${ref} is checked out in a worktree: switch that worktree away first`
    )
  }
  if (current && !force) {
    throw new Error(
      `${ref} points at ${current}, not ${value}: pass --force to move it`
    )
  }
  git(repo, ["update-ref", ref, value])
  log.push({ ref, value, action: current ? "moved" : "created" })
}

/** Makes the refs of checkpoint `cp` in `repo`; returns what it did. */
export function fixtureRefs({ repo, cp, force = false }) {
  const branch = `fixtures/cp-${cp}`
  const fixture = refValue(repo, `refs/heads/${branch}^{commit}`)
  if (!fixture) throw new Error(`${repo} has no branch ${branch}`)
  const time = Number(git(repo, ["show", "-s", "--format=%ct", fixture])) + 60
  const date = `${time} +0000`
  const identity = {
    GIT_AUTHOR_NAME: IDENTITY_NAME,
    GIT_AUTHOR_EMAIL: IDENTITY_EMAIL,
    GIT_AUTHOR_DATE: date,
    GIT_COMMITTER_NAME: IDENTITY_NAME,
    GIT_COMMITTER_EMAIL: IDENTITY_EMAIL,
    GIT_COMMITTER_DATE: date,
  }

  // the next commit, through a temporary index
  const gitDir = resolve(repo, git(repo, ["rev-parse", "--git-dir"]))
  const indexFile = join(gitDir, `fx-fixture-refs-index-${cp}`)
  const env = { ...identity, GIT_INDEX_FILE: indexFile }
  const bumpedPaths = []
  let next
  try {
    git(repo, ["read-tree", fixture], { env })
    const dirs = git(repo, ["ls-tree", "-d", "--name-only", fixture])
      .split("\n")
      .filter(Boolean)
    for (const dir of dirs) {
      const manifestPath = `${dir}/dist/codeg-extension.json`
      let manifest
      try {
        manifest = JSON.parse(git(repo, ["show", `${fixture}:${manifestPath}`]))
      } catch {
        continue
      }
      const version = nextPatch(manifest.version)
      for (const path of [manifestPath, `${dir}/dist/package.json`]) {
        const text = bumped(repo, fixture, path, version)
        if (text === null) continue
        const blob = git(repo, ["hash-object", "-w", "--stdin"], {
          input: text,
        })
        git(repo, ["update-index", "--cacheinfo", `100644,${blob},${path}`], {
          env,
        })
        bumpedPaths.push({ path, version })
      }
    }
    if (!bumpedPaths.length) {
      throw new Error(
        `${branch} has no built example (<dir>/dist/codeg-extension.json)`
      )
    }
    const tree = git(repo, ["write-tree"], { env })
    next = git(
      repo,
      [
        "commit-tree",
        "--no-gpg-sign",
        tree,
        "-p",
        fixture,
        "-m",
        `test: next versions of the CP-${cp} fixtures`,
      ],
      { env: identity }
    )
  } finally {
    rmSync(indexFile, { force: true })
  }

  // the annotated tag object (git mktag: no ref is written by it)
  const annotatedName = `${branch}/annotated`
  const tagObject = git(repo, ["mktag"], {
    input:
      `object ${fixture}\ntype commit\ntag ${annotatedName}\n` +
      `tagger ${IDENTITY_NAME} <${IDENTITY_EMAIL}> ${date}\n\n` +
      `Annotated test tag of the CP-${cp} fixtures\n`,
  })

  const refs = []
  setRef(repo, `refs/heads/${branch}-next`, next, force, refs)
  setRef(repo, `refs/tags/${branch}/light`, fixture, force, refs)
  setRef(repo, `refs/tags/${annotatedName}`, tagObject, force, refs)
  setRef(repo, `refs/tags/${branch}/next`, next, force, refs)
  return { branch, fixture, next, bumped: bumpedPaths, refs }
}

function main() {
  const { values } = parseArgs({
    options: {
      repo: { type: "string", default: process.cwd() },
      cp: { type: "string" },
      force: { type: "boolean", default: false },
    },
  })
  if (!values.cp) {
    process.stderr.write(
      "usage: node scripts/fixture-refs.mjs --cp <n> [--repo <path>] [--force]\n"
    )
    process.exit(2)
  }
  try {
    const result = fixtureRefs({
      repo: resolve(values.repo),
      cp: values.cp,
      force: values.force,
    })
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  } catch (err) {
    process.stderr.write(`fixture-refs: ${err.message}\n`)
    process.exit(1)
  }
}

function isMain() {
  if (!process.argv[1]) return false
  try {
    return (
      realpathSync(process.argv[1]) ===
      realpathSync(fileURLToPath(import.meta.url))
    )
  } catch {
    return false
  }
}

if (isMain()) main()
