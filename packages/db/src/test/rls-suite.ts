import { describe, expect, it } from "vitest"
import type { SqlHarness } from "./sql-harness"

export interface RlsFixture {
  /** A job the suite may move (inside rolled-back transactions only). */
  jobId: string
  /** A stage the job can legally move to. */
  legalNext: string
}

const PUBLIC_READS = [
  "jobs",
  "agent_runs",
  "artifacts",
  "job_events",
  "public_job_cards",
  "public_job_detail",
  "public_metrics",
]
const PRIVATE_TABLES = [
  "outbox",
  "webhook_deliveries",
  "try_requests",
  "factory_settings",
  "allowed_transitions",
]
// Only the server's own database role (DATABASE_URL) touches these; no API key reaches them.
const SERVER_ONLY = [
  "select * from public.rate_limits",
  "select public.hit_rate_limit('rls-probe', 1, 60)",
  "select public.prune_rate_limits()",
]
const FORBIDDEN_WRITES = [
  "insert into public.jobs (slug, repository_id, issue_number, issue_title, issue_url, issue_author) select '999-x', repository_id, 999, 'x', 'x', 'x' from public.jobs limit 1",
  "update public.jobs set stage = 'merged' where id = '$JOB'",
  "delete from public.jobs where id = '$JOB'",
  "insert into public.job_events (job_id, type, actor) select id, 'x', 'system' from public.jobs limit 1",
  "insert into public.outbox (kind, payload, idempotency_key) values ('x', '{}', 'rls-probe')",
  "insert into public.webhook_deliveries (delivery_id, event) values ('rls-probe', 'issues')",
  "update public.factory_settings set paused = true",
  "insert into public.artifacts (job_id, round, kind, content_md) select id, 1, 'spec', 'x' from public.jobs limit 1",
  "truncate public.outbox",
  "truncate public.jobs cascade",
  "select setval('public.job_events_id_seq', 1)",
]

/** Who can read and write what. Every statement runs in a rolled-back transaction. */
export function defineRlsSuite(harness: () => SqlHarness, fixture: () => RlsFixture) {
  describe.each(["anon", "authenticated"] as const)("as %s", (role) => {
    it("can read the public dashboard tables and views", async () => {
      const results = await harness().run(
        PUBLIC_READS.map((t) => `select * from public.${t} limit 5`),
        role,
      )
      expect(results).toHaveLength(PUBLIC_READS.length)
      const [cards] = await harness().run(["select slug from public.public_job_cards"], role)
      expect(cards?.length).toBeGreaterThan(0)
    })

    it.each(PRIVATE_TABLES)("cannot read %s", async (table) => {
      await expect(harness().run([`select * from public.${table}`], role)).rejects.toThrow(
        /permission denied/,
      )
    })

    it("cannot read private repository columns", async () => {
      await expect(
        harness().run(["select installation_id from public.repositories"], role),
      ).rejects.toThrow(/permission denied/)
      await expect(
        harness().run(["select owner, name from public.repositories"], role),
      ).resolves.toBeDefined()
    })

    it.each(FORBIDDEN_WRITES)("cannot write: %s", async (sql) => {
      await expect(harness().run([sql.replace("$JOB", fixture().jobId)], role)).rejects.toThrow(
        /permission denied/,
      )
    })

    it.each(SERVER_ONLY)("cannot touch rate limits: %s", async (sql) => {
      await expect(harness().run([sql], role)).rejects.toThrow(/permission denied/)
    })

    it("cannot call transition_job", async () => {
      const { jobId, legalNext } = fixture()
      await expect(
        harness().run([`select public.transition_job('${jobId}', '${legalNext}', 'system')`], role),
      ).rejects.toThrow(/permission denied/)
    })
  })

  describe("as service_role (secret key)", () => {
    it("reads and writes what the server needs, through explicit grants only", async () => {
      const { jobId, legalNext } = fixture()
      const tables = [...PUBLIC_READS, "repositories", ...PRIVATE_TABLES]
      await expect(
        harness().run(
          [
            ...tables.map((t) => `select * from public.${t} limit 1`),
            "insert into public.webhook_deliveries (delivery_id, event) values ('rls-probe-svc', 'issues')",
            "update public.factory_settings set paused = paused",
            // Guards live in TypeScript; SQL only enforces the graph.
            `select public.transition_job('${jobId}', '${legalNext}', 'system')`,
          ],
          "service_role",
        ),
      ).resolves.toBeDefined()
    })

    it.each([
      ...SERVER_ONLY,
      "update public.allowed_transitions set to_stage = 'merged'",
      "delete from public.allowed_transitions",
      "truncate public.outbox",
      "select setval('public.job_events_id_seq', 1)",
    ])("cannot: %s", async (sql) => {
      await expect(harness().run([sql], "service_role")).rejects.toThrow(/permission denied/)
    })
  })
}
