import { eq, sql } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { DatabaseError } from "./errors"
import { OUTBOX_MAX_ATTEMPTS, outboxBackoffMs } from "./outbox-policy"
import * as agentRuns from "./repositories/agent-runs"
import * as artifacts from "./repositories/artifacts"
import * as deliveries from "./repositories/deliveries"
import * as events from "./repositories/events"
import * as jobs from "./repositories/jobs"
import * as outbox from "./repositories/outbox"
import * as repositories from "./repositories/repositories"
import * as settings from "./repositories/settings"
import { outbox as outboxTable } from "./schema"
import { makeJob } from "./test/make-job"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
})
afterAll(async () => {
  await t.close()
})

const MISSING = "00000000-0000-4000-8000-00000000dead"

describe("jobs", () => {
  it("creates, finds, locks and updates", async () => {
    const { repo, job } = await makeJob(t.db)
    expect((await jobs.findBySlug(t.db, job.slug))?.id).toBe(job.id)
    expect((await jobs.findLiveByIssue(t.db, repo.id, job.issueNumber))?.id).toBe(job.id)
    const locked = await t.db.transaction((tx) => jobs.lockById(tx, job.id))
    expect(locked.id).toBe(job.id)
    const updated = await jobs.update(t.db, job.id, {
      risk: "low",
      surfaces: ["ui"],
      headSha: "abcdef1",
    })
    expect(updated).toMatchObject({ risk: "low", surfaces: ["ui"], headSha: "abcdef1" })
    expect(updated.updatedAt >= job.updatedAt).toBe(true)
  })

  it("throws not_found for missing jobs", async () => {
    await expect(t.db.transaction((tx) => jobs.lockById(tx, MISSING))).rejects.toBeInstanceOf(
      DatabaseError,
    )
    await expect(jobs.update(t.db, MISSING, { risk: "low" })).rejects.toThrow(/not found/)
    expect(await jobs.findById(t.db, MISSING)).toBeUndefined()
  })

  it("rejects a second live job for the same issue", async () => {
    const { repo, job } = await makeJob(t.db)
    await expect(
      jobs.create(t.db, { ...job, id: undefined, slug: `${job.slug}-dup`, repositoryId: repo.id }),
    ).rejects.toThrow()
  })

  it("counts active jobs and lists the queue oldest first", async () => {
    const before = await jobs.countActive(t.db)
    const { job: a } = await makeJob(t.db)
    const { job: b } = await makeJob(t.db)
    await jobs.transition(t.db, { jobId: a.id, to: "intake", actor: "system" })
    expect(await jobs.countActive(t.db)).toBe(before + 1)
    const queued = await jobs.listQueued(t.db, 100)
    expect(queued.map((j) => j.id)).toContain(b.id)
    expect(queued.map((j) => j.id)).not.toContain(a.id)
  })
})

describe("sample jobs stay out of capacity and spend", () => {
  it("never counts a sample job as active, queued or spending", async () => {
    const before = {
      active: await jobs.countActive(t.db),
      queued: (await jobs.listQueued(t.db, 100)).length,
      spend: await agentRuns.spendSince(t.db, new Date(Date.now() - 60_000)),
    }
    const { job } = await makeJob(t.db)
    await t.db.execute(sql`update public.jobs set is_sample = true where id = ${job.id}`)
    expect((await jobs.listQueued(t.db, 100)).length).toBe(before.queued)
    await jobs.transition(t.db, { jobId: job.id, to: "intake", actor: "system" })
    expect(await jobs.countActive(t.db)).toBe(before.active)
    const run = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "intake",
      model: null,
    })
    await agentRuns.finish(t.db, run.id, { status: "succeeded", costUsd: 3 })
    expect(await agentRuns.spendSince(t.db, new Date(Date.now() - 60_000))).toBe(before.spend)
  })
})

