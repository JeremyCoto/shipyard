import { ArrowRight, GitPullRequest, PlayCircle, UserCheck, UserRound } from "lucide-react"
import type { Metadata, Route } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { InlineCode } from "@/components/job/inline-code"
import { RiskBadge } from "@/components/job/risk-badge"
import { SampleBadge } from "@/components/job/sample-badge"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Skeleton } from "@/components/ui/skeleton"
import { InboxKeys } from "@/components/waiting/inbox-keys"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { waitingOnPerson } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { JobCardView } from "@/lib/view-models"
import { WAITING_LABEL, WAITING_OPTIONS } from "@/lib/waiting"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

export const metadata: Metadata = {
  title: "Waiting on a person",
  description: "Shipyard jobs paused until a person decides, answers or retries them.",
}

type Params = Record<string, string | string[] | undefined>

interface WaitingPageProps {
  searchParams: Promise<Params>
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export default function WaitingPage({ searchParams }: WaitingPageProps) {
  return (
    <PageContainer>
      <PageHeader
        title="Waiting on a person"
        description="Jobs the factory paused for a decision, an answer or a retry. The longest wait comes first."
      />
      <Suspense fallback={<InboxSkeleton />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  )
}

async function Inbox({ searchParams }: WaitingPageProps) {
  await connection()
  const params = await searchParams
  const samples = first(params.samples)
  const requested = samples === "1" ? true : samples === "0" ? false : undefined
  const includeSamples = await resolveIncludeSamples(requested)
  const jobs = waitingOnPerson(await getJobCards(includeSamples)).toSorted(
    (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
  )
  if (jobs.length === 0) {
    return (
      <div className="gutter-x py-8">
        <EmptyState
          headingLevel={2}
          icon={UserCheck}
          title="Nobody is waiting"
          description="When a job needs a decision, an answer or a retry, it lands here first."
          action={
            <Button variant="outline" asChild>
              <IntentLink href="/board">Open the board</IntentLink>
            </Button>
          }
        />
      </div>
    )
  }
  const asked = first(params.job)
  const selected = jobs.find((job) => job.slug === asked) ?? jobs[0]
  const now = new Date()
  const query = (slug: string) => {
    const next = new URLSearchParams({ job: slug })
    if (requested !== undefined) next.set("samples", requested ? "1" : "0")
    return `/waiting?${next.toString()}`
  }
  const hrefs = Object.fromEntries(jobs.map((job) => [job.slug, query(job.slug)]))

  return (
    <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <InboxKeys slugs={jobs.map((j) => j.slug)} selected={selected?.slug ?? null} hrefs={hrefs} />
      <nav aria-label="Waiting jobs" className="border-b lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2 gutter-x py-3 lg:px-4">
          <p className="text-footnote text-text-muted">
            {jobs.length} {jobs.length === 1 ? "job" : "jobs"} waiting
          </p>
          <p
            aria-hidden
            className="hidden items-center gap-1 text-footnote text-text-faint lg:flex pointer-coarse:hidden"
          >
            <Kbd>j</Kbd>
            <Kbd>k</Kbd>
            <span className="mr-2">move</span>
            <Kbd>↵</Kbd>
            <span>open</span>
          </p>
        </div>
        <ul className="divide-y border-t">
          {jobs.map((job) => (
            <li key={job.id}>
              <InboxItem
                job={job}
                href={hrefs[job.slug] as Route}
                current={job.slug === selected?.slug}
                now={now}
              />
            </li>
          ))}
        </ul>
      </nav>
      {selected ? <InboxDetail job={selected} now={now} /> : null}
    </div>
  )
}

interface InboxItemProps {
  job: JobCardView
  href: Route
  current: boolean
  now: Date
}

function InboxItem({ job, href, current, now }: InboxItemProps) {
  const kind = job.waiting?.kind ?? "decision"
  return (
    <IntentLink
      href={href}
      scroll={false}
      replace
      data-inbox-item={job.slug}
      aria-current={current ? "true" : undefined}
      className={cn(
        "flex min-h-11 flex-col gap-1 hover-surface gutter-x py-3 lg:px-4",
        "outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset",
        current && "bg-raised-hover",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <UserRound aria-hidden className="size-4 shrink-0 text-danger" />
        <span className="truncate text-label font-medium text-text">
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </span>
      </span>
      <span className="flex items-center gap-2 pl-6 text-footnote text-text-muted">
        <span>{WAITING_LABEL[kind]}</span>
        <span aria-hidden className="text-text-faint">
          ·
        </span>
        <span data-volatile className="font-mono tabular-nums">
          <span className="sr-only">waiting for </span>
          {formatDuration(elapsedSeconds(job.updatedAt, null, now))}
        </span>
      </span>
    </IntentLink>
  )
}

function InboxDetail({ job, now }: { job: JobCardView; now: Date }) {
  const ask = job.waiting
  const kind = ask?.kind ?? "decision"
  return (
    <section
      aria-labelledby="inbox-detail"
      aria-live="polite"
      className="flex min-w-0 flex-col gap-6 gutter-x py-6 lg:max-w-4xl lg:px-8"
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 items-center gap-1 rounded-md border border-danger/30 bg-danger/6 px-2 text-footnote font-medium text-danger">
            <UserRound aria-hidden className="size-3.5" />
            {WAITING_LABEL[kind]}
          </span>
          <RiskBadge risk={job.risk} />
          {job.isSample ? <SampleBadge /> : null}
          <span data-volatile className="font-mono text-footnote text-text-muted tabular-nums">
            for {formatDuration(elapsedSeconds(job.updatedAt, null, now))}
          </span>
        </div>
        <h2 id="inbox-detail" className="text-title text-balance text-text">
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </h2>
      </header>

      {ask?.question ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-footnote font-medium text-text-muted">The question</h3>
          <p className="text-headline text-pretty text-text">
            <InlineCode text={ask.question} />
          </p>
        </div>
      ) : null}
      {ask ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-footnote font-medium text-text-muted">Why it stopped</h3>
          <p className="max-w-[72ch] text-body text-pretty text-text">
            <InlineCode text={ask.reason} />
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="text-footnote font-medium text-text-muted">What a person can do</h3>
        <ul className="divide-y border-y">
          {WAITING_OPTIONS[kind].map((option) => (
            <li key={option.label} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6">
              <span className="w-36 shrink-0 text-label font-medium text-text">{option.label}</span>
              <span className="text-label text-text-muted">
                <InlineCode text={option.how} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild>
          <IntentLink href={`/jobs/${job.slug}` as Route} aria-keyshortcuts="Enter">
            Open the job
            <ArrowRight aria-hidden />
          </IntentLink>
        </Button>
        {job.prUrl && !job.isSample ? (
          <Button asChild variant="outline">
            <a href={job.prUrl} target="_blank" rel="noreferrer">
              <GitPullRequest aria-hidden />
              Pull request
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
        ) : null}
        <Button asChild variant="ghost">
          <IntentLink href={`/replay/${job.slug}` as Route}>
            <PlayCircle aria-hidden />
            Replay
          </IntentLink>
        </Button>
      </div>
    </section>
  )
}

function InboxSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading the waiting jobs"
      className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]"
    >
      <div aria-hidden className="border-b lg:border-r lg:border-b-0">
        <div className="gutter-x py-3 lg:px-4">
          <Skeleton className="h-4 w-24" />
        </div>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 border-t gutter-x py-3 lg:px-4">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex flex-col gap-4 gutter-x py-6 lg:px-8">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}
