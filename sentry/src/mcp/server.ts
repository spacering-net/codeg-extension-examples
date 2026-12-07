// The Sentry MCP server's entry (`mcp/server.js` in the package): stdio
// wiring only. The protocol is in `protocol.ts` (tested without a process).
// Codeg starts it for agents with the environment the manifest declares
// (`contributes.mcp`), so it needs no dependency and no configuration file.

import { createInterface } from "node:readline"

import { createMcpServer, envFromProcess } from "./protocol.js"

const server = createMcpServer(envFromProcess(process.env))
const input = createInterface({ input: process.stdin, crlfDelay: Infinity })

input.on("line", (line) => {
  server.handleLine(line).then(
    (reply) => {
      if (reply !== undefined) process.stdout.write(`${reply}\n`)
    },
    (error: unknown) => {
      // stdout carries only MCP messages.
      process.stderr.write(
        `codeg-sentry: ${error instanceof Error ? error.message : String(error)}\n`
      )
    }
  )
})
