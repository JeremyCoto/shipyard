import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { SqlHarness } from "./sql-harness"

/** Statements that create a throwaway repository and queued job (rolled back with the test). */
function freshJob(): { id: string; setup: string[] } {
  const id = randomUUID()
  const repo = randomUUID()
  const githubId = -Math.floor(Math.random() * 1e12) - 1000
  return {
    id,
    setup: [
      `insert into public.repositories (id, github_repo_id, owner, name, installation_id, default_branch) values ('${repo}', ${String(githubId)}, 'probe', 'probe', 0, 'main')`,
      `insert into public.jobs (id, slug, repository_id, issue_number, issue_title, issue_url, issue_author) values ('${id}', '997-transition-probe', '${repo}', 99999, 'probe', 'https://example.com', 'probe')`,
    ],
  }
}

const move = (id: string, to: string, actor = "system", extra = "") =>
  `select public.transition_job('${id}', '${to}', '${actor}'${extra})`

/** The SQL last line of defense for the state machine. Every case is rolled back. */
export function defineTransitionSuite(harness: () => SqlHarness) {
  describe("transition_job (SQL)", () => {
    it("applies a legal move, stamps started_at and records the event", async () => {
      const job = freshJob()
      const results = await harness().run([
        ...job.setup,
        move(job.id, "intake", "system", `, '{"reason":"labeled"}'::jsonb`),
        `select stage::text, started_at is not null as started from public.jobs where id = '${job.id}'`,
        `select from_stage::text, to_stage::text, actor, payload from public.job_events where job_id = '${job.id}'`,
      ])
      expect(results.at(-2)).toEqual([{ stage: "intake", started: true }])
      expect(results.at(-1)).toEqual([
        {
          from_stage: "queued",
          to_stage: "intake",
          actor: "system",
          payload: { reason: "labeled" },
        },
      ])
    })

    it("rejects an illegal move", async () => {
      const job = freshJob()
      await expect(harness().run([...job.setup, move(job.id, "merging")])).rejects.toThrow(
        /illegal transition queued -> merging/,
      )
    })

    it("rejects any move out of a terminal stage", async () => {
      const job = freshJob()
      await expect(
        harness().run([
          ...job.setup,
          move(job.id, "rejected", "human:probe"),
          move(job.id, "intake"),
        ]),
      ).rejects.toThrow(/terminal stage rejected/)
    })

    it("rejects unknown jobs, malformed actors and rounds past the limit", async () => {
      await expect(harness().run([move(randomUUID(), "intake")])).rejects.toThrow(/not found/)
      const a = freshJob()
      await expect(harness().run([...a.setup, move(a.id, "intake", "root")])).rejects.toThrow()
      const b = freshJob()
      await expect(
        harness().run([...b.setup, move(b.id, "intake", "system", ", '{}'::jsonb, 9")]),
      ).rejects.toThrow()
    })

    it("keeps job_events append-only", async () => {
      const job = freshJob()
      const setup = [...job.setup, move(job.id, "intake")]
      for (const sql of [
        `update public.job_events set actor = 'github' where job_id = '${job.id}'`,
        `delete from public.job_events where job_id = '${job.id}'`,
        "truncate public.job_events cascade",
      ]) {
        await expect(harness().run([...setup, sql])).rejects.toThrow(/append-only/)
      }
    })
  })
}
