import * as fx from "@shipyard/core/fixtures"
import {
  agentRunsRepo,
  artifactsRepo,
  eventsRepo,
  jobsRepo,
  outboxRepo,
  settingsRepo,
} from "@shipyard/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Harness, HEAD, ok, quiet } from "./harness"

const h = new Harness()
beforeAll(async () => {
  await h.start()
})
afterAll(async () => {
  await h.stop()
})

const checksAt = (sha: string, gate: "PASS" | "FAIL" = "PASS") =>
  (gate === "PASS" ? fx.checksPass : fx.checksFail).replace(/^COMMIT: .*$/m, `COMMIT: ${sha}`)

describe("a job from label to merge", () => {
  it("walks every stage, dispatches each role once and merges the gated commit", async () => {
    expect(await h.label(1)).toBe("processed")
    let job = await h.job(1)
    expect(job).toMatchObject({ stage: "intake", branch: "factory/001-add-a-dark-light", round: 1 })
    await h.drain()

    // Labels were bootstrapped, the issue got one queued comment and intake was dispatched on main.
    expect([...h.gh.labels].sort()).toEqual([
      "factory",
      "factory:needs-human",
      "factory:needs-info",
    ])
    expect(h.gh.commentsOn(1)).toHaveLength(1)
    expect(h.gh.commentsOn(1)[0]?.body).toContain("Intake is reading this issue now.")
    expect(h.gh.dispatches.at(-1)).toMatchObject({ role: "intake", ref: "main", mode: "normal" })

    await h.run(job.id, "intake", ok(fx.intakeAccept))
    job = await h.job(1)
    expect(job).toMatchObject({ stage: "spec", risk: "low", surfaces: ["ui"] })
    expect(job.routedReviewers).toEqual({
      code: "claude-haiku-5-5",
      ux: "claude-sonnet-5-5",
      ui: "claude-haiku-5-5",
    })

    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    expect((await h.job(1)).stage).toBe("build")

    await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
    job = await h.job(1)
    expect(job).toMatchObject({ stage: "gate", headSha: HEAD })
    await h.drain()
    // The control plane, not the runner, opened the draft PR (ADR-007).
    const pr = h.gh.pulls[0]
    expect(pr).toMatchObject({ head: "factory/001-add-a-dark-light", base: "main", draft: true })
    if (!pr) throw new Error("no PR")
    pr.sha = HEAD
    expect((await h.job(1)).prNumber).toBe(pr.number)

    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    expect(h.gh.checkRuns.at(-1)).toMatchObject({
      headSha: HEAD,
      conclusion: "success",
      title: "Gate passed",
    })
    expect((await h.job(1)).stage).toBe("review")

    // Reviewers run in parallel; the job waits for the last one.
    for (const role of ["reviewer_code", "reviewer_ux"]) {
      const { result } = await h.run(job.id, role, ok(fx.reviewPass))
      expect(result.outcome).toBe("waiting")
    }
    const last = await h.run(job.id, "reviewer_ui", ok(fx.reviewPass))
    expect(last.result).toMatchObject({ outcome: "advanced", stage: "approve" })
    await h.drain()

    await h.run(job.id, "approver", ok(fx.decisionApprove))
    expect((await h.job(1)).stage).toBe("merging")
    await h.drain() // update_branch: already up to date, so the merge gate starts at once
    expect(h.gh.dispatches.at(-1)).toMatchObject({ role: "gate", mode: "merge" })

    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    expect(h.gh.merges).toEqual([{ pr: pr.number, sha: HEAD }])
    expect(h.gh.checkRuns.at(-1)?.title).toBe("Merge gate passed")

    // GitHub reports the merge; that is what moves the job to merged.
    await h.deliver("pull_request", {
      action: "closed",
      pull_request: {
        number: pr.number,
        html_url: "https://github.com/x",
        merged: true,
        head: { sha: HEAD, ref: pr.head },
      },
    })
    job = await h.job(1)
    expect(job.stage).toBe("merged")
    await h.drain()
    expect(h.gh.commentsOn(1).at(-1)?.body).toContain("**Merged.**")

    // One dispatch per run, no effect twice, and the cost adds up.
    const runs = await agentRunsRepo.listByJob(h.t.db, job.id)
    expect(runs.every((r) => r.status === "succeeded")).toBe(true)
    expect(h.gh.dispatches.filter((d) => d.job_id === job.id)).toHaveLength(runs.length)
    expect(Number(job.costUsd)).toBeCloseTo(runs.length * 0.01, 6)
    const stages = (await eventsRepo.listByJob(h.t.db, job.id)).map((e) => e.toStage)
    expect(stages).toEqual([
      "intake",
      "spec",
      "build",
      "gate",
      "review",
      "approve",
      "merging",
      "merged",
    ])
  })
})

