import { NextResponse } from "next/server"
import { ADR_INDEX } from "@/content/adr-index.generated"
import { GUIDE } from "@/content/docs.generated"
import { docEntries, jobEntry } from "@/lib/search-entries"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"
import { logger } from "@/server/logger"
import { allowRequest, RATE_LIMITS } from "@/server/rate-limit"

/** What the command palette searches beyond its static pages: jobs, guide sections and ADRs. */
export async function GET(request: Request) {
  if (!(await allowRequest("search", request.headers))) {
    return NextResponse.json(
      {
        error: { code: "rate_limited", message: "Too many searches. Wait a minute and try again." },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(RATE_LIMITS.search.windowSeconds),
        },
      },
    )
  }
  try {
    const jobs = await getJobCards(await resolveIncludeSamples(undefined))
    return NextResponse.json(
      { entries: [...jobs.map(jobEntry), ...docEntries(GUIDE.toc, ADR_INDEX)] },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    logger.error({ err: error }, "search index failed")
    return NextResponse.json(
      { error: { code: "search_unavailable", message: "Search is unavailable right now." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}
