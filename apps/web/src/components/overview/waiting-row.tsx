import type { Route } from "next"
import { IntentLink } from "@/components/layout/intent-link"
import { StatusGlyph } from "@/components/job/status-glyph"
import { askLead } from "@/components/job/waiting-ask-line"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import type { JobCardView } from "@/lib/view-models"

/** A paused job in two lines: what it is, then what it waits for and how long it has waited. */
export function WaitingRow({ job, now }: { job: JobCardView; now: Date }) {
  const ask = job.waiting
  const waited = formatDuration(elapsedSeconds(job.updatedAt, null, now))
  return (
    <article className="group relative flex h-full flex-col justify-center gap-1 gutter-x transition-colors hover:bg-(--hover-tint) has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-focus">
      <h3 className="truncate text-label font-medium text-text">
        <IntentLink
          href={`/jobs/${job.slug}` as Route}
          className="outline-none after:absolute after:inset-0"
        >
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </IntentLink>
      </h3>
      <p className="flex min-w-0 items-center gap-2 text-footnote text-text-muted">
        <StatusGlyph tone="human" className="shrink-0 text-danger" />
        {ask ? (
          <span className="min-w-0 truncate">
            <span className="font-medium text-text">{askLead(ask)}:</span>{" "}
            {(ask.question ?? ask.reason).replaceAll("`", "")}
          </span>
        ) : (
          <span className="min-w-0 truncate">Waiting on a person</span>
        )}
        <span data-volatile className="ml-auto shrink-0 pl-2 font-mono tabular-nums">
          <span className="sr-only">Waiting for </span>
          {waited}
        </span>
      </p>
    </article>
  )
}
