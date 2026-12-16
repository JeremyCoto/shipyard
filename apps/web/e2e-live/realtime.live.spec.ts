import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import postgres from "postgres"

const CHECK_SQL = fileURLToPath(
  new URL("../../../supabase/snippets/realtime-check.sql", import.meta.url),
)

function reseedSamples() {
  execFileSync("pnpm", ["--filter", "@shipyard/db", "db:reseed-samples"], { stdio: "inherit" })
}

test.describe("Realtime against the real project", () => {
  test.beforeAll(() => {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing from .env.local")
    reseedSamples()
  })

  // Whatever happens, the samples end up exactly as seeded.
  test.afterAll(() => {
    reseedSamples()
  })

  test("a stage change in Postgres moves the card without a reload", async ({ page }) => {
    await page.goto("/board")
    await expect(page.getByText("Live", { exact: true })).toBeVisible({ timeout: 20_000 })
    const columns = page.getByRole("region", { name: "Board columns" })
    const column = (name: string) =>
      columns.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) })
    const card = page.getByRole("article").filter({ hasText: "#908" })
    await expect(column("Review").filter({ has: card })).toHaveCount(1)
    // A reload would reset this marker; Realtime must not need one.
    await page.evaluate(() => {
      ;(window as Window & { __noReload?: boolean }).__noReload = true
    })

    const sql = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 1 })
    try {
      await sql.unsafe(readFileSync(CHECK_SQL, "utf8")).simple()
    } finally {
      await sql.end()
    }

    await expect(column("Approve").filter({ has: card })).toHaveCount(1, { timeout: 20_000 })
    await expect(column("Review").filter({ has: card })).toHaveCount(0)
    expect(
      await page.evaluate(() => (window as Window & { __noReload?: boolean }).__noReload),
    ).toBe(true)
  })
})
