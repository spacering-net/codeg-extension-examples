// codeg.command-guard: checks the commands agents want to run against the
// rules in the settings.
//
// - `permission.request`: a deny rule rejects the request (with the
//   request's own reject option, ACP spelling); an ask rule hands it to the
//   user; a request no rule matches is left alone or handed to the user
//   (`unmatchedPermission`).
// - `hostTool.before`: with `guardTerminals` on, a terminal Codeg opens for
//   an agent is refused when a rule matches. Nobody can be asked there, so
//   ask rules refuse too.
// - Every refusal counts towards today's number in the status bar (local
//   date, kept in storage; a new day starts at 0) and, with `notifyOnBlock`,
//   shows a toast. Both are allowed while a hook runs (D73).

import {
  CodegError,
  ErrorCode,
  defineExtension,
  type Codeg,
  type PermissionDecision,
  type PermissionOption,
  type PermissionRequestOutput,
} from "@spacering-net/codeg-extension"

import {
  commandsOfTerminal,
  commandsOfToolCall,
  matchCommands,
  parseRules,
  type Rule,
  type RuleMatch,
} from "./rules.js"

const STATUS_ITEM = "blocked-today"
const COUNT_KEY = "blocked-today"
/** How often the status bar checks whether a new day started. */
const DAY_CHECK_MS = 60_000
/** How long a hook waits for the count to be stored. */
const STORE_BUDGET_MS = 500

/** Stoppers of the timers of every activation in this process. */
const stoppers = new Set<() => void>()

interface GuardSettings {
  rules: Rule[]
  unmatchedPermission: "pass" | "ask"
  guardTerminals: boolean
  notifyOnBlock: boolean
}

/** Today's count, as stored. */
export interface BlockCount {
  /** The local date, `YYYY-MM-DD`. */
  date: string
  count: number
  /** The last refused command, cut to 200 characters. */
  last?: string
}

interface Texts {
  blockedToday: (count: number) => string
  tooltip: string
  lastBlocked: (command: string) => string
  denied: (rule: string) => string
  asked: (rule: string) => string
  askedUnmatched: string
  cannotReject: (rule: string) => string
  terminalDenied: (rule: string) => string
  toastTitle: string
}

const EN: Texts = {
  blockedToday: (count) => `${count} blocked today`,
  tooltip: "Command guard: commands blocked today",
  lastBlocked: (command) => `Last blocked: ${command}`,
  denied: (rule) => `Command guard: the command matches the rule "${rule}".`,
  asked: (rule) =>
    `Command guard: the command matches the rule "${rule}"; please decide.`,
  askedUnmatched: "Command guard asks about every request no rule matches.",
  cannotReject: (rule) =>
    `Command guard: the command matches the rule "${rule}", but the agent offers no way to reject it, so it cannot be allowed automatically; please decide.`,
  terminalDenied: (rule) =>
    `Command guard refused to run this command: it matches the rule "${rule}".`,
  toastTitle: "Command blocked",
}

const ZH_CN: Texts = {
  blockedToday: (count) => `今日拦截 ${count}`,
  tooltip: "危险命令拦截：今天拦截的命令数",
  lastBlocked: (command) => `最近拦截：${command}`,
  denied: (rule) => `危险命令拦截：命令命中规则「${rule}」。`,
  asked: (rule) => `危险命令拦截：命令命中规则「${rule}」，请你决定。`,
  askedUnmatched: "危险命令拦截：没有规则命中的请求一律交给你决定。",
  cannotReject: (rule) =>
    `危险命令拦截：命令命中规则「${rule}」，但 agent 没有提供拒绝选项，请你决定。`,
  terminalDenied: (rule) =>
    `危险命令拦截拒绝执行这条命令：命中规则「${rule}」。`,
  toastTitle: "已拦截命令",
}

function textsFor(locale: string): Texts {
  return locale === "zh-CN" ? ZH_CN : EN
}

/** The local date `YYYY-MM-DD` (the user's day, not UTC's). */
export function localDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function cut(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

function unref(timer: unknown): void {
  if (
    typeof timer === "object" &&
    timer !== null &&
    typeof (timer as { unref?: unknown }).unref === "function"
  ) {
    ;(timer as { unref: () => void }).unref()
  }
}

/** Resolves when the promise settles, or after `ms`, whichever is first. */
function within(promise: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    unref(timer)
    promise.then(
      () => {
        clearTimeout(timer)
        resolve()
      },
      () => {
        clearTimeout(timer)
        resolve()
      }
    )
  })
}

/**
 * The decision that rejects this request: its single `reject_once` option,
 * else its single `reject_always` one. `undefined` when it offers neither
 * (or more than one of a kind, which Codeg would turn into "ask").
 */
export function rejectDecision(
  options: readonly PermissionOption[]
): PermissionDecision | undefined {
  const count = (kind: PermissionOption["kind"]) =>
    options.filter((option) => option.kind === kind).length
  if (count("reject_once") === 1) return "reject_once"
  if (count("reject_always") === 1) return "reject_always"
  return undefined
}

function isBlockCount(value: unknown): value is BlockCount {
  if (value === null || typeof value !== "object") return false
  const record = value as Record<string, unknown>
  return (
    typeof record.date === "string" &&
    typeof record.count === "number" &&
    Number.isInteger(record.count) &&
    record.count >= 0
  )
}

