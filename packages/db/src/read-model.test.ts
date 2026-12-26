import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import * as readModel from "./read-model"
import * as jobs from "./repositories/jobs"
import { makeJob } from "./test/make-job"
import { SEED_PATH } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
  await t.pg.exec(readFileSync(SEED_PATH, "utf8"))
})
afterAll(async () => {
  await t.close()
})

describe("read model", () => {
  it("lists cards with or without samples, newest first", async () => {
    const withSamples = await readModel.listJobCards(t.db, { includeSamples: true })
    expect(withSamples).toHaveLength(8)
    const times = withSamples.map((c) => Date.parse(c.updatedAt ?? ""))
    expect([...times].sort((a, b) => b - a)).toEqual(times)
    expect(await readModel.listJobCards(t.db, { includeSamples: false })).toEqual([])
    expect(await readModel.listJobCards(t.db, { includeSamples: true, limit: 2 })).toHaveLength(2)
  })

  it("lists only the moves into needs_human, oldest first", async () => {
    expect(await readModel.listEscalations(t.db, [])).toEqual([])
    const cards = await readModel.listJobCards(t.db, { includeSamples: true })
    const waiting = cards.find((c) => c.stage === "needs_human")
    const ids = cards.flatMap((c) => (c.id ? [c.id] : []))
    const rows = await readModel.listEscalations(t.db, ids)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.toStage === "needs_human")).toBe(true)
    expect(rows.some((r) => r.jobId === waiting?.id)).toBe(true)
  })

  it("summarizes runs per job and handles an empty id list", async () => {
    expect(await readModel.listRunSummaries(t.db, [])).toEqual([])
    const [card] = await readModel.listJobCards(t.db, { includeSamples: true })
    const runs = await readModel.listRunSummaries(t.db, [card?.id ?? ""])
    expect(runs.length).toBeGreaterThan(0)
    expect(runs.every((r) => r.jobId === card?.id)).toBe(true)
  })

  it("returns zeroed public metrics while only samples exist", async () => {
    const metrics = await readModel.getMetrics(t.db)
    expect(metrics).toMatchObject({ jobsTotal: 0, jobsAutoMerged: 0, medianLeadTimeSeconds: null })
  })

  it("loads a full job detail by slug", async () => {
    const detail = await readModel.getJobDetail(t.db, "903-persist-completed-pomodoros-per")
    expect(detail?.job.stage).toBe("merged")
    expect(detail?.job.repoName).toBe("shipyard-playground")
    expect(detail?.events.length).toBeGreaterThan(10)
    expect(detail?.artifacts.map((a) => a.kind)).toContain("checks")
    expect(detail?.runs.some((r) => r.round === 2)).toBe(true)
    expect(await readModel.getJobDetail(t.db, "does-not-exist")).toBeUndefined()
  })

  it("counts real jobs per day and lists slugs", async () => {
    const now = new Date()
    const { job } = await makeJob(t.db)
    await jobs.transition(t.db, { jobId: job.id, to: "intake", actor: "system" })
    const counts = await readModel.dailyJobCounts(t.db, 7, now)
    expect(counts).toHaveLength(7)
    expect(counts.at(-1)).toBe(1)
    expect(counts.slice(0, -1).every((n) => n === 0)).toBe(true)
    const slugs = await readModel.listSlugs(t.db)
    expect(slugs.map((s) => s.slug)).toContain(job.slug)
    // Without samples: the real job and none of the seeded samples.
    const real = await readModel.listSlugs(t.db, { includeSamples: false })
    expect(real.map((s) => s.slug)).toEqual([job.slug])
    expect(slugs.length).toBeGreaterThan(real.length)
  })
})
