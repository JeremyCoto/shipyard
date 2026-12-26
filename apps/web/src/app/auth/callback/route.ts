import { NextResponse, type NextRequest } from "next/server"
import { safeReturnPath } from "@/server/auth/return-path"
import { serverSupabase } from "@/server/auth/supabase"
import { logger } from "@/server/logger"
import { allowRequest } from "@/server/rate-limit"

/**
 * GitHub sends the visitor back here through Supabase with a one-time code; trading it for a
 * session sets the auth cookies (PKCE). The return path is checked against a short list, and the
 * redirect stays on this request's own origin, so the callback cannot become an open redirect.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const next = safeReturnPath(searchParams.get("next"))
  if (!(await allowRequest("authCallback", request.headers))) {
    const busy = new URL(next, origin)
    busy.searchParams.set("auth", "busy")
    return NextResponse.redirect(busy)
  }
  const code = searchParams.get("code")
  const supabase = await serverSupabase()
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(next, origin))
    logger.warn({ err: error.message }, "sign-in code exchange failed")
  }
  const failed = new URL(next, origin)
  failed.searchParams.set("auth", "failed")
  return NextResponse.redirect(failed)
}
