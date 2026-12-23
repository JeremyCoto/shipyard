import { ArrowRight, CircleDot, ExternalLink } from "lucide-react"
import type { Route } from "next"
import { IntentLink } from "@/components/layout/intent-link"
import { RelativeTime } from "@/components/job/relative-time"
import { Button } from "@/components/ui/button"
import { RequestPoller } from "./request-poller"

export interface RequestView {
  readonly title: string
  readonly createdAt: string
  readonly issueNumber: number | null
  readonly issueUrl: string | null
  /** Set once the factory has picked the issue up. */
  readonly jobSlug: string | null
}

/** The visitor's latest request: the issue it opened and, once it exists, its live job. */
export function RequestStatus({ request, now }: { request: RequestView; now: Date }) {
  const waiting = request.issueNumber !== null && request.jobSlug === null
  return (
    <div className="flex flex-col gap-3 py-2 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <CircleDot aria-hidden strokeWidth={1.5} className="mt-1 size-4 shrink-0 text-text-muted" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-label font-medium text-pretty text-text">{request.title}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-label text-text-muted">
            <span>Requested</span>
            <RelativeTime at={request.createdAt} now={now} />
            {request.issueUrl && request.issueNumber !== null ? (
              <a
                href={request.issueUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
              >
                <span className="font-mono">#{request.issueNumber}</span> on GitHub
                <ExternalLink aria-hidden className="size-3" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </p>
          <p aria-live="polite" className="text-footnote text-text-muted">
            {request.jobSlug
              ? "The factory picked it up. Follow every step live."
              : waiting
                ? "Waiting for the factory to pick it up. This takes a few seconds."
                : "The issue is being opened."}
          </p>
        </div>
      </div>
      {request.jobSlug ? (
        <Button asChild variant="outline">
          <IntentLink href={`/jobs/${request.jobSlug}` as Route}>
            Follow the job
            <ArrowRight aria-hidden strokeWidth={1.5} />
          </IntentLink>
        </Button>
      ) : null}
      {waiting ? <RequestPoller /> : null}
    </div>
  )
}
