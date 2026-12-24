import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Route } from "next"
import { IntentLink } from "@/components/layout/intent-link"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import type { JobCardView } from "@/lib/view-models"
import { CostPill } from "./cost-pill"
import { RiskBadge } from "./risk-badge"
import { SampleBadge } from "./sample-badge"
import { StageBadge } from "./stage-badge"
import { WaitingAskLine } from "./waiting-ask-line"

interface JobRowProps {
  job: JobCardView
  now: Date
  /** Show what a paused job asks, under its title. */
  showAsk?: boolean
  className?: string
}

/** One job as a list row: dense enough to scan, the whole row opens the job. */
export function JobRow({ job, now, showAsk = false, className }: JobRowProps) {
  const elapsed = formatDuration(elapsedSeconds(job.queuedAt, job.finishedAt, now))
  return (
    // The row lays out by its own width, not the viewport's: beside the sidebar on a tablet it
    // stacks, so the title is never squeezed out by the badges.
    <article
      className={cn(
        "group @container relative gutter-x py-3 transition-colors hover:bg-(--hover-tint) has-[a:focus-visible]:bg-(--hover-tint) has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-focus",
        className,
      )}
    >
      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-4">
        <h3 className="min-w-0 flex-1 truncate text-body font-medium text-text">
          <IntentLink
            href={`/jobs/${job.slug}` as Route}
            className="outline-none after:absolute after:inset-0"
          >
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </IntentLink>
        </h3>
        {/* Wide rows line their facts up in fixed columns, like a table: every risk, stage, cost
            and time sits under the one above it. */}
        <div className="flex flex-wrap items-center gap-2 @2xl:grid @2xl:grid-cols-[5.5rem_7.5rem_8rem_4.5rem_4.5rem_1rem] @2xl:justify-items-start @2xl:gap-3">
          <span className="contents @2xl:block">{job.isSample && <SampleBadge />}</span>
          <RiskBadge risk={job.risk} />
          <StageBadge stage={job.stage} />
          {/* Narrow rows keep cost and time together on the right, and the time keeps the width
              of its longest value ("12d 23h"): a ticking clock never moves them to a new line. */}
          <span className="ml-auto flex items-center gap-2 @2xl:contents">
            <CostPill usd={job.costUsd} />
            <span
              data-volatile
              className="min-w-[7ch] text-right font-mono text-footnote text-text-muted tabular-nums @2xl:min-w-0 @2xl:justify-self-end"
            >
              <span className="sr-only">Elapsed </span>
              {elapsed}
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className="hidden size-4 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text @2xl:block"
          />
        </div>
      </div>
      {showAsk && job.waiting ? <WaitingAskLine ask={job.waiting} className="mt-2" /> : null}
    </article>
  )
}
