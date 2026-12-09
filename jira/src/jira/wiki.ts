// Jira wiki markup (Data Center's REST API v2 text) to and from Markdown:
// headings, lists, code blocks, links, bold/italic/strike, tables, quotes,
// mentions and attachment images. Anything else passes through as text.

import { attachmentMarkdown, type MediaContext } from "./adf.js"
import { escapeMarkdown, parseMarkdown, type Block, type Inline } from "./markdown.js"

// ---------------------------------------------------------------------------
// Wiki → Markdown
// ---------------------------------------------------------------------------

/** Placeholder for text that must not be touched again (code, links). */
const HOLD = "\u0000"

function inlineWiki(text: string, ctx: MediaContext): string {
  const held: string[] = []
  const hold = (value: string) => {
    held.push(value)
    return `${HOLD}${held.length - 1}${HOLD}`
  }
  let out = text
    // {{monospace}}
    .replace(/\{\{(.+?)\}\}/g, (_, code: string) =>
      hold(code.includes("`") ? `\`\` ${code} \`\`` : `\`${code}\``)
    )
    // !image.png! / !image.png|thumbnail!
    .replace(/!([^\s!|][^!|\n]*?)(?:\|[^!\n]*)?!/g, (whole, target: string) => {
      if (/^https?:\/\//i.test(target)) return hold(`[image](${target})`)
      if (!/\.\w{2,5}$/.test(target)) return whole
      return hold(attachmentMarkdown(target, "", ctx))
    })
    // [~user] / [~accountid:…]
    .replace(/\[~(?:accountid:)?([^\]\n]+)\]/g, (_, user: string) =>
      hold(`@${user}`)
    )
    // [^attachment.pdf]
    .replace(/\[\^([^\]\n]+)\]/g, (_, name: string) =>
      hold(`📎 ${escapeMarkdown(name)}`)
    )
    // [text|url] / [url]
    .replace(/\[([^\]|\n]*)\|([^\]\n]+)\]/g, (whole, label: string, url: string) =>
      /^(https?:\/\/|mailto:)/i.test(url.trim())
        ? hold(`[${escapeMarkdown(label.trim() || url.trim())}](${url.trim()})`)
        : whole
    )
    .replace(/\[((?:https?:\/\/|mailto:)[^\]\s]+)\]/g, (_, url: string) =>
      hold(`<${url}>`)
    )
    // \\ forced line break
    .replace(/\\\\/g, "\n")
    // {color:red}text{color}
    .replace(/\{color(?::[^}]*)?\}/g, "")
  out = out
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?=$|[^\w*])/g, "$1**$2**")
    .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?=$|[^\w])/g, "$1*$2*")
    .replace(/(^|\s)-(?=\S)([^-\n]*?\S)-(?=$|[\s.,;:!?])/g, "$1~~$2~~")
    .replace(/(^|[^\w])\+(?=\S)([^+\n]*?\S)\+(?=$|[^\w])/g, "$1$2")
  return out.replace(
    new RegExp(`${HOLD}(\\d+)${HOLD}`, "g"),
    (_, index: string) => held[Number(index)] ?? ""
  )
}

function wikiTableRow(line: string, ctx: MediaContext): string[] {
  const body = line.trim().replace(/^\|\|?/, "").replace(/\|\|?$/, "")
  return body
    .split(/\|\|?/)
    .map((cell) => inlineWiki(cell.trim(), ctx).replace(/\|/g, "\\|"))
}

