import { readFileSync } from "node:fs"
import { readModel } from "@shipyard/db"
import { createTestDatabase, type TestDatabase } from "@shipyard/db/testing"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { buildReplayExport, REPLAY_EXPORT_FORMAT } from "../replay-export"

const SEED = new URL("../../../../../supabase/seed.sql", import.meta.url)
const RUN_FIELDS = ["costUsd", "finishedAt", "role", "round", "startedAt", "status", "verdict"]
let t: TestDatabase

beforeAll(async () => {
  t = await createTestDatabase()
  await t.pg.exec(readFileSync(SEED, "utf8"))
}, 60_000)
afterAll(async () => {
  await t.close()
})

describe("buildReplayExport", () => {
  it("exports every sample job as a self-contained document that plays to its stage", async () => {
    const slugs = await readModel.listSlugs(t.db)
    expect(slugs.length).toBeGreaterThan(0)
    const at = new Date("2026-12-25T12:00:00Z")
    for (const { slug } of slugs) {
      const detail = await readModel.getJobDetail(t.db, slug)
      const exported = detail && buildReplayExport(detail, at)
      expect(exported, slug).toBeDefined()
      if (!detail || !exported) continue
      expect(exported.format).toBe(REPLAY_EXPORT_FORMAT)
      expect(exported.exportedAt).toBe("2026-12-25T12:00:00.000Z")
      expect(exported.job).toMatchObject({ slug, issueNumber: detail.job.issueNumber })
      // One frame for the queue, then one per stored event; the last frame is where the job is.
      expect(exported.frames).toHaveLength(detail.events.length + 1)
      expect(exported.frames.at(-1)?.stage).toBe(detail.job.stage)
      expect(exported.artifacts).toHaveLength(detail.artifacts.length)
      // Runs carry only what the player reads: no errors, token counts or Actions ids.
      for (const run of exported.runs) expect(Object.keys(run).sort()).toEqual(RUN_FIELDS)
      expect(JSON.parse(JSON.stringify(exported))).toEqual(exported)
    }
  })

  it("has nothing to export for a job that was never queued", async () => {
    const [first] = await readModel.listSlugs(t.db)
    const detail = first && (await readModel.getJobDetail(t.db, first.slug))
    expect(detail).toBeTruthy()
    if (!detail) return
    expect(
      buildReplayExport({ ...detail, job: { ...detail.job, queuedAt: null } }, new Date()),
    ).toBeUndefined()
  })
})
