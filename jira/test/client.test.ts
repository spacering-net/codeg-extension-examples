// The Jira clients: Cloud vs Data Center, errors, credentials, attachments.

import { CodegError, ErrorCode } from "@spacering-net/codeg-extension"
import { afterEach, describe, expect, it, vi } from "vitest"

import { isWithinSite, JiraError } from "../src/jira/client.js"
import { fetchAttachmentImage } from "../src/jira/media.js"
import { messagesFor } from "../src/messages.js"
import { makeClient, toCodegError } from "../src/site.js"
import { CLOUD, DC, FakeJira, json, stubFetch } from "./helpers.js"

const CLOUD_TOKEN = "cloud-token-123456"
const DC_TOKEN = "dc-pat-abcdef"
const BASIC = `Basic ${Buffer.from(`${CLOUD.email}:${CLOUD_TOKEN}`).toString("base64")}`
const en = messagesFor("en")

afterEach(() => {
  vi.unstubAllGlobals()
})

function png(bytes = 3, headers: Record<string, string> = {}): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "content-type": "image/png", ...headers },
  })
}

describe("Cloud and Data Center", () => {
  it("Cloud: REST v3, Basic email:token, enhanced search with a count", async () => {
    const fake = new FakeJira(CLOUD.baseUrl, "cloud")
    fake.addIssue({ key: "WEB-1", summary: "One" })
    fake.addIssue({ key: "WEB-2", summary: "Two" })
    const calls = stubFetch(fake.route)

    const page = await makeClient(CLOUD, CLOUD_TOKEN).search({ jql: "project = WEB", maxResults: 10 })

    expect(page.issues.map((issue) => issue.key)).toEqual(["WEB-1", "WEB-2"])
    expect(page.issues[0]?.assignee).toEqual({ id: "acc-Ann", displayName: "Ann" })
    expect(page.issues[0]?.url).toBe("https://acme.atlassian.net/browse/WEB-1")
    expect(page.total).toBe(2)
    expect(page.nextCursor).toBeNull()
    const search = calls.find((call) => call.url.pathname === "/rest/api/3/search/jql")
    expect(search?.method).toBe("POST")
    expect(search?.headers.get("authorization")).toBe(BASIC)
    expect(search?.body).toMatchObject({ jql: "project = WEB", maxResults: 10 })
  })

  it("Data Center: REST v2 under the context path, Bearer PAT, startAt paging", async () => {
    const fake = new FakeJira(DC.baseUrl, "datacenter")
    fake.addIssue({ key: "OPS-7", summary: "Seven", description: "h2. Why\n*bold* text" })
    const calls = stubFetch(fake.route)
    const client = makeClient(DC, DC_TOKEN)

    const page = await client.search({ jql: "project = OPS", maxResults: 10, cursor: "0" })
    const issue = await client.getIssue("OPS-7")

    expect(page).toMatchObject({ total: 1, nextCursor: null })
    expect(page.issues[0]?.assignee).toEqual({ id: "Ann", displayName: "Ann" })
    expect(issue.url).toBe("https://jira.acme.cn/jira/browse/OPS-7")
    expect(issue.descriptionMarkdown).toBe("## Why\n\n**bold** text")
    for (const call of calls) {
      expect(call.url.pathname.startsWith("/jira/rest/api/2/")).toBe(true)
      expect(call.headers.get("authorization")).toBe(`Bearer ${DC_TOKEN}`)
    }
  })

  it("Data Center writes wiki markup, Cloud writes ADF", async () => {
    const cloud = new FakeJira(CLOUD.baseUrl, "cloud")
    cloud.addIssue({ key: "WEB-1" })
    const dc = new FakeJira(DC.baseUrl, "datacenter")
    dc.addIssue({ key: "OPS-1" })
    stubFetch(cloud.route, dc.route)

    await makeClient(CLOUD, CLOUD_TOKEN).addComment("WEB-1", "**done**")
    await makeClient(DC, DC_TOKEN).addComment("OPS-1", "**done**")

    expect(cloud.issues.get("WEB-1")?.comments[0]?.body).toMatchObject({ type: "doc", version: 1 })
    expect(dc.issues.get("OPS-1")?.comments[0]?.body).toBe("*done*")
  })
})

