// The branch hint of a task (`tasks/create.branchHint`; Codeg appends
// `-<6 random characters>`). Three ways, chosen per project:
//
// - `words` (default): `{key}-{the title's ASCII words}`, lower case, at
//   most 5 words; only `{key}` when the title has no ASCII word;
// - `key`: only `{key}`;
// - `pinyin`: `{key}-{the title in pinyin}`.
//
// The part after the key is first made a git-safe slug: words joined with
// `-`, only `[a-z0-9-]`, runs of `-` merged, no `-` at either end, at most
// 40 characters (cut, then trailing `-` removed). An empty slug leaves only
// the key.

import { pinyin } from "pinyin-pro"

import type { BranchMode } from "./protocol.js"

const SLUG_MAX = 40
const MAX_WORDS = 5
/** Codeg's limit for a hint. */
const HINT_MAX = 80

export function slugify(parts: readonly string[], max = SLUG_MAX): string {
  const slug = parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug.slice(0, max).replace(/-+$/, "")
}

function slugOf(title: string, mode: BranchMode): string {
  switch (mode) {
    case "key":
      return ""
    case "words": {
      const words = title.match(/[A-Za-z0-9]+/g) ?? []
      if (!words.some((word) => /[A-Za-z]/.test(word))) return ""
      return slugify(words.slice(0, MAX_WORDS))
    }
    case "pinyin":
      return slugify(
        pinyin(title, { toneType: "none", type: "array", nonZh: "consecutive", v: true })
      )
  }
}

/** The branch hint for an issue; `startPreview` and `start` both use it. */
export function branchHint(key: string, title: string, mode: BranchMode): string {
  const slug = slugOf(title, mode)
  const hint = slug === "" ? key : `${key}-${slug}`
  return hint.slice(0, HINT_MAX).replace(/-+$/, "")
}
