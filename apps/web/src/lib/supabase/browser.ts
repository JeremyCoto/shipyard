import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// The browser only ever gets the publishable key: Realtime reads run as `anon` under RLS.
let client: SupabaseClient | null | undefined

/** Shared browser client, or null when the public Supabase settings are missing (e.g. CI). */
export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client
  // Literal property access so Next inlines the values at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  client =
    url && key
      ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
      : null
  return client
}
