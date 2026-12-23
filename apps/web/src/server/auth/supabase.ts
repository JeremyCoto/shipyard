import "server-only"
import { createServerClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { env } from "../env"

/**
 * A Supabase client bound to this request's auth cookies, or null when Supabase is not configured
 * (credential-less builds). Server Components cannot write cookies; the proxy refreshes them.
 */
export async function serverSupabase(): Promise<SupabaseClient | null> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  const store = await cookies()
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, options)
        } catch {
          // Called from a Server Component, where cookies are read-only: the proxy refreshes them.
        }
      },
    },
  })
}