describe("total spend", () => {
  it("adds up every real run ever finished, ignoring samples and unfinished runs", async () => {
    const before = await agentRuns.spendTotal(t.db)
    const { job } = await makeJob(t.db)
    const old = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "intake",
      model: null,
    })
    await agentRuns.finish(t.db, old.id, { status: "succeeded", costUsd: 1.5 })
    // A run from long ago still counts: the cap is lifetime, not daily.
    await t.db.execute(
      sql`update public.agent_runs set finished_at = now() - interval '400 days' where id = ${old.id}`,
    )
    const failed = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "spec_writer",
      model: null,
    })
    await agentRuns.finish(t.db, failed.id, { status: "failed", costUsd: 0.25 })
    await agentRuns.create(t.db, { jobId: job.id, round: 1, role: "builder", model: null })
    expect(await agentRuns.spendTotal(t.db)).toBeCloseTo(before + 1.75, 6)

    const { job: sample } = await makeJob(t.db)
    await t.db.execute(sql`update public.jobs set is_sample = true where id = ${sample.id}`)
    const sampleRun = await agentRuns.create(t.db, {
      jobId: sample.id,
      round: 1,
      role: "intake",
      model: null,
    })
    await agentRuns.finish(t.db, sampleRun.id, { status: "succeeded", costUsd: 9 })
    expect(await agentRuns.spendTotal(t.db)).toBeCloseTo(before + 1.75, 6)
  })
})

describe("admission lock", () => {
  it("is taken inside a transaction and released with it", async () => {
    await t.db.transaction(async (tx) => {
      await settings.lockAdmission(tx)
    })
    await t.db.transaction(async (tx) => {
      await settings.lockAdmission(tx)
    })
  })
})

describe("job lookups by pull request and branch", () => {
  it("finds the live job of a PR, and the latest job of a branch", async () => {
    const { repo, job } = await makeJob(t.db)
    await jobs.update(t.db, job.id, { prNumber: 501, branch: "factory/x" })
    expect((await jobs.findLiveByPr(t.db, repo.id, 501))?.id).toBe(job.id)
    expect(await jobs.findLiveByPr(t.db, repo.id, 502)).toBeUndefined()
    expect((await jobs.findLatestByBranch(t.db, repo.id, "factory/x"))?.id).toBe(job.id)
    expect(await jobs.findLatestByBranch(t.db, repo.id, "factory/y")).toBeUndefined()
    await jobs.update(t.db, job.id, { headSha: "a".repeat(40) })
    expect((await jobs.findLatestByHeadSha(t.db, repo.id, "a".repeat(40)))?.id).toBe(job.id)
    expect(await jobs.findLatestByHeadSha(t.db, repo.id, "b".repeat(40))).toBeUndefined()
  })
})

describe("agent runs and cost", () => {
  it("tracks a run from queued to finished and rolls cost up to the job", async () => {
    const { job } = await makeJob(t.db)
    const run = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "intake",
      model: "claude-opus-5-5",
    })
    expect(run.status).toBe("queued")
    expect(await agentRuns.listActive(t.db, job.id, "intake", 1)).toHaveLength(1)
    const running = await agentRuns.markRunning(t.db, run.id, {
      runId: 99,
      runUrl: "https://github.com/x/actions/runs/99",
    })
    expect(running).toMatchObject({ status: "running", githubRunId: 99 })
    const done = await agentRuns.finish(t.db, run.id, {
      status: "succeeded",
      verdict: "ACCEPT",
      inputTokens: 10,
      outputTokens: 5,
      costUsd: 0.123456,
      durationMs: 1000,
    })
    expect(done).toMatchObject({ status: "succeeded", verdict: "ACCEPT", costUsd: "0.123456" })
    await jobs.refreshCost(t.db, job.id)
    expect((await jobs.findById(t.db, job.id))?.costUsd).toBe("0.123456")
    expect(await agentRuns.spendSince(t.db, new Date(Date.now() - 60_000))).toBeGreaterThanOrEqual(
      0.123456,
    )
    expect(await agentRuns.listByJob(t.db, job.id)).toHaveLength(1)
    expect((await t.db.transaction((tx) => agentRuns.lockById(tx, run.id))).id).toBe(run.id)
    expect((await agentRuns.findById(t.db, run.id))?.id).toBe(run.id)
  })

  it("finds runs past their timeout", async () => {
    const { job } = await makeJob(t.db)
    const run = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "builder",
      model: null,
    })
    await agentRuns.markRunning(t.db, run.id, { runId: 1, runUrl: "u" })
    await t.pg.exec(
      `update public.agent_runs set started_at = now() - interval '2 hours' where id = '${run.id}'`,
    )
    const timeouts = {
      intake: 10,
      spec_writer: 15,
      builder: 45,
      gate: 20,
      reviewer_code: 15,
      reviewer_security: 20,
      reviewer_ux: 20,
      reviewer_ui: 15,
      approver: 15,
    }
    expect((await agentRuns.listTimedOut(t.db, timeouts)).map((r) => r.id)).toContain(run.id)
    expect(
      (await agentRuns.listTimedOut(t.db, { ...timeouts, builder: 360 })).map((r) => r.id),
    ).not.toContain(run.id)
  })

  it("throws not_found for missing runs", async () => {
    await expect(agentRuns.markRunning(t.db, MISSING, { runId: 1, runUrl: "u" })).rejects.toThrow(
      /not found/,
    )
    await expect(agentRuns.finish(t.db, MISSING, { status: "failed" })).rejects.toThrow(/not found/)
    await expect(t.db.transaction((tx) => agentRuns.lockById(tx, MISSING))).rejects.toThrow(
      /not found/,
    )
  })
})

