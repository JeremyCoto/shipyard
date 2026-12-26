import { isStage } from "@shipyard/core"
import type { Route } from "next"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { ARTIFACT_LABEL } from "@/components/artifact/artifact-labels"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { ReplayPlayer } from "@/components/replay/replay-player"
import { toArtifactViews } from "@/lib/job-detail"
import { toJobCardView } from "@/lib/job-mapping"
import { buildFrames, parseStep, toReplayRuns } from "@/lib/replay"
import { getJobDetail } from "@/server/dashboard"
import { IntentLink } from "@/components/layout/intent-link"

/** The replay page body, shared by /replay (the featured job) and /replay/[slug]. */
export async function ReplayView({ slug, step }: { slug: string; step?: string | string[] }) {
  const detail = await getJobDetail(slug)
  const { job } = detail ?? {}
  if (!detail || !job?.queuedAt || !isStage(job.stage)) notFound()
  const base = toJobCardView(job, [])
  if (!base) notFound()
  const artifacts = toArtifactViews(detail.artifacts)
  const frames = buildFrames(job.queuedAt, detail.events)

  return (
    <PageContainer>
      <PageHeader
        title={
          <>
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </>
        }
        description="A recorded job played back from its stored events and artifacts. No model is called."
        actions={
          <Button asChild variant="outline" size="sm">
            <IntentLink href={`/jobs/${base.slug}` as Route}>
              Open the job page
              <ArrowRight aria-hidden />
            </IntentLink>
          </Button>
        }
      />
      <ReplayPlayer
        base={base}
        frames={frames}
        initialIndex={parseStep(step, frames.length)}
        runs={toReplayRuns(detail.runs)}
        routedReviewers={job.routedReviewers}
        maxRounds={job.maxRounds ?? 3}
        artifacts={artifacts.map((a) => ({
          at: a.at,
          label: ARTIFACT_LABEL[a.kind],
          round: a.round,
          node: (
            <ArtifactViewer
              kind={a.kind}
              round={a.round}
              summary={a.summary}
              content={a.content}
              {...(a.headline ? { headline: a.headline } : {})}
            />
          ),
        }))}
      />
    </PageContainer>
  )
}
