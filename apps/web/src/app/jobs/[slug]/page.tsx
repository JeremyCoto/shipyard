import { isStage } from "@shipyard/core"
import { ExternalLink, GitPullRequest, Globe, PlayCircle } from "lucide-react"
import type { Metadata, Route } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import { CostPill } from "@/components/job/cost-pill"
import { RiskBadge } from "@/components/job/risk-badge"
import { RunTable } from "@/components/job/run-table"
import { SampleBadge } from "@/components/job/sample-badge"
import { StageBadge } from "@/components/job/stage-badge"
import { Timeline } from "@/components/job/timeline"
import { LiveUpdates } from "@/components/live/live-updates"
import { Button } from "@/components/ui/button"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import { groupByRound, toArtifactViews, toRunRows } from "@/lib/job-detail"
import { toIso, toNumber, toSurfaces, toTimelineEntry } from "@/lib/job-mapping"
import { getJobDetail } from "@/server/dashboard"

interface Params {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const detail = await getJobDetail(slug)
  if (!detail) return { title: "Job not found" }
  return {
    title: `#${String(detail.job.issueNumber)} ${detail.job.issueTitle ?? ""}`,
    description: `How Shipyard handled issue #${String(detail.job.issueNumber)}: every stage, artifact, review and cost.`,
  }
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-2xs font-medium text-text-muted">{label}</dt>
      <dd className="text-sm text-text">{children}</dd>
    </div>
  )
}

export default async function JobPage({ params }: Params) {
  await connection()
  const { slug } = await params
  const detail = await getJobDetail(slug)
  const job = detail?.job
  const jobId = job?.id
  if (!detail || !job || !jobId || !isStage(job.stage)) notFound()
  const stage = job.stage
  const now = new Date()
  const queuedAt = job.queuedAt ? toIso(job.queuedAt) : null
  const finishedAt = job.finishedAt ? toIso(job.finishedAt) : null
  const artifacts = groupByRound(toArtifactViews(detail.artifacts))
  const runs = toRunRows(detail.runs)
  const surfaces = toSurfaces(job.surfaces)
  const timeline = detail.events.map(toTimelineEntry)

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/board" className="rounded hover:text-text">
              Board
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="font-mono">
            #{job.issueNumber}
          </li>
        </ol>
      </nav>

      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <StageBadge stage={stage} />
          {job.risk ? <RiskBadge risk={job.risk} /> : null}
          {job.isSample ? <SampleBadge /> : null}
          <LiveUpdates jobId={jobId} className="ml-auto" />
        </div>
        <h1 className="max-w-4xl text-2xl font-semibold tracking-tight text-balance text-text sm:text-3xl">
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </h1>
        <dl className="grid grid-cols-2 gap-4 rounded-2xl border bg-surface p-4 sm:grid-cols-3 lg:grid-cols-6">
          <Fact label="Round">
            <span className="font-mono tabular-nums">
              {job.round} of {job.maxRounds}
            </span>
          </Fact>
          <Fact label="Cost">
            <CostPill usd={toNumber(job.costUsd)} />
          </Fact>
          <Fact label={finishedAt ? "Took" : "Running for"}>
            <span className="font-mono tabular-nums">
              {queuedAt ? formatDuration(elapsedSeconds(queuedAt, finishedAt, now)) : "—"}
            </span>
          </Fact>
          <Fact label="Surfaces">{surfaces.length > 0 ? surfaces.join(", ") : "None"}</Fact>
          <Fact label="Author">
            <span className="font-mono">{job.issueAuthor}</span>
          </Fact>
          <Fact label="Repository">
            <span className="font-mono">
              {job.repoOwner}/{job.repoName}
            </span>
          </Fact>
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/replay/${job.slug ?? ""}` as Route}>
              <PlayCircle aria-hidden />
              Replay this job
            </Link>
          </Button>
          {job.issueUrl ? (
            <Button asChild variant="ghost" size="sm">
              <a href={job.issueUrl} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden />
                Issue<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          ) : null}
          {job.prUrl ? (
            <Button asChild variant="ghost" size="sm">
              <a href={job.prUrl} target="_blank" rel="noreferrer">
                <GitPullRequest aria-hidden />
                Pull request{job.prNumber ? ` #${String(job.prNumber)}` : ""}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          ) : null}
          {job.previewUrl ? (
            <Button asChild variant="ghost" size="sm">
              <a href={job.previewUrl} target="_blank" rel="noreferrer">
                <Globe aria-hidden />
                Preview<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="artifacts" className="flex min-w-0 flex-col gap-6">
          <h2 id="artifacts" className="text-lg font-semibold text-text">
            Artifacts
          </h2>
          {artifacts.map(({ round, items }) => (
            <section
              key={round}
              aria-labelledby={`round-${String(round)}`}
              className="flex flex-col gap-3"
            >
              <h3 id={`round-${String(round)}`} className="font-mono text-xs text-text-muted">
                Round {round}
              </h3>
              {items.map((a) => (
                <ArtifactViewer
                  key={a.id}
                  kind={a.kind}
                  round={a.round}
                  summary={a.summary}
                  content={a.content}
                  {...(a.headline ? { headline: a.headline } : {})}
                />
              ))}
            </section>
          ))}
        </section>
        <aside aria-labelledby="timeline" className="flex flex-col gap-4">
          <h2 id="timeline" className="text-lg font-semibold text-text">
            Timeline
          </h2>
          <Timeline entries={timeline} />
        </aside>
      </div>

      <section aria-labelledby="runs" className="flex flex-col gap-4">
        <h2 id="runs" className="text-lg font-semibold text-text">
          Agent runs
        </h2>
        <RunTable runs={runs} />
      </section>
    </div>
  )
}
