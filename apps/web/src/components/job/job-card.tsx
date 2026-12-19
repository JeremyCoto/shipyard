import { ExternalLink, GitPullRequest } from "lucide-react"
import type { Route } from "next"
import { cn } from "@/lib/utils"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { cardStageBadge, columnOf, isWaiting } from "@/lib/stages"
import type { JobCardView } from "@/lib/view-models"
import { AuthorAvatar } from "./author-avatar"
import { CostPill } from "./cost-pill"
import { RiskBadge } from "./risk-badge"
import { SampleBadge } from "./sample-badge"
import { StageBadge } from "./stage-badge"
import { VerdictChip } from "./verdict-chip"
import { WaitingAskLine } from "./waiting-ask-line"
import { IntentLink } from "@/components/layout/intent-link"
import { Hint } from "@/components/ui/hint"

// Tags inside a card are one step smaller than on a page, so a narrow column keeps one row.
const TAG = "h-5 gap-1 px-2 text-caption [&_svg]:size-3"

interface JobCardProps {
  job: JobCardView
  /** Reference time for the elapsed counter, passed in so server and client agree. */
  now: Date
  href?: Route
  className?: string
}

export function JobCard({ job, now, href, className }: JobCardProps) {
  const elapsed = formatDuration(elapsedSeconds(job.queuedAt, job.finishedAt, now))
  const stageBadge = cardStageBadge(job.stage)
  const title = (
    <>
      <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
    </>
  )
  return (
    <article
      data-column={columnOf(job.stage)}
      className={cn(
        "group relative flex pressable flex-col gap-2 rounded-xl border bg-raised p-3 shadow-card",
        "has-[a[data-card-link]:focus-visible]:outline-2 has-[a[data-card-link]:focus-visible]:outline-offset-2 has-[a[data-card-link]:focus-visible]:outline-focus has-[a[data-card-link]:hover]:border-(--hairline-strong) has-[a[data-card-link]:hover]:shadow-panel",
        job.stage === "needs_human" && "border-danger/30",
        className,
      )}
    >
      <h3 className="line-clamp-2 text-label font-medium text-text">
        {href ? (
          <IntentLink
            href={href}
            data-card-link
            className="outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {title}
          </IntentLink>
        ) : (
          title
        )}
      </h3>

      <div className="flex flex-wrap items-center gap-1">
        {stageBadge ? <StageBadge stage={stageBadge} className={TAG} /> : null}
        <RiskBadge risk={job.risk} className={TAG} />
        {job.isSample && <SampleBadge className={TAG} />}
        {job.round > 1 && (
          <span className="font-mono text-caption text-text-muted tabular-nums">
            round {job.round}/{job.maxRounds}
          </span>
        )}
      </div>

      {job.waiting && isWaiting(job.stage) ? <WaitingAskLine ask={job.waiting} /> : null}

      {job.chips.length > 0 && (
        <ul aria-label="Checks this round" className="flex flex-wrap gap-1">
          {job.chips.map((chip) => (
            <li key={chip.check}>
              <VerdictChip chip={chip} />
            </li>
          ))}
        </ul>
      )}

      {/* Secondary details stay quiet until the card is pointed at or focused. They stay in
          place, because hiding them would move the cards below and hide them on touch screens. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-text-muted transition-colors group-focus-within:text-text group-hover:text-text">
        <AuthorAvatar login={job.issueAuthor} />
        <CostPill usd={job.costUsd} />
        <span data-volatile className="font-mono whitespace-nowrap tabular-nums">
          <span className="sr-only">Elapsed </span>
          {elapsed}
        </span>
        <span className="ml-auto flex items-center">
          {job.isSample && job.prNumber !== undefined ? (
            <Hint label="Sample job: this pull request exists only in the sample data">
              <span className="flex h-7 items-center gap-1 px-1 font-mono text-caption tabular-nums">
                <GitPullRequest aria-hidden className="size-4" />
                <span className="sr-only">Pull request </span>#{job.prNumber}
              </span>
            </Hint>
          ) : null}
          {job.prUrl && !job.isSample && (
            <a
              href={job.prUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Pull request for issue ${String(job.issueNumber)}`}
              className="relative z-10 flex size-7 touch-target items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-text"
            >
              <GitPullRequest aria-hidden className="size-4" />
            </a>
          )}
          {job.previewUrl && (
            <a
              href={job.previewUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Preview deploy for issue ${String(job.issueNumber)}`}
              className="relative z-10 flex size-7 touch-target items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-text"
            >
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </span>
      </div>
    </article>
  )
}
