import { GitPullRequest } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { JobCard } from "@/components/job/job-card"
import { LiveUpdates } from "@/components/live/live-updates"
import { MetricTile } from "@/components/metrics/metric-tile"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import { CardListSkeleton, MetricTileSkeleton } from "@/components/states/skeletons"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { pipelineState } from "@/lib/pipeline"
import { getJobCards, getMetrics } from "@/server/dashboard"

const RECENT_COUNT = 5
const DEFAULT_MAX_ROUNDS = 3

/** The data-driven half of the overview: live line, metrics and recent jobs. */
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
      <section aria-labelledby="pipeline" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="pipeline" className="text-lg font-semibold text-text">
            The line right now
          </h2>
          <LiveUpdates />
        </div>
        <p className="text-sm text-text-muted">Pick a stage to open the board on it.</p>
        <PipelineFilter state={pipelineState(jobs)} maxRounds={DEFAULT_MAX_ROUNDS} />
      </section>

      <section aria-labelledby="metrics" className="flex flex-col gap-4">
        <h2 id="metrics" className="text-lg font-semibold text-text">
          Results from real jobs
        </h2>
        {hasRealJobs ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
              hint="Finished jobs merged by the factory without a person."
            />
            <MetricTile
              label="Escalated"
              value={(metrics.jobsEverEscalated / metrics.jobsTotal) * 100}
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
        ) : (
          <EmptyState
            icon={GitPullRequest}
            title="No real jobs yet"
            description="Metrics count only real work, never the sample jobs. Until the first issue runs, the board shows samples marked as such. Watch a replay to see a full job."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/replay">Watch a replay</Link>
              </Button>
            }
          />
        )}
      </section>

      <section aria-labelledby="recent" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="recent" className="text-lg font-semibold text-text">
            Recent jobs
          </h2>
          <Link href="/board" className="rounded text-sm text-accent hover:underline">
            See all
          </Link>
        </div>
        {recent.length > 0 ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recent.map((job) => (
              <li key={job.id}>
                <JobCard
                  job={job}
                  now={now}
                  href={`/jobs/${job.slug}` as Route}
                  className="h-full"
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={GitPullRequest}
            title="Nothing here yet"
            description="Jobs appear here as soon as an issue is labeled."
          />
        )}
      </section>
    </>
  )
}

export function OverviewLiveSkeleton() {
  return (
    <div role="status" aria-label="Loading the live factory" className="flex flex-col gap-14">
      <Skeleton aria-hidden className="h-40 w-full rounded-2xl" />
      <div aria-hidden className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <MetricTileSkeleton key={i} />
        ))}
      </div>
      <CardListSkeleton count={3} label="Loading recent jobs" />
    </div>
  )
}
