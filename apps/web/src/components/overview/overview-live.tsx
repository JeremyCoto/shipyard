import { ArrowRight, GitPullRequest } from "lucide-react"
import { connection } from "next/server"
import { JobRow } from "@/components/job/job-row"
import { Panel } from "@/components/layout/panel"
import { METRICS, type MetricId } from "@/components/metrics/metric-definitions"
import { MetricTile } from "@/components/metrics/metric-tile"
import { MetricsEmpty } from "@/components/metrics/metrics-empty"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import { MetricTileSkeleton } from "@/components/states/skeletons"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { pipelineState } from "@/lib/pipeline"
import { getJobCards, getMetrics } from "@/server/dashboard"
import { IntentLink } from "@/components/layout/intent-link"

const RECENT_COUNT = 6
const DEFAULT_MAX_ROUNDS = 3

/** The data-driven half of the overview: metrics, the live line and recent jobs. */
export async function OverviewLive() {
  await connection()
  const metrics = await getMetrics()
  const hasRealJobs = metrics.jobsTotal > 0
  const jobs = await getJobCards(!hasRealJobs)
  const now = new Date()
  const recent = jobs.slice(0, RECENT_COUNT)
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
      <Panel
        title="The line right now"
        titleId="pipeline"
        description="Pick a stage to open the board on it."
      >
        <PipelineFilter state={pipelineState(jobs)} maxRounds={DEFAULT_MAX_ROUNDS} />
      </Panel>

      <section aria-labelledby="metrics" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="metrics" className="text-headline text-text">
            Results from real jobs
          </h2>
          {hasRealJobs ? (
            <p className="text-footnote text-text-muted">Sample jobs never count.</p>
          ) : null}
        </div>
        {hasRealJobs ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {METRICS.map((metric) => (
              <MetricTile
                key={metric.id}
                label={metric.label}
                value={values[metric.id]}
                format={metric.format}
                hint={metric.hint}
                {...(metric.id === "jobs" ? { series: metrics.dailyJobs } : {})}
              />
            ))}
          </div>
        ) : (
          <MetricsEmpty />
        )}
      </section>

      <Panel
        title="Recent jobs"
        titleId="recent"
        description="The latest issues the factory picked up."
        flush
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
          <ul className="divide-y">
            {recent.map((job) => (
              <li key={job.id}>
                <JobRow job={job} now={now} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={GitPullRequest}
              title="Nothing here yet"
              description="Jobs appear here as soon as an issue is labeled."
            />
          </div>
        )}
      </Panel>
    </>
  )
}

export function OverviewLiveSkeleton() {
  return (
    <div role="status" aria-label="Loading the live factory" className="flex flex-col gap-8">
      <Skeleton aria-hidden className="h-72 w-full rounded-2xl" />
      <div aria-hidden className="flex flex-col gap-4">
        <Skeleton className="h-6 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <MetricTileSkeleton key={i} />
          ))}
        </div>
      </div>
      <Skeleton aria-hidden className="h-96 w-full rounded-2xl" />
    </div>
  )
}