describe("correlated logs", () => {
  it("logs a new job with its delivery, and each GitHub effect with its job", async () => {
    const lines: { fields: Record<string, unknown>; message: string }[] = []
    const record = (fields: object, message: string) =>
      lines.push({ fields: { ...fields }, message })
    h.log = { info: record, warn: record, error: record }
    try {
      await h.label(3)
      await h.drain()
    } finally {
      h.log = quiet
    }
    const job = await h.job(3)
    const created = lines.find((l) => l.message === "job created")
    expect(created?.fields).toMatchObject({ jobId: job.id, issue: 3 })
    expect(created?.fields.deliveryId).toMatch(/^delivery-/)
    const effects = lines.filter((l) => l.message === "outbox effect done")
    expect(effects.length).toBeGreaterThan(0)
    for (const effect of effects) expect(effect.fields.jobId).toBe(job.id)
  })
})

describe("labels, questions and rejections", () => {
  it("refuses the label from a user without triage access", async () => {
    h.gh.issueLabels.set(2, new Set(["factory"]))
    expect(await h.label(2, "reader")).toBe("processed")
    await h.drain()
    expect(h.gh.labelsOn(2)).toEqual([])
    expect(h.gh.commentsOn(2)[0]?.body).toContain("@reader only people with triage access")
    await expect(h.job(2)).rejects.toThrow(/no job/)
  })

  it("asks the author, then reads the issue again when they answer", async () => {
    await h.label(3, "triager")
    const job = await h.job(3)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeNeedsInfo))
    expect((await h.job(3)).stage).toBe("needs_info")
    await h.drain()
    expect(h.gh.labelsOn(3)).toContain("factory:needs-info")
    expect(h.gh.commentsOn(3).at(-1)?.body).toContain("Do you want a weekly bar chart")

    // Someone other than the author does not re-trigger intake.
    expect(await h.comment(3, "Same here!", "someone")).toBe("ignored")
    expect(await h.comment(3, "Weekly bar chart, please.", "octocat")).toBe("processed")
    expect((await h.job(3)).stage).toBe("intake")
    await h.drain()
    expect(h.gh.labelsOn(3)).not.toContain("factory:needs-info")
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "intake", 1)).toHaveLength(1)
  })

  it("rejects with the reason and removes the factory labels", async () => {
    h.gh.issueLabels.set(4, new Set(["factory"]))
    await h.label(4)
    const job = await h.job(4)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeReject))
    expect((await h.job(4)).stage).toBe("rejected")
    await h.drain()
    expect(h.gh.labelsOn(4)).toEqual([])
    expect(h.gh.commentsOn(4).at(-1)?.body).toContain("Focus stores data only in the browser")
  })

  it("rejects a live job when the label is removed or the issue is closed", async () => {
    await h.label(5)
    await h.deliver("issues", {
      action: "unlabeled",
      issue: h.issue(5),
      label: { name: "factory" },
    })
    expect((await h.job(5)).stage).toBe("rejected")
    const artifacts = await artifactsRepo.listByJob(h.t.db, (await h.job(5)).id)
    expect(artifacts.map((a) => a.kind)).toEqual(["rejection"])

    // A second label later starts a fresh job on a fresh branch.
    await h.label(5)
    const again = await h.job(5)
    expect(again).toMatchObject({ stage: "intake", slug: "005-add-a-dark-light-r2" })
    await h.deliver("issues", { action: "closed", issue: { ...h.issue(5), state: "closed" } })
    expect((await h.job(5)).stage).toBe("rejected")
  })
})