describe("agent run lookups", () => {
  it("finds a run by its GitHub run, and lists runs that never started", async () => {
    const { job } = await makeJob(t.db)
    const run = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "intake",
      model: null,
    })
    await agentRuns.markRunning(t.db, run.id, { runId: 7001, runUrl: "https://x" })
    expect((await agentRuns.findByGithubRunId(t.db, 7001))?.id).toBe(run.id)
    expect(await agentRuns.findByGithubRunId(t.db, 7002)).toBeUndefined()

    const stale = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "spec_writer",
      model: null,
    })
    await t.db.execute(
      sql`update public.agent_runs set created_at = now() - interval '30 minutes' where id = ${stale.id}`,
    )
    const ids = (await agentRuns.listNeverStarted(t.db, 20)).map((r) => r.id)
    expect(ids).toContain(stale.id)
    expect(ids).not.toContain(run.id)
  })
})

describe("artifacts and events", () => {
  it("upserts one artifact per job, round and kind", async () => {
    const { job } = await makeJob(t.db)
    await artifacts.upsert(t.db, {
      jobId: job.id,
      round: 1,
      kind: "spec",
      contentMd: "v1",
      header: {},
      summary: ["a"],
    })
    await artifacts.upsert(t.db, {
      jobId: job.id,
      round: 1,
      kind: "spec",
      contentMd: "v2",
      header: { title: "T" },
      summary: ["b"],
    })
    await artifacts.upsert(t.db, {
      jobId: job.id,
      round: 2,
      kind: "spec",
      contentMd: "v3",
      header: {},
      summary: [],
    })
    expect(await artifacts.listByJob(t.db, job.id)).toHaveLength(2)
    expect((await artifacts.findLatest(t.db, job.id, "spec"))?.contentMd).toBe("v3")
    expect(await artifacts.findLatest(t.db, job.id, "build")).toBeUndefined()
  })

  it("appends free-form events", async () => {
    const { job } = await makeJob(t.db)
    await events.append(t.db, {
      jobId: job.id,
      type: "pr_opened",
      actor: "system",
      payload: { pr: 3 },
    })
    await events.append(t.db, { jobId: job.id, type: "comment_posted", actor: "github" })
    expect((await events.listByJob(t.db, job.id)).map((e) => e.type)).toEqual([
      "pr_opened",
      "comment_posted",
    ])
  })
})

