// Atlassian Document Format (ADF), the rich text of Jira Cloud's REST API
// v3, to and from Markdown.
//
// ADF → Markdown renders descriptions and comments for the page (and the
// agent). Images that are attachments of the issue become
// `![name](jira-attachment:<id>)`; images from anywhere else become links.
// Markdown → ADF is what comments are sent as.

import { ATTACHMENT_URL_PREFIX } from "../protocol.js"
import { escapeMarkdown, parseMarkdown, type Block, type Inline } from "./markdown.js"

/** An ADF document. */
export interface AdfDocument {
  type: "doc"
  version: 1
  content: AdfNode[]
}

/** An ADF node (only the fields this file reads or writes). */
export interface AdfNode {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: AdfMark[]
  content?: AdfNode[]
}

export interface AdfMark {
  type: string
  attrs?: Record<string, unknown>
}

/** The issue's attachments, to resolve media nodes by file name. */
export interface MediaContext {
  attachments: ReadonlyArray<{ id: string; filename: string; isImage: boolean }>
}

const NO_MEDIA: MediaContext = { attachments: [] }

function isNode(value: unknown): value is AdfNode {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof (value as { type?: unknown }).type === "string"
  )
}

function children(node: AdfNode): AdfNode[] {
  return Array.isArray(node.content) ? node.content.filter(isNode) : []
}

function attr(node: AdfNode | AdfMark, name: string): string {
  const value = node.attrs?.[name]
  return typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : ""
}

/** `text` indented by `width` spaces after its first line. */
function hang(text: string, width: number): string {
  return text.replace(/\n/g, `\n${" ".repeat(width)}`)
}

// ---------------------------------------------------------------------------
// ADF → Markdown
// ---------------------------------------------------------------------------

/** Markdown of a media node: an attachment image, or a mention of the file. */
export function attachmentMarkdown(
  name: string,
  idHint: string,
  ctx: MediaContext
): string {
  const byName = ctx.attachments.filter((a) => name !== "" && a.filename === name)
  const match =
    byName.length === 1
      ? byName[0]
      : ctx.attachments.find((a) => idHint !== "" && a.id === idHint)
  if (match === undefined) return `📎 ${escapeMarkdown(name || "attachment")}`
  if (!match.isImage) return `📎 ${escapeMarkdown(match.filename)}`
  return `![${escapeMarkdown(match.filename)}](${ATTACHMENT_URL_PREFIX}${match.id})`
}

function mediaMarkdown(node: AdfNode, ctx: MediaContext): string {
  const url = attr(node, "url")
  const alt = attr(node, "alt")
  if (attr(node, "type") === "external" && /^https?:\/\//i.test(url)) {
    return `[${escapeMarkdown(alt || "image")}](${url})`
  }
  return attachmentMarkdown(alt, attr(node, "id"), ctx)
}

function wrapMarks(text: string, marks: AdfMark[]): string {
  if (text === "") return ""
  const link = marks.find((mark) => mark.type === "link")
  let out: string
  if (marks.some((mark) => mark.type === "code")) {
    const fence = text.includes("`") ? "``" : "`"
    out = `${fence}${text.includes("`") ? ` ${text} ` : text}${fence}`
  } else {
    // Spaces stay outside the markers, or the markers stop counting.
    const lead = /^\s*/.exec(text)?.[0] ?? ""
    const trail = /\s*$/.exec(text)?.[0] ?? ""
    let core = escapeMarkdown(text.trim())
    if (core !== "") {
      if (marks.some((mark) => mark.type === "strike")) core = `~~${core}~~`
      if (marks.some((mark) => mark.type === "em")) core = `*${core}*`
      if (marks.some((mark) => mark.type === "strong")) core = `**${core}**`
    }
    out = `${lead}${core}${trail}`
  }
  if (link !== undefined) {
    const href = attr(link, "href")
    if (href !== "") out = `[${out}](${href})`
  }
  return out
}

