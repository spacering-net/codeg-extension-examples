// The current-issue panel (`ui: "declarative"`): its json-render spec and the
// view its `load` request writes to `/view`.
//
// `panels/current-issue.json` is `currentIssueSpec(messagesFor("en"))`
// written out (a test keeps the two equal); in other languages the process
// posts the spec with its own texts.

import {
  HostAction,
  createSpec,
  element,
  hostAction,
  state,
  type Spec,
  type UIElement,
} from "@spacering-net/codeg-extension/spec"

import type { Messages } from "./messages.js"

/** What the panel shows, at `/view` of its state. */
export interface CurrentIssueView {
  status: "idle" | "issue" | "none" | "unconfigured" | "error"
  /** The notice's title (`none`, `unconfigured`, `error`). */
  title: string
  /** The notice's text. */
  message: string
  key: string
  /** `PROJ-12 · Fix the login redirect`. */
  heading: string
  statusName: string
  /** `Assigned to Ann`. */
  assignee: string
  /** `Branch proj-12-login`. */
  branch: string
  description: string
  url: string
  /** What "Draft a message" puts in the message box. */
  draft: string
}

/** A view with every field present (state refs then always read a string). */
export function emptyView(
  status: CurrentIssueView["status"],
  title = "",
  message = ""
): CurrentIssueView {
  return {
    status,
    title,
    message,
    key: "",
    heading: "",
    statusName: "",
    assignee: "",
    branch: "",
    description: "",
    url: "",
    draft: "",
  }
}

const viewStatus = (status: CurrentIssueView["status"]) => ({
  $state: "/view/status",
  eq: status,
})

function shown(el: UIElement, visible: UIElement["visible"]): UIElement {
  return { ...el, visible }
}

function pressed(el: UIElement, on: NonNullable<UIElement["on"]>["press"]) {
  return { ...el, on: { press: on } }
}

/** The panel's spec, with its texts in one language. */
export function currentIssueSpec(m: Messages): Spec {
  return createSpec()
    .add("panel", element("Card", { title: m.panelTitle }, ["body"]))
    .add(
      "body",
      element("Stack", { direction: "vertical", gap: "md" }, [
        "intro",
        "notice",
        "failure",
        "issue",
        "show",
      ])
    )
    .add(
      "intro",
      shown(
        element("Text", { text: m.panelIntro, variant: "muted" }),
        viewStatus("idle")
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
        { $or: [viewStatus("none"), viewStatus("unconfigured")] }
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
        viewStatus("error")
      )
    )
    .add(
      "issue",
      shown(
        element("Stack", { direction: "vertical", gap: "sm" }, [
          "heading",
          "meta",
          "branch",
          "description",
          "actions",
        ]),
        viewStatus("issue")
      )
    )
    .add(
      "heading",
      element("Heading", { text: state("/view/heading"), level: "h4" })
    )
    .add(
      "meta",
      element(
        "Stack",
        { direction: "horizontal", gap: "sm", align: "center" },
        ["statusBadge", "assignee"]
      )
    )
    .add(
      "statusBadge",
      element("Badge", {
        text: state("/view/statusName"),
        variant: "secondary",
      })
    )
    .add(
      "assignee",
      element("Text", { text: state("/view/assignee"), variant: "muted" })
    )
    .add(
      "branch",
      element("Text", { text: state("/view/branch"), variant: "caption" })
    )
    .add(
      "description",
      element("Text", { text: state("/view/description"), variant: "body" })
    )
    .add(
      "actions",
      element("Stack", { direction: "horizontal", gap: "sm" }, [
        "open",
        "draft",
        "copy",
      ])
    )
    .add(
      "open",
      pressed(
        element("Button", { label: m.openInJira, variant: "primary" }),
        hostAction(HostAction.openUrl, { url: state("/view/url") })
      )
    )
    .add(
      "draft",
      pressed(
        element("Button", { label: m.draftMessage, variant: "secondary" }),
        hostAction(HostAction.draftMessage, { text: state("/view/draft") })
      )
    )
    .add(
      "copy",
      pressed(
        element("Button", { label: m.copyKey, variant: "secondary" }),
        hostAction(HostAction.copy, { text: state("/view/key") })
      )
    )
    .add(
      "show",
      pressed(
        element("Button", { label: m.showIssue, variant: "secondary" }),
        hostAction(HostAction.request, { name: "load", resultPath: "/view" })
      )
    )
    .state({ view: emptyView("idle") })
    .build("panel")
}