describe("outbox", () => {
  it("enqueues idempotently and claims due rows once", async () => {
    const { job } = await makeJob(t.db)
    const key = `dispatch:${job.id}:1`
    expect(await outbox.enqueue(t.db, [])).toEqual([])
    expect(
      await outbox.enqueue(t.db, [
        {
          jobId: job.id,
          kind: "dispatch_workflow",
          payload: { role: "intake" },
          idempotencyKey: key,
        },
      ]),
    ).toHaveLength(1)
    expect(
      await outbox.enqueue(t.db, [
        { jobId: job.id, kind: "dispatch_workflow", payload: {}, idempotencyKey: key },
      ]),
    ).toHaveLength(0)
    const [row] = await t.db.select().from(outboxTable).where(eq(outboxTable.idempotencyKey, key))
    if (!row) throw new Error("missing row")
    const claimed = await outbox.claimDue(t.db, 10, [row.id])
    expect(claimed).toHaveLength(1)
    expect(claimed[0]).toMatchObject({ status: "processing", attempts: 1 })
    expect(await outbox.claimDue(t.db, 10, [row.id])).toEqual([])
    await outbox.markDone(t.db, row.id)
    expect(await outbox.claimDue(t.db, 10, [row.id])).toEqual([])
  })

  it("retries with backoff, then goes dead, then can be retried by the operator", async () => {
    const [row] = await outbox.enqueue(t.db, [
      { jobId: null, kind: "post_comment", payload: {}, idempotencyKey: "comment:x" },
    ])
    if (!row) throw new Error("missing row")
    expect(await outbox.markFailed(t.db, { id: row.id, attempts: 1 }, "boom", () => 0)).toBe(
      "failed",
    )
    expect(await outbox.claimDue(t.db, 10, [row.id])).toHaveLength(1)
    expect(
      await outbox.markFailed(
        t.db,
        { id: row.id, attempts: OUTBOX_MAX_ATTEMPTS },
        "boom".repeat(1000),
      ),
    ).toBe("dead")
    const dead = await outbox.listDead(t.db)
    expect(dead.find((d) => d.id === row.id)?.lastError).toHaveLength(2000)
    const retried = await outbox.retryDead(t.db, row.id)
    expect(retried).toMatchObject({ status: "pending", attempts: 0 })
    await expect(outbox.retryDead(t.db, row.id)).rejects.toThrow(/not found/)
  })

  it("claims any due row without an id filter and releases stuck ones", async () => {
    await outbox.enqueue(t.db, [
      { jobId: null, kind: "noop", payload: {}, idempotencyKey: "noop:1" },
    ])
    const claimed = await outbox.claimDue(t.db, 50)
    expect(claimed.length).toBeGreaterThan(0)
    // Freshly claimed rows are not stuck, however old the row itself is.
    await t.pg.exec(
      "update public.outbox set created_at = now() - interval '1 hour' where status = 'processing'",
    )
    expect(await outbox.releaseStuck(t.db, 5)).toBe(0)
    await t.pg.exec(
      "update public.outbox set next_attempt_at = now() - interval '1 hour' where status = 'processing'",
    )
    expect(await outbox.releaseStuck(t.db, 5)).toBe(claimed.length)
  })

  it("computes exponential backoff with full jitter", () => {
    expect(outboxBackoffMs(1, () => 0.999999)).toBe(1999)
    expect(outboxBackoffMs(3, () => 0.5)).toBe(4000)
    expect(outboxBackoffMs(30, () => 1)).toBe(300_000)
    expect(outboxBackoffMs(0, () => 1)).toBe(2000)
    expect(outboxBackoffMs(2)).toBeLessThan(4000)
  })
})

describe("deliveries, settings and repositories", () => {
  it("dedupes deliveries by id", async () => {
    expect(
      await deliveries.recordIfNew(t.db, { deliveryId: "abc", event: "issues", action: "labeled" }),
    ).toBe(true)
    expect(
      await deliveries.recordIfNew(t.db, { deliveryId: "abc", event: "issues", action: "labeled" }),
    ).toBe(false)
    await deliveries.markProcessed(t.db, "abc", "processed")
    await deliveries.markProcessed(t.db, "abc", "failed", "oops")
    const [recent] = await deliveries.listRecent(t.db, 1)
    expect(recent).toMatchObject({ deliveryId: "abc", status: "failed", error: "oops" })
    expect(await deliveries.countSince(t.db, new Date(Date.now() - 60_000))).toBe(1)
  })

  it("reads and updates the singleton settings", async () => {
    expect(await settings.get(t.db)).toMatchObject({
      paused: false,
      concurrency: 2,
      dailyBudgetUsd: 10,
      totalBudgetUsd: 5,
    })
    expect(
      await settings.update(t.db, { paused: true, dailyBudgetUsd: 12.5 }, "JeremyCoto"),
    ).toMatchObject({
      paused: true,
      dailyBudgetUsd: 12.5,
      updatedBy: "JeremyCoto",
    })
    expect(await settings.update(t.db, { concurrency: 3 }, "JeremyCoto")).toMatchObject({
      concurrency: 3,
      dailyBudgetUsd: 12.5,
      totalBudgetUsd: 5,
    })
    expect(await settings.update(t.db, { totalBudgetUsd: 7.25 }, "JeremyCoto")).toMatchObject({
      totalBudgetUsd: 7.25,
    })
    expect(await settings.update(t.db, { totalBudgetUsd: null }, "JeremyCoto")).toMatchObject({
      totalBudgetUsd: null,
    })
    await settings.update(t.db, { totalBudgetUsd: 5 }, "JeremyCoto")
  })

  it("refuses a total cap that is not positive", async () => {
    await expect(
      t.db.execute(sql`update public.factory_settings set total_budget_usd = 0`),
    ).rejects.toThrow()
  })

  it("fails loudly when the settings row is missing", async () => {
    const other = await createTestDatabase()
    await other.pg.exec("delete from public.factory_settings")
    await expect(settings.get(other.db)).rejects.toThrow(/missing/)
    await other.close()
  })

  it("upserts repositories by GitHub id", async () => {
    const input = {
      githubRepoId: 777,
      owner: "acme",
      name: "a",
      installationId: 1,
      defaultBranch: "main",
    }
    const first = await repositories.upsert(t.db, input)
    const second = await repositories.upsert(t.db, { ...input, name: "renamed" })
    expect(second.id).toBe(first.id)
    expect(second.name).toBe("renamed")
    expect((await repositories.findByGithubId(t.db, 777))?.id).toBe(first.id)
    expect((await repositories.findById(t.db, first.id))?.name).toBe("renamed")
  })
})

