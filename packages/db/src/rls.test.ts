import { afterAll, beforeAll, describe, expect, it } from "vitest"
import * as jobs from "./repositories/jobs"
import { makeJob } from "./test/make-job"
import { createTestDatabase, type TestDatabase } from "./test/pglite"
import { asRole } from "./test/roles"

let t: TestDatabase
let jobId = ""
beforeAll(async () => {
  t = await createTestDatabase()
  const { job } = await makeJob(t.db)
  jobId = job.id
  await jobs.transition(t.db, { jobId, to: "intake", actor: "system" })
  await t.pg.exec(
    "insert into public.outbox (kind, payload, idempotency_key) values ('noop', '{}', 'k1');" +
      "insert into public.webhook_deliveries (delivery_id, event) values ('d1', 'issues');" +
      "insert into public.demo_requests (user_id, github_login, template_id) values (gen_random_uuid(), 'octocat', 't1');",
  )
})
afterAll(async () => {
  await t.close()
})

const ROLES = ["anon", "authenticated"] as const

describe.each(ROLES)("as %s", (role) => {
  it("can read public dashboard tables and views", async () => {
    for (const table of [
      "jobs",
      "agent_runs",
      "artifacts",
      "job_events",
      "public_job_cards",
      "public_job_detail",
      "public_metrics",
    ]) {
      await expect(asRole(t.pg, role, `select * from public.${table}`)).resolves.toBeDefined()
    }
    const cards = await asRole(t.pg, role, "select slug from public.public_job_cards")
    expect(cards.rows).toHaveLength(1)
  })

  it.each([
    "outbox",
    "webhook_deliveries",
    "demo_requests",
    "factory_settings",
    "allowed_transitions",
  ])("cannot read %s", async (table) => {
    await expect(asRole(t.pg, role, `select * from public.${table}`)).rejects.toThrow(
      /permission denied/,
    )
  })

  it("cannot read private repository columns", async () => {
    await expect(
      asRole(t.pg, role, "select installation_id from public.repositories"),
    ).rejects.toThrow(/permission denied/)
    await expect(
      asRole(t.pg, role, "select owner, name from public.repositories"),
    ).resolves.toBeDefined()
  })

  it.each([
    "insert into public.jobs (slug, repository_id, issue_number, issue_title, issue_url, issue_author) select '999-x', repository_id, 999, 'x', 'x', 'x' from public.jobs limit 1",
    `update public.jobs set stage = 'merged' where id = '$JOB'`,
    `delete from public.jobs where id = '$JOB'`,
    "insert into public.job_events (job_id, type, actor) select id, 'x', 'system' from public.jobs limit 1",
    "insert into public.outbox (kind, payload, idempotency_key) values ('x', '{}', 'k2')",
    "insert into public.webhook_deliveries (delivery_id, event) values ('d2', 'issues')",
    "update public.factory_settings set paused = true",
    "insert into public.artifacts (job_id, round, kind, content_md) select id, 1, 'spec', 'x' from public.jobs limit 1",
  ])("cannot write: %s", async (sql) => {
    await expect(asRole(t.pg, role, sql.replace("$JOB", jobId))).rejects.toThrow(
      /permission denied/,
    )
  })

  it("cannot call transition_job", async () => {
    await expect(
      asRole(t.pg, role, `select public.transition_job('${jobId}', 'spec', 'system')`),
    ).rejects.toThrow(/permission denied/)
  })
})
