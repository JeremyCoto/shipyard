/** What the Content-Security-Policy of a page depends on. */
export interface CspInput {
  /** A fresh random value per request; Next.js stamps it on its own scripts. */
  nonce: string
  /** The Supabase project the browser talks to for Realtime, or undefined when unset. */
  supabaseUrl: string | undefined
  /** The development server evaluates code for fast refresh. */
  isDev: boolean
  /**
   * The page was requested over https. Only then is upgrade-insecure-requests sent: WebKit
   * does not exempt localhost, so on a plain-http server it would rewrite every asset to https.
   */
  isSecure: boolean
}

/**
 * The page CSP. Scripts run only with this request's nonce ('strict-dynamic' lets them load
 * their own chunks); everything else is limited to this origin, Supabase and GitHub avatars.
 * Styles keep 'unsafe-inline': server-rendered style attributes (motion, the board grid)
 * cannot carry a nonce, and styles cannot run code.
 */
export function buildCsp({ nonce, supabaseUrl, isDev, isSecure }: CspInput): string {
  const supabase = supabaseOrigins(supabaseUrl)
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    [
      "script-src",
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:", "https://avatars.githubusercontent.com"],
    ["font-src", "'self'"],
    ["connect-src", "'self'", ...supabase, ...(isDev ? ["ws:"] : [])],
    // Sign-in posts to this origin, which redirects to Supabase and then to GitHub.
    [
      "form-action",
      "'self'",
      ...supabase.filter((o) => o.startsWith("https:")),
      "https://github.com",
    ],
    ["frame-ancestors", "'none'"],
    ["base-uri", "'self'"],
    ["object-src", "'none'"],
    ["worker-src", "'self'", "blob:"],
    ["manifest-src", "'self'"],
  ]
  const policy = directives.map((d) => d.join(" "))
  if (isSecure) policy.push("upgrade-insecure-requests")
  return policy.join("; ")
}

/** The https and wss origins of the Supabase project; empty when the URL is missing or bad. */
function supabaseOrigins(url: string | undefined): string[] {
  if (!url) return []
  try {
    const { protocol, host } = new URL(url)
    if (protocol !== "https:" && protocol !== "http:") return []
    const secure = protocol === "https:"
    return [`${protocol}//${host}`, `${secure ? "wss" : "ws"}://${host}`]
  } catch {
    return []
  }
}
