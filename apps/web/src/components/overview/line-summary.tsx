import type { Route } from "next"
import { connection } from "next/server"
import type { ReactNode } from "react"
import { IntentLink } from "@/components/layout/intent-link"
import { StageBadge } from "@/components/job/stage-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { summarizeLine } from "@/lib/stages"
import { cn } from "@/lib/utils"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

const TITLE_ID = "line-now"

const plural = (n: number, word: string) => `${String(n)} ${word}${n === 1 ? "" : "s"}`

/** The line in three numbers and its last move, beside the overview's statement. */
export async function LineSummary() {
  await connection()
  const includeSamples = await resolveIncludeSamples(undefined)
  const jobs = await getJobCards(includeSamples)
  const { inFlight, queued, waiting, waitingDecision, waitingInfo, merged, latest } =
    summarizeLine(jobs)
  const stats = [
    {
      label: "In flight",
      value: inFlight,
      alert: false,
      detail:
        queued > 0
          ? `Agents or checks at work · ${String(queued)} queued`
          : "Agents or checks at work",
    },
    {
      label: "Waiting on a person",
      value: waiting,
      alert: waiting > 0,
      detail: `${plural(waitingDecision, "decision")} · ${String(waitingInfo)} missing info`,
    },
    { label: "Merged", value: merged, alert: false, detail: "Shipped to main" },
  ]

  return (
    <SummaryFrame note={includeSamples ? "Sample data" : "Live"}>
      <dl className="divide-y border-y">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2"
          >
            <dt className="text-label text-text">{stat.label}</dt>
            <dd className="col-start-1 row-start-2 text-caption text-text-muted">{stat.detail}</dd>
            <dd
              data-stat-value
              className={cn(
                "col-start-2 row-span-2 row-start-1 text-title-2 tabular-nums",
                stat.alert ? "text-danger" : "text-text",
              )}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-caption text-text-muted">Last move</p>
        {latest ? (
          <>
            <IntentLink
              href={`/jobs/${latest.slug}` as Route}
              title={latest.issueTitle}
              className="flex touch-target min-w-0 items-center rounded-sm text-label font-medium text-text hover:underline"
            >
              <span className="truncate">
                <span className="font-mono text-text-muted">#{latest.issueNumber}</span>{" "}
                {latest.issueTitle}
              </span>
            </IntentLink>
            <p className="flex flex-wrap items-center gap-2 text-footnote text-text-muted">
              <StageBadge stage={latest.stage} />
              <span data-volatile className="font-mono tabular-nums">
                {formatDuration(elapsedSeconds(latest.updatedAt, null, new Date()))} ago
              </span>
            </p>
          </>
        ) : (
          <p className="text-label text-text-muted">Nothing has moved yet.</p>
        )}
      </div>
    </SummaryFrame>
  )
}

/** Same shape as the summary, so nothing moves when the numbers arrive. */
/** Each bar sits in a box of its text's line height, so the real rows replace it without a shift. */
export function LineSummarySkeleton() {
  return (
    <SummaryFrame note={null}>
      <div className="divide-y border-y">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-2">
            <div className="flex flex-col">
              <div className="flex h-5 items-center">
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="flex h-4 items-center">
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
            <div className="flex h-7 items-center">
              <Skeleton className="h-6 w-6" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex h-4 items-center">
          <Skeleton className="h-3 w-20" />
        </div>
        <div className="flex h-5 touch-target items-center">
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-6 w-32" />
      </div>
    </SummaryFrame>
  )
}

function SummaryFrame({ note, children }: { note: string | null; children: ReactNode }) {
  return (
    <section aria-labelledby={TITLE_ID} data-tour="glance" className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4">
        <h2 id={TITLE_ID} className="text-label font-semibold text-text">
          At a glance
        </h2>
        {note ? <p className="font-mono text-caption text-text-muted">{note}</p> : null}
      </header>
      {children}
    </section>
  )
}
