// A small Markdown reader, shared by the two writers Jira needs (ADF for
// Cloud, wiki markup for Data Center). It covers what comments and the
// completion template use: headings, paragraphs, lists (nested), fenced
// code, block quotes, rules, GFM tables; bold, italic, strike, inline code,
// links, images, autolinks. A single line break inside a paragraph is a
// line break (as in Jira and GitHub comments), not a space.

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong" | "em" | "strike"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "image"; src: string; alt: string }
  | { type: "break" }

export type Block =
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "heading"; level: number; inlines: Inline[] }
  | { type: "code"; lang: string; text: string }
  | { type: "quote"; blocks: Block[] }
  | { type: "list"; ordered: boolean; items: Block[][] }
  | { type: "rule" }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] }

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?/
const ITEM = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/
const TABLE_DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

function indentOf(line: string): number {
  return line.length - line.trimStart().length
}

function isBlank(line: string): boolean {
  return line.trim() === ""
}

function startsBlock(line: string): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    ITEM.test(line)
  )
}

function splitRow(line: string): string[] {
  let row = line.trim()
  if (row.startsWith("|")) row = row.slice(1)
  if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1)
  const cells: string[] = []
  let current = ""
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]
    if (ch === "\\" && row[i + 1] === "|") {
      current += "|"
      i++
    } else if (ch === "|") {
      cells.push(current.trim())
      current = ""
    } else current += ch
  }
  cells.push(current.trim())
  return cells
}

/** Parses Markdown into blocks. */
export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")
  return parseBlocks(lines)
}

