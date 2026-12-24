import { RealtimeClient } from "@supabase/realtime-js"

// The browser only ever gets the publishable key, and it only listens: Realtime reads run as
// `anon` under RLS. It uses the Realtime client on its own, not the full supabase-js client,
// whose auth, REST and storage code it would never call.
let client: RealtimeClient | null | undefined

/**
 * Shared browser Realtime client, or null when the public Supabase settings are missing (e.g.
 * CI). Connected the way supabase-js connects it without a session: the publishable key as
 * the `apikey` parameter and as the access token.
 */
export function getBrowserRealtime(): RealtimeClient | null {
  if (client !== undefined) return client
  // Literal property access so Next inlines the values at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    client = null
    return client
  }
  const endpoint = new URL("realtime/v1", url.endsWith("/") ? url : `${url}/`)
  endpoint.protocol = endpoint.protocol.replace("http", "ws")
  client = new RealtimeClient(endpoint.href, {
    params: { apikey: key },
    accessToken: () => Promise.resolve(key),
  })
  return client
}
