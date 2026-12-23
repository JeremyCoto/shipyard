import "server-only"
import { jobsRepo, tryRequestsRepo, type Database } from "@shipyard/db"
import { findTemplate } from "@/lib/try/templates"
import type { RequestView } from "@/components/try/request-status"
import type { Viewer } from "../auth/viewer"
import { env } from "../env"
import { nextAttemptAt, tryAvailability } from "./service"

export interface TryPageData {
  readonly availability: Awaited<ReturnType<typeof tryAvailability>>
  readonly requestsToday: number
  readonly request: RequestView | null
  readonly retryAt: string | null
}

const issueUrl = (n: number) =>
  env.FACTORY_REPO_OWNER && env.FACTORY_REPO_NAME
    ? `https://github.com/${env.FACTORY_REPO_OWNER}/${env.FACTORY_REPO_NAME}/issues/${String(n)}`
    : null

/** What /try shows: whether it takes requests, and the viewer's own latest one. */
export async function tryPageData(
  db: Database,
  viewer: Viewer | null,
  now: Date = new Date(),
): Promise<TryPageData> {
  const [availability, requestsToday] = await Promise.all([
    tryAvailability(db, now),
    tryRequestsRepo.countSince(db, new Date(now.getTime() - 24 * 60 * 60 * 1000)),
  ])
  if (!viewer) return { availability, requestsToday, request: null, retryAt: null }

  const [latest, retryAt] = await Promise.all([
    tryRequestsRepo.latestFor(db, viewer.userId),
    nextAttemptAt(db, viewer, now),
  ])
  if (!latest) return { availability, requestsToday, request: null, retryAt }
  const job = latest.jobId ? await jobsRepo.findById(db, latest.jobId) : undefined
  return {
    availability,
    requestsToday,
    retryAt,
    request: {
      title: findTemplate(latest.templateId)?.title ?? latest.templateId,
      createdAt: latest.createdAt,
      issueNumber: latest.issueNumber,
      issueUrl: latest.issueNumber === null ? null : issueUrl(latest.issueNumber),
      jobSlug: job?.slug ?? null,
    },
  }
}
