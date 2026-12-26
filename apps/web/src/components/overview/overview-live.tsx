import { ArrowRight, GitPullRequest, UserCheck, type LucideIcon } from "lucide-react"
import type { Route } from "next"
import { connection } from "next/server"
import { IntentLink } from "@/components/layout/intent-link"
import { Section } from "@/components/layout/section"
import { JobRow } from "@/components/job/job-row"
import { METRICS, type MetricId } from "@/components/metrics/metric-definitions"
import { MetricTile } from "@/components/metrics/metric-tile"
import { MetricsEmpty } from "@/components/metrics/metrics-empty"
import { Skeleton } from "@/components/ui/skeleton"
import { waitingOnPerson } from "@/lib/stages"
import { getJobCards, getMetrics, resolveIncludeSamples } from "@/server/dashboard"
import { cn } from "@/lib/utils"
import { HowItWorks } from "./how-it-works"
import { WaitingRow } from "./waiting-row"
import { InlineCode } from "@/components/job/inline-code"
import { ANSWER_STEPS } from "@/components/waiting/answer-guide"

/** Both lists show this many rows, 4rem each, so their columns end together. */
const LIST_ROWS = 5
// The spare rows under a short list: only side by side, where the two columns must end together.
const SPARE_ROWS = "@7xl:h-[calc(var(--spare)*4rem)]"
const SPARE = `hidden @7xl:block ${SPARE_ROWS}`
/** Rows left under the waiting jobs (one less with none: that row says nobody is waiting). */
const answerRows = (shown: number) => Math.max(0, LIST_ROWS - Math.max(shown, 1))
const spare = (shown: number) => ({ "--spare": LIST_ROWS - shown }) as React.CSSProperties
// Strip bodies carry their own padding; only the gap under the band title stays.
const STRIP_BODY = "pt-2 pb-0 lg:pb-0"

