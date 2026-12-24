import { UserRound } from "lucide-react"
import type { ReactNode } from "react"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { WAITING_LABEL, WAITING_OPTIONS, type WaitingAsk } from "@/lib/waiting"
import { InlineCode } from "./inline-code"

const TITLE_ID = "waiting-on-a-person"

/**
 * The first thing a paused job's page shows: why the factory stopped, the one question it asks
 * and what the person can do about it.
 */
interface WaitingPanelProps {
  ask: WaitingAsk
  /** When the job stopped, and the time to measure the wait against. */
  since: string
  now: Date
  /** The one thing to do next, such as opening the pull request; shown under the question. */
  action?: ReactNode
}

export function WaitingPanel({ ask, since, now, action }: WaitingPanelProps) {
  return (
    <section aria-labelledby={TITLE_ID} data-tour="waiting" className="border-b gutter-x py-6">
      {/* Side by side the options would outgrow the question on a wide screen, so from 2xl they
          become one strip of equal columns under it. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 2xl:grid-cols-1 2xl:gap-5">
        <div className="flex min-w-0 flex-col gap-3">
          <header className="flex flex-wrap items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-danger/6 text-danger">
              <UserRound aria-hidden className="size-4" />
            </span>
            <h2 id={TITLE_ID} className="text-label font-semibold text-danger">
              Waiting on a person
            </h2>
            <span className="inline-flex h-6 items-center rounded-md border border-danger/30 px-2 text-caption text-text-muted">
              {WAITING_LABEL[ask.kind]}
            </span>
            <span data-volatile className="font-mono text-caption text-text-muted tabular-nums">
              for {formatDuration(elapsedSeconds(since, null, now))}
            </span>
          </header>
          {ask.question ? (
            <p className="text-headline text-pretty text-text">
              <InlineCode text={ask.question} />
            </p>
          ) : null}
          <p className="max-w-[72ch] text-label text-pretty text-text-muted">
            <span className="font-medium text-text">Why: </span>
            <InlineCode text={ask.reason} />
          </p>
          {action ? <div className="flex flex-wrap items-center gap-2 pt-1">{action}</div> : null}
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-caption font-medium tracking-wide text-text-muted uppercase">
            What a person can do
          </h3>
          <ul className="divide-y border-y 2xl:grid 2xl:auto-cols-fr 2xl:grid-flow-col 2xl:divide-x 2xl:divide-y-0">
            {WAITING_OPTIONS[ask.kind].map((option) => (
              <li
                key={option.label}
                className="flex flex-col gap-1 py-2 2xl:px-4 2xl:py-3 2xl:first:pl-0"
              >
                <span className="text-label font-medium text-text">{option.label}</span>
                <span className="text-footnote text-text-muted">
                  <InlineCode text={option.how} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
