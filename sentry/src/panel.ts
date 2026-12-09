// The errors panel (`ui: "declarative"`): its json-render spec, and the
// views its requests write: `load` → `/view`, `fix` → `/handoff`.
//
// `panels/errors.json` is `errorsSpec(messagesFor("en"))` written out (a
// test keeps the two equal); in other languages the process posts the spec
// with its own texts.

import {
  HostAction,
  createSpec,
  element,
  hostAction,
  item,
  state,
  type Spec,
  type UIElement,
} from "@spacering-net/codeg-extension/spec"

import type { Messages } from "./messages.js"

/** One row of the list. */
export interface ErrorItem {
  id: string
  shortId: string
  title: string
  /** `culprit · 12 events · 3 users · last seen …`. */
  detail: string
  permalink: string
  level: string
}

/** What the list shows, at `/view`. */
export interface ErrorsView {
  status: "idle" | "ok" | "empty" | "error" | "unconfigured"
  /** The notice's title (`idle`, `empty`, `unconfigured`, `error`). */
  title: string
  message: string
  /** Which projects and period the list covers. */
  scope: string
  items: ErrorItem[]
}

/** The result of "Hand to agent", at `/handoff`. */
export interface Handoff {
  status: "idle" | "sent" | "denied" | "error"
  conversationId: string | null
  title: string
  message: string
}

export function idleView(m: Messages): ErrorsView {
  return {
    status: "idle",
    title: m.idleTitle,
    message: m.idleMessage,
    scope: "",
    items: [],
  }
}

export function idleHandoff(): Handoff {
  return { status: "idle", conversationId: null, title: "", message: "" }
}

const is = (path: string, value: string) => ({ $state: path, eq: value })

function shown(el: UIElement, visible: UIElement["visible"]): UIElement {
  return { ...el, visible }
}

function pressed(el: UIElement, on: NonNullable<UIElement["on"]>["press"]) {
  return { ...el, on: { press: on } }
}

/** The panel's spec, with its texts in one language. */
export function errorsSpec(m: Messages): Spec {
  return createSpec()
    .add("panel", element("Card", { title: m.panelTitle }, ["body"]))
    .add(
      "body",
      element("Stack", { direction: "vertical", gap: "md" }, [
        "toolbar",
        "notice",
        "failure",
        "list",
        "handoff",
        "handoffFailure",
      ])
    )
    .add(
      "toolbar",
      element(
        "Stack",
        {
          direction: "horizontal",
          gap: "sm",
          align: "center",
          justify: "between",
        },
        ["scope", "refresh"]
      )
    )
    .add(
      "scope",
      element("Text", { text: state("/view/scope"), variant: "muted" })
    )
    .add(
      "refresh",
      pressed(
        element("Button", { label: m.refresh, variant: "secondary" }),
        hostAction(HostAction.request, { name: "load", resultPath: "/view" })
      )
    )
    .add(
      "notice",
      shown(
        element("Alert", {
          title: state("/view/title"),
          message: state("/view/message"),
          type: "info",
        }),
        {
          $or: [
            is("/view/status", "idle"),
            is("/view/status", "empty"),
            is("/view/status", "unconfigured"),
          ],
        }
      )
    )
    .add(
      "failure",
      shown(
        element("Alert", {
          title: state("/view/title"),
          message: state("/view/message"),
          type: "error",
        }),
        is("/view/status", "error")
      )
    )
    .add("list", {
      ...element("Stack", { direction: "vertical", gap: "sm" }, ["row"]),
      repeat: { statePath: "/view/items", key: "id" },
      visible: is("/view/status", "ok"),
    })
    .add(
      "row",
      element("Stack", { direction: "vertical", gap: "sm" }, [
        "rowHead",
        "rowDetail",
        "rowActions",
      ])
    )
    .add(
      "rowHead",
      element(
        "Stack",
        { direction: "horizontal", gap: "sm", align: "center" },
        ["rowId", "rowTitle"]
      )
    )
    .add(
      "rowId",
      element("Badge", { text: item("shortId"), variant: "outline" })
    )
    .add("rowTitle", element("Text", { text: item("title") }))
    .add(
      "rowDetail",
      element("Text", { text: item("detail"), variant: "muted" })
    )
    .add(
      "rowActions",
      element("Stack", { direction: "horizontal", gap: "sm" }, [
        "rowOpen",
        "rowFix",
      ])
    )
    .add(
      "rowOpen",
      pressed(
        element("Button", { label: m.openInSentry, variant: "secondary" }),
        hostAction(HostAction.openUrl, { url: item("permalink") })
      )
    )
    .add(
      "rowFix",
      pressed(
        element("Button", { label: m.handToAgent, variant: "primary" }),
        hostAction(HostAction.request, {
          name: "fix",
          input: item("id"),
          resultPath: "/handoff",
        })
      )
    )
    .add(
      "handoff",
      shown(
        element("Stack", { direction: "vertical", gap: "sm" }, [
          "handoffNote",
          "handoffOpen",
        ]),
        is("/handoff/status", "sent")
      )
    )
    .add(
      "handoffNote",
      element("Alert", {
        title: state("/handoff/title"),
        message: state("/handoff/message"),
        type: "success",
      })
    )
    .add(
      "handoffOpen",
      pressed(
        element("Button", { label: m.openConversation, variant: "secondary" }),
        hostAction(HostAction.openConversation, {
          conversationId: state("/handoff/conversationId"),
        })
      )
    )
    .add(
      "handoffFailure",
      shown(
        element("Alert", {
          title: state("/handoff/title"),
          message: state("/handoff/message"),
          type: "error",
        }),
        {
          $or: [
            is("/handoff/status", "denied"),
            is("/handoff/status", "error"),
          ],
        }
      )
    )
    .state({ view: idleView(m), handoff: idleHandoff() })
    .build("panel")
}
