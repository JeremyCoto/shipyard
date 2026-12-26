import type { NextConfig } from "next"

// Sent with every response. The CSP is per request (it carries a nonce), so the proxy sets it.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
]

const nextConfig: NextConfig = {
  // The e2e suite builds into its own folder, so it never replaces the build behind a running
  // `pnpm preview:prod` (whose pages would then ask for files that no longer exist).
  distDir: process.env.SHIPYARD_DIST_DIR ?? ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: SECURITY_HEADERS }])
  },
}

export default nextConfig
