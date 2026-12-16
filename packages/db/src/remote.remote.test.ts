// Runs against the real Supabase project (DATABASE_URL). Every statement that writes runs in a
// transaction that is rolled back, so the project is left exactly as it was.
import { isArtifactKind, isLegalTransition, isStage, parseArtifact } from "@shipyard/core"
import { readdirSync } from "node:fs"
import postgres from "postgres"
import { afterAll, describe, expect, it } from "vitest"
import { defineRlsSuite } from "./test/rls-suite"
import { postgresHarness } from "./test/sql-harness"
import { defineTransitionSuite } from "./test/transition-suite"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required for the remote suite (apps/web/.env.local)")
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => undefined })
afterAll(async () => {
  await sql.end()
})

// The sample job that is mid-review in the seed; review -> approve is legal.
const SAMPLE_IN_REVIEW = "5a000000-0000-4000-8000-000000000908"

describe("real project: platform features", () => {
  it("has every migration in supabase/migrations applied, and nothing else", async () => {
    const local = readdirSync(new URL("../../../supabase/migrations/", import.meta.url))
      .filter((file) => file.endsWith(".sql"))
      .map((file) => file.split("_")[0])
      .sort()
    const rows =
      await sql`select version from supabase_migrations.schema_migrations order by version`
    expect(rows.map((r) => String(r.version))).toEqual(local)
  })

  it("has pg_cron, pg_net and Vault installed", async () => {
    const rows =
      await sql`select extname from pg_extension where extname in ('pg_cron', 'pg_net', 'supabase_vault') order by 1`
    expect(rows.map((r) => String(r.extname))).toEqual(["pg_cron", "pg_net", "supabase_vault"])
  })

  it("encrypts and decrypts with Vault (rolled back)", async () => {
    const name = `shipyard_probe_${String(Date.now())}`
    const [, rows] = await postgresHarness(sql).run([
      `select vault.create_secret('probe-value', '${name}')`,
      `select decrypted_secret from vault.decrypted_secrets where name = '${name}'`,
    ])
    expect(rows).toEqual([{ decrypted_secret: "probe-value" }])
  })

  it("exposes the pg_net call the sweeper uses", async () => {
    const rows =
      await sql`select to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is not null as ok`
    expect(rows).toEqual([{ ok: true }])
  })

  it("schedules the sweeper every minute", async () => {
    const rows = await sql`select schedule, active from cron.job where jobname = 'shipyard-sweep'`
    expect(rows).toEqual([{ schedule: "* * * * *", active: true }])
  })

  it("publishes the live tables to Realtime", async () => {
    const rows =
      await sql`select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by 1`
    expect(rows.map((r) => String(r.tablename))).toEqual(["agent_runs", "job_events", "jobs"])
  })

  it("has RLS on every table", async () => {
    const rows =
      await sql`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`
    expect(rows).toEqual([])
  })
})

describe("real project: seed", () => {
  it("has the 8 sample jobs, all flagged as samples", async () => {
    const rows =
      await sql`select stage::text, is_sample from public.jobs where is_sample order by issue_number`
    expect(rows.map((r) => String(r.stage))).toEqual([
      "merged",
      "merged",
      "merged",
      "merged",
      "needs_info",
      "rejected",
      "needs_human",
      "review",
    ])
  })

  it("contains only artifacts that pass the core contracts", async () => {
    const rows =
      await sql`select kind::text, content_md from public.artifacts a join public.jobs j on j.id = a.job_id where j.is_sample`
    expect(rows.length).toBeGreaterThan(40)
    for (const row of rows) {
      const kind = String(row.kind)
      if (!isArtifactKind(kind)) throw new Error(`unknown kind ${kind}`)
      expect(parseArtifact(kind, String(row.content_md)).ok).toBe(true)
    }
  })

  it("records only legal transitions", async () => {
    const rows =
      await sql`select from_stage::text as f, to_stage::text as t from public.job_events where type = 'transition'`
    for (const r of rows) {
      const [from, to] = [String(r.f), String(r.t)]
      expect(isStage(from) && isStage(to) && isLegalTransition(from, to)).toBe(true)
    }
  })

  it("is excluded from public metrics", async () => {
    const [row] = await sql`select jobs_total from public.public_metrics`
    expect(row?.jobs_total).toBe(0)
  })
})

describe("real project: RLS", () => {
  defineRlsSuite(
    () => postgresHarness(sql),
    () => ({ jobId: SAMPLE_IN_REVIEW, legalNext: "approve" }),
  )
})

describe("real project", () => {
  defineTransitionSuite(() => postgresHarness(sql))
})
