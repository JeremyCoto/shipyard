import { ChevronRight } from "lucide-react"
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
}

/** One job as a list row: dense enough to scan, the whole row opens the job. */
export function JobRow({ job, now, showAsk = false }: JobRowProps) {
  const elapsed = formatDuration(elapsedSeconds(job.queuedAt, job.finishedAt, now))
  return (
    // The row lays out by its own width, not the viewport's: beside the sidebar on a tablet it
    // stacks, so the title is never squeezed out by the badges.
    <article className="group @container relative gutter-x py-3 transition-colors hover:bg-white/[0.03] has-[a:focus-visible]:bg-white/[0.03] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-accent">
      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-4">
        <h3 className="min-w-0 flex-1 truncate text-body font-medium text-text">
          <IntentLink
            href={`/jobs/${job.slug}` as Route}
            className="outline-none after:absolute after:inset-0"
          >
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </IntentLink>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {job.isSample && <SampleBadge />}
          <RiskBadge risk={job.risk} />
          <StageBadge stage={job.stage} />
          <CostPill usd={job.costUsd} />
          <span
            data-volatile
            className="font-mono text-footnote text-text-muted tabular-nums @2xl:w-16 @2xl:text-right"
          >
            <span className="sr-only">Elapsed </span>
            {elapsed}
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