describe("errors", () => {
  it("401, 403 and an unreachable site get their own reasons", async () => {
    stubFetch((call) =>
      call.url.pathname.endsWith("/myself")
        ? json({ errorMessages: ["no"] }, 401)
        : json({ errorMessages: ["forbidden"] }, 403)
    )
    const client = makeClient(CLOUD, CLOUD_TOKEN)

    const unauthorized = await client.myself().catch((error: unknown) => error)
    const forbidden = await client.serverInfo().catch((error: unknown) => error)

    expect(toCodegError(unauthorized, CLOUD, en)).toMatchObject({
      code: ErrorCode.Unavailable,
      data: { reason: "unauthorized", siteId: CLOUD.id, status: 401 },
    })
    expect(toCodegError(forbidden, CLOUD, en)).toMatchObject({
      code: ErrorCode.Unavailable,
      data: { reason: "forbidden", siteId: CLOUD.id, status: 403 },
    })
    expect(toCodegError(new JiraError(404, "gone"), CLOUD, en).code).toBe(ErrorCode.NotFound)
    expect(toCodegError(new JiraError(429, "slow down"), CLOUD, en).code).toBe(ErrorCode.RateLimited)
    const passthrough = new CodegError(ErrorCode.InvalidParams, "x")
    expect(toCodegError(passthrough, CLOUD, en)).toBe(passthrough)
  })

  it("a network failure says nothing about the request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError(`fetch failed for ${BASIC}`)
      })
    )
    const error = await makeClient(CLOUD, CLOUD_TOKEN)
      .myself()
      .catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(JiraError)
    expect((error as JiraError).status).toBe(0)
    expect((error as JiraError).message).not.toContain(CLOUD_TOKEN)
    expect((error as JiraError).message).not.toContain(BASIC)
    expect(toCodegError(error, CLOUD, en).data).toMatchObject({ reason: "network" })
  })

  it("redacts the token and the header Jira echoes back", async () => {
    const encoded = BASIC.replace("Basic ", "")
    stubFetch(() =>
      json({ errorMessages: [`bad token ${CLOUD_TOKEN}`], errors: { auth: `header ${encoded}` } }, 400)
    )
    const error = (await makeClient(CLOUD, CLOUD_TOKEN)
      .getIssue("WEB-1")
      .catch((caught: unknown) => caught)) as JiraError

    expect(error.status).toBe(400)
    expect(error.message).toContain("[redacted]")
    expect(error.message).not.toContain(CLOUD_TOKEN)
    expect(error.message).not.toContain(encoded)
  })

  it("does not follow a redirect of a write", async () => {
    const calls = stubFetch(
      () => new Response(null, { status: 302, headers: { location: "https://elsewhere.test/x" } })
    )
    const error = (await makeClient(CLOUD, CLOUD_TOKEN)
      .addComment("WEB-1", "hi")
      .catch((caught: unknown) => caught)) as JiraError

    expect(error).toBeInstanceOf(JiraError)
    expect(calls).toHaveLength(1)
  })
})

