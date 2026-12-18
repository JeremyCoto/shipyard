import { ArrowRight, GitPullRequest, UserCheck } from "lucide-react"
import { connection } from "next/server"
import { IntentLink } from "@/components/layout/intent-link"
import { Section } from "@/components/layout/section"
import { JobRow } from "@/components/job/job-row"
import { METRICS, type MetricId } from "@/components/metrics/metric-definitions"
import { MetricTile } from "@/components/metrics/metric-tile"
import { MetricsEmpty } from "@/components/metrics/metrics-empty"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { waitingOnPerson } from "@/lib/stages"
import { getJobCards, getMetrics } from "@/server/dashboard"
import { cn } from "@/lib/utils"
import { HowItWorks } from "./how-it-works"

const RECENT_COUNT = 6
// Strip bodies carry their own padding; only the gap under the band title stays.
const STRIP_BODY = "pt-2 pb-0 lg:pb-0"

/** The data-driven part of the overview under the hero: results, recent work and what waits. */
export async function OverviewLive() {
  await connection()
  const metrics = await getMetrics()
  const hasRealJobs = metrics.jobsTotal > 0
  const jobs = await getJobCards(!hasRealJobs)
  const now = new Date()
  const recent = jobs.slice(0, RECENT_COUNT)
  const waiting = waitingOnPerson(jobs)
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

      <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <Section
          title="Recent jobs"
          titleId="recent"
          description="The latest issues the factory picked up."
          flush
          bodyClassName={STRIP_BODY}
          className="border-b lg:border-b-0"
          actions={
            <Button asChild variant="ghost" size="sm">
              <IntentLink href="/board">
                See all
                <ArrowRight aria-hidden />
              </IntentLink>
            </Button>
          }
        >
          {recent.length > 0 ? (
            <ul className="divide-y border-t">
              {recent.map((job) => (
                <li key={job.id}>
                  <JobRow job={job} now={now} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="border-t gutter-x py-5">
              <EmptyState
                variant="inline"
                icon={GitPullRequest}
                title="Nothing here yet"
                description="Jobs appear here as soon as an issue is labeled."
              />
            </div>
          )}
        </Section>
        <div className="flex flex-col lg:border-l">
          <Section
            title="Waiting on a person"
            titleId="waiting"
            description="Paused until someone decides or answers."
            flush
            bodyClassName={STRIP_BODY}
          >
            {waiting.length > 0 ? (
              <ul className="divide-y border-t">
                {waiting.map((job) => (
                  <li key={job.id}>
                    <JobRow job={job} now={now} showAsk />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="border-t gutter-x py-5">
                <EmptyState
                  variant="inline"
                  icon={UserCheck}
                  title="Nobody is waiting"
                  description="When a job needs an answer from a person, it shows up here first."
                />
              </div>
            )}
          </Section>
          <Section title="How it works" titleId="how" flush bodyClassName={STRIP_BODY}>
            <HowItWorks />
          </Section>
        </div>
      </div>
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