describe("rounds, escalation and the operator's commands", () => {
  async function toGate(issue: number, intake = fx.intakeAccept) {
    await h.label(issue)
    const job = await h.job(issue)
    await h.drain()
    await h.run(job.id, "intake", ok(intake))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
    await h.drain()
    return job
  }

  it("sends a failing gate back to the builder, then escalates on the last round", async () => {
    const job = await toGate(6)
    for (let round = 1; round <= 3; round++) {
      expect((await h.job(6)).round).toBe(round)
      await h.run(job.id, "gate", ok(checksAt(HEAD, "FAIL")))
      await h.drain()
      if (round < 3) {
        expect((await h.job(6)).stage).toBe("build")
        await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
        await h.drain()
      }
    }
    expect((await h.job(6)).stage).toBe("needs_human")
    expect(h.gh.labelsOn(6)).toContain("factory:needs-human")
    expect(h.gh.commentsOn(6).at(-1)?.body).toContain("The gate still fails after 3 rounds.")
    // The PR leaves draft so a person can review it.
    const branch = (await h.job(6)).branch
    const pr = h.gh.pulls.find((p) => p.head === branch)
    expect(pr?.draft).toBe(false)

    // Feedback from someone with write access opens one more round.
    expect(await h.comment(6, "/factory feedback Keep the old store API.", "triager")).toBe(
      "ignored",
    )
    expect(await h.comment(6, "/factory feedback Keep the old store API.", "maintainer")).toBe(
      "processed",
    )
    const after = await h.job(6)
    expect(after).toMatchObject({ stage: "build", round: 4, maxRounds: 4 })
    await h.drain()
    expect(h.gh.labelsOn(6)).not.toContain("factory:needs-human")
    const feedback = await artifactsRepo.findLatest(h.t.db, job.id, "feedback")
    expect(feedback?.contentMd).toBe("AUTHOR: maintainer\n\nKeep the old store API.\n")
  })

  it("routes CHANGES back to the builder and escalates the approver's question", async () => {
    const job = await toGate(7)
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    await h.run(job.id, "reviewer_code", ok(fx.reviewChanges))
    await h.run(job.id, "reviewer_ux", ok(fx.reviewPass))
    await h.run(job.id, "reviewer_ui", ok(fx.reviewPass))
    expect(await h.job(7)).toMatchObject({ stage: "build", round: 2 })
    await h.drain()
    await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
    await h.drain()
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    for (const role of ["reviewer_code", "reviewer_ux", "reviewer_ui"])
      await h.run(job.id, role, ok(fx.reviewPass))
    await h.drain()
    await h.run(job.id, "approver", ok(fx.decisionEscalate))
    expect((await h.job(7)).stage).toBe("needs_human")
    await h.drain()
    const comment = h.gh.commentsOn(7).at(-1)?.body ?? ""
    expect(comment).toContain("New dependencies always go to a human.")
    expect(comment).toContain("Is adding `date-fns`")

    expect(await h.comment(7, "/factory reject Not worth a dependency.", "maintainer")).toBe(
      "processed",
    )
    expect((await h.job(7)).stage).toBe("rejected")
  })

  it("hands an approved high-risk change to a person instead of merging it", async () => {
    const job = await toGate(40, fx.intakeAccept.replace("RISK: low", "RISK: high"))
    expect((await h.job(40)).risk).toBe("high")
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    for (const role of ["reviewer_code", "reviewer_ux", "reviewer_ui"])
      await h.run(job.id, role, ok(fx.reviewPass))
    await h.drain()
    await h.run(job.id, "approver", ok(fx.decisionApprove))
    expect((await h.job(40)).stage).toBe("needs_human")
    await h.drain()
    const comment = h.gh.commentsOn(40).at(-1)?.body ?? ""
    expect(comment).toContain("policy auto-merges only up to medium risk")
    expect(comment).toContain("Merge the pull request, or ask for changes?")
    expect(h.gh.labelsOn(40)).toContain("factory:needs-human")
    const pr = (await h.job(40)).prNumber
    expect(h.gh.merges.some((m) => m.pr === pr)).toBe(false)
  })
})

