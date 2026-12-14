import { ImageResponse } from "next/og"
import { STAGE_LABEL } from "@/lib/stages"
import { isStage } from "@shipyard/core"
import { OG_SIZE, OgCard } from "@/lib/og/card"
import { getJobDetail } from "@/server/dashboard"

export const alt = "A Shipyard job"
export const size = OG_SIZE
export const contentType = "image/png"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const detail = await getJobDetail(slug)
  const job = detail?.job
  const stage = job && isStage(job.stage) ? STAGE_LABEL[job.stage] : "Unknown"
  return new ImageResponse(
    <OgCard
      eyebrow={job ? `Shipyard · issue #${String(job.issueNumber)}` : "Shipyard"}
      title={job?.issueTitle ?? "Job not found"}
      footer={`Stage: ${stage}${job?.isSample ? " · sample job" : ""}`}
    />,
    size,
  )
}
