import {
  ArrowRight,
  Bot,
  GitPullRequest,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react"
import type { Metadata, Route } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { JobCard } from "@/components/job/job-card"
import { PageHeader } from "@/components/layout/page-header"
import { LiveUpdates } from "@/components/live/live-updates"
import { MetricTile } from "@/components/metrics/metric-tile"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"
import { pipelineState } from "@/lib/pipeline"
import { getJobCards, getMetrics } from "@/server/dashboard"

export const metadata: Metadata = {
  title: { absolute: "Shipyard — AI Software Factory" },
  description:
    "Issues in. Reviewed pull requests out. Humans on the judgment calls. A live, multi-agent software factory with a deterministic gate.",
}

const RECENT_COUNT = 5
const DEFAULT_MAX_ROUNDS = 3

const STEPS = [
  {
    icon: Sparkles,
    title: "Label an issue",
    body: "Someone with triage rights adds the factory label. Intake decides if it is worth building and how risky it is.",
  },
  {
    icon: Bot,
    title: "Agents spec and build",
    body: "A spec writer sets checkable acceptance criteria; a builder writes code and tests on its own branch.",
  },
  {
    icon: ShieldCheck,
    title: "Scripts gate, agents review",
    body: "Lint, typecheck, tests and build must pass before any reviewer looks. Failures loop back, three rounds at most.",
  },
  {
    icon: UserCheck,
    title: "Merge or ask a human",
    body: "The approver merges only what it would ship itself. Anything touching auth, money or deploys goes to a person.",
  },
] as const

export default async function OverviewPage() {
  await connection()
  const metrics = await getMetrics()
  const hasRealJobs = metrics.jobsTotal > 0
  const jobs = await getJobCards(!hasRealJobs)
  const now = new Date()
  const recent = jobs.slice(0, RECENT_COUNT)
  const replay =
    jobs.find((j) => j.stage === "merged" && j.round > 1) ??
    jobs.find((j) => j.stage === "merged") ??
    jobs[0]
  const replayHref = replay ? (`/replay/${replay.slug}` as Route) : null
  const finished = metrics.jobsMerged + metrics.jobsRejected

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-10 sm:px-6 sm:py-14">
      <section aria-labelledby="hero" className="flex flex-col gap-6">
        <p className="font-mono text-xs text-text-muted">AI software factory · live</p>
        <h1
          id="hero"
          className="max-w-4xl text-4xl font-semibold tracking-tight text-balance text-text sm:text-5xl"
        >
          Issues in. Reviewed pull requests out. Humans on the judgment calls.
        </h1>
        <p className="max-w-2xl text-base text-pretty text-text-muted sm:text-lg">
          Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
          specialist reviewers. Scripts verify the work, agents judge it, and every step shows up
          here as it happens.
        </p>
        <div className="flex flex-wrap gap-3">
          {replayHref ? (
            <Button asChild size="lg">
              <Link href={replayHref}>
                <PlayCircle aria-hidden />
                Watch a replay
              </Link>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="outline">
            <Link href="/board">
              Open the live board
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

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
              replayHref ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={replayHref}>Watch a replay</Link>
                </Button>
              ) : undefined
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

      <section aria-labelledby="how" className="flex flex-col gap-6">
        <PageHeader
          eyebrow="How it works"
          title={<span id="how">Scripts run the line. Agents do the judgment.</span>}
          level={2}
          description="Each agent reads files, writes exactly one artifact with a parseable header and answers in one line. Code moves jobs between stages and refuses any illegal move."
        />
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
              <span className="flex items-center gap-2 font-mono text-xs text-text-muted">
                <step.icon aria-hidden className="size-4 text-accent" />
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-sm font-semibold text-text">{step.title}</h3>
              <p className="text-sm text-text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
