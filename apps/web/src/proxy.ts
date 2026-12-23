import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

/**
 * Refreshes the Supabase session cookie before the pages that use it render (Server Components
 * cannot write cookies). It authorizes nothing: each page and server action checks the viewer
 * itself. Scoped to those pages so every other route stays static and proxy-free.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options)
        // Supabase asks for these so no cache ever stores a response carrying a fresh session.
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value)
      },
    },
  })
  // Nothing may run between creating the client and this call (Supabase's SSR guide).
  await supabase.auth.getClaims()
  return response
}

export const config = {
  matcher: ["/try", "/operator"],
}