function activateGuard(codeg: Codeg): void {
  let t = textsFor(codeg.locale)

  const readSettings = (
    values: Readonly<Record<string, unknown>>
  ): GuardSettings => {
    const text = typeof values.rules === "string" ? values.rules : ""
    const { rules, problems } = parseRules(text)
    for (const problem of problems) {
      codeg.log.warn(
        `rules, line ${problem.line}: skipped (${problem.reason})`,
        { line: problem.line, text: problem.text }
      )
    }
    return {
      rules,
      unmatchedPermission:
        values.unmatchedPermission === "ask" ? "ask" : "pass",
      // Defaults as in the manifest.
      guardTerminals: values.guardTerminals !== false,
      notifyOnBlock: values.notifyOnBlock === true,
    }
  }

  let settings = readSettings(codeg.settings.initial)
  codeg.settings.onDidChange(({ values }) => {
    settings = readSettings(values)
  })

  // ---- today's count --------------------------------------------------------

  let counter: BlockCount = { date: localDate(), count: 0 }

  const show = (): void => {
    codeg.statusBar.set(STATUS_ITEM, {
      text: t.blockedToday(counter.count),
      icon: "shield-alert",
      tone: counter.count > 0 ? "warning" : "neutral",
      tooltip:
        counter.count > 0 && counter.last !== undefined
          ? `${t.tooltip}\n${t.lastBlocked(counter.last)}`
          : t.tooltip,
    })
  }

  // Codeg's interface language changed: the status bar says it again in
  // the new one.
  codeg.onDidChangeLocale((locale) => {
    t = textsFor(locale)
    show()
  })

  /** Starts a new day's count when the date changed; whether it did. */
  const rollOver = (): boolean => {
    const today = localDate()
    if (counter.date === today) return false
    counter = { date: today, count: 0 }
    return true
  }

  let saving: Promise<void> = Promise.resolve()
  const save = (): Promise<void> => {
    const value: BlockCount = { ...counter }
    saving = saving
      .then(() => codeg.storage.set({ key: COUNT_KEY, value }))
      .then(
        () => undefined,
        (error: unknown) => {
          codeg.log.warn("could not store today's count", {
            error: describe(error),
          })
        }
      )
    return saving
  }

  // Started here, not awaited (host calls wait for the handshake).
  const loaded: Promise<void> = codeg.storage
    .get({ key: COUNT_KEY })
    .then(
      (stored) => {
        if (stored.found && isBlockCount(stored.value)) {
          // Counts made before the stored value arrived are kept on top.
          if (stored.value.date === counter.date) {
            counter = {
              ...stored.value,
              count: stored.value.count + counter.count,
              last: counter.last ?? stored.value.last,
            }
          }
        }
      },
      (error: unknown) => {
        codeg.log.warn("could not read today's count", {
          error: describe(error),
        })
      }
    )
    .then(() => {
      rollOver()
      show()
    })

  const dayCheck = setInterval(() => {
    if (rollOver()) {
      show()
      void save()
    }
  }, DAY_CHECK_MS)
  unref(dayCheck)
  stoppers.add(() => clearInterval(dayCheck))

  /** Counts a refusal; runs inside the hook (storage and ui are allowed). */
  const recordBlock = async (match: RuleMatch): Promise<void> => {
    // Normally long done; a slow store must not hold the hook (a count made
    // before it answers is added to the stored one).
    await within(loaded, STORE_BUDGET_MS)
    rollOver()
    counter = {
      ...counter,
      count: counter.count + 1,
      last: cut(match.command.replace(/\s+/g, " "), 200),
    }
    show()
    await within(save(), STORE_BUDGET_MS)
    if (settings.notifyOnBlock) {
      void codeg.notify
        .toast({
          title: t.toastTitle,
          message: cut(`${match.rule.source}\n${match.command}`, 4000),
          tone: "warning",
        })
        .catch((error: unknown) => {
          codeg.log.warn("could not show the toast", { error: describe(error) })
        })
    }
    codeg.log.info(`blocked a command (rule on line ${match.rule.line})`, {
      rule: match.rule.source,
    })
  }

  // ---- hooks ----------------------------------------------------------------

  codeg.hooks.on("permission.request", async (input) => {
    const current = settings
    const match = matchCommands(
      current.rules,
      commandsOfToolCall(input.toolCall)
    )
    if (match === undefined) {
      if (current.unmatchedPermission === "ask") {
        const output: PermissionRequestOutput = {
          decision: "ask",
          reason: t.askedUnmatched,
        }
        return output
      }
      return undefined
    }
    if (match.rule.action === "ask") {
      const output: PermissionRequestOutput = {
        decision: "ask",
        reason: t.asked(match.rule.source),
      }
      return output
    }
    const decision = rejectDecision(input.options)
    if (decision === undefined) {
      // Nothing to reject with. An `ask` would not stop another extension's
      // allow (Codeg takes the first allow over an ask), so fail the hook:
      // a chain with a failed extension can still reject but never allow
      // (plan §7.4), and the user is asked.
      codeg.log.warn(
        "a deny rule matched, but the request has no reject option",
        {
          rule: match.rule.source,
        }
      )
      throw new CodegError(
        ErrorCode.Conflict,
        t.cannotReject(match.rule.source)
      )
    }
    await recordBlock(match)
    const output: PermissionRequestOutput = {
      decision,
      reason: t.denied(match.rule.source),
    }
    return output
  })

  codeg.hooks.on("hostTool.before", async (input) => {
    const current = settings
    if (!current.guardTerminals || input.tool.kind !== "terminal")
      return undefined
    const match = matchCommands(
      current.rules,
      commandsOfTerminal(input.tool.command, input.tool.args)
    )
    if (match === undefined) return undefined
    await recordBlock(match)
    return { deny: { reason: t.terminalDenied(match.rule.source) } }
  })
}

export default defineExtension({
  activate(codeg) {
    activateGuard(codeg)
  },
  deactivate() {
    for (const stop of stoppers) stop()
    stoppers.clear()
  },
})