function inline(nodes: AdfNode[], ctx: MediaContext): string {
  let out = ""
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        out += wrapMarks(node.text ?? "", Array.isArray(node.marks) ? node.marks : [])
        break
      case "hardBreak":
        out += "\n"
        break
      case "mention": {
        const text = attr(node, "text").replace(/^@/, "")
        out += `@${text || "user"}`
        break
      }
      case "emoji":
        out += attr(node, "text") || attr(node, "shortName")
        break
      case "inlineCard": {
        const url = attr(node, "url")
        if (url !== "") out += `<${url}>`
        break
      }
      case "date": {
        const stamp = Number(attr(node, "timestamp"))
        if (Number.isFinite(stamp) && stamp > 0) {
          out += new Date(stamp).toISOString().slice(0, 10)
        }
        break
      }
      case "status":
        out += `[${attr(node, "text")}]`
        break
      case "media":
      case "mediaInline":
        out += mediaMarkdown(node, ctx)
        break
      case "placeholder":
        break
      default:
        out += inline(children(node), ctx)
    }
  }
  return out
}

function codeText(node: AdfNode): string {
  return children(node)
    .map((child) => child.text ?? "")
    .join("")
}

function list(node: AdfNode, ordered: boolean, ctx: MediaContext): string {
  const startAttr = Number(node.attrs?.order)
  let number = Number.isInteger(startAttr) && startAttr > 0 ? startAttr : 1
  const lines: string[] = []
  for (const item of children(node)) {
    let marker = "- "
    if (ordered) marker = `${number++}. `
    if (item.type === "taskItem") {
      marker = attr(item, "state") === "DONE" ? "- [x] " : "- [ ] "
      lines.push(`${marker}${hang(inline(children(item), ctx), marker.length)}`)
      continue
    }
    const body = blocks(children(item), ctx).join("\n")
    lines.push(`${marker}${hang(body, marker.length)}`)
  }
  return lines.join("\n")
}

function tableCell(node: AdfNode, ctx: MediaContext): string {
  return blocks(children(node), ctx)
    .join(" ")
    .replace(/\n+/g, " ")
    .replace(/\|/g, "\\|")
    .trim()
}

function table(node: AdfNode, ctx: MediaContext): string {
  const rows = children(node)
    .filter((row) => row.type === "tableRow")
    .map((row) => children(row).map((cell) => tableCell(cell, ctx)))
  if (rows.length === 0) return ""
  const width = Math.max(...rows.map((row) => row.length))
  const line = (cells: string[]) => {
    const padded = [...cells]
    while (padded.length < width) padded.push("")
    return `| ${padded.join(" | ")} |`
  }
  const [header, ...body] = rows
  return [
    line(header ?? []),
    `|${" --- |".repeat(width)}`,
    ...body.map(line),
  ].join("\n")
}

function block(node: AdfNode, ctx: MediaContext): string {
  switch (node.type) {
    case "paragraph":
      return inline(children(node), ctx)
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 1))
      return `${"#".repeat(level)} ${inline(children(node), ctx)}`
    }
    case "bulletList":
    case "decisionList":
    case "taskList":
      return list(node, false, ctx)
    case "orderedList":
      return list(node, true, ctx)
    case "codeBlock": {
      const text = codeText(node)
      const fence = text.includes("```") ? "~~~~" : "```"
      return `${fence}${attr(node, "language")}\n${text}\n${fence}`
    }
    case "blockquote":
    case "panel":
      return blocks(children(node), ctx)
        .join("\n\n")
        .split("\n")
        .map((line) => (line === "" ? ">" : `> ${line}`))
        .join("\n")
    case "rule":
      return "---"
    case "table":
      return table(node, ctx)
    case "mediaSingle":
    case "mediaGroup":
      return children(node)
        .map((child) => mediaMarkdown(child, ctx))
        .join("\n")
    case "expand":
    case "nestedExpand": {
      const title = attr(node, "title")
      const body = blocks(children(node), ctx).join("\n\n")
      return title === "" ? body : `**${escapeMarkdown(title)}**\n\n${body}`
    }
    case "blockCard":
    case "embedCard": {
      const url = attr(node, "url")
      return url === "" ? "" : `<${url}>`
    }
    default: {
      const kids = children(node)
      if (kids.some((kid) => kid.type === "text" || kid.type === "hardBreak")) {
        return inline(kids, ctx)
      }
      return blocks(kids, ctx).join("\n\n")
    }
  }
}

function blocks(nodes: AdfNode[], ctx: MediaContext): string[] {
  return nodes.map((node) => block(node, ctx)).filter((text) => text.trim() !== "")
}

/** Markdown of an ADF value (a document or node); a string passes as is. */
export function adfToMarkdown(value: unknown, ctx: MediaContext = NO_MEDIA): string {
  if (typeof value === "string") return value
  if (!isNode(value)) return ""
  const parts = value.type === "doc" ? blocks(children(value), ctx) : [block(value, ctx)]
  return parts.join("\n\n").trim()
}