describe("failed deliveries", () => {
  it("lets a failed delivery be taken back once, and never a processed one", async () => {
    const d = { deliveryId: "reclaim-1", event: "issues", action: "labeled" }
    expect(await deliveries.recordIfNew(t.db, d)).toBe(true)
    expect(await deliveries.reclaimFailed(t.db, d.deliveryId)).toBe(false)
    await deliveries.markProcessed(t.db, d.deliveryId, "failed", "boom")
    expect(await deliveries.reclaimFailed(t.db, d.deliveryId)).toBe(true)
    expect(await deliveries.reclaimFailed(t.db, d.deliveryId)).toBe(false)
    await deliveries.markProcessed(t.db, d.deliveryId, "processed")
    expect(await deliveries.reclaimFailed(t.db, d.deliveryId)).toBe(false)
  })
})

describe("sample runs never time out", () => {
  it("leaves stale runs of sample jobs out of the sweeper's lists", async () => {
    const { job } = await makeJob(t.db)
    const running = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "intake",
      model: null,
    })
    await agentRuns.markRunning(t.db, running.id, { runId: 9101, runUrl: "https://x" })
    const queued = await agentRuns.create(t.db, {
      jobId: job.id,
      round: 1,
      role: "spec_writer",
      model: null,
    })
    await t.db.execute(
      sql`update public.agent_runs set started_at = now() - interval '5 hours', created_at = now() - interval '5 hours' where job_id = ${job.id}`,
    )
    const timeouts = {
      intake: 1,
      spec_writer: 1,
      builder: 1,
      gate: 1,
      reviewer_code: 1,
      reviewer_security: 1,
      reviewer_ux: 1,
      reviewer_ui: 1,
      approver: 1,
    }
    expect((await agentRuns.listTimedOut(t.db, timeouts)).map((r) => r.id)).toContain(running.id)
    expect((await agentRuns.listNeverStarted(t.db, 1)).map((r) => r.id)).toContain(queued.id)
    await t.db.execute(sql`update public.jobs set is_sample = true where id = ${job.id}`)
    expect((await agentRuns.listTimedOut(t.db, timeouts)).map((r) => r.id)).not.toContain(
      running.id,
    )
    expect((await agentRuns.listNeverStarted(t.db, 1)).map((r) => r.id)).not.toContain(queued.id)
  })
})

describe("installed repository lookup", () => {
  it("finds the real repository by name, never the sample one", async () => {
    await repositories.upsert(t.db, {
      githubRepoId: -77,
      owner: "Acme",
      name: "Lookup",
      installationId: 0,
      defaultBranch: "main",
    })
    expect(await repositories.findInstalled(t.db, "acme", "lookup")).toBeUndefined()
    const real = await repositories.upsert(t.db, {
      githubRepoId: 7777,
      owner: "Acme",
      name: "Lookup",
      installationId: 5,
      defaultBranch: "main",
    })
    expect((await repositories.findInstalled(t.db, "ACME", "lookup"))?.id).toBe(real.id)
  })
})
