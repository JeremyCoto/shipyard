import { ExternalLink, GitPullRequest } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { columnOf } from "@/lib/stages"
import type { JobCardView } from "@/lib/view-models"
import { AuthorAvatar } from "./author-avatar"
import { CostPill } from "./cost-pill"
import { RiskBadge } from "./risk-badge"
import { SampleBadge } from "./sample-badge"
import { VerdictChip } from "./verdict-chip"

interface JobCardProps {
  job: JobCardView
  /** Reference time for the elapsed counter, passed in so server and client agree. */
  now: Date
  href?: Route
  className?: string
}

export function JobCard({ job, now, href, className }: JobCardProps) {
  const elapsed = formatDuration(elapsedSeconds(job.queuedAt, job.finishedAt, now))
  const title = (
    <>
      <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
    </>
  )
  return (
    <article
      data-column={columnOf(job.stage)}
      className={cn(
        "group relative flex flex-col gap-3 rounded-xl border bg-raised p-3.5 shadow-raised transition-colors",
        "has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring has-[a[data-card-link]:hover]:bg-raised-hover",
        job.stage === "needs_human" && "border-danger/40",
        className,
      )}
    >
      <h3 className="line-clamp-2 text-sm leading-snug font-medium text-text">
        {href ? (
          <Link
            href={href}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {title}
          </Link>
        ) : (
          title
        )}
      </h3>

      <div className="flex flex-wrap items-center gap-1.5">
        <RiskBadge risk={job.risk} />
        {job.isSample && <SampleBadge />}
        {job.round > 1 && (
          <span className="font-mono text-2xs text-text-muted">
            round {job.round}/{job.maxRounds}
          </span>
        )}
      </div>

      {job.chips.length > 0 && (
        <ul aria-label="Checks this round" className="flex flex-wrap gap-1">
          {job.chips.map((chip) => (
            <li key={chip.check}>
              <VerdictChip chip={chip} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2 text-2xs text-text-muted">
        <AuthorAvatar login={job.issueAuthor} />
        <CostPill usd={job.costUsd} />
        <span className="font-mono tabular-nums">
          <span className="sr-only">Elapsed </span>
          {elapsed}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {job.prUrl && (
            <a
              href={job.prUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Pull request for issue ${String(job.issueNumber)}`}
              className="relative z-10 rounded p-1 hover:bg-surface hover:text-text"
            >
              <GitPullRequest aria-hidden className="size-3.5" />
            </a>
          )}
          {job.previewUrl && (
            <a
              href={job.previewUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Preview deploy for issue ${String(job.issueNumber)}`}
              className="relative z-10 rounded p-1 hover:bg-surface hover:text-text"
            >
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          )}
        </span>
      </div>
    </article>
  )
}
