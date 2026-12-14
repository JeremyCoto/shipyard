import { notFound, redirect } from "next/navigation"
import { connection } from "next/server"
import { featuredReplay } from "@/lib/replay"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

/** /replay opens the most instructive recorded job, so links to it never go stale. */
export default async function FeaturedReplayPage() {
  await connection()
  const job = featuredReplay(await getJobCards(await resolveIncludeSamples(undefined)))
  if (!job) notFound()
  redirect(`/replay/${job.slug}`)
}