describe("failures, retries and idempotency", () => {
  it("re-dispatches a failed run once, then waits for /factory retry", async () => {
    await h.label(8)
    const job = await h.job(8)
    await h.drain()
    const first = await h.run(job.id, "intake", { status: "failed", error: "runner crashed" })
    expect(first.result.outcome).toBe("failure_recorded")
    await h.drain()
    const retry = await h.pending(job.id, "intake")
    expect(retry.attempt).toBe(2)

    // An artifact that breaks its contract counts as a failure too.
    await h.run(job.id, "intake", ok("DECISION: MAYBE\n"))
    await h.drain()
    expect((await h.job(8)).stage).toBe("intake")
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "intake", 1)).toHaveLength(0)
    expect(h.gh.commentsOn(8).at(-1)?.body).toContain("failed twice")

    expect(await h.comment(8, "/factory retry", "maintainer")).toBe("processed")
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "intake", 1)).toHaveLength(1)
    // A second retry while the first is in flight changes nothing.
    expect(await h.comment(8, "/factory retry", "maintainer")).toBe("ignored")
  })

  it("hands a job whose builds keep failing to a person, and /factory retry builds it again", async () => {
    await h.label(14)
    const job = await h.job(14)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(job.id, "builder", { status: "failed", error: "runner crashed" })
    await h.drain()
    await h.run(job.id, "builder", { status: "failed", error: "runner crashed again" })
    await h.drain()
    expect((await h.job(14)).stage).toBe("needs_human")

    // Nothing to merge or judge yet: the comment offers retry and reject, not a merge.
    const asked = h.gh.commentsOn(14).at(-1)?.body ?? ""
    expect(asked).toContain("The builder run failed twice")
    expect(asked).toContain("/factory retry")
    expect(asked).not.toContain("Merge the pull request")

    expect(await h.comment(14, "/factory retry", "triager")).toBe("ignored")
    expect(await h.comment(14, "/factory retry", "maintainer")).toBe("processed")
    const retried = await h.job(14)
    expect(retried.stage).toBe("build")
    expect(retried.round).toBe(2)
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "builder", 2)).toHaveLength(1)
    // Retrying again while the new build runs changes nothing.
    expect(await h.comment(14, "/factory retry", "maintainer")).toBe("ignored")
  })

  it("ignores /factory retry on a job waiting for a judgment, not a retry", async () => {
    await h.label(15)
    const job = await h.job(15)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(job.id, "builder", ok(fx.buildBlocked))
    await h.drain()
    expect((await h.job(15)).stage).toBe("needs_human")
    expect(await h.comment(15, "/factory retry", "maintainer")).toBe("ignored")
    expect((await h.job(15)).stage).toBe("needs_human")
  })

  it("marks a run failed when its workflow fails, and ignores runs it does not know", async () => {
    await h.label(9)
    const job = await h.job(9)
    await h.drain()
    const run = await h.pending(job.id, "intake")
    const identity = h.identity()
    const { startRun } = await import("../runner")
    await startRun(await h.ctx(), run.id, identity)
    const failed = (id: number) =>
      h.deliver("workflow_run", {
        action: "completed",
        workflow_run: { id, conclusion: "failure", html_url: "https://github.com/x" },
      })
    expect(await failed(424242)).toBe("ignored")
    expect(await failed(identity.runId)).toBe("processed")
    expect((await agentRunsRepo.findById(h.t.db, run.id))?.status).toBe("failed")
    expect((await h.pending(job.id, "intake")).attempt).toBe(2)
    // GitHub retrying the same webhook changes nothing more.
    expect(await failed(identity.runId)).toBe("ignored")
  })

  it("catches a workflow that dies before start by its run title, and nothing else", async () => {
    await h.label(11)
    const job = await h.job(11)
    await h.drain()
    const run = await h.pending(job.id, "intake")
    const died = (workflowRun: Record<string, unknown>) =>
      h.deliver("workflow_run", {
        action: "completed",
        workflow_run: {
          id: 777001,
          conclusion: "failure",
          html_url: "https://github.com/x",
          event: "workflow_dispatch",
          head_branch: "main",
          display_title: `shipyard intake ${run.id}`,
          ...workflowRun,
        },
      })
    // A title naming another role, another event or another branch is not this run.
    expect(await died({ display_title: `shipyard builder ${run.id}` })).toBe("ignored")
    expect(await died({ event: "push" })).toBe("ignored")
    expect(await died({ head_branch: "factory/011-x" })).toBe("ignored")
    expect(await died({ display_title: "factory" })).toBe("ignored")
    expect(
      await died({ display_title: "shipyard intake 00000000-0000-4000-8000-000000000000" }),
    ).toBe("ignored")
    expect((await agentRunsRepo.findById(h.t.db, run.id))?.status).toBe("queued")

    expect(await died({})).toBe("processed")
    expect((await agentRunsRepo.findById(h.t.db, run.id))?.status).toBe("failed")
    expect((await h.pending(job.id, "intake")).attempt).toBe(2)
    expect(await died({})).toBe("ignored")
  })

  it("keeps complete idempotent and binds a run to the Actions run that started it", async () => {
    await h.label(10)
    const job = await h.job(10)
    await h.drain()
    const run = await h.pending(job.id, "intake")
    const { startRun, completeRun, runContext } = await import("../runner")
    const ctx = await h.ctx()
    const mine = h.identity()
    const other = h.identity()
    expect((await startRun(ctx, run.id, mine)).ok).toBe(true)
    expect(await startRun(ctx, run.id, other)).toMatchObject({
      ok: false,
      code: "run_bound_elsewhere",
    })
    const thread = () =>
      Promise.resolve({
        title: "t",
        body: "b",
        author: "octocat",
        labels: ["factory", "factory:sim:changes"],
        comments: [],
      })
    expect(await runContext(ctx, run.id, other, thread)).toMatchObject({
      ok: false,
      code: "run_not_started_here",
    })
    const context = await runContext(ctx, run.id, mine, thread)
    expect(context.ok && context.value.run.artifactKind).toBe("intake")
    // A maintainer's scenario label reaches the simulated client; the issue text never does.
    expect(context.ok && context.value.simulation).toEqual({ scenario: "changes" })
    expect(await completeRun(ctx, run.id, other, ok(fx.intakeAccept))).toMatchObject({ ok: false })
    expect(await completeRun(ctx, run.id, mine, ok(fx.intakeAccept))).toMatchObject({
      ok: true,
      value: { outcome: "advanced" },
    })
    expect(await completeRun(ctx, run.id, mine, ok(fx.intakeAccept))).toMatchObject({
      ok: true,
      value: { outcome: "already_completed", stage: "spec" },
    })
    expect(await startRun(ctx, "00000000-0000-4000-8000-000000000000", mine)).toMatchObject({
      status: 404,
    })
  })

  it("retries a failing effect with backoff, then escalates when it dies", async () => {
    const job = await (async () => {
      await h.label(11)
      const j = await h.job(11)
      await h.drain()
      await h.run(j.id, "intake", ok(fx.intakeAccept))
      return j
    })()
    // spec_writer dispatch fails every time.
    h.gh.failing("dispatch", 1000)
    const first = await h.drain()
    expect(first.failed).toBeGreaterThan(0)
    // Make every retry due now and run until the row is dead.
    for (let i = 0; i < 6; i++) {
      await h.t.pg.exec("update public.outbox set next_attempt_at = now() where status = 'failed'")
      await h.drain()
    }
    h.gh.failing("dispatch", 0)
    const dead = await outboxRepo.listDead(h.t.db)
    expect(dead.some((d) => d.jobId === job.id && d.kind === "dispatch_workflow")).toBe(true)
    expect((await h.job(11)).stage).toBe("needs_human")
  })
})

