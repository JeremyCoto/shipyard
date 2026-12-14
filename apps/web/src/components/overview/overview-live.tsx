import { ArrowRight, GitPullRequest } from "lucide-react"
import Link from "next/link"
import { connection } from "next/server"
import { JobRow } from "@/components/job/job-row"
import { Panel } from "@/components/layout/panel"
import { MetricTile } from "@/components/metrics/metric-tile"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import { MetricTileSkeleton } from "@/components/states/skeletons"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { pipelineState } from "@/lib/pipeline"
import { getJobCards, getMetrics } from "@/server/dashboard"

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

  return (
    <>
      <Panel
        title="The line right now"
        titleId="pipeline"
        description="Pick a stage to open the board on it."
      >
        <PipelineFilter state={pipelineState(jobs)} maxRounds={DEFAULT_MAX_ROUNDS} />
      </Panel>

      <section aria-labelledby="metrics" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="metrics" className="text-sm font-semibold text-text">
            Results from real jobs
          </h2>
          <p className="text-xs text-text-muted">
            {hasRealJobs
              ? "Sample jobs never count."
              : "No real jobs yet. Sample jobs never count, so these stay empty until the first issue runs."}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          <MetricTile
            label="Jobs"
            value={metrics.jobsTotal}
            format="count"
            hint="Issues the factory has taken on."
            series={metrics.dailyJobs}
          />
          <MetricTile
            label="Auto-merged"
            value={finished > 0 ? (metrics.jobsAutoMerged / finished) * 100 : null}
            format="percent"
            hint="Finished jobs merged without a person."
          />
          <MetricTile
            label="Escalated"
            value={hasRealJobs ? (metrics.jobsEverEscalated / metrics.jobsTotal) * 100 : null}
            format="percent"
            hint="Jobs that needed a human at least once."
          />
          <MetricTile
            label="Avg cost per job"
            value={finished > 0 ? metrics.avgCostUsd : null}
            format="usd"
            hint="Model spend per finished job."
          />
          <MetricTile
            label="Median lead time"
            value={metrics.medianLeadTimeSeconds}
            format="duration"
            hint="From label to merge, for merged jobs."
          />
        </div>
      </section>

      <Panel
        title="Recent jobs"
        titleId="recent"
        description="The latest issues the factory picked up."
        flush
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/board">
              See all
              <ArrowRight aria-hidden />
            </Link>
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
          <div className="p-4 sm:p-5">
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
    <div role="status" aria-label="Loading the live factory" className="flex flex-col gap-6">
      <Skeleton aria-hidden className="h-64 w-full rounded-xl" />
      <Skeleton aria-hidden className="h-4 w-48" />
      <div aria-hidden className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <MetricTileSkeleton key={i} />
        ))}
      </div>
      <Skeleton aria-hidden className="h-96 w-full rounded-xl" />
    </div>
  )
}
