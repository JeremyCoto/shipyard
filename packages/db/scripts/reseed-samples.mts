// pnpm db:reseed-samples — restores the sample jobs on the project in DATABASE_URL.
import { readFileSync } from "node:fs"
import postgres from "postgres"
import { reseedSamples } from "../src/maintenance"
import { SEED_PATH } from "../src/test/migrations"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required (apps/web/.env.local)")
const sql = postgres(url, { prepare: false, max: 1, fetch_types: false, onnotice: () => undefined })
try {
  await sql.begin(async (tx) => {
    await reseedSamples((statement) => tx.unsafe(statement), readFileSync(SEED_PATH, "utf8"))
  })
  const [row] = await sql`select count(*)::int as n from public.jobs where is_sample`
  process.stdout.write(`sample jobs restored: ${String(row?.n)}\n`)
} finally {
  await sql.end()
}
