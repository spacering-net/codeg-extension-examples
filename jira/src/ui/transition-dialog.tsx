// Choosing a transition and filling in the fields its screen has: for a
// board drop that several transitions could make, a transition with
// required fields, a launch from the current-issue panel, and a status
// change waiting in Writebacks. Values are sent as Jira's `fields` takes
// them; a field this form cannot fill in says so.

import { useState } from "react"
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  cn,
} from "@spacering-net/codeg-extension/ui"
import { ArrowRight } from "lucide-react"

import type { FieldValues, TransitionField, TransitionInfo } from "../protocol.js"
import { ErrorLine, errorText, useEnv } from "./common.js"

export interface TransitionChoice {
  transitionId: string
  fields: FieldValues
  comment?: string
}

/** How a field is filled in here, or `null` when it cannot be. */
type FieldKind = "option" | "options" | "text" | "number" | "date" | "strings"

export function fieldKind(field: TransitionField): FieldKind | null {
  if (field.allowedValues !== null && field.allowedValues.length > 0) {
    return field.schemaType === "array" ? "options" : "option"
  }
  switch (field.schemaType) {
    case "string":
      return "text"
    case "number":
      return "number"
    case "date":
      return "date"
    case "array":
      return field.itemsType === "string" ? "strings" : null
    default:
      return null
  }
}

/** The fields worth showing: those this form can fill, and required ones. */
function shownFields(transition: TransitionInfo): TransitionField[] {
  return transition.fields.filter((field) => field.required || fieldKind(field) !== null)
}

/** Whether a transition can be run without asking anything. */
export function needsInput(transition: TransitionInfo): boolean {
  return transition.fields.some((field) => field.required)
}

/** `fields` as Jira takes them, from the form's raw values. */
export function fieldValues(
  transition: TransitionInfo,
  raw: Record<string, string | string[]>
): FieldValues {
  const values: FieldValues = {}
  for (const field of transition.fields) {
    const kind = fieldKind(field)
    const value = raw[field.id]
    if (kind === null || value === undefined) continue
    switch (kind) {
      case "option":
        if (typeof value === "string" && value !== "") values[field.id] = { id: value }
        break
      case "options":
        if (Array.isArray(value) && value.length > 0) values[field.id] = value.map((id) => ({ id }))
        break
      case "text":
      case "date":
        if (typeof value === "string" && value.trim() !== "") values[field.id] = value
        break
      case "number":
        if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
          values[field.id] = Number(value)
        }
        break
      case "strings":
        if (typeof value === "string") {
          const items = value.split(/[\s,]+/).filter((item) => item !== "")
          if (items.length > 0) values[field.id] = items
        }
        break
    }
  }
  return values
}

