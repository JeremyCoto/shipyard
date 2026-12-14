import { readModel } from "@shipyard/db"
import type { MetadataRoute } from "next"
import { toIso } from "@/lib/job-mapping"
import { getDb } from "@/server/db"
import { env } from "@/server/env"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.NEXT_PUBLIC_SITE_URL
  const slugs = await readModel.listSlugs(getDb())
  return [
    { url: base, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/board`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/architecture`, changeFrequency: "monthly", priority: 0.7 },
    ...slugs.map(({ slug, updatedAt }) => ({
      url: `${base}/jobs/${slug}`,
      lastModified: toIso(updatedAt),
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
  ]
}
