import { isStage } from "@shipyard/core"
import { ExternalLink, GitPullRequest, Globe, MessageSquare, PlayCircle } from "lucide-react"
import type { Metadata, Route } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import type { ReactNode } from "react"
import { ArtifactPanel } from "@/components/job/artifact-panel"
import { CopyButton } from "@/components/job/copy-button"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import { JobStory } from "@/components/job/job-story"
import { JobTabs, type JobTab } from "@/components/job/job-tabs"
import { QueuedPanel } from "@/components/job/queued-panel"
import { RiskBadge } from "@/components/job/risk-badge"
import { RunTable } from "@/components/job/run-table"
import { SampleBadge } from "@/components/job/sample-badge"
import { StageBadge } from "@/components/job/stage-badge"
import { WaitingPanel } from "@/components/job/waiting-panel"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { ageLabel, elapsedSeconds, formatDuration, formatUsd } from "@/lib/format"
import { artifactsFor, buildStory, toArtifactViews, toRunRows } from "@/lib/job-detail"
import { toIso, toNumber, toSurfaces, toTimelineEntry } from "@/lib/job-mapping"
import { queueNotice } from "@/lib/queue"
import { STAGE_LABEL } from "@/lib/stages"
import { latestEscalation, WAITING_LABEL, waitingAsk, type WaitingAsk } from "@/lib/waiting"
import { getJobDetail, getQueueState } from "@/server/dashboard"
import { Hint } from "@/components/ui/hint"

interface Params {
  params: Promise<{ slug: string }>
}

interface PageProps extends Params {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const tokens = new Intl.NumberFormat("en-US")

/** A tab's count, left off when there is nothing in it. */
const badgeOf = (n: number): { badge?: string } => (n > 0 ? { badge: String(n) } : {})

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
    <Hint label={fullName}>
      <a
        href={`https://github.com/${fullName}`}
        target="_blank"
        rel="noreferrer"
        className="ml-auto flex max-w-full min-w-0 items-center gap-1 rounded font-mono text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
      >
        <span className="truncate">{fullName}</span>
        <ExternalLink aria-hidden className="size-3 shrink-0" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </Hint>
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
      <Hint label="Sample job: this pull request exists only in the sample data">
        <span className="inline-flex items-center gap-1">{label}</span>
      </Hint>
    )
  }
  return <ExternalFact href={url}>{label}</ExternalFact>
}

interface NextStepProps {
  ask: WaitingAsk
  prUrl: string | null
  issueUrl: string | null
  isSample: boolean
}

