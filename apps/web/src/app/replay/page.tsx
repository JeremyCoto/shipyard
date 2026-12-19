import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ReplayView } from "@/components/replay/replay-view"
import { featuredReplay } from "@/lib/replay"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

async function featuredSlug(): Promise<string> {
  const job = featuredReplay(await getJobCards(await resolveIncludeSamples(undefined)))
  if (!job) notFound()
  return job.slug
}

export async function generateMetadata(): Promise<Metadata> {
  const slug = await featuredSlug()
  return {
    title: "Replay",
    description: "Watch a recorded job go through the Shipyard factory, step by step.",
    alternates: { canonical: `/replay/${slug}` },
  }
}

/**
 * /replay plays the most instructive recorded job in place. Rendering it here, rather than
 * redirecting, lets a link to /replay prefetch the finished page like any other.
 */
export default async function FeaturedReplayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await connection()
  const { step } = await searchParams
  return <ReplayView slug={await featuredSlug()} {...(step ? { step } : {})} />
}
