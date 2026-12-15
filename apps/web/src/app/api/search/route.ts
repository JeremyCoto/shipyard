import { NextResponse } from "next/server"
import { ADR_INDEX } from "@/content/adr-index.generated"
import { GUIDE } from "@/content/docs.generated"
import { docEntries, jobEntry } from "@/lib/search-entries"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"
import { logger } from "@/server/logger"

/** What the command palette searches beyond its static pages: jobs, guide sections and ADRs. */
export async function GET() {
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
