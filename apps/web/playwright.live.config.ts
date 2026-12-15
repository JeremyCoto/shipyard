import { existsSync } from "node:fs"
import { defineConfig, devices } from "@playwright/test"

// Opt-in checks against the real Supabase project, never part of `pnpm e2e` or CI. They need
// the app running with the real environment (`pnpm --filter @shipyard/web start`) and
// DATABASE_URL in apps/web/.env.local. They change one sample job and restore every sample.
if (existsSync(".env.local")) process.loadEnvFile(".env.local")

export default defineConfig({
  testDir: "./e2e-live",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.LIVE_BASE_URL ?? "http://localhost:3200",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
})