/** Markdown of Jira wiki markup. */
export function wikiToMarkdown(wiki: string, ctx: MediaContext = { attachments: [] }): string {
  const lines = wiki.replace(/\r\n?/g, "\n").split("\n")
  const out: string[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i] ?? ""
    const trimmed = line.trim()

    const code = /^\{(code|noformat)(?::([^}|]*))?(?:\|[^}]*)?\}(.*)$/.exec(trimmed)
    if (code !== null) {
      const tag = code[1] ?? "code"
      const lang = tag === "code" ? (code[2] ?? "").trim() : ""
      const body: string[] = []
      let rest = code[3] ?? ""
      const close = `{${tag}}`
      for (;;) {
        const end = rest.indexOf(close)
        if (end !== -1) {
          body.push(rest.slice(0, end))
          break
        }
        body.push(rest)
        i++
        if (i >= lines.length) break
        rest = lines[i] ?? ""
      }
      i++
      while (body.length > 0 && body[0]?.trim() === "") body.shift()
      while (body.length > 0 && body[body.length - 1]?.trim() === "") body.pop()
      const text = body.join("\n")
      const fence = text.includes("```") ? "~~~~" : "```"
      out.push(`${fence}${/^[\w+-]+$/.test(lang) ? lang : ""}\n${text}\n${fence}`, "")
      continue
    }

    const quoteBlock = /^\{(quote|panel)(?::[^}]*)?\}(.*)$/.exec(trimmed)
    if (quoteBlock !== null) {
      const tag = quoteBlock[1] ?? "quote"
      const close = `{${tag}}`
      const inner: string[] = []
      let rest = quoteBlock[2] ?? ""
      for (;;) {
        const end = rest.indexOf(close)
        if (end !== -1) {
          inner.push(rest.slice(0, end))
          break
        }
        inner.push(rest)
        i++
        if (i >= lines.length) break
        rest = lines[i] ?? ""
      }
      i++
      const quoted = wikiToMarkdown(inner.join("\n"), ctx)
      out.push(
        quoted
          .split("\n")
          .map((l) => (l === "" ? ">" : `> ${l}`))
          .join("\n"),
        ""
      )
      continue
    }

    const heading = /^h([1-6])\.\s+(.*)$/.exec(trimmed)
    if (heading !== null) {
      out.push(`${"#".repeat(Number(heading[1]))} ${inlineWiki(heading[2] ?? "", ctx)}`, "")
      i++
      continue
    }
    const bq = /^bq\.\s+(.*)$/.exec(trimmed)
    if (bq !== null) {
      out.push(`> ${inlineWiki(bq[1] ?? "", ctx)}`, "")
      i++
      continue
    }
    if (/^-{4,}$/.test(trimmed)) {
      out.push("---", "")
      i++
      continue
    }
    const item = /^([*#-]+)\s+(.*)$/.exec(trimmed)
    if (item !== null && !/^-{2,}$/.test(item[1] ?? "")) {
      const markers = item[1] ?? "*"
      const depth = markers.length
      const marker = markers.endsWith("#") ? "1. " : "- "
      out.push(`${"   ".repeat(depth - 1)}${marker}${inlineWiki(item[2] ?? "", ctx)}`)
      i++
      const next = (lines[i] ?? "").trim()
      if (!/^[*#-]+\s/.test(next)) out.push("")
      continue
    }
    if (trimmed.startsWith("|")) {
      const rows: string[][] = []
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        rows.push(wikiTableRow(lines[i] ?? "", ctx))
        i++
      }
      const width = Math.max(...rows.map((row) => row.length))
      const render = (row: string[]) => {
        const cells = [...row]
        while (cells.length < width) cells.push("")
        return `| ${cells.join(" | ")} |`
      }
      const [header, ...body] = rows
      out.push(render(header ?? []), `|${" --- |".repeat(width)}`, ...body.map(render), "")
      continue
    }
    if (trimmed === "") {
      if (out.length > 0 && out[out.length - 1] !== "") out.push("")
      i++
      continue
    }
    out.push(inlineWiki(line, ctx))
    i++
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim()
}

// ---------------------------------------------------------------------------
// Markdown → wiki
// ---------------------------------------------------------------------------

/**
 * Text with wiki markup characters escaped (a backslash is left alone: `\\`
 * is a line break in wiki markup).
 */
function escapeWiki(text: string): string {
  return text.replace(/([*_{}[\]|!-])/g, (match, ch: string, offset: number, whole: string) => {
    // A hyphen only matters next to a space or at an edge (strike, lists).
    if (ch === "-") {
      const before = whole[offset - 1] ?? " "
      const after = whole[offset + 1] ?? " "
      return /\s/.test(before) || /\s/.test(after) ? "\\-" : match
    }
    return `\\${ch}`
  })
}

function inlinesToWiki(inlines: Inline[]): string {
  return inlines
    .map((node) => {
      switch (node.type) {
        case "text":
          return escapeWiki(node.text)
        case "break":
          return "\n"
        case "code":
          return `{{${node.text.replace(/\}\}/g, "} }")}}}`
        case "strong":
          return `*${inlinesToWiki(node.children)}*`
        case "em":
          return `_${inlinesToWiki(node.children)}_`
        case "strike":
          return `-${inlinesToWiki(node.children)}-`
        case "link": {
          const label = inlinesToWiki(node.children)
          return /^(https?:\/\/|mailto:)/i.test(node.href)
            ? `[${label}|${node.href}]`
            : label
        }
        case "image":
          return /^https?:\/\//i.test(node.src)
            ? `[${escapeWiki(node.alt || node.src)}|${node.src}]`
            : escapeWiki(node.alt)
      }
    })
    .join("")
}

function blocksToWiki(blocks: Block[], listPrefix = ""): string[] {
  const out: string[] = []
  for (const block of blocks) {
    switch (block.type) {
      case "paragraph":
        out.push(inlinesToWiki(block.inlines))
        break
      case "heading":
        out.push(`h${block.level}. ${inlinesToWiki(block.inlines)}`)
        break
      case "code":
        out.push(
          block.lang === ""
            ? `{noformat}\n${block.text}\n{noformat}`
            : `{code:${block.lang}}\n${block.text}\n{code}`
        )
        break
      case "quote":
        out.push(`{quote}\n${blocksToWiki(block.blocks).join("\n\n")}\n{quote}`)
        break
      case "rule":
        out.push("----")
        break
      case "table": {
        const cell = (inlines: Inline[]) => inlinesToWiki(inlines).replace(/\n/g, " ")
        const lines = [`||${block.header.map(cell).join("||")}||`]
        for (const row of block.rows) lines.push(`|${row.map(cell).join("|")}|`)
        out.push(lines.join("\n"))
        break
      }
      case "list": {
        const prefix = `${listPrefix}${block.ordered ? "#" : "*"}`
        const lines: string[] = []
        for (const item of block.items) {
          const [first, ...rest] = item
          lines.push(
            `${prefix} ${first !== undefined && first.type === "paragraph" ? inlinesToWiki(first.inlines) : ""}`
          )
          const others = first !== undefined && first.type === "paragraph" ? rest : item
          for (const nested of others) {
            if (nested.type === "list") lines.push(...blocksToWiki([nested], prefix))
            else lines.push(...blocksToWiki([nested]))
          }
        }
        out.push(lines.join("\n"))
        break
      }
    }
  }
  return out
}

/** Jira wiki markup of Markdown. */
export function markdownToWiki(markdown: string): string {
  return blocksToWiki(parseMarkdown(markdown)).join("\n\n")
}
