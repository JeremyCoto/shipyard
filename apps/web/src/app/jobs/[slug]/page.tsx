import { isStage } from "@shipyard/core"
import { ExternalLink, GitPullRequest, Globe, PlayCircle } from "lucide-react"
import type { Metadata, Route } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import type { ReactNode } from "react"
import { JobStory } from "@/components/job/job-story"
import { QueuedPanel } from "@/components/job/queued-panel"
import { RiskBadge } from "@/components/job/risk-badge"
import { RunTable } from "@/components/job/run-table"
import { SampleBadge } from "@/components/job/sample-badge"
import { StageBadge } from "@/components/job/stage-badge"
import { WaitingPanel } from "@/components/job/waiting-panel"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { Button } from "@/components/ui/button"
import { ageLabel, elapsedSeconds, formatDuration, formatUsd } from "@/lib/format"
import { buildStory, toArtifactViews, toRunRows } from "@/lib/job-detail"
import { toIso, toNumber, toSurfaces, toTimelineEntry } from "@/lib/job-mapping"
import { queueNotice } from "@/lib/queue"
import { latestEscalation, waitingAsk } from "@/lib/waiting"
import { getJobDetail, getQueueState } from "@/server/dashboard"

interface Params {
  params: Promise<{ slug: string }>
}

const tokens = new Intl.NumberFormat("en-US")

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const detail = await getJobDetail(slug)
  if (!detail) notFound()
  return {
    title: `#${String(detail.job.issueNumber)} ${detail.job.issueTitle ?? ""}`,
    description: `How Shipyard handled issue #${String(detail.job.issueNumber)}: every stage, artifact, review and cost.`,
  }
}

