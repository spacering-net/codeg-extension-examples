// The rules of the `rules` setting, and the command lines a permission
// request or a terminal is about.
//
// One rule per line: `deny <pattern>` or `ask <pattern>`. A pattern is a
// JavaScript regular expression searched for in each command line (it is not
// anchored: add `^`/`$` yourself). Lines starting with `#` are comments;
// blank lines are skipped. A line that is not a rule, or whose pattern does
// not compile, is skipped and reported.
//
// A deny rule wins over an ask rule, whatever their order.

import type { PermissionToolCall } from "@codeg/extension"

export type RuleAction = "deny" | "ask"

export interface Rule {
  action: RuleAction
  pattern: RegExp
  /** The line as written (trimmed), for reasons and logs. */
  source: string
  /** 1-based line number in the setting. */
  line: number
}

export interface RuleProblem {
  line: number
  text: string
  reason: string
}

export interface ParsedRules {
  rules: Rule[]
  problems: RuleProblem[]
}

export interface RuleMatch {
  rule: Rule
  /** The command line it matched. */
  command: string
}

const RULE_LINE = /^(deny|ask)\s+(\S.*)$/i

/** Parses the `rules` setting. */
export function parseRules(text: string): ParsedRules {
  const rules: Rule[] = []
  const problems: RuleProblem[] = []
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1
    const trimmed = raw.trim()
    if (trimmed === "" || trimmed.startsWith("#")) return
    const parsed = RULE_LINE.exec(trimmed)
    if (parsed === null) {
      problems.push({
        line,
        text: trimmed,
        reason: "a rule starts with `deny` or `ask`, then a pattern",
      })
      return
    }
    const action = (parsed[1] ?? "").toLowerCase() as RuleAction
    const source = (parsed[2] ?? "").trim()
    try {
      rules.push({ action, pattern: new RegExp(source), source: trimmed, line })
    } catch (error) {
      problems.push({
        line,
        text: trimmed,
        reason: `the pattern is not a valid regular expression: ${
          error instanceof Error ? error.message : String(error)
        }`,
      })
    }
  })
  return { rules, problems }
}

/**
 * The first deny rule that matches any of the commands; otherwise the first
 * ask rule; otherwise `undefined`.
 */
export function matchCommands(
  rules: readonly Rule[],
  commands: readonly string[]
): RuleMatch | undefined {
  for (const action of ["deny", "ask"] as const) {
    for (const rule of rules) {
      if (rule.action !== action) continue
      for (const command of commands) {
        if (rule.pattern.test(command)) return { rule, command }
      }
    }
  }
  return undefined
}

/** Field names that hold a command line in an agent's raw tool input. */
const COMMAND_KEYS = new Set([
  "command",
  "cmd",
  "commandLine",
  "command_line",
  "script",
  "shellCommand",
  "shell_command",
])

/** Tool kinds that never run a command (ACP's `ToolKind`). */
const NON_COMMAND_KINDS = new Set([
  "read",
  "edit",
  "delete",
  "move",
  "search",
  "think",
  "fetch",
])

/** Shells that take a script as an argument (`-c`, `-ec`, `/c`, `-Command`…). */
const SHELLS = new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "ksh",
  "fish",
  "pwsh",
  "powershell",
  "cmd",
])

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === "string")
  )
}

function baseName(path: string): string {
  const name = path.split(/[\\/]/).pop() ?? path
  return name.replace(/\.exe$/i, "").toLowerCase()
}

/**
 * The command lines of an argv: the argv joined with spaces, and when it
 * runs a shell (`bash -lc "…"`, `sh -ec "…"`, `pwsh -Command "…"`), each of
 * the shell's arguments on its own as well, so the script is matched
 * whatever options come before it.
 */
export function commandsOfArgv(argv: readonly string[]): string[] {
  if (argv.length === 0) return []
  const commands = [argv.join(" ")]
  const shell = argv[0]
  if (shell !== undefined && SHELLS.has(baseName(shell))) {
    for (const argument of argv.slice(1)) commands.push(argument)
  }
  return commands
}

/**
 * Every text in a value, at any depth: strings as they are, string arrays as
 * argv. Used when a call that may run a command has no command field, so an
 * unknown input shape is still matched. Iterative: deep input cannot
 * overflow the stack.
 */
function texts(value: unknown, out: string[]): void {
  const stack: unknown[] = [value]
  while (stack.length > 0) {
    const current = stack.pop()
    if (typeof current === "string") {
      out.push(current)
      continue
    }
    if (isStringArray(current)) {
      for (const command of commandsOfArgv(current)) out.push(command)
      continue
    }
    if (current === null || typeof current !== "object") continue
    for (const entry of Array.isArray(current)
      ? current
      : Object.values(current)) {
      stack.push(entry)
    }
  }
}

/**
 * The command fields of a value, at any depth (`command`, `cmd`, …; a
 * string, an argv, or `{command, args}`). Iterative, like `texts`.
 */
function collect(value: unknown, out: string[]): void {
  const stack: unknown[] = [value]
  while (stack.length > 0) {
    const current = stack.pop()
    if (current === null || typeof current !== "object") continue
    if (Array.isArray(current)) {
      for (const entry of current) stack.push(entry)
      continue
    }
    const record = current as Record<string, unknown>
    for (const [key, entry] of Object.entries(record)) {
      if (COMMAND_KEYS.has(key)) {
        if (typeof entry === "string") {
          out.push(entry)
          // `{command: "rm", args: ["-rf", "/"]}`
          const args = record.args
          if (isStringArray(args) && args.length > 0) {
            for (const command of commandsOfArgv([entry, ...args])) {
              out.push(command)
            }
          }
          continue
        }
        if (isStringArray(entry)) {
          for (const command of commandsOfArgv(entry)) out.push(command)
          continue
        }
      }
      stack.push(entry)
    }
  }
}

/**
 * The command lines a permission request may run: the command fields of its
 * raw input (any depth, also argv arrays and shell scripts), a raw input
 * that is text (or was cut to text) or an argv, and the title of a call that
 * may run a command (any kind but read, edit, delete, move, search, think,
 * fetch), also without surrounding backticks. When such a call has no
 * command field, every text in its raw input is checked too, so an unknown
 * input shape is still matched rather than let through.
 */
export function commandsOfToolCall(toolCall: PermissionToolCall): string[] {
  const commands: string[] = []
  const raw = toolCall.rawInput
  if (typeof raw === "string") commands.push(raw)
  else if (isStringArray(raw)) {
    for (const command of commandsOfArgv(raw)) commands.push(command)
  } else collect(raw, commands)
  const fromRawInput = commands.length
  const kind = toolCall.kind ?? ""
  if (!NON_COMMAND_KINDS.has(kind)) {
    if (fromRawInput === 0) texts(raw, commands)
    const title = toolCall.title ?? ""
    if (title !== "") {
      commands.push(title)
      const unquoted = title.replace(/^`+|`+$/g, "")
      if (unquoted !== title) commands.push(unquoted)
    }
  }
  return [...new Set(commands)]
}

/** The command lines of a terminal Codeg opens for an agent. */
export function commandsOfTerminal(
  command: string,
  args?: readonly string[]
): string[] {
  return [...new Set(commandsOfArgv([command, ...(args ?? [])]))]
}
