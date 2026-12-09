// An attachment image as a data URL for the page (whose CSP only allows
// `data:` and `blob:` images). Only by attachment id, through the site's
// API: Cloud `/attachment/{content|thumbnail}/{id}`, Data Center the
// address its attachment metadata gives. The client sends the credentials
// only inside the site, also across redirects (see `client.ts`).

import { MEDIA_MAX_BYTES, type MediaResult } from "../protocol.js"
import { JiraError, isImageType, type JiraClient } from "./client.js"

/** The body's bytes, or `undefined` once it passes `max`. */
async function readCapped(response: Response, max: number): Promise<Uint8Array | undefined> {
  const declared = Number(response.headers.get("content-length"))
  if (Number.isFinite(declared) && declared > max) {
    await response.body?.cancel().catch(() => undefined)
    return undefined
  }
  if (response.body === null) return new Uint8Array(0)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => undefined)
      return undefined
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function fetchAttachmentImage(
  client: JiraClient,
  attachmentId: string,
  thumbnail: boolean,
  signal?: AbortSignal
): Promise<MediaResult> {
  let target: { url: string; mimeType: string | null; size: number | null }
  try {
    target = await client.attachmentUrl(attachmentId, thumbnail, signal)
  } catch (error) {
    if (error instanceof JiraError && error.status === 404) {
      return { ok: false, reason: "notFound" }
    }
    throw error
  }
  if (target.mimeType !== null && !thumbnail && !isImageType(target.mimeType)) {
    return { ok: false, reason: "notImage" }
  }
  if (target.size !== null && !thumbnail && target.size > MEDIA_MAX_BYTES) {
    return { ok: false, reason: "tooLarge" }
  }
  const response = await client.send("GET", target.url, {
    accept: "image/*",
    ...(signal === undefined ? {} : { signal }),
  })
  if (response.status === 404) {
    await response.body?.cancel().catch(() => undefined)
    return { ok: false, reason: "notFound" }
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new JiraError(response.status, `Jira answered ${response.status} for attachment ${attachmentId}`)
  }
  const mimeType = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? ""
  if (!isImageType(mimeType)) {
    await response.body?.cancel().catch(() => undefined)
    return { ok: false, reason: "notImage" }
  }
  const bytes = await readCapped(response, MEDIA_MAX_BYTES)
  if (bytes === undefined) return { ok: false, reason: "tooLarge" }
  return {
    ok: true,
    mimeType,
    dataUrl: `data:${mimeType};base64,${Buffer.from(bytes).toString("base64")}`,
  }
}
