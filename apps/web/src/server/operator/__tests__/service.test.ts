import { deliveriesRepo, outboxRepo, settingsRepo } from "@shipyard/db"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { Harness } from "../../factory/__tests__/harness"
import {
  applySettings,
  operatorSnapshot,
  retryDeadEffect,
  settingsPatchSchema,
  type OperatorDeps,
} from "../service"

const h = new Harness()
beforeAll(async () => {
  await h.start()
})
afterAll(async () => {
  await h.stop()
})

function deps() {
  return {
    db: h.t.db,
    context: () => h.ctx(),
    drainOutbox: vi.fn<() => void>(),
  } satisfies OperatorDeps
}

describe("settingsPatchSchema", () => {
  it("accepts each field within its bounds", () => {
    expect(settingsPatchSchema.parse({ field: "paused", value: "true" })).toEqual({
      field: "paused",
      value: true,
    })
    expect(settingsPatchSchema.parse({ field: "concurrency", value: "3" }).value).toBe(3)
    expect(settingsPatchSchema.parse({ field: "totalBudgetUsd", value: "5.00" }).value).toBe(5)
  })

  it.each([
    { field: "concurrency", value: "0" },
    { field: "concurrency", value: "2.5" },
    { field: "concurrency", value: "21" },
    { field: "dailyBudgetUsd", value: "-1" },
    { field: "totalBudgetUsd", value: "0" },
    { field: "totalBudgetUsd", value: "1000" },
    { field: "totalBudgetUsd", value: "1.234" },
    { field: "paused", value: "maybe" },
    { field: "updatedBy", value: "x" },
  ])("rejects %j", (input) => {
    expect(settingsPatchSchema.safeParse(input).success).toBe(false)
  })
})

describe("applySettings", () => {
  it("pausing stops admissions: a labelled issue waits in the queue", async () => {
    const d = deps()
    await applySettings(d, { field: "paused", value: true }, "op")
    await h.label(11)
    expect((await h.job(11)).stage).toBe("queued")
    expect((await settingsRepo.get(h.t.db)).updatedBy).toBe("operator:op")
  })

  it("lifting the kill switch admits the waiting job at once and runs the outbox", async () => {
    const d = deps()
    const result = await applySettings(d, { field: "paused", value: false }, "op")
    expect(result.admitted).toBe(1)
    expect((await h.job(11)).stage).toBe("intake")
    expect(d.drainOutbox).toHaveBeenCalledOnce()
  })

  it("does not load the factory context when nothing is queued", async () => {
    const d = { ...deps(), context: vi.fn() }
    const result = await applySettings(d, { field: "concurrency", value: 4 }, "op")
    expect(result).toMatchObject({ admitted: 0, settings: { concurrency: 4 } })
    expect(d.context).not.toHaveBeenCalled()
  })

  it("stores budgets as given", async () => {
    await applySettings(deps(), { field: "totalBudgetUsd", value: 5 }, "op")
    await applySettings(deps(), { field: "dailyBudgetUsd", value: 2.5 }, "op")
    expect(await settingsRepo.get(h.t.db)).toMatchObject({
      totalBudgetUsd: 5,
      dailyBudgetUsd: 2.5,
    })
  })
})

describe("operatorSnapshot and dead effects", () => {
  it("reports settings, spend, load and the dead effects, and retries one", async () => {
    const [row] = await outboxRepo.enqueue(h.t.db, [
      { jobId: null, kind: "ensure_labels", payload: {}, idempotencyKey: "op-test" },
    ])
    if (!row) throw new Error("no row")
    await h.t.pg.query("update public.outbox set status = 'dead', last_error = 'x' where id = $1", [
      row.id,
    ])

    await deliveriesRepo.recordIfNew(h.t.db, {
      deliveryId: "d-operator",
      event: "issues",
      action: "labeled",
    })

    const snap = await operatorSnapshot(h.t.db)
    expect(snap).toMatchObject({ active: 1, queued: 0, blockedBy: null })
    expect(snap.dead.map((r) => r.id)).toContain(row.id)
    expect(snap.deliveries.map((d) => d.deliveryId)).toContain("d-operator")

    const d = deps()
    expect((await retryDeadEffect(d, row.id)).status).toBe("pending")
    expect(d.drainOutbox).toHaveBeenCalledOnce()
    await expect(retryDeadEffect(d, "not-a-uuid")).rejects.toThrow()
  })
})
