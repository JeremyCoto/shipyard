"use client"

import { ArrowRight, LoaderCircle } from "lucide-react"
import { useActionState, useState } from "react"
import { submitTry, type TryFormState } from "@/app/try/actions"
import { Button } from "@/components/ui/button"
import { TRY_TEMPLATES } from "@/lib/try/templates"
import { cn } from "@/lib/utils"
import { tryErrorMessage } from "./try-messages"

interface TryFormProps {
  /** Why nothing can be sent now (paused, budget, already asked), or null. */
  blockedReason: string | null
}

const INITIAL: TryFormState = { error: null }

/** The curated requests as one radio group, and the button that opens the chosen one. */
export function TryForm({ blockedReason }: TryFormProps) {
  const [state, action, pending] = useActionState(submitTry, INITIAL)
  const [choice, setChoice] = useState<string>(TRY_TEMPLATES[0].id)
  const disabled = pending || blockedReason !== null
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">Pick a request</legend>
        <ul className="grid border-t lg:grid-cols-2">
          {TRY_TEMPLATES.map((t) => {
            const selected = choice === t.id
            return (
              <li key={t.id} className="border-b lg:odd:border-r">
                <label
                  className={cn(
                    "group flex h-full cursor-pointer items-start gap-3 px-3 py-4 transition-colors",
                    "hover:bg-(--hover-tint) has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-focus has-[input:focus-visible]:ring-inset",
                    selected && "bg-(--hover-tint)",
                    disabled && "cursor-not-allowed opacity-70",
                  )}
                >
                  <input
                    type="radio"
                    name="template"
                    value={t.id}
                    checked={selected}
                    onChange={() => {
                      setChoice(t.id)
                    }}
                    className="mt-1 size-4 shrink-0 accent-(--foreground) outline-none"
                  />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-label font-medium text-text">{t.title}</span>
                    <span className="text-label text-pretty text-text-muted">{t.summary}</span>
                    <span className="text-footnote text-pretty text-text-faint">{t.shows}</span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={disabled}>
          {pending ? (
            <LoaderCircle aria-hidden strokeWidth={1.5} className="animate-spin" />
          ) : (
            <ArrowRight aria-hidden strokeWidth={1.5} />
          )}
          {pending ? "Opening the issue…" : "Open the issue"}
        </Button>
        <p aria-live="polite" className="text-label text-pretty">
          {state.error ? (
            <span className="text-danger">{tryErrorMessage(state.error, state.retryAt)}</span>
          ) : blockedReason ? (
            <span className="text-text-muted">{blockedReason}</span>
          ) : null}
        </p>
      </div>
    </form>
  )
}
