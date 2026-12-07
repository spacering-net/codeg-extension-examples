// Atlassian Document Format (ADF), the rich text of Jira's REST API v3:
// issue descriptions and comments. Only what the example needs: ADF to plain
// text, and plain text to ADF paragraphs.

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
  content?: AdfNode[]
}

/** Nodes whose content ends with a blank line. */
const BLOCKS = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "codeBlock",
  "panel",
  "rule",
  "table",
  "mediaSingle",
  "mediaGroup",
])

function isNode(value: unknown): value is AdfNode {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof (value as { type?: unknown }).type === "string"
  )
}

function attr(node: AdfNode, name: string): string {
  const value = node.attrs?.[name]
  return typeof value === "string" ? value : ""
}

function inline(node: AdfNode, out: string[], listDepth: number): void {
  switch (node.type) {
    case "text":
      out.push(node.text ?? "")
      return
    case "hardBreak":
      out.push("\n")
      return
    case "mention":
      out.push(attr(node, "text"))
      return
    case "emoji":
      out.push(attr(node, "text") || attr(node, "shortName"))
      return
    case "inlineCard":
    case "blockCard":
      out.push(attr(node, "url"))
      return
    case "rule":
      out.push("---\n\n")
      return
    case "bulletList":
    case "orderedList": {
      let index = 1
      for (const item of node.content ?? []) {
        const marker = node.type === "bulletList" ? "-" : `${index}.`
        index++
        const parts: string[] = []
        for (const child of item.content ?? [])
          inline(child, parts, listDepth + 1)
        const body = parts.join("").trim().replace(/\n+/g, "\n  ")
        out.push(`${"  ".repeat(listDepth)}${marker} ${body}\n`)
      }
      if (listDepth === 0) out.push("\n")
      return
    }
    default: {
      for (const child of node.content ?? []) inline(child, out, listDepth)
      if (BLOCKS.has(node.type) || node.type === "tableRow") out.push("\n\n")
      else if (node.type === "tableCell" || node.type === "tableHeader") {
        out.push(" | ")
      }
    }
  }
}

/** The plain text of an ADF value (a document, a node, or anything else). */
export function adfToText(value: unknown): string {
  if (typeof value === "string") return value
  if (!isNode(value)) return ""
  const out: string[] = []
  inline(value, out, 0)
  return out
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/**
 * Plain text as an ADF document: one paragraph per blank-line-separated
 * block, line breaks kept. Jira rejects empty text nodes, so none are made.
 */
export function textToAdf(text: string): AdfDocument {
  const content: AdfNode[] = []
  for (const block of text.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n")
    const nodes: AdfNode[] = []
    lines.forEach((line, i) => {
      if (i > 0) nodes.push({ type: "hardBreak" })
      if (line !== "") nodes.push({ type: "text", text: line })
    })
    if (nodes.some((node) => node.type === "text")) {
      content.push({ type: "paragraph", content: nodes })
    }
  }
  if (content.length === 0) content.push({ type: "paragraph", content: [] })
  return { type: "doc", version: 1, content }
}
