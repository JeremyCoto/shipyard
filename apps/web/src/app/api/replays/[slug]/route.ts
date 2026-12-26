import { NextResponse } from "next/server"
import { buildReplayExport } from "@/lib/replay-export"
import { getJobDetail } from "@/server/dashboard"
import { logger } from "@/server/logger"
import { allowRequest, RATE_LIMITS } from "@/server/rate-limit"

const SLUG = /^[a-z0-9-]{1,120}$/

const fail = (
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {},
) =>
  NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store", ...headers } },
  )

/** GET /api/replays/[slug]: a recorded job as JSON (format shipyard.replay/v1). */
export async function GET(request: Request, ctx: RouteContext<"/api/replays/[slug]">) {
  const { slug } = await ctx.params
  if (!SLUG.test(slug)) return fail(404, "job_not_found", "No job has this slug.")
  if (!(await allowRequest("replayExport", request.headers))) {
    return fail(429, "rate_limited", "Too many exports. Wait a minute and try again.", {
      "Retry-After": String(RATE_LIMITS.replayExport.windowSeconds),
    })
  }
  try {
    const detail = await getJobDetail(slug)
    const exported = detail ? buildReplayExport(detail, new Date()) : undefined
    if (!exported) return fail(404, "job_not_found", "No job has this slug.")
    return NextResponse.json(exported, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="${slug}.replay.json"`,
      },
    })
  } catch (error) {
    logger.error({ err: error, slug }, "replay export failed")
    return fail(503, "export_unavailable", "The export is unavailable right now.")
  }
}
