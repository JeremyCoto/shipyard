import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { expect, test, type Page } from "@playwright/test"
import postgres from "postgres"

const CHECK_SQL = fileURLToPath(
  new URL("../../../supabase/snippets/realtime-check.sql", import.meta.url),
)

async function runCheck() {
  const sql = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 1 })
  try {
    await sql.unsafe(readFileSync(CHECK_SQL, "utf8")).simple()
  } finally {
    await sql.end()
  }
}

const markNoReload = (page: Page) =>
  page.evaluate(() => {
    ;(window as Window & { __noReload?: boolean }).__noReload = true
  })
const stillNoReload = (page: Page) =>
  page.evaluate(() => (window as Window & { __noReload?: boolean }).__noReload)

function reseedSamples() {
  execFileSync("pnpm", ["--filter", "@shipyard/db", "db:reseed-samples"], { stdio: "inherit" })
}

test.describe("Realtime against the real project", () => {
  test.beforeAll(() => {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing from .env.local")
  })

  // Each test starts from the seeded samples: #908 in review.
  test.beforeEach(() => {
    reseedSamples()
  })

  // Whatever happens, the samples end up exactly as seeded.
  test.afterAll(() => {
    reseedSamples()
  })

  test("a stage change in Postgres moves the card without a reload", async ({ page }) => {
    // Once real jobs exist, samples hide by default; the test moves a sample.
    await page.goto("/board?samples=1")
    await expect(page.getByText("Live", { exact: true })).toBeVisible({ timeout: 20_000 })
    const columns = page.getByRole("region", { name: "Board columns" })
    const column = (name: string) =>
      columns.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) })
    const card = page.getByRole("article").filter({ hasText: "#908" })
    await expect(column("Review").filter({ has: card })).toHaveCount(1)
    // A reload would reset this marker; Realtime must not need one.
    await markNoReload(page)

    await runCheck()

    await expect(column("Approve").filter({ has: card })).toHaveCount(1, { timeout: 20_000 })
    await expect(column("Review").filter({ has: card })).toHaveCount(0)
    expect(await stillNoReload(page)).toBe(true)
  })

  test("the same change slides the overview's dot and updates its last move", async ({ page }) => {
    // Production has real jobs, so samples hide by default; this switch shows them.
    await page.goto("/?samples=1")
    await expect(page.locator("[data-live-dot=live]")).toHaveCount(1, { timeout: 20_000 })
    const line = page.getByRole("region", { name: "The line" })
    const dot = line.locator("[data-line-dot^='908-']")
    await expect(dot).toHaveAttribute("data-node", "review")
    await markNoReload(page)

    await runCheck()

    await expect(dot).toHaveAttribute("data-node", "approve", { timeout: 20_000 })
    await expect(line.getByText("Last move").locator("..")).toContainText("Approve")
    expect(await stillNoReload(page)).toBe(true)
  })
})
