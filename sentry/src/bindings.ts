// The `projectBindings` setting: one binding per line,
// `<workspace folder path> = <project slug>`; `#` starts a comment line.

export interface Binding {
  /** The folder path as written, normalized (see `normalizePath`). */
  path: string
  /** The Sentry project slug. */
  project: string
}

export interface BindingProblem {
  line: number
  text: string
}

/** A Sentry project slug: letters, digits, `_` and `-`. */
const SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

/**
 * A path for comparison: `/` separators, no trailing separator. Windows
 * paths (`C:\…`) compare without regard to case.
 */
export function normalizePath(path: string): string {
  let normalized = path.trim().replace(/\\/g, "/")
  while (normalized.length > 1 && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1)
  }
  if (/^[A-Za-z]:(\/|$)/.test(normalized)) normalized = normalized.toLowerCase()
  return normalized
}

/** Parses the setting; lines that are not a binding are reported. */
export function parseBindings(text: string): {
  bindings: Binding[]
  problems: BindingProblem[]
} {
  const bindings: Binding[] = []
  const problems: BindingProblem[] = []
  text.split(/\r?\n/).forEach((raw, index) => {
    const trimmed = raw.trim()
    if (trimmed === "" || trimmed.startsWith("#")) return
    // The slug has no `=`; the path might.
    const at = trimmed.lastIndexOf("=")
    const path = at < 0 ? "" : normalizePath(trimmed.slice(0, at))
    const project = at < 0 ? "" : trimmed.slice(at + 1).trim()
    if (path === "" || !SLUG.test(project)) {
      problems.push({ line: index + 1, text: trimmed })
      return
    }
    bindings.push({ path, project })
  })
  return { bindings, problems }
}

/**
 * The binding of a directory: the one whose path is the directory or
 * contains it, the longest such path when several do.
 */
export function bindingFor(
  directory: string,
  bindings: readonly Binding[]
): Binding | undefined {
  const dir = normalizePath(directory)
  let best: Binding | undefined
  for (const binding of bindings) {
    const inside =
      dir === binding.path ||
      dir.startsWith(binding.path === "/" ? "/" : `${binding.path}/`)
    if (
      inside &&
      (best === undefined || binding.path.length > best.path.length)
    ) {
      best = binding
    }
  }
  return best
}

/** The distinct projects of the bindings, in order. */
export function boundProjects(bindings: readonly Binding[]): string[] {
  return [...new Set(bindings.map((binding) => binding.project))]
}
