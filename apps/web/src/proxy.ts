import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { buildCsp } from "@/lib/csp"

/** Pages whose Server Components read the Supabase session, which only the proxy can refresh. */
const SESSION_PATHS = new Set(["/try", "/operator"])

/**
 * Runs before every page: gives the request a fresh CSP nonce (Next.js stamps it on its own
 * scripts) and, on the signed-in pages, refreshes the Supabase session cookie. It authorizes
 * nothing: each page and server action checks the viewer itself.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
  const csp = buildCsp({
    nonce,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    isDev: process.env.NODE_ENV === "development",
    isSecure: request.nextUrl.protocol === "https:",
  })
  const headers = new Headers(request.headers)
  headers.set("x-nonce", nonce)
  headers.set("Content-Security-Policy", csp)

  const next = () => {
    const response = NextResponse.next({ request: { headers } })
    response.headers.set("Content-Security-Policy", csp)
    return response
  }
  let response = next()
  if (!SESSION_PATHS.has(request.nextUrl.pathname)) return response

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return response
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, cacheHeaders) => {
        for (const { name, value } of toSet) request.cookies.set(name, value)
        headers.set("cookie", request.headers.get("cookie") ?? "")
        response = next()
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options)
        // Supabase asks for these so no cache ever stores a response carrying a fresh session.
        for (const [name, value] of Object.entries(cacheHeaders)) response.headers.set(name, value)
      },
    },
  })
  // Nothing may run between creating the client and this call (Supabase's SSR guide).
  await supabase.auth.getClaims()
  return response
}

export const config = {
  matcher: [
    {
      // Pages only: API routes, build assets and icons carry no scripts to protect.
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