/** The data-driven part of the overview under the hero: results, recent work and what waits. */
export async function OverviewLive({
  includeSamples: requested,
}: {
  /** The page's ?samples= switch; undefined follows the default (samples only with no real jobs). */
  includeSamples: boolean | undefined
}) {
  await connection()
  const metrics = await getMetrics()
  const hasRealJobs = metrics.jobsTotal > 0
  const jobs = await getJobCards(await resolveIncludeSamples(requested))
  const now = new Date()
  const recent = jobs.slice(0, LIST_ROWS)
  const waitingShown = waitingOnPerson(jobs).slice(0, LIST_ROWS)
  const finished = metrics.jobsMerged + metrics.jobsRejected
  const values: Record<MetricId, number | null> = {
    jobs: metrics.jobsTotal,
    autoMerged: finished > 0 ? (metrics.jobsAutoMerged / finished) * 100 : null,
    escalated: hasRealJobs ? (metrics.jobsEverEscalated / metrics.jobsTotal) * 100 : null,
    avgCost: finished > 0 ? metrics.avgCostUsd : null,
    leadTime: metrics.medianLeadTimeSeconds,
  }

  return (
    <>
      <Section
        title="Results from real jobs"
        titleId="metrics"
        description="Sample jobs never count."
        flush
        bodyClassName={STRIP_BODY}
      >
        {hasRealJobs ? (
          // The same rhythm as the strip under the hero: one gutter, hairline dividers, no boxes.
          <div className="@container gutter-x">
            <div className="grid grid-cols-2 border-t @4xl:grid-cols-5">
              {METRICS.map((metric, i) => (
                <MetricTile
                  key={metric.id}
                  label={metric.label}
                  value={values[metric.id]}
                  format={metric.format}
                  hint={metric.hint}
                  className={cn(
                    "@4xl:px-6 @4xl:first:pl-0",
                    i % 2 === 1 && "border-l pl-4",
                    i % 2 === 0 && "pr-4",
                    i >= 2 && "border-t @4xl:border-t-0",
                    i % 2 === 0 && i > 0 && "@4xl:border-l",
                    i === METRICS.length - 1 && "col-span-2 @4xl:col-span-1",
                  )}
                  {...(metric.id === "jobs" ? { series: metrics.dailyJobs } : {})}
                />
              ))}
            </div>
          </div>
        ) : (
          <MetricsEmpty />
        )}
      </Section>

      {/* Two lists side by side once the jobs list has room for its whole table, five rows each and a "See all" under both, so they always end on
          the same line; a short list fills its spare rows with what to do instead of blank space. */}
      <div className="@container border-b">
        <div className="grid grid-cols-[minmax(0,1fr)] @7xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Section
            title="Recent jobs"
            titleId="recent"
            description="The latest issues the factory picked up."
            flush
            bodyClassName={STRIP_BODY}
            className="border-b @7xl:border-b-0"
          >
            {recent.length > 0 ? (
              <ul className="divide-y border-y">
                {recent.map((job) => (
                  <li key={job.id} className="flex items-center @7xl:h-16">
                    <JobRow job={job} now={now} className="w-full" />
                  </li>
                ))}
                {recent.length < LIST_ROWS ? (
                  <li style={spare(recent.length)} className={SPARE}>
                    <ListHint
                      icon={GitPullRequest}
                      title="More jobs land here as they start"
                      body="Every labeled issue becomes a job; the newest five stay on this list."
                    />
                  </li>
                ) : null}
              </ul>
            ) : (
              <div className="border-y py-5 @7xl:h-80 @7xl:py-0">
                <ListHint
                  icon={GitPullRequest}
                  title="Nothing here yet"
                  body="Jobs appear here as soon as an issue is labeled factory."
                />
              </div>
            )}
            <SeeAll href="/board" label="See every job on the board" />
          </Section>
          <Section
            title="Waiting on a person"
            titleId="waiting"
            description="Paused until someone decides or answers."
            flush
            bodyClassName={STRIP_BODY}
            className="@7xl:border-l"
          >
            {/* With answer rows below, their first row draws the divider inside its own 4rem, so
                every row lines up with the jobs list beside it. */}
            <ul
              className={cn(
                "divide-y border-y",
                answerRows(waitingShown.length) > 0 && "@7xl:border-b-0",
              )}
            >
              {waitingShown.map((job) => (
                <li key={job.id} className="h-16">
                  <WaitingRow job={job} now={now} />
                </li>
              ))}
              {waitingShown.length === 0 ? (
                <li className="py-5 @7xl:flex @7xl:h-16 @7xl:items-center @7xl:py-0">
                  <ListHint
                    icon={UserCheck}
                    title="Nobody is waiting"
                    body="A job that needs a decision or an answer shows up here first."
                  />
                </li>
              ) : null}
            </ul>
            {/* The rows a short list leaves free say how a person answers, one way per row. */}
            {answerRows(waitingShown.length) > 0 ? (
              <ol
                aria-label="How a person answers"
                className="hidden divide-y border-b *:first:border-t @7xl:block"
              >
                {ANSWER_STEPS.slice(0, answerRows(waitingShown.length)).map((step, index) => (
                  <li key={step.title} className="h-16">
                    <AnswerRow index={index} title={step.title} text={step.short} />
                  </li>
                ))}
              </ol>
            ) : null}
            <SeeAll href="/waiting" label="Open the waiting inbox" />
          </Section>
        </div>
      </div>

      <Section title="How it works" titleId="how" flush bodyClassName={STRIP_BODY}>
        <HowItWorks />
      </Section>
    </>
  )
}

export function OverviewLiveSkeleton() {
  return (
    <div role="status" aria-label="Loading the live factory" className="flex flex-1 flex-col">
      <div aria-hidden className="flex flex-col gap-4 border-b gutter-x py-5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <div aria-hidden className="flex flex-col gap-3 gutter-x py-5">
        <Skeleton className="h-4 w-32" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    </div>
  )
}

/** Fills a list's spare rows: one quiet line on what will appear, or what to do. */
/** One way to answer, on the same 4rem row as the jobs above it. */
function AnswerRow({ index, title, text }: { index: number; title: string; text: string }) {
  return (
    <div className="flex h-full items-center gap-3 gutter-x">
      <span aria-hidden className="w-5 shrink-0 font-mono text-caption text-text-faint">
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate text-label font-medium text-text">{title}</p>
        <p className="truncate text-footnote text-text-muted" title={text.replaceAll("`", "")}>
          <InlineCode text={text} />
        </p>
      </div>
    </div>
  )
}

function ListHint({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="flex h-full items-center gap-3 gutter-x">
      <Icon aria-hidden className="size-4 shrink-0 text-text-faint" />
      <p className="text-footnote text-pretty text-text-muted">
        <span className="font-medium text-text">{title}.</span> {body}
      </p>
    </div>
  )
}

function SeeAll({ href, label }: { href: Route; label: string }) {
  return (
    <IntentLink
      href={href}
      className="group flex h-12 items-center gap-2 gutter-x text-label text-text-muted transition-colors hover:text-text"
    >
      {label}
      <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
    </IntentLink>
  )
}
