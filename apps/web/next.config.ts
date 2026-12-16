import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // The e2e suite builds into its own folder, so it never replaces the build behind a running
  // `pnpm preview:prod` (whose pages would then ask for files that no longer exist).
  distDir: process.env.SHIPYARD_DIST_DIR ?? ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
}

export default nextConfig
