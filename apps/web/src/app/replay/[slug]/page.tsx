import { isStage } from "@shipyard/core"
import type { Metadata, Route } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import { ArrowRight } from "lucide-react"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { ReplayPlayer } from "@/components/replay/replay-player"
import { toArtifactViews } from "@/lib/job-detail"
import { toJobCardView } from "@/lib/job-mapping"
import { buildFrames } from "@/lib/replay"
import { getJobDetail } from "@/server/dashboard"

interface Params {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const detail = await getJobDetail(slug)
  if (!detail) return { title: "Replay not found" }
  return {
    title: `Replay #${String(detail.job.issueNumber)}`,
    description: `Watch issue #${String(detail.job.issueNumber)} go through the Shipyard factory, step by step.`,
  }
}

export default async function ReplayPage({ params }: Params) {
  await connection()
  const { slug } = await params
  const detail = await getJobDetail(slug)
  const { job } = detail ?? {}
  if (!detail || !job?.queuedAt || !isStage(job.stage)) notFound()
  const base = toJobCardView(job, [])
  if (!base) notFound()
  const artifacts = toArtifactViews(detail.artifacts)

  return (
    <PageContainer>
      <PageHeader
        title={
          <>
            <span className="font-mono text-text-muted">#{job.issueNumber}</span> {job.issueTitle}
          </>
        }
        description="A recorded job played back from its events and artifacts. No model is called: this is exactly what happened, with time compressed."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/jobs/${base.slug}` as Route}>
              Open the job page
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        }
      />
      <ReplayPlayer
        base={base}
        frames={buildFrames(job.queuedAt, detail.events)}
        runs={detail.runs}
        routedReviewers={job.routedReviewers}
        maxRounds={job.maxRounds ?? 3}
        artifacts={artifacts.map((a) => ({
          at: a.at,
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
