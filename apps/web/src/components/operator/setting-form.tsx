"use client"

import { useActionState, useId } from "react"
import { updateSetting, type OperatorFormState } from "@/app/operator/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const IDLE: OperatorFormState = { status: "idle", message: "" }

interface NumberSettingProps {
  field: "concurrency" | "dailyBudgetUsd" | "totalBudgetUsd"
  label: string
  hint: string
  value: number
  min: number
  max: number
  step: number
  prefix?: string
}

/** One numeric setting with its own save button, so each change is deliberate and logged. */
export function NumberSetting({
  field,
  label,
  hint,
  value,
  min,
  max,
  step,
  prefix,
}: NumberSettingProps) {
  const [state, action, pending] = useActionState(updateSetting, IDLE)
  const id = useId()
  return (
    <form action={action} className="flex flex-col gap-2 py-4">
      <input type="hidden" name="field" value={field} />
      <label htmlFor={id} className="text-label font-medium text-text">
        {label}
      </label>
      <p id={`${id}-hint`} className="text-footnote text-pretty text-text-muted">
        {hint}
      </p>
      <div className="flex items-center gap-2">
        {prefix ? <span className="text-label text-text-muted">{prefix}</span> : null}
        <Input
          id={id}
          name="value"
          type="number"
          inputMode="decimal"
          defaultValue={value}
          min={min}
          max={max}
          step={step}
          required
          aria-describedby={`${id}-hint ${id}-status`}
          className="w-28 font-mono tabular-nums"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      <Status id={`${id}-status`} state={state} />
    </form>
  )
}

/** The kill switch: one button whose label says what it will do. */
export function KillSwitch({ paused }: { paused: boolean }) {
  const [state, action, pending] = useActionState(updateSetting, IDLE)
  return (
    <form action={action} className="flex flex-col gap-2 py-4">
      <input type="hidden" name="field" value="paused" />
      <input type="hidden" name="value" value={paused ? "false" : "true"} />
      <p className="text-label font-medium text-text">Kill switch</p>
      <p className="text-footnote text-pretty text-text-muted">
        {paused
          ? "Paused: labelled issues wait in the queue. Jobs already running finish."
          : "Running: labelled issues start as soon as a slot is free."}
      </p>
      <div>
        <Button type="submit" variant={paused ? "default" : "destructive"} disabled={pending}>
          {pending ? "Saving…" : paused ? "Resume the factory" : "Pause the factory"}
        </Button>
      </div>
      <Status state={state} />
    </form>
  )
}

function Status({ state, id }: { state: OperatorFormState; id?: string }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        "min-h-5 text-footnote",
        state.status === "error" ? "text-danger" : "text-text-muted",
      )}
    >
      {state.message}
    </p>
  )
}
