import { isArtifactKind, isLegalTransition, isStage, parseArtifact } from "@shipyard/core"
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { SEED_PATH } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

let t: TestDatabase
const seed = readFileSync(SEED_PATH, "utf8")

beforeAll(async () => {
  t = await createTestDatabase()
  await t.pg.exec(seed)
})
afterAll(async () => {
  await t.close()
})

describe("seed", () => {
  it("loads 8 sample jobs, one per outcome", async () => {
    const { rows } = await t.pg.query<{ stage: string; is_sample: boolean }>(
      "select stage, is_sample from public.jobs order by issue_number",
    )
    expect(rows.map((r) => r.stage)).toEqual([
      "merged",
      "merged",
      "merged",
      "merged",
      "needs_info",
      "rejected",
      "needs_human",
      "review",
    ])
    expect(rows.every((r) => r.is_sample)).toBe(true)
  })

  it("contains only artifacts that pass the core contracts", async () => {
    const { rows } = await t.pg.query<{ kind: string; content_md: string; summary: string[] }>(
      "select kind, content_md, summary from public.artifacts",
    )
    expect(rows.length).toBeGreaterThan(40)
    for (const row of rows) {
      if (!isArtifactKind(row.kind)) throw new Error(`unknown kind ${row.kind}`)
      const parsed = parseArtifact(row.kind, row.content_md)
      expect(parsed.ok, parsed.ok ? "" : parsed.error.message).toBe(true)
      if (parsed.ok) expect(row.summary).toEqual(parsed.value.summary)
    }
  })

  it("records only legal transitions, in time order, ending at each job's stage", async () => {
    const { rows } = await t.pg.query<{
      job_id: string
      from_stage: string
      to_stage: string
      created_at: string
      stage: string
    }>(
      "select e.job_id, e.from_stage, e.to_stage, e.created_at, j.stage from public.job_events e join public.jobs j on j.id = e.job_id where e.type = 'transition' order by e.job_id, e.id",
    )
    const last = new Map<string, { to: string; at: number; stage: string }>()
    for (const r of rows) {
      if (!isStage(r.from_stage) || !isStage(r.to_stage)) throw new Error("bad stage")
      expect(isLegalTransition(r.from_stage, r.to_stage)).toBe(true)
      const prev = last.get(r.job_id)
      const at = Date.parse(r.created_at)
      if (prev) {
        expect(r.from_stage).toBe(prev.to)
        expect(at).toBeGreaterThan(prev.at)
      } else {
        expect(r.from_stage).toBe("queued")
      }
      last.set(r.job_id, { to: r.to_stage, at, stage: r.stage })
    }
    for (const { to, stage } of last.values()) expect(to).toBe(stage)
  })

  it("keeps job cost equal to the sum of its runs", async () => {
    const { rows } = await t.pg.query<{ diff: string }>(
      "select abs(j.cost_usd - coalesce(sum(r.cost_usd), 0))::text as diff from public.jobs j left join public.agent_runs r on r.job_id = j.id group by j.id",
    )
    for (const r of rows) expect(Number(r.diff)).toBeLessThan(0.000002)
  })

  it("is excluded from public metrics", async () => {
    const { rows } = await t.pg.query<{ jobs_total: number }>(
      "select jobs_total from public.public_metrics",
    )
    expect(rows[0]?.jobs_total).toBe(0)
  })

  it("records the pull request on every job whose timeline opened one", async () => {
    const { rows } = await t.pg.query<{
      issue_number: number
      pr_number: number | null
      pr_url: string | null
      opened: number | null
    }>(
      "select j.issue_number, j.pr_number, j.pr_url, (e.payload->>'number')::int as opened from public.jobs j left join public.job_events e on e.job_id = j.id and e.type = 'pr_opened' order by j.issue_number",
    )
    for (const r of rows) {
      expect(r.pr_number, `#${String(r.issue_number)}`).toBe(r.opened)
      if (r.opened === null) expect(r.pr_url).toBeNull()
      else expect(r.pr_url).toMatch(new RegExp(`/pull/${String(r.opened)}$`))
    }
    expect(rows.filter((r) => r.opened !== null)).toHaveLength(6)
  })

  it("dates the samples relative to when they were seeded, newest a few minutes ago", async () => {
    const { rows } = await t.pg.query<{ newest: number; oldest: number; future: number }>(
      `select extract(epoch from now() - max(updated_at))::int as newest,
              extract(epoch from now() - min(queued_at))::int as oldest,
              (select count(*)::int from public.job_events where created_at > now()) as future
       from public.jobs`,
    )
    const r = rows[0]
    expect(r?.newest).toBeGreaterThanOrEqual(60)
    expect(r?.newest).toBeLessThan(5 * 60)
    expect(r?.oldest).toBeLessThan(2 * 86_400)
    expect(r?.future).toBe(0)
  })

  it("keeps runs, rounds and stage in agreement for every job", async () => {
    const { rows } = await t.pg.query<{
      stage: string
      round: number
      max_run_round: number
      running: number
    }>(
      `select j.stage, j.round, max(r.round)::int as max_run_round,
              count(*) filter (where r.status = 'running')::int as running
       from public.jobs j join public.agent_runs r on r.job_id = j.id group by j.id`,
    )
    for (const r of rows) {
      expect(r.round).toBe(r.max_run_round)
      // Only a job that is still being reviewed can have agents at work.
      if (r.stage !== "review") expect(r.running).toBe(0)
    }
  })

  it("gives every job waiting on a person the reason and the concrete question", async () => {
    const { rows } = await t.pg.query<{ stage: string; kind: string; content_md: string }>(
      `select j.stage, a.kind, a.content_md from public.jobs j
       join public.artifacts a on a.job_id = j.id
       where (j.stage = 'needs_human' and a.kind = 'decision')
          or (j.stage = 'needs_info' and a.kind = 'intake')`,
    )
    expect(rows).toHaveLength(2)
    for (const r of rows) {
      if (r.stage === "needs_human") {
        expect(r.content_md).toMatch(/^ESCALATE/)
        expect(r.content_md).toMatch(/\*\*Why a person:\*\* \S/)
        expect(r.content_md).toMatch(/\*\*Question:\*\* \S.*\?/)
      } else {
        expect(r.content_md).toMatch(/## Questions\n1\. \S.*\?/)
      }
    }
  })

  it("writes every review in the reviewer's own words", async () => {
    const { rows } = await t.pg.query<{ content_md: string }>(
      "select content_md from public.artifacts where kind::text like 'review_%'",
    )
    expect(rows.length).toBeGreaterThan(10)
    expect(new Set(rows.map((r) => r.content_md)).size).toBe(rows.length)
  })

  it("can be applied twice without duplicates", async () => {
    const before = await t.pg.query<{ n: number }>(
      "select count(*)::int as n from public.job_events",
    )
    await t.pg.exec(seed)
    const after = await t.pg.query<{ n: number }>(
      "select count(*)::int as n from public.job_events",
    )
    expect(after.rows[0]?.n).toBe(before.rows[0]?.n)
  })
})
