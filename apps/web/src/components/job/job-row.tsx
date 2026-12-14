import { ChevronRight } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import type { JobCardView } from "@/lib/view-models"
import { CostPill } from "./cost-pill"
import { RiskBadge } from "./risk-badge"
import { SampleBadge } from "./sample-badge"
import { StageBadge } from "./stage-badge"

interface JobRowProps {
  job: JobCardView
  now: Date
}

/** One job as a list row: dense enough to scan, the whole row opens the job. */
export function JobRow({ job, now }: JobRowProps) {
  const elapsed = formatDuration(elapsedSeconds(job.queuedAt, job.finishedAt, now))
  return (
    <article className="group relative flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-white/[0.03] has-[a:focus-visible]:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-text">
        <Link
          href={`/jobs/${job.slug}` as Route}
          className="outline-none after:absolute after:inset-0 focus-visible:underline"
        >
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </Link>
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        {job.isSample && <SampleBadge />}
        <RiskBadge risk={job.risk} />
        <StageBadge stage={job.stage} />
        <CostPill usd={job.costUsd} />
        <span className="w-14 text-right font-mono text-2xs text-text-muted tabular-nums">
          <span className="sr-only">Elapsed </span>
          {elapsed}
        </span>
        <ChevronRight
          aria-hidden
          className="hidden size-4 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text sm:block"
        />
      </div>
    </article>
  )
}
