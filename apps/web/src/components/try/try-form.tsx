"use client"

import { ArrowRight, LoaderCircle } from "lucide-react"
import { useActionState, useState } from "react"
import { submitTry, type TryFormState } from "@/app/try/actions"
import { Button } from "@/components/ui/button"
import { LocalMoment } from "@/components/ui/local-moment"
import { TRY_TEMPLATES } from "@/lib/try/templates"
import { cn } from "@/lib/utils"
import { tryErrorMessage } from "./try-messages"

interface TryFormProps {
  /** Why nothing can be sent now (paused, budget, already asked), or null. */
  blockedReason: string | null
  /** When the visitor may ask again, if their last request is what blocks them. */
  retryAt: string | null
  /** The server's clock, so "in 23 h" reads the same before and after the page loads. */
  now: Date
}

const INITIAL: TryFormState = { error: null }

/** The curated requests as one radio group, and the button that opens the chosen one. */
export function TryForm({ blockedReason, retryAt, now }: TryFormProps) {
  const [state, action, pending] = useActionState(submitTry, INITIAL)
  // Nothing is picked for the visitor: the button opens only what they chose themselves.
  const [choice, setChoice] = useState<string | null>(null)
  const disabled = pending || blockedReason !== null
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">Pick a request</legend>
        {/* The rules above and below run edge to edge like every section's; the grid only draws
            the dividers between its cells. */}
        <div className="-mx-(--gutter) border-y px-(--gutter)">
          <ul className="hairline-grid grid-cols-1 lg:grid-cols-2 min-[120rem]:grid-cols-3">
            {TRY_TEMPLATES.map((t) => {
              const selected = choice === t.id
              return (
                <li key={t.id}>
                  <label
                    className={cn(
                      "group -mx-4 flex h-full min-h-11 cursor-pointer items-start gap-3 px-4 py-4 transition-colors",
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
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={disabled || choice === null}>
          {pending ? (
            <LoaderCircle aria-hidden strokeWidth={1.5} className="animate-spin" />
          ) : (
            <ArrowRight aria-hidden strokeWidth={1.5} />
          )}
          {pending ? "Opening the issue…" : "Open the issue"}
        </Button>
        <p aria-live="polite" className="text-label text-pretty">
          {state.error ? (
            <span className="text-danger">
              {tryErrorMessage(state.error)}
              <AskAgain
                at={state.error === "account_limit" ? state.retryAt : undefined}
                now={now}
              />
            </span>
          ) : blockedReason ? (
            <span className="text-text-muted">
              {blockedReason}
              <AskAgain at={retryAt ?? undefined} now={now} />
            </span>
          ) : choice === null ? (
            <span className="text-text-muted">Pick a request to open it.</span>
          ) : null}
        </p>
      </div>
    </form>
  )
}

function AskAgain({ at, now }: { at: string | undefined; now: Date }) {
  if (!at) return null
  return (
    <>
      {" "}
      You can ask again <LocalMoment at={at} mode="until" now={now} />.
    </>
  )
}
