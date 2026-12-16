import { parseArtifact } from "@shipyard/core"
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { REALTIME_CHECK_PATH, SEED_PATH } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

const seed = readFileSync(SEED_PATH, "utf8")
const check = readFileSync(REALTIME_CHECK_PATH, "utf8")
const JOB = "5a000000-0000-4000-8000-000000000908"

// Which agent role may still be working while a job sits in each stage.
const ACTIVE_ROLE: Record<string, (role: string) => boolean> = {
  intake: (r) => r === "intake",
  spec: (r) => r === "spec_writer",
  build: (r) => r === "builder",
  gate: (r) => r === "gate",
  review: (r) => r.startsWith("reviewer_"),
  approve: (r) => r === "approver",
  merging: (r) => r === "gate",
}

let t: TestDatabase

beforeEach(async () => {
  t = await createTestDatabase()
  await t.pg.exec(seed)
})

afterEach(async () => {
  await t.close()
})

async function openRuns() {
  const { rows } = await t.pg.query<{ stage: string; role: string }>(
    "select j.stage, r.role from public.agent_runs r join public.jobs j on j.id = r.job_id where r.status in ('queued', 'running') and r.round = j.round",
  )
  return rows
}

describe("stage and run coherence", () => {
  it("the seed only has open runs for the role its stage is waiting on", async () => {
    const rows = await openRuns()
    expect(rows.length).toBeGreaterThan(0)
    for (const { stage, role } of rows)
      expect(ACTIVE_ROLE[stage]?.(role), `${stage}/${role}`).toBe(true)
  })
})

describe("realtime check script", () => {
  it("finishes the review the way the orchestrator would and approves #908", async () => {
    await t.pg.exec(check)

    const job = await t.pg.query<{ stage: string; cost: string; runs: string }>(
      "select j.stage, j.cost_usd::text as cost, (select sum(cost_usd) from public.agent_runs where job_id = j.id)::text as runs from public.jobs j where j.id = $1",
      [JOB],
    )
    expect(job.rows[0]?.stage).toBe("approve")
    expect(Number(job.rows[0]?.cost)).toBeCloseTo(Number(job.rows[0]?.runs), 6)

    const runs = await t.pg.query<{ role: string; status: string; verdict: string | null }>(
      "select role::text as role, status::text as status, verdict from public.agent_runs where job_id = $1 and role::text like 'reviewer_%' order by role::text",
      [JOB],
    )
    expect(runs.rows).toEqual([
      { role: "reviewer_code", status: "succeeded", verdict: "PASS" },
      { role: "reviewer_ui", status: "succeeded", verdict: "PASS" },
      { role: "reviewer_ux", status: "succeeded", verdict: "PASS" },
    ])
    expect(await openRuns()).toEqual([])

    const artifacts = await t.pg.query<{ kind: "review_ux" | "review_ui"; content_md: string }>(
      "select kind, content_md from public.artifacts where job_id = $1 and kind in ('review_ux', 'review_ui')",
      [JOB],
    )
    expect(artifacts.rows).toHaveLength(2)
    for (const a of artifacts.rows) expect(parseArtifact(a.kind, a.content_md).ok).toBe(true)

    const event = await t.pg.query<{ from_stage: string; to_stage: string }>(
      "select from_stage, to_stage from public.job_events where job_id = $1 and type = 'transition' order by id desc limit 1",
      [JOB],
    )
    expect(event.rows[0]).toEqual({ from_stage: "review", to_stage: "approve" })
  })

  it("refuses to run twice and changes nothing the second time", async () => {
    await t.pg.exec(check)
    await expect(t.pg.exec(check)).rejects.toThrow(/not in review/)
    await t.pg.exec("rollback")
    const { rows } = await t.pg.query<{ n: number }>(
      "select count(*)::int as n from public.artifacts where job_id = $1 and kind = 'review_ux'",
      [JOB],
    )
    expect(rows[0]?.n).toBe(1)
  })
})