function parseBlocks(lines: string[]): Block[] {
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i] ?? ""
    if (isBlank(line)) {
      i++
      continue
    }
    const fence = FENCE.exec(line)
    if (fence !== null) {
      const marker = fence[1] ?? "```"
      const lang = fence[2] ?? ""
      const body: string[] = []
      i++
      while (i < lines.length) {
        const current = lines[i] ?? ""
        const trimmed = current.trim()
        if (
          trimmed.startsWith(marker[0]!.repeat(marker.length)) &&
          /^(`+|~+)$/.test(trimmed)
        ) {
          i++
          break
        }
        body.push(current)
        i++
      }
      blocks.push({ type: "code", lang, text: body.join("\n") })
      continue
    }
    const heading = HEADING.exec(line)
    if (heading !== null) {
      blocks.push({
        type: "heading",
        level: (heading[1] ?? "#").length,
        inlines: parseInline(heading[2] ?? ""),
      })
      i++
      continue
    }
    if (RULE.test(line)) {
      blocks.push({ type: "rule" })
      i++
      continue
    }
    if (QUOTE.test(line)) {
      const inner: string[] = []
      while (i < lines.length && QUOTE.test(lines[i] ?? "")) {
        inner.push((lines[i] ?? "").replace(QUOTE, ""))
        i++
      }
      blocks.push({ type: "quote", blocks: parseBlocks(inner) })
      continue
    }
    if (ITEM.test(line)) {
      i = parseList(lines, i, blocks)
      continue
    }
    const next = lines[i + 1]
    if (
      line.includes("|") &&
      next !== undefined &&
      next.includes("-") &&
      TABLE_DIVIDER.test(next)
    ) {
      const header = splitRow(line).map(parseInline)
      const rows: Inline[][][] = []
      i += 2
      while (
        i < lines.length &&
        !isBlank(lines[i] ?? "") &&
        (lines[i] ?? "").includes("|")
      ) {
        rows.push(splitRow(lines[i] ?? "").map(parseInline))
        i++
      }
      blocks.push({ type: "table", header, rows })
      continue
    }
    const paragraph: string[] = [line.trim()]
    i++
    while (i < lines.length) {
      const current = lines[i] ?? ""
      if (isBlank(current) || startsBlock(current)) break
      paragraph.push(current.trim())
      i++
    }
    blocks.push({ type: "paragraph", inlines: parseInline(paragraph.join("\n")) })
  }
  return blocks
}

/** Parses the list starting at `start`; returns the index after it. */
function parseList(lines: string[], start: number, out: Block[]): number {
  const first = ITEM.exec(lines[start] ?? "")
  if (first === null) return start + 1
  const baseIndent = (first[1] ?? "").length
  const ordered = /\d/.test(first[2] ?? "")
  const items: Block[][] = []
  let i = start
  while (i < lines.length) {
    const match = ITEM.exec(lines[i] ?? "")
    if (
      match === null ||
      (match[1] ?? "").length !== baseIndent ||
      /\d/.test(match[2] ?? "") !== ordered
    ) {
      break
    }
    const contentIndent = baseIndent + (match[2] ?? "").length + 1
    const itemLines = [match[3] ?? ""]
    i++
    while (i < lines.length) {
      const current = lines[i] ?? ""
      if (isBlank(current)) {
        const after = lines[i + 1]
        if (
          after !== undefined &&
          !isBlank(after) &&
          indentOf(after) > baseIndent
        ) {
          itemLines.push("")
          i++
          continue
        }
        break
      }
      if (indentOf(current) > baseIndent) {
        itemLines.push(current.slice(Math.min(indentOf(current), contentIndent)))
        i++
        continue
      }
      // A lazy continuation of the item's paragraph.
      if (!startsBlock(current) && !isBlank(itemLines[itemLines.length - 1] ?? "")) {
        itemLines.push(current.trim())
        i++
        continue
      }
      break
    }
    items.push(parseBlocks(itemLines))
  }
  out.push({ type: "list", ordered, items })
  return i
}

// ---------------------------------------------------------------------------
// Inline
// ---------------------------------------------------------------------------

const PUNCTUATION = /[!-\/:-@[-`{-~]/
const URL_START = /^https?:\/\/[^\s<>]+/

function pushText(out: Inline[], text: string): void {
  if (text === "") return
  const last = out[out.length - 1]
  if (last !== undefined && last.type === "text") last.text += text
  else out.push({ type: "text", text })
}

/** The index of `]` closing the `[` at `open`, or -1. */
function closingBracket(text: string, open: number): number {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const ch = text[i]
    if (ch === "\\") {
      i++
      continue
    }
    if (ch === "[") depth++
    else if (ch === "]") {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** `(url)` right after a `]`: the URL and the index after `)`. */
function destination(
  text: string,
  at: number
): { href: string; end: number } | undefined {
  if (text[at] !== "(") return undefined
  const close = text.indexOf(")", at)
  if (close === -1) return undefined
  const inside = text.slice(at + 1, close).trim()
  const href = inside.split(/\s+/)[0] ?? ""
  return { href: href.replace(/^<|>$/g, ""), end: close + 1 }
}

/**
 * The end of an emphasis run opened by `marker` at `from`: a matching
 * marker not preceded by a space. `_` must also not be inside a word.
 */
function closingMarker(text: string, marker: string, from: number): number {
  let i = from
  while (i < text.length) {
    const ch = text[i]
    if (ch === "\\") {
      i += 2
      continue
    }
    if (ch === "`") {
      const run = /^`+/.exec(text.slice(i))?.[0] ?? "`"
      const close = text.indexOf(run, i + run.length)
      i = close === -1 ? i + run.length : close + run.length
      continue
    }
    if (text.startsWith(marker, i) && i > from && !/\s/.test(text[i - 1] ?? "")) {
      const after = text[i + marker.length] ?? ""
      if (marker[0] === "_" && /\w/.test(after)) {
        i++
        continue
      }
      // `**` does not close a `*` run.
      if (marker === "*" && after === "*") {
        i += 2
        continue
      }
      return i
    }
    i++
  }
  return -1
}

/** Parses inline Markdown. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let i = 0
  while (i < text.length) {
    const ch = text[i] ?? ""
    const rest = text.slice(i)
    if (ch === "\\" && PUNCTUATION.test(text[i + 1] ?? "")) {
      pushText(out, text[i + 1] ?? "")
      i += 2
      continue
    }
    if (ch === "\\" && text[i + 1] === "\n") {
      out.push({ type: "break" })
      i += 2
      continue
    }
    if (ch === "\n") {
      const last = out[out.length - 1]
      if (last !== undefined && last.type === "text") {
        last.text = last.text.replace(/ +$/, "")
      }
      out.push({ type: "break" })
      i++
      continue
    }
    if (ch === "`") {
      const run = /^`+/.exec(rest)?.[0] ?? "`"
      const close = text.indexOf(run, i + run.length)
      if (close !== -1) {
        let code = text.slice(i + run.length, close)
        if (/^ .* $/.test(code)) code = code.slice(1, -1)
        out.push({ type: "code", text: code })
        i = close + run.length
        continue
      }
      pushText(out, run)
      i += run.length
      continue
    }
    if (ch === "!" && text[i + 1] === "[") {
      const close = closingBracket(text, i + 1)
      const target = close === -1 ? undefined : destination(text, close + 1)
      if (target !== undefined) {
        out.push({ type: "image", src: target.href, alt: text.slice(i + 2, close) })
        i = target.end
        continue
      }
    }
    if (ch === "[") {
      const close = closingBracket(text, i)
      const target = close === -1 ? undefined : destination(text, close + 1)
      if (target !== undefined) {
        out.push({
          type: "link",
          href: target.href,
          children: parseInline(text.slice(i + 1, close)),
        })
        i = target.end
        continue
      }
    }
    if (ch === "<") {
      const auto = /^<(https?:\/\/[^\s<>]+|mailto:[^\s<>]+)>/.exec(rest)
      if (auto !== null) {
        const href = auto[1] ?? ""
        out.push({ type: "link", href, children: [{ type: "text", text: href }] })
        i += auto[0].length
        continue
      }
    }
    if ((ch === "h" || ch === "H") && !/\w/.test(text[i - 1] ?? "")) {
      const url = URL_START.exec(rest)
      if (url !== null) {
        const href = url[0].replace(/[.,;:!?)\]'"]+$/, "")
        out.push({ type: "link", href, children: [{ type: "text", text: href }] })
        i += href.length
        continue
      }
    }
    const marker = rest.startsWith("**")
      ? "**"
      : rest.startsWith("__")
        ? "__"
        : rest.startsWith("~~")
          ? "~~"
          : ch === "*" || ch === "_"
            ? ch
            : undefined
    if (
      marker !== undefined &&
      !/\s/.test(text[i + marker.length] ?? " ") &&
      !(marker[0] === "_" && /\w/.test(text[i - 1] ?? ""))
    ) {
      const start = i + marker.length
      const close = closingMarker(text, marker, start)
      if (close !== -1) {
        const type =
          marker === "~~" ? "strike" : marker.length === 2 ? "strong" : "em"
        out.push({ type, children: parseInline(text.slice(start, close)) })
        i = close + marker.length
        continue
      }
    }
    pushText(out, ch)
    i++
  }
  return out
}

/** The plain text of inline nodes. */
export function inlineText(inlines: Inline[]): string {
  return inlines
    .map((node) => {
      switch (node.type) {
        case "text":
        case "code":
          return node.text
        case "break":
          return "\n"
        case "image":
          return node.alt
        default:
          return inlineText(node.children)
      }
    })
    .join("")
}

/** `text` with Markdown's inline markers escaped. */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/([\\`*[\]])/g, "\\$1")
    .replace(/(^|\W)_|_(?=\W|$)/g, (match) => match.replace("_", "\\_"))
}
