import { readModel } from "@shipyard/db"
import type { MetadataRoute } from "next"
import { ADR_INDEX } from "@/content/adr-index.generated"
import { toIso } from "@/lib/job-mapping"
import { resolveIncludeSamples } from "@/server/dashboard"
import { getDb } from "@/server/db"
import { env } from "@/server/env"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.NEXT_PUBLIC_SITE_URL
  // The same rule as every view: sample jobs only while there are no real ones.
  const slugs = await readModel.listSlugs(getDb(), {
    includeSamples: await resolveIncludeSamples(undefined),
  })
  return [
    { url: base, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/board`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/waiting`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${base}/architecture`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/try`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/docs/usage`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/docs/decisions`, changeFrequency: "monthly", priority: 0.6 },
    ...ADR_INDEX.map((adr) => ({
      url: `${base}/docs/decisions/${adr.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.4,
    })),
    ...slugs.map(({ slug, updatedAt }) => ({
      url: `${base}/jobs/${slug}`,
      lastModified: toIso(updatedAt),
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
    // /replay itself is not listed: it plays one of these and names it as canonical.
    ...slugs.map(({ slug, updatedAt }) => ({
      url: `${base}/replay/${slug}`,
      lastModified: toIso(updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
  ]
}