/** The one action a waiting job asks for, as a link to where a person takes it. */
function NextStep({ ask, prUrl, issueUrl, isSample }: NextStepProps) {
  if (isSample) {
    return (
      <p className="text-footnote text-text-muted">
        Sample job: its issue and pull request exist only in the sample data.
      </p>
    )
  }
  const href = ask.kind === "decision" ? prUrl : issueUrl
  if (!href) return null
  const label =
    ask.kind === "decision"
      ? "Review the pull request"
      : ask.kind === "info"
        ? "Answer on the issue"
        : "Retry from the issue"
  const Icon = ask.kind === "decision" ? GitPullRequest : MessageSquare
  return (
    <Button asChild size="sm">
      <a href={href} target="_blank" rel="noreferrer">
        <Icon aria-hidden />
        {label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </Button>
  )
}

export default async function JobPage({ params, searchParams }: PageProps) {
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
  const artifacts = toArtifactViews(detail.artifacts)
  const requestedTab = (await searchParams).tab
  const initialTab = typeof requestedTab === "string" ? requestedTab : "timeline"
  const totalCost = toNumber(job.costUsd)
  const status = ask ? WAITING_LABEL[ask.kind] : STAGE_LABEL[stage]
  const realPr = job.prUrl && !job.isSample ? job.prUrl : null
  const panel = (children: ReactNode) => <div className="gutter-x py-6">{children}</div>
  const tabs: JobTab[] = [
    {
      id: "timeline",
      label: "Timeline",
      panel: (
        <div className="gutter-x py-6">
          <JobStory
            rounds={story}
            now={now}
            details={Object.fromEntries(
              artifacts.map((a) => [
                a.id,
                <ArtifactViewer
                  key={a.id}
                  kind={a.kind}
                  round={a.round}
                  summary={a.summary}
                  content={a.content}
                  {...(a.headline ? { headline: a.headline } : {})}
                  expanded
                />,
              ]),
            )}
          />
        </div>
      ),
    },
    {
      id: "spec",
      label: "Spec",
      ...badgeOf(artifactsFor(artifacts, "spec").length),
      panel: panel(
        <ArtifactPanel
          artifacts={artifactsFor(artifacts, "spec")}
          empty="Intake's decision and the spec appear here once those agents have run."
        />,
      ),
    },
    {
      id: "diff",
      label: "Diff",
      ...badgeOf(artifactsFor(artifacts, "diff").length),
      panel: panel(
        <div className="flex flex-col gap-4">
          {realPr ? (
            <p className="flex flex-wrap items-center gap-2 text-label text-text-muted">
              The full diff is on GitHub:
              <ExternalFact href={`${realPr}/files`}>files changed</ExternalFact>
            </p>
          ) : job.prNumber !== null && job.isSample ? (
            <p className="text-label text-text-muted">
              Sample job: its pull request exists only in the sample data.
            </p>
          ) : null}
          <ArtifactPanel
            artifacts={artifactsFor(artifacts, "diff")}
            empty="The builder's report appears here once it has pushed a commit."
          />
        </div>,
      ),
    },
    {
      id: "gate",
      label: "Gate",
      ...badgeOf(artifactsFor(artifacts, "gate").length),
      panel: panel(
        <ArtifactPanel
          artifacts={artifactsFor(artifacts, "gate")}
          empty="checks.sh runs after every build; its result appears here."
        />,
      ),
    },
    {
      id: "reviews",
      label: "Reviews",
      ...badgeOf(artifactsFor(artifacts, "reviews").length),
      panel: panel(
        <ArtifactPanel
          artifacts={artifactsFor(artifacts, "reviews")}
          empty="Reviews start once the gate passes; each reviewer writes one verdict here."
        />,
      ),
    },
    {
      id: "cost",
      label: "Cost",
      badge: formatUsd(totalCost),
      panel: <div className="gutter-x py-6">{<RunTable runs={runs} />}</div>,
    },
  ]

  return (
    <PageContainer>
      <PageHeader
        eyebrow={
          <>
            <StageBadge stage={stage} />
            {job.isSample ? <SampleBadge /> : null}
          </>
        }
        title={
          <>
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </>
        }
        actions={
          <>
            <CopyButton what="id" value={job.slug ?? ""} label="Copy job ID" />
            <CopyButton what="link" label="Copy link to this job" />
            <Button asChild variant="outline" size="sm">
              <IntentLink href={`/replay/${job.slug ?? ""}` as Route}>
                <PlayCircle aria-hidden />
                Replay this job
              </IntentLink>
            </Button>
          </>
        }
      />
      {ask && job.updatedAt ? (
        <WaitingPanel
          ask={ask}
          since={toIso(job.updatedAt)}
          now={now}
          action={
            <NextStep
              ask={ask}
              prUrl={job.prUrl}
              issueUrl={job.issueUrl}
              isSample={job.isSample === true}
            />
          }
        />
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
              <Fact label="Status">{status}</Fact>
              <Fact label="Risk">
                {job.risk ? (
                  <RiskBadge risk={job.risk} />
                ) : (
                  <span className="text-text-muted">Not set yet</span>
                )}
              </Fact>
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
              <Fact label="Preview">
                {job.previewUrl ? (
                  <ExternalFact href={job.previewUrl}>
                    <Globe aria-hidden className="size-3.5" />
                    Deploy
                  </ExternalFact>
                ) : (
                  <span className="text-text-muted">No deploy yet</span>
                )}
              </Fact>
              {job.issueUrl && !job.isSample ? (
                <Fact label="Issue">
                  <ExternalFact href={job.issueUrl}>#{job.issueNumber}</ExternalFact>
                </Fact>
              ) : null}
            </dl>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col xl:col-start-1 xl:row-start-1" data-tour="job">
          <JobTabs tabs={tabs} initial={initialTab} />
        </div>
      </div>
    </PageContainer>
  )
}
