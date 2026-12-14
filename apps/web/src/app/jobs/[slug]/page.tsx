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
import { PageContainer } from "@/components/layout/page-container"
import { Panel } from "@/components/layout/panel"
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
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-2xs font-medium text-text-muted">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere] text-text">{children}</dd>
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
    <PageContainer>
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <StageBadge stage={stage} />
          {job.risk ? <RiskBadge risk={job.risk} /> : null}
          {job.isSample ? <SampleBadge /> : null}
        </div>
        <h1 className="max-w-4xl text-2xl font-semibold tracking-tight text-balance text-text sm:text-3xl">
          <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
        </h1>
        <dl className="grid grid-cols-2 gap-4 rounded-xl border bg-surface p-4 shadow-raised sm:grid-cols-3 sm:p-5 lg:grid-cols-6">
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
              {job.repoOwner}/<wbr />
              {job.repoName}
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

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel
          title="Artifacts"
          titleId="artifacts"
          description="One document per agent and round. The summary comes first; expand for the rest."
          className="min-w-0"
          bodyClassName="flex flex-col gap-6"
        >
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
        </Panel>
        <Panel
          title="Timeline"
          titleId="timeline"
          description="Every stage change, in order."
          className="h-fit xl:sticky xl:top-[calc(var(--topbar-height)+1rem)]"
        >
          <Timeline entries={timeline} />
        </Panel>
      </div>

      <Panel
        title="Agent runs"
        titleId="runs"
        description="Model, tokens, cost and duration of every run."
      >
        <RunTable runs={runs} />
      </Panel>
    </PageContainer>
  )
}
