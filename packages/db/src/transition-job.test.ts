import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { DatabaseError } from "./errors"
import * as events from "./repositories/events"
import * as jobs from "./repositories/jobs"
import { makeJob } from "./test/make-job"
import { createTestDatabase, type TestDatabase } from "./test/pglite"
import { pgliteHarness } from "./test/sql-harness"
import { defineTransitionSuite } from "./test/transition-suite"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
})
afterAll(async () => {
  await t.close()
})

describe("transition_job", () => {
  it("applies a legal move, records the event and stamps started_at", async () => {
    const { job } = await makeJob(t.db)
    const moved = await jobs.transition(t.db, {
      jobId: job.id,
      to: "intake",
      actor: "system",
      payload: { reason: "labeled" },
    })
    expect(moved.stage).toBe("intake")
    expect(moved.startedAt).not.toBeNull()
    const history = await events.listByJob(t.db, job.id)
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({
      type: "transition",
      fromStage: "queued",
      toStage: "intake",
      actor: "system",
    })
    expect(history[0]?.payload).toEqual({ reason: "labeled" })
  })

  it("rejects an illegal move and leaves the job untouched", async () => {
    const { job } = await makeJob(t.db)
    await expect(
      jobs.transition(t.db, { jobId: job.id, to: "merging", actor: "system" }),
    ).rejects.toThrow(/illegal transition queued -> merging/)
    expect((await jobs.findById(t.db, job.id))?.stage).toBe("queued")
    expect(await events.listByJob(t.db, job.id)).toEqual([])
  })

  it("rejects moves out of terminal stages and stamps finished_at", async () => {
    const { job } = await makeJob(t.db)
    const done = await jobs.transition(t.db, {
      jobId: job.id,
      to: "rejected",
      actor: "human:JeremyCoto",
    })
    expect(done.finishedAt).not.toBeNull()
    const error = await jobs
      .transition(t.db, { jobId: job.id, to: "intake", actor: "system" })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DatabaseError)
    expect((error as DatabaseError).code).toBe("transition_rejected")
    expect((error as DatabaseError).message).toMatch(/terminal stage rejected/)
  })

  it("applies round and max_rounds from the plan", async () => {
    const { job } = await makeJob(t.db)
    for (const to of ["intake", "spec", "build", "gate"] as const)
      await jobs.transition(t.db, { jobId: job.id, to, actor: "system" })
    const rebuilt = await jobs.transition(t.db, {
      jobId: job.id,
      to: "build",
      actor: "system",
      round: 2,
    })
    expect(rebuilt.round).toBe(2)
    expect(rebuilt.maxRounds).toBe(3)
  })

  it("enforces round <= max_rounds in the table", async () => {
    const { job } = await makeJob(t.db)
    await expect(
      jobs.transition(t.db, { jobId: job.id, to: "intake", actor: "system", round: 9 }),
    ).rejects.toThrow()
  })

  it("rejects unknown jobs and malformed actors", async () => {
    await expect(
      jobs.transition(t.db, {
        jobId: "00000000-0000-4000-8000-000000000000",
        to: "intake",
        actor: "system",
      }),
    ).rejects.toThrow(/not found/)
    const { job } = await makeJob(t.db)
    await expect(
      jobs.transition(t.db, { jobId: job.id, to: "intake", actor: "root" }),
    ).rejects.toThrow()
  })

  it("keeps job_events append-only", async () => {
    const { job } = await makeJob(t.db)
    await jobs.transition(t.db, { jobId: job.id, to: "intake", actor: "system" })
    await expect(
      t.pg.exec(`update public.job_events set actor = 'github' where job_id = '${job.id}'`),
    ).rejects.toThrow(/append-only/)
    await expect(
      t.pg.exec(`delete from public.job_events where job_id = '${job.id}'`),
    ).rejects.toThrow(/append-only/)
    await expect(t.pg.exec("truncate public.job_events cascade")).rejects.toThrow(/append-only/)
  })
})

defineTransitionSuite(() => pgliteHarness(t.pg))
