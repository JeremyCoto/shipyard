import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ReplayView } from "@/components/replay/replay-view"
import { getJobDetail } from "@/server/dashboard"

interface Params {
  params: Promise<{ slug: string }>
}

interface PageProps extends Params {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const detail = await getJobDetail(slug)
  if (!detail) notFound()
  return {
    title: `Replay #${String(detail.job.issueNumber)}`,
    description: `Watch issue #${String(detail.job.issueNumber)} go through the Shipyard factory, step by step.`,
  }
}

export default async function ReplayPage({ params, searchParams }: PageProps) {
  await connection()
  const { step } = await searchParams
  return <ReplayView slug={(await params).slug} {...(step ? { step } : {})} />
}
