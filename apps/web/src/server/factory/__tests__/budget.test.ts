import * as fx from "@shipyard/core/fixtures"
import { agentRunsRepo, settingsRepo } from "@shipyard/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { admitQueued } from "../admission"
import { runBudgetFor } from "../budget"
import { Harness, HEAD, ok } from "./harness"

const h = new Harness()
beforeAll(async () => {
  await h.start()
})
afterAll(async () => {
  await h.stop()
})

const capAt = (totalBudgetUsd: number | null) =>
  settingsRepo.update(h.t.db, { totalBudgetUsd }, "test")

describe("the lifetime spending cap", () => {
  it("lets real jobs spend up to the cap in total, then admits nothing more", async () => {
    await capAt(5)
    await h.label(1)
    const job = await h.job(1)
    expect(job.stage).toBe("intake")
    await h.drain()
    // 4.99 USD spent across all time: still under the cap.
    await h.run(job.id, "intake", ok(fx.intakeAccept, { costUsd: 4.99 }))
    await h.label(2)
    expect((await h.job(2)).stage).toBe("intake")
    await h.drain()

    // One more cent reaches 5 USD in total: nothing else is admitted, whatever the day.
    await h.run((await h.job(2)).id, "intake", ok(fx.intakeReject, { costUsd: 0.01 }))
    expect(await agentRunsRepo.spendTotal(h.t.db)).toBeCloseTo(5, 6)
    await h.label(3)
    expect((await h.job(3)).stage).toBe("queued")
    expect(await admitQueued(await h.ctx())).toEqual({ admitted: [], waitingFor: "spend_cap" })
    await h.drain()
    expect(h.gh.commentsOn(3).at(-1)?.body).toContain("total spending cap")

    // The daily budget is a separate, second limit: raising it does not lift the total cap.
    await settingsRepo.update(h.t.db, { dailyBudgetUsd: 1000 }, "test")
    expect((await admitQueued(await h.ctx())).waitingFor).toBe("spend_cap")

    // An operator raising the cap lets the queue move again.
    await capAt(50)
    expect((await admitQueued(await h.ctx())).admitted).toEqual([(await h.job(3)).id])
  })

  it("holds a job mid-flight before any model call once the cap is reached", async () => {
    const job = await h.job(1)
    expect(job.stage).toBe("spec")
    // The spec run went out while spend was under the cap; it finishes and queues the builder.
    await h.run(job.id, "spec_writer", ok(fx.spec, { costUsd: 0 }))
    expect((await h.job(1)).stage).toBe("build")
    const before = h.gh.dispatches.length
    await capAt(1)
    await h.drain()
    // No workflow went out, so no model was called; the run says why and the issue says how.
    expect(h.gh.dispatches.length).toBe(before)
    const runs = await agentRunsRepo.listByJob(h.t.db, job.id)
    expect(runs.find((r) => r.role === "builder")).toMatchObject({
      status: "cancelled",
      error: "spend_cap",
    })
    expect(h.gh.commentsOn(1).at(-1)?.body).toContain("total spending cap")
    expect(h.gh.labelsOn(1)).toContain("factory:needs-human")
    expect((await h.job(1)).stage).toBe("build")

    // Retrying under the same cap holds again; raising it and retrying dispatches the builder.
    await h.comment(1, "/factory retry", "maintainer")
    await h.drain()
    expect(h.gh.dispatches.length).toBe(before)
    await capAt(50)
    await h.comment(1, "/factory retry", "maintainer")
    await h.drain()
    expect(h.gh.dispatches.at(-1)).toMatchObject({ role: "builder", job_id: job.id })
  })

  it("never holds the gate, which runs scripts and costs nothing", async () => {
    const job = await h.job(1)
    await capAt(0.01)
    await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD, costUsd: 0 }))
    await h.drain()
    expect(h.gh.dispatches.at(-1)).toMatchObject({ role: "gate", job_id: job.id })
    await capAt(null)
  })
})

describe("runs the simulated client answered", () => {
  it("cost nothing and name no model, whatever was routed or reported", async () => {
    await capAt(null)
    await h.label(40)
    const job = await h.job(40)
    await h.drain()
    const before = await agentRunsRepo.spendTotal(h.t.db)
    const { run } = await h.run(
      job.id,
      "intake",
      ok(fx.intakeAccept, { costUsd: 3, client: "fake" }),
    )
    const saved = await agentRunsRepo.findById(h.t.db, run.id)
    expect(saved?.model).toBe("simulated")
    expect(Number(saved?.costUsd)).toBe(0)
    expect(await agentRunsRepo.spendTotal(h.t.db)).toBeCloseTo(before, 6)
  })

  it("keep the routed model and the reported cost when the real client answered", async () => {
    const job = await h.job(40)
    await h.drain()
    const { run } = await h.run(
      job.id,
      "spec_writer",
      ok(fx.spec, { costUsd: 0.02, client: "claude" }),
    )
    const saved = await agentRunsRepo.findById(h.t.db, run.id)
    expect(saved?.model).not.toBe("simulated")
    expect(saved?.model).not.toBeNull()
    expect(Number(saved?.costUsd)).toBeCloseTo(0.02, 6)
  })
})

describe("each run's share of the caps", () => {
  it("is what is left of the lifetime cap, split among the runs that can be in flight", async () => {
    const spent = await agentRunsRepo.spendTotal(h.t.db)
    await settingsRepo.update(h.t.db, { concurrency: 2, dailyBudgetUsd: 1000 }, "test")
    await capAt(spent + 1)
    expect(await runBudgetFor(h.t.db)).toBe(0.5)
    await capAt(spent)
    expect(await runBudgetFor(h.t.db)).toBe(0)
    await capAt(null)
    expect(await runBudgetFor(h.t.db)).toBe(1)
  })
})
