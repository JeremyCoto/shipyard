import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { reseedSamples } from "./maintenance"
import * as jobs from "./repositories/jobs"
import { makeJob } from "./test/make-job"
import { SEED_PATH } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

const SEED = readFileSync(SEED_PATH, "utf8")
const SAMPLE_IN_REVIEW = "5a000000-0000-4000-8000-000000000908"

const snapshot = async (t: TestDatabase) =>
  (
    await t.pg.query<{ s: string }>(
      `select json_build_object(
        'jobs', (select json_agg(j order by j.id) from (select id, stage, round, cost_usd from public.jobs where is_sample) j),
        'events', (select count(*) from public.job_events e join public.jobs j on j.id = e.job_id where j.is_sample),
        'runs', (select count(*) from public.agent_runs r join public.jobs j on j.id = r.job_id where j.is_sample),
        'artifacts', (select count(*) from public.artifacts a join public.jobs j on j.id = a.job_id where j.is_sample)
      )::text as s`,
    )
  ).rows[0]?.s

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
  await t.pg.exec(SEED)
})
afterAll(async () => {
  await t.close()
})

describe("reseedSamples", () => {
  it("restores moved sample jobs and leaves real jobs alone", async () => {
    const original = await snapshot(t)
    await jobs.transition(t.db, { jobId: SAMPLE_IN_REVIEW, to: "approve", actor: "human:operator" })
    const { job: real } = await makeJob(t.db)
    await jobs.transition(t.db, { jobId: real.id, to: "intake", actor: "system" })
    expect(await snapshot(t)).not.toBe(original)

    await t.pg.transaction(async (tx) => {
      await reseedSamples((sql) => tx.exec(sql), SEED)
    })

    expect(await snapshot(t)).toBe(original)
    const realJob = await t.pg.query<{ stage: string }>(
      `select stage::text from public.jobs where id = '${real.id}'`,
    )
    expect(realJob.rows[0]?.stage).toBe("intake")
  })

  it("keeps job_events append-only afterwards", async () => {
    await expect(t.pg.exec("delete from public.job_events")).rejects.toThrow(/append-only/)
  })

  it("rolls back completely when the seed fails", async () => {
    const before = await snapshot(t)
    await expect(
      t.pg.transaction(async (tx) => {
        await reseedSamples((sql) => tx.exec(sql), "select broken syntax here")
      }),
    ).rejects.toThrow()
    expect(await snapshot(t)).toBe(before)
    await expect(t.pg.exec("delete from public.job_events")).rejects.toThrow(/append-only/)
  })
})