describe("admission", () => {
  it("queues past the concurrency limit and while paused, never counting sample jobs", async () => {
    // Every slot is taken by the jobs earlier tests left running.
    await settingsRepo.update(h.t.db, { concurrency: await jobsRepo.countActive(h.t.db) }, "test")
    await h.label(12)
    expect((await h.job(12)).stage).toBe("queued")
    await h.drain()
    expect(h.gh.commentsOn(12).at(-1)?.body).toContain("Other jobs are running")

    await settingsRepo.update(h.t.db, { concurrency: 20, paused: true }, "test")
    const { admitQueued } = await import("../admission")
    expect(await admitQueued(await h.ctx())).toEqual({ admitted: [], waitingFor: "paused" })

    // Earlier tests already spent more than a cent today.
    await settingsRepo.update(h.t.db, { paused: false, dailyBudgetUsd: 0.01 }, "test")
    expect((await admitQueued(await h.ctx())).waitingFor).toBe("budget")

    await settingsRepo.update(h.t.db, { dailyBudgetUsd: 100 }, "test")
    const result = await admitQueued(await h.ctx())
    expect(result.admitted).toEqual([(await h.job(12)).id])
    expect((await jobsRepo.findById(h.t.db, result.admitted[0] ?? ""))?.stage).toBe("intake")

    // The comment that said it was waiting is edited in place, never duplicated.
    await h.drain()
    const queued = h.gh.commentsOn(12).filter((c) => c.body.includes("<!-- shipyard:queued -->"))
    expect(queued).toHaveLength(1)
    expect(queued[0]?.body).toContain("Intake is reading this issue now.")
    expect(queued[0]?.body).not.toContain("Other jobs are running")
  })

  it("says intake started, once, when a job is admitted straight away", async () => {
    await h.label(13)
    await h.drain()
    const queued = h.gh.commentsOn(13).filter((c) => c.body.includes("<!-- shipyard:queued -->"))
    expect(queued).toHaveLength(1)
    expect(queued[0]?.body).toContain("Intake is reading this issue now.")
  })
})