/** One key/value row of the details rail. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <dt className="shrink-0 text-footnote text-text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-label [overflow-wrap:anywhere] text-text">
        {children}
      </dd>
    </div>
  )
}

function ExternalFact({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
    >
      {children}
      <ExternalLink aria-hidden className="size-3" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

/** One line however long the name: it truncates, and the full name is in the tooltip. */
function RepositoryLink({ owner, name }: { owner: string; name: string }) {
  const fullName = `${owner}/${name}`
  return (
    <a
      href={`https://github.com/${fullName}`}
      target="_blank"
      rel="noreferrer"
      title={fullName}
      className="ml-auto flex max-w-full min-w-0 items-center gap-1 rounded font-mono text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
    >
      <span className="truncate">{fullName}</span>
      <ExternalLink aria-hidden className="size-3 shrink-0" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

interface PullRequestProps {
  number: number | null
  url: string | null
  merged: boolean
  isSample: boolean
}

/** The job's pull request. A sample's exists only in the sample data, so it is not a link. */
function PullRequest({ number, url, merged, isSample }: PullRequestProps) {
  if (number === null) return <span className="text-text-muted">Not opened yet</span>
  const label = (
    <>
      <GitPullRequest aria-hidden className="size-4" />
      <span className="font-mono tabular-nums">#{number}</span>
      <span className="text-text-muted">{merged ? "merged" : "open"}</span>
    </>
  )
  if (isSample || !url) {
    return (
      <span
        title="Sample job: this pull request exists only in the sample data"
        className="inline-flex items-center gap-1"
      >
        {label}
      </span>
    )
  }
  return <ExternalFact href={url}>{label}</ExternalFact>
}

export default async function JobPage({ params }: Params) {
  await connection()
  const { slug } = await params
  const detail = await getJobDetail(slug)
  const job = detail?.job
  if (!detail || !job?.id || !isStage(job.stage)) notFound()
  const stage = job.stage
  const now = new Date()
  const queuedAt = job.queuedAt ? toIso(job.queuedAt) : null
  const finishedAt = job.finishedAt ? toIso(job.finishedAt) : null
  const story = buildStory(detail.events.map(toTimelineEntry), toArtifactViews(detail.artifacts))
  const runs = toRunRows(detail.runs)
  const surfaces = toSurfaces(job.surfaces)
  const totalTokens = runs.reduce((sum, run) => sum + run.tokens, 0)
  const ask = waitingAsk(
    stage,
    detail.artifacts.map((a) => ({ kind: a.kind, content: a.contentMd })),
    latestEscalation(detail.events),
  )

  return (
    <PageContainer>
      <PageHeader
        eyebrow={
          <>
            <StageBadge stage={stage} />
            {job.risk ? <RiskBadge risk={job.risk} /> : null}
            {job.isSample ? <SampleBadge /> : null}
          </>
        }
        title={
          <>
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </>
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <IntentLink href={`/replay/${job.slug ?? ""}` as Route}>
              <PlayCircle aria-hidden />
              Replay this job
            </IntentLink>
          </Button>
        }
      />
      {ask && job.updatedAt ? (
        <WaitingPanel ask={ask} since={toIso(job.updatedAt)} now={now} />
      ) : null}
      {job.stage === "queued" && queuedAt ? (
        <QueuedPanel notice={queueNotice(await getQueueState())} since={queuedAt} now={now} />
      ) : null}

      <div className="grid flex-1 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <aside
          aria-labelledby="details"
          className="border-b xl:col-start-2 xl:row-start-1 xl:border-b-0 xl:border-l"
        >
          <div className="gutter-x py-4 xl:sticky xl:top-(--topbar-height) xl:px-6">
            <h2 id="details" className="text-label font-semibold text-text">
              Details
            </h2>
            <dl className="mt-2 divide-y">
              <Fact label="Round">
                <span className="font-mono tabular-nums">
                  {job.round} of {job.maxRounds}
                </span>
              </Fact>
              <Fact label="Cost">
                <span className="font-mono tabular-nums">{formatUsd(toNumber(job.costUsd))}</span>
              </Fact>
              <Fact label="Tokens">
                <span className="font-mono tabular-nums">{tokens.format(totalTokens)}</span>
              </Fact>
              <Fact label={ageLabel(job.stage, finishedAt !== null)}>
                <span data-volatile className="font-mono tabular-nums">
                  {queuedAt ? formatDuration(elapsedSeconds(queuedAt, finishedAt, now)) : "—"}
                </span>
              </Fact>
              <Fact label="Surfaces">{surfaces.length > 0 ? surfaces.join(", ") : "None"}</Fact>
              <Fact label="Author">
                <span className="font-mono">{job.issueAuthor}</span>
              </Fact>
              {job.repoOwner && job.repoName ? (
                <Fact label="Repository">
                  <RepositoryLink owner={job.repoOwner} name={job.repoName} />
                </Fact>
              ) : null}
              <Fact label="Pull request">
                <PullRequest
                  number={job.prNumber}
                  url={job.prUrl}
                  merged={stage === "merged"}
                  isSample={job.isSample === true}
                />
              </Fact>
              {job.previewUrl ? (
                <Fact label="Preview">
                  <ExternalFact href={job.previewUrl}>
                    <Globe aria-hidden className="size-3.5" />
                    Deploy
                  </ExternalFact>
                </Fact>
              ) : null}
              {job.issueUrl && !job.isSample ? (
                <Fact label="Issue">
                  <ExternalFact href={job.issueUrl}>#{job.issueNumber}</ExternalFact>
                </Fact>
              ) : null}
            </dl>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col xl:col-start-1 xl:row-start-1">
          <Section
            title="Timeline"
            titleId="timeline"
            tourId="job"
            description="Every stage change, with the artifact behind it. Summaries first; expand for the rest."
          >
            <div className="max-w-4xl">
              <JobStory rounds={story} />
            </div>
          </Section>
          <Section
            title="Agent runs"
            titleId="runs"
            description="Model, tokens, cost and duration of every run."
          >
            <RunTable runs={runs} />
          </Section>
        </div>
      </div>
    </PageContainer>
  )
}