export function TransitionDialog({
  issueKey,
  title,
  transitions,
  initialId,
  allowComment,
  onSubmit,
  onClose,
}: {
  issueKey: string
  /** Overrides the title while a transition is still to be chosen. */
  title?: string
  /** The candidates; one is chosen right away. */
  transitions: TransitionInfo[]
  initialId?: string
  /** Offer a comment to send with it. */
  allowComment: boolean
  /** Runs it; resolves with the fields Jira still misses, or `null`. */
  onSubmit: (choice: TransitionChoice) => Promise<TransitionField[] | null>
  onClose: () => void
}) {
  const { t } = useEnv()
  const [chosenId, setChosenId] = useState<string | undefined>(
    initialId ?? (transitions.length === 1 ? transitions[0]?.id : undefined)
  )
  const [raw, setRaw] = useState<Record<string, string | string[]>>({})
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chosen = transitions.find((transition) => transition.id === chosenId)

  const set = (id: string, value: string | string[]) => setRaw((previous) => ({ ...previous, [id]: value }))

  const submit = async () => {
    if (chosen === undefined) return
    setBusy(true)
    setError(null)
    try {
      const missing = await onSubmit({
        transitionId: chosen.id,
        fields: fieldValues(chosen, raw),
        ...(allowComment && comment.trim() !== "" ? { comment } : {}),
      })
      if (missing === null) onClose()
      else setError(t.stillMissing(missing.map((field) => field.name).join(", ")))
    } catch (failure) {
      setError(errorText(failure, t))
    } finally {
      setBusy(false)
    }
  }

  const fields = chosen === undefined ? [] : shownFields(chosen)
  const blocked = fields.some((field) => field.required && fieldKind(field) === null)

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-md gap-5">
        <DialogHeader>
          <DialogTitle>
            {chosen === undefined
              ? (title ?? t.chooseTransition(issueKey))
              : t.transitionTitle(issueKey, chosen.to.name)}
          </DialogTitle>
          <DialogDescription>
            {chosen === undefined
              ? t.moveChoose(transitions.length)
              : fields.length > 0
                ? t.transitionIntro(chosen.name)
                : null}
          </DialogDescription>
        </DialogHeader>

        {transitions.length > 1 ? (
          <RadioGroup
            value={chosenId ?? ""}
            onValueChange={(value) => setChosenId(value)}
            className="gap-0 overflow-hidden rounded-2xl border border-border"
          >
            {transitions.map((transition) => (
              <label
                key={transition.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border-b border-border px-3 py-2.5 last:border-b-0",
                  transition.id === chosenId && "bg-muted/60"
                )}
              >
                <RadioGroupItem value={transition.id} className="mt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{transition.name}</span>
                  <span className="flex flex-wrap items-center gap-1 text-2xs text-muted-foreground">
                    <ArrowRight className="size-3" aria-hidden />
                    {transition.to.name}
                    {needsInput(transition)
                      ? ` · ${t.needs(
                          transition.fields
                            .filter((field) => field.required)
                            .map((field) => field.name)
                            .join(", ")
                        )}`
                      : null}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>
        ) : null}

        {fields.length > 0 ? (
          <div className="grid gap-4">
            {fields.map((field) => (
              <FieldInput
                key={field.id}
                field={field}
                value={raw[field.id]}
                onChange={(value) => set(field.id, value)}
              />
            ))}
          </div>
        ) : null}

        {allowComment && chosen !== undefined ? (
          <div className="grid gap-1.5">
            <Label htmlFor="transition-comment">{t.comment}</Label>
            <Textarea
              id="transition-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              className="min-h-20"
            />
            <p className="text-2xs text-muted-foreground">{t.commentHint}</p>
          </div>
        ) : null}

        <ErrorLine error={error} />

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button disabled={chosen === undefined || busy || blocked} onClick={() => void submit()}>
            {chosen === undefined ? t.move : t.moveTo(chosen.to.name)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: TransitionField
  value: string | string[] | undefined
  onChange: (value: string | string[]) => void
}) {
  const { t } = useEnv()
  const kind = fieldKind(field)
  const id = `field-${field.id}`
  const label = (
    <Label htmlFor={id}>
      {field.name}
      {field.required ? <span className="text-destructive">*</span> : null}
    </Label>
  )
  if (kind === null) {
    return (
      <div className="grid gap-1.5">
        {label}
        <p className="text-xs text-muted-foreground">{t.fieldElsewhere(field.name)}</p>
      </div>
    )
  }
  const text = typeof value === "string" ? value : ""
  switch (kind) {
    case "option":
      return (
        <div className="grid gap-1.5">
          {label}
          <Select value={text} onValueChange={onChange}>
            <SelectTrigger id={id} className="w-full">
              <SelectValue placeholder={t.choose} />
            </SelectTrigger>
            <SelectContent>
              {(field.allowedValues ?? []).map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )
    case "options": {
      const picked = Array.isArray(value) ? value : []
      return (
        <div className="grid gap-1.5">
          {label}
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {(field.allowedValues ?? []).map((option) => (
              <label key={option.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={picked.includes(option.id)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked === true
                        ? [...picked, option.id]
                        : picked.filter((item) => item !== option.id)
                    )
                  }
                />
                {option.name}
              </label>
            ))}
          </div>
        </div>
      )
    }
    case "text":
      return (
        <div className="grid gap-1.5">
          {label}
          <Textarea id={id} value={text} onChange={(event) => onChange(event.target.value)} className="min-h-16" />
        </div>
      )
    case "number":
    case "date":
    case "strings":
      return (
        <div className="grid gap-1.5">
          {label}
          <Input
            id={id}
            type={kind === "number" ? "number" : kind === "date" ? "date" : "text"}
            value={text}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )
  }
}
