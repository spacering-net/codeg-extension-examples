// The Jira page's frame script: connects to Codeg (which applies its theme,
// the interface font included) and renders the page. Built into
// ui/page.html with page.css (Tailwind).

import { createRoot } from "react-dom/client"
import { connect } from "@spacering-net/codeg-extension/frame"

import { App } from "./app.js"
import { hostFromClient } from "./host.js"

const root = document.getElementById("root")

connect().then(
  (client) => {
    if (root !== null) createRoot(root).render(<App host={hostFromClient(client)} />)
  },
  (error: unknown) => {
    if (root === null) return
    const message = document.createElement("p")
    message.style.cssText = "padding:1rem;font:14px system-ui,sans-serif;color:#b91c1c"
    message.textContent = error instanceof Error ? error.message : String(error)
    root.replaceChildren(message)
  }
)