describe("credentials stay inside the site", () => {
  it("judges addresses by origin and context path", () => {
    expect(isWithinSite(new URL("https://jira.acme.cn/jira/secure/attachment/1/a.png"), DC.baseUrl)).toBe(true)
    expect(isWithinSite(new URL("https://jira.acme.cn/jiraX/a"), DC.baseUrl)).toBe(false)
    expect(isWithinSite(new URL("https://jira.acme.cn/other/a"), DC.baseUrl)).toBe(false)
    expect(isWithinSite(new URL("http://jira.acme.cn/jira/a"), DC.baseUrl)).toBe(false)
    expect(isWithinSite(new URL("https://acme.atlassian.net/anything"), CLOUD.baseUrl)).toBe(true)
  })

  it("Cloud: the media redirect does not carry the credentials", async () => {
    const media = "https://api.media.atlassian.com/file/abc/binary?token=jwt"
    const calls = stubFetch((call) => {
      if (call.url.pathname === "/rest/api/3/attachment/content/10") {
        return new Response(null, { status: 303, headers: { location: media } })
      }
      if (call.url.href === media) return png()
      return undefined
    })

    const result = await fetchAttachmentImage(makeClient(CLOUD, CLOUD_TOKEN), "10", false)

    expect(result).toEqual({ ok: true, mimeType: "image/png", dataUrl: "data:image/png;base64,AAAA" })
    expect(calls.map((call) => call.headers.get("authorization"))).toEqual([BASIC, null])
  })

  it("Data Center: metadata pointing outside the site gets no credentials", async () => {
    const calls = stubFetch((call) => {
      if (call.url.pathname === "/jira/rest/api/2/attachment/20") {
        return json({ content: "https://cdn.other.test/a.png", mimeType: "image/png", size: 3 })
      }
      if (call.url.href === "https://cdn.other.test/a.png") return png()
      return undefined
    })

    const result = await fetchAttachmentImage(makeClient(DC, DC_TOKEN), "20", false)

    expect(result.ok).toBe(true)
    expect(calls.map((call) => call.headers.get("authorization"))).toEqual([`Bearer ${DC_TOKEN}`, null])
  })

  it("Data Center: metadata inside the site is fetched with them", async () => {
    const content = "https://jira.acme.cn/jira/secure/attachment/21/a.png"
    const calls = stubFetch((call) => {
      if (call.url.pathname === "/jira/rest/api/2/attachment/21") {
        return json({ content, mimeType: "image/png", size: 3 })
      }
      if (call.url.href === content) return png()
      return undefined
    })

    await fetchAttachmentImage(makeClient(DC, DC_TOKEN), "21", false)

    expect(calls.map((call) => call.headers.get("authorization"))).toEqual([
      `Bearer ${DC_TOKEN}`,
      `Bearer ${DC_TOKEN}`,
    ])
  })

  it("refuses what is not an image or too large, and a missing attachment", async () => {
    stubFetch((call) => {
      switch (call.url.pathname) {
        case "/jira/rest/api/2/attachment/30":
          return json({ content: "https://jira.acme.cn/jira/a.pdf", mimeType: "application/pdf", size: 3 })
        case "/jira/rest/api/2/attachment/31":
          return json({ content: "https://jira.acme.cn/jira/b.png", mimeType: "image/png", size: 10_000_000 })
        case "/jira/rest/api/2/attachment/32":
          return json({ content: "https://jira.acme.cn/jira/c.png", mimeType: "image/png", size: 3 })
        case "/jira/c.png":
          return new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } })
        case "/jira/rest/api/2/attachment/33":
          return json({ content: "https://jira.acme.cn/jira/d.png", mimeType: "image/png", size: 3 })
        case "/jira/d.png":
          return png(3, { "content-length": String(10_000_000) })
        default:
          return undefined
      }
    })
    const client = makeClient(DC, DC_TOKEN)

    expect(await fetchAttachmentImage(client, "30", false)).toEqual({ ok: false, reason: "notImage" })
    expect(await fetchAttachmentImage(client, "31", false)).toEqual({ ok: false, reason: "tooLarge" })
    expect(await fetchAttachmentImage(client, "32", false)).toEqual({ ok: false, reason: "notImage" })
    expect(await fetchAttachmentImage(client, "33", false)).toEqual({ ok: false, reason: "tooLarge" })
    expect(await fetchAttachmentImage(client, "34", false)).toEqual({ ok: false, reason: "notFound" })
  })
})