// ---------------------------------------------------------------------------
// Markdown → ADF
// ---------------------------------------------------------------------------

function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(href)
}

function inlinesToAdf(inlines: Inline[], marks: AdfMark[] = []): AdfNode[] {
  const out: AdfNode[] = []
  const text = (value: string, withMarks: AdfMark[]) => {
    if (value === "") return
    out.push(
      withMarks.length === 0
        ? { type: "text", text: value }
        : { type: "text", text: value, marks: withMarks }
    )
  }
  for (const node of inlines) {
    switch (node.type) {
      case "text":
        text(node.text, marks)
        break
      case "break":
        out.push({ type: "hardBreak" })
        break
      case "code":
        // `code` combines with `link` only.
        text(node.text, [
          ...marks.filter((mark) => mark.type === "link"),
          { type: "code" },
        ])
        break
      case "strong":
      case "em":
      case "strike":
        out.push(...inlinesToAdf(node.children, [...marks, { type: node.type }]))
        break
      case "link":
        out.push(
          ...inlinesToAdf(
            node.children,
            isSafeHref(node.href)
              ? [
                  ...marks.filter((mark) => mark.type !== "link"),
                  { type: "link", attrs: { href: node.href } },
                ]
              : marks
          )
        )
        break
      case "image":
        text(
          node.alt || node.src,
          isSafeHref(node.src)
            ? [...marks, { type: "link", attrs: { href: node.src } }]
            : marks
        )
        break
    }
  }
  return out
}

function paragraph(inlines: Inline[]): AdfNode {
  return { type: "paragraph", content: inlinesToAdf(inlines) }
}

/** Blocks as they may appear inside a list item or a quote. */
function simpleBlocks(items: Block[]): AdfNode[] {
  const out: AdfNode[] = []
  for (const item of items) {
    switch (item.type) {
      case "heading":
        out.push({
          type: "paragraph",
          content: inlinesToAdf(item.inlines, [{ type: "strong" }]),
        })
        break
      case "quote":
        out.push(...simpleBlocks(item.blocks))
        break
      case "rule":
        break
      case "table":
        for (const row of [item.header, ...item.rows]) {
          const cells: Inline[] = []
          row.forEach((cell, i) => {
            if (i > 0) cells.push({ type: "text", text: " | " })
            cells.push(...cell)
          })
          out.push(paragraph(cells))
        }
        break
      default:
        out.push(blockToAdf(item))
    }
  }
  return out
}

function blockToAdf(item: Block): AdfNode {
  switch (item.type) {
    case "paragraph":
      return paragraph(item.inlines)
    case "heading":
      return {
        type: "heading",
        attrs: { level: item.level },
        content: inlinesToAdf(item.inlines),
      }
    case "code":
      return {
        type: "codeBlock",
        attrs: item.lang === "" ? {} : { language: item.lang },
        content: item.text === "" ? [] : [{ type: "text", text: item.text }],
      }
    case "quote":
      return { type: "blockquote", content: simpleBlocks(item.blocks) }
    case "list":
      return {
        type: item.ordered ? "orderedList" : "bulletList",
        content: item.items.map((blocks) => {
          const content = simpleBlocks(blocks)
          const first = content[0]
          if (
            first === undefined ||
            (first.type !== "paragraph" && first.type !== "codeBlock")
          ) {
            content.unshift({ type: "paragraph", content: [] })
          }
          return { type: "listItem", content }
        }),
      }
    case "rule":
      return { type: "rule" }
    case "table": {
      const width = item.header.length
      const row = (cells: Inline[][], type: string): AdfNode => {
        const filled = cells.slice(0, width)
        while (filled.length < width) filled.push([])
        return {
          type: "tableRow",
          content: filled.map((cell) => ({ type, content: [paragraph(cell)] })),
        }
      }
      return {
        type: "table",
        content: [
          row(item.header, "tableHeader"),
          ...item.rows.map((cells) => row(cells, "tableCell")),
        ],
      }
    }
  }
}

/** Markdown as an ADF document (never empty: Jira rejects an empty doc). */
export function markdownToAdf(markdown: string): AdfDocument {
  const content = parseMarkdown(markdown).map(blockToAdf)
  if (content.length === 0) content.push({ type: "paragraph", content: [] })
  return { type: "doc", version: 1, content }
}
