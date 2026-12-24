import { defineConfig, devices } from "@playwright/test"

const PORT = 3100
const DB_PORT = 54329
const TIMED = /navigation\.spec\.ts/
const TOUCH = /touch\.spec\.ts/

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Only the Linux baselines CI checks against live in git. On another system the first run
  // writes its own local baselines; on CI a missing one fails.
  expect: { toHaveScreenshot: { stylePath: "./e2e/visual-stable.css" } },
  updateSnapshots: process.env.CI ? "none" : "missing",
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: [TIMED, TOUCH] },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: [TIMED, TOUCH] },
    // Touch targets are measured on a phone in each engine.
    { name: "touch-chromium", use: { ...devices["Pixel 7"] }, testMatch: TOUCH },
    { name: "touch-webkit", use: { ...devices["iPhone 14"] }, testMatch: TOUCH },
    // The navigation tour measures time, so it runs alone once everything else is done:
    // one browser after the other, with no other test loading the server.
    {
      name: "tour-chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: TIMED,
      dependencies: ["chromium", "webkit", "touch-chromium", "touch-webkit"],
    },
    {
      name: "tour-webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: TIMED,
      dependencies: ["tour-chromium"],
    },
  ],
  // Tests run against a production build, the way visitors get the site, reading the seed from
  // an in-memory Postgres so results are deterministic and no real project is touched.
  webServer: [
    {
      command: `pnpm --filter @shipyard/db e2e:db`,
      port: DB_PORT,
      reuseExistingServer: !process.env.CI,
      // Applying every migration and the seed in WebAssembly takes ~20 s on an idle machine and
      // well over a minute on a loaded one; this is a startup allowance, not a test budget.
      timeout: 180_000,
      env: { E2E_DB_PORT: String(DB_PORT) },
    },
    {
      command: `pnpm exec next build && pnpm exec next start --port ${String(PORT)}`,
      url: `http://localhost:${String(PORT)}`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        SHIPYARD_DIST_DIR: ".next-e2e",
        SHIPYARD_DESIGN_PAGE: "1",
        DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${String(DB_PORT)}/postgres`,
        // The in-memory server handles one connection at a time.
        DATABASE_POOL_MAX: "1",
        // Realtime points nowhere on purpose: pages must work without it.
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54399",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_e2e",
        NEXT_PUBLIC_SITE_URL: `http://localhost:${String(PORT)}`,
      },
    },
  ],
})
