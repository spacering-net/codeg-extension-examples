// Reading the inputs of requests and tools (they arrive as `unknown`).

import { CodegError, ErrorCode } from "@spacering-net/codeg-extension"

import { isIssueKey } from "./site.js"

export type Input = Record<string, unknown>

export function asInput(value: unknown): Input {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Input)
    : {}
}

function invalid(message: string): CodegError {
  return new CodegError(ErrorCode.InvalidParams, message)
}

export function optString(input: Input, name: string): string | undefined {
  const value = input[name]
  return typeof value === "string" ? value : undefined
}

export function reqString(input: Input, name: string): string {
  const value = optString(input, name)
  if (value === undefined || value.trim() === "") throw invalid(`\`${name}\` is required`)
  return value
}

export function optBool(input: Input, name: string): boolean | undefined {
  const value = input[name]
  return typeof value === "boolean" ? value : undefined
}

export function optStringArray(input: Input, name: string): string[] | undefined {
  const value = input[name]
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw invalid(`\`${name}\` must be a list of strings`)
  }
  return value as string[]
}

export function optObject(input: Input, name: string): Input | undefined {
  const value = input[name]
  if (value === undefined || value === null) return undefined
  if (typeof value !== "object" || Array.isArray(value)) {
    throw invalid(`\`${name}\` must be an object`)
  }
  return value as Input
}

export function reqKey(input: Input, name = "key"): string {
  const key = optString(input, name)
  if (!isIssueKey(key)) throw invalid(`\`${name}\` must be an issue key like PROJ-123`)
  return key
}

/** A Jira label: no spaces. */
export function checkLabels(labels: string[]): string[] {
  for (const label of labels) {
    if (label === "" || /\s/.test(label) || label.length > 255) {
      throw invalid(`"${label}" is not a valid Jira label (no spaces, 1–255 characters)`)
    }
  }
  return labels
}

/** A numeric Jira id (status, transition, attachment, board, …). */
export function reqId(input: Input, name: string): string {
  const value = input[name]
  const id = typeof value === "number" ? String(value) : optString(input, name)
  if (id === undefined || !/^\d{1,18}$/.test(id)) throw invalid(`\`${name}\` must be a numeric id`)
  return id
}
