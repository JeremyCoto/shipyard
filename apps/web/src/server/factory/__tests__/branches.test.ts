import * as fx from "@shipyard/core/fixtures"
import { agentRunsRepo, jobsRepo, repositoriesRepo } from "@shipyard/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { clearConfigCache, loadFactoryConfig } from "../config-loader"
import { moveJob, TransitionRefused } from "../move"
import { Harness, HEAD, ok } from "./harness"

const h = new Harness()
beforeAll(async () => {
  await h.start()
})
afterAll(async () => {
  await h.stop()
})

const checksAt = (sha: string) => fx.checksPass.replace(/^COMMIT: .*$/m, `COMMIT: ${sha}`)

/** Takes a fresh issue to the merging stage with its PR open at HEAD. */
async function toMerging(issue: number) {
  await h.label(issue)
  const job = await h.job(issue)
  await h.drain()
  await h.run(job.id, "intake", ok(fx.intakeAccept.replace("SURFACES: ui", "SURFACES: none")))
  await h.drain()
  await h.run(job.id, "spec_writer", ok(fx.spec))
  await h.drain()
  await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
  await h.drain()
  const pr = h.gh.pulls.at(-1)
  if (!pr) throw new Error("no PR")
  pr.sha = HEAD
  await h.run(job.id, "gate", ok(checksAt(HEAD)))
  await h.drain()
  await h.run(job.id, "reviewer_code", ok(fx.reviewPass))
  await h.drain()
  await h.run(job.id, "approver", ok(fx.decisionApprove))
  return { job, pr }
}

describe("the target repo's config", () => {
  it("reads factory/config.json from the base branch, and refuses a broken one", async () => {
    const gh = await h.app.forInstallation(h.gh.installationId)
    const repo = { owner: h.gh.owner, repo: h.gh.repo }
    clearConfigCache()
    h.gh.configJson = JSON.stringify({
      ...(await loadFactoryConfig(gh, repo, "main")),
      max_rounds: 5,
    })
    clearConfigCache()
    expect((await loadFactoryConfig(gh, repo, "main")).max_rounds).toBe(5)
    // Cached: a change on GitHub shows up after the cache expires.
    h.gh.configJson = "{ not json"
    expect((await loadFactoryConfig(gh, repo, "main")).max_rounds).toBe(5)
    await expect(loadFactoryConfig(gh, repo, "main", Date.now() + 10 * 60_000)).rejects.toThrow(
      /not valid JSON/,
    )
    h.gh.configJson = JSON.stringify({ max_rounds: "three" })
    clearConfigCache()
    await expect(loadFactoryConfig(gh, repo, "main")).rejects.toThrow(/factory\/config.json/)
    h.gh.configJson = null
    clearConfigCache()
  })
})

describe("merging", () => {
  it("waits for synchronize when update-branch pushed main into the PR", async () => {
    h.gh.behindBy = 3
    const { job, pr } = await toMerging(20)
    await h.drain()
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "gate", job.round)).toHaveLength(0)
    const newHead = "b".repeat(40)
    pr.sha = newHead
    await h.deliver("pull_request", {
      action: "synchronize",
      pull_request: {
        number: pr.number,
        html_url: "https://github.com/x",
        head: { sha: newHead, ref: pr.head },
      },
    })
    expect((await h.job(20)).headSha).toBe(newHead)
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "gate", job.round)).toHaveLength(1)
    // A second synchronize while the merge gate runs starts nothing new.
    await h.deliver("pull_request", {
      action: "synchronize",
      pull_request: {
        number: pr.number,
        html_url: "https://github.com/x",
        head: { sha: newHead, ref: pr.head },
      },
    })
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "gate", job.round)).toHaveLength(1)
    h.gh.behindBy = 0
  })

  it("escalates a conflict with main", async () => {
    h.gh.behindBy = 1
    h.gh.updateBranchStatus = 422
    await toMerging(21)
    await h.drain()
    expect((await h.job(21)).stage).toBe("needs_human")
    expect(h.gh.commentsOn(21).at(-1)?.body).toContain("conflicts with main")
    h.gh.behindBy = 0
    h.gh.updateBranchStatus = 202
  })

  it("escalates instead of merging a head that moved after the gate", async () => {
    const { job, pr } = await toMerging(22)
    await h.drain()
    pr.sha = "c".repeat(40)
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    expect(h.gh.merges.some((m) => m.pr === pr.number)).toBe(false)
    expect((await h.job(22)).stage).toBe("needs_human")
    expect(h.gh.commentsOn(22).at(-1)?.body).toContain("pushed to the branch after the gate passed")
  })

  it("escalates when the merge gate fails, and /factory retry re-runs update-branch while merging", async () => {
    const { job } = await toMerging(23)
    expect(await h.comment(23, "/factory retry", "maintainer")).toBe("processed")
    await h.drain()
    const gates = (await agentRunsRepo.listByJob(h.t.db, job.id)).filter((r) => r.role === "gate")
    expect(gates.length).toBeGreaterThanOrEqual(2)
    await h.run(job.id, "gate", ok(fx.checksFail))
    await h.drain()
    expect((await h.job(23)).stage).toBe("needs_human")
    expect(h.gh.checkRuns.at(-1)?.title).toBe("Merge gate failed")
  })

  it("brings the branch up to date again when another merge lands first, then merges", async () => {
    const { job, pr } = await toMerging(27)
    await h.drain()
    const sync = (head: string) =>
      h.deliver("pull_request", {
        action: "synchronize",
        pull_request: {
          number: pr.number,
          html_url: "https://github.com/x",
          head: { sha: head, ref: pr.head },
        },
      })
    // Another job merged while this merge gate ran: GitHub now refuses the merge as out of date.
    h.gh.behindBy = 1
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    expect(pr.merged).toBe(false)
    expect((await h.job(27)).stage).toBe("merging")
    // The factory updated the branch; its push brings a new head and a new merge gate.
    const newHead = "d".repeat(40)
    pr.sha = newHead
    h.gh.behindBy = 0
    await sync(newHead)
    expect(await agentRunsRepo.listActive(h.t.db, job.id, "gate", job.round)).toHaveLength(1)
    await h.run(job.id, "gate", ok(checksAt(newHead)))
    await h.drain()
    expect(pr.merged).toBe(true)
    expect(h.gh.merges.filter((m) => m.pr === pr.number)).toEqual([{ pr: pr.number, sha: newHead }])
  })

  it("hands it to a person when the base keeps moving past the retry limit", async () => {
    const { job, pr } = await toMerging(28)
    await h.drain()
    h.gh.behindBy = 1
    let head = HEAD
    // Three merge gates per round: the first one and two retries.
    for (const next of ["e", "f"]) {
      await h.run(job.id, "gate", ok(checksAt(head)))
      await h.drain()
      expect((await h.job(28)).stage).toBe("merging")
      head = next.repeat(40)
      pr.sha = head
      await h.deliver("pull_request", {
        action: "synchronize",
        pull_request: {
          number: pr.number,
          html_url: "https://github.com/x",
          head: { sha: head, ref: pr.head },
        },
      })
    }
    await h.run(job.id, "gate", ok(checksAt(head)))
    await h.drain()
    h.gh.behindBy = 0
    expect(pr.merged).toBe(false)
    expect((await h.job(28)).stage).toBe("needs_human")
    expect(h.gh.commentsOn(28).at(-1)?.body).toContain("GitHub refused the merge")
  })

  it("closes the job as merged when the issue closes on the factory's merge", async () => {
    const { job, pr } = await toMerging(24)
    await h.drain()
    // The PR left draft before the merge: GitHub refuses to merge a draft.
    expect(pr.draft).toBe(false)
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    expect(pr.merged).toBe(true)
    // "Closes #24" closed the issue; that webhook can arrive before the PR's own.
    await h.deliver("issues", { action: "closed", issue: { ...h.issue(24), state: "closed" } })
    expect((await h.job(24)).stage).toBe("merged")
  })

  it("keeps the graph's rule when a person merges mid-merge, and rejects a PR closed unmerged", async () => {
    const { pr } = await toMerging(25)
    const closed = (merged: boolean, number = pr.number) =>
      h.deliver("pull_request", {
        action: "closed",
        pull_request: {
          number,
          html_url: "https://github.com/x",
          merged,
          head: { sha: HEAD, ref: pr.head },
        },
      })
    expect(await closed(true)).toBe("ignored")
    expect((await h.job(25)).stage).toBe("merging")
    expect(await closed(false)).toBe("processed")
    expect((await h.job(25)).stage).toBe("rejected")
    expect(await closed(false, 9999)).toBe("ignored")
  })
})

describe("other events", () => {
  it("records preview URLs from successful non-production deployments", async () => {
    await h.label(30)
    const job = await h.job(30)
    const deploy = (state: string, environment: string, url: string | null) =>
      h.deliver("deployment_status", {
        deployment_status: { state, environment_url: url },
        deployment: { ref: job.branch, sha: HEAD, environment },
      })
    expect(await deploy("success", "Production", "https://prod.vercel.app")).toBe("ignored")
    expect(await deploy("pending", "Preview", "https://p.vercel.app")).toBe("ignored")
    expect(await deploy("success", "Preview", "javascript:alert(1)")).toBe("ignored")
    expect(await deploy("success", "Preview", "https://p.vercel.app")).toBe("processed")
    expect((await h.job(30)).previewUrl).toBe("https://p.vercel.app")
    expect(await deploy("success", "Preview", "https://p.vercel.app")).toBe("ignored")

    // Once the job has a PR, each new preview edits one comment on it.
    await jobsRepo.update(h.t.db, job.id, { prNumber: 130 })
    expect(await deploy("success", "Preview", "https://p2.vercel.app")).toBe("processed")
    await h.drain()
    expect(await deploy("success", "Preview", "https://p3.vercel.app")).toBe("processed")
    await h.drain()
    const previews = h.gh.commentsOn(130).filter((c) => c.body.includes("Preview deployed"))
    expect(previews).toHaveLength(1)
    expect(previews[0]?.body).toContain("https://p3.vercel.app")

    // Vercel puts the commit, not the branch, in `ref`: the job is found by its head.
    await jobsRepo.update(h.t.db, job.id, { headSha: HEAD })
    expect(
      await h.deliver("deployment_status", {
        deployment_status: { state: "success", environment_url: "https://p4.vercel.app" },
        deployment: { ref: HEAD, sha: HEAD, environment: "Preview" },
      }),
    ).toBe("processed")
    expect((await h.job(30)).previewUrl).toBe("https://p4.vercel.app")
  })

  it("follows issue title edits and ignores other repositories, PR issues and bots", async () => {
    await h.label(31)
    await h.deliver("issues", {
      action: "edited",
      issue: { ...h.issue(31), title: "Theme toggle v2" },
    })
    expect((await h.job(31)).issueTitle).toBe("Theme toggle v2")
    const elsewhere = await h.deliver("issues", {
      action: "labeled",
      repository: { id: 1, name: "other", owner: { login: "acme" }, default_branch: "main" },
      issue: h.issue(32),
      label: { name: "factory" },
    })
    expect(elsewhere).toBe("ignored")
    expect(
      await h.deliver("issues", {
        action: "labeled",
        issue: { ...h.issue(33), pull_request: {} },
        label: { name: "factory" },
      }),
    ).toBe("ignored")
    const bot = await h.deliver("issue_comment", {
      action: "created",
      issue: h.issue(31),
      comment: { id: 2, body: "/factory reject spam", user: { login: "some-bot" } },
      sender: { login: "some-bot", type: "Bot" },
    })
    expect(bot).toBe("ignored")
    expect(await h.deliver("issues", { action: "labeled", issue: h.issue(34) })).toBe("ignored")
    expect(await h.deliver("unknown_event", {})).toBe("ignored")
  })

  it("syncs the repository and labels when the App is installed", async () => {
    const result = await h.deliver("installation", {
      action: "created",
      installation: { id: h.gh.installationId },
      repositories: [{ id: h.gh.repoId, full_name: `${h.gh.owner}/${h.gh.repo}` }],
    })
    expect(result).toBe("processed")
    expect((await repositoriesRepo.findByGithubId(h.t.db, h.gh.repoId))?.installationId).toBe(
      h.gh.installationId,
    )
    expect(await h.deliver("installation", { action: "deleted", installation: { id: 1 } })).toBe(
      "ignored",
    )
    expect(
      await h.deliver("installation_repositories", {
        action: "added",
        installation: { id: 1 },
        repositories_added: [{ id: 5, full_name: "acme/other" }],
      }),
    ).toBe("ignored")
  })
})

describe("guards and infrastructure failures", () => {
  it("refuses an illegal move with core's typed reason", async () => {
    await h.label(35)
    const job = await h.job(35)
    const ctx = await h.ctx()
    await expect(
      h.t.db.transaction(async (tx) =>
        moveJob(tx, ctx, await jobsRepo.lockById(tx, job.id), { to: "merged", actor: "system" }),
      ),
    ).rejects.toBeInstanceOf(TransitionRefused)
  })

  it("hands a job to a person after a builder run fails twice", async () => {
    await h.label(36)
    const job = await h.job(36)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(job.id, "builder", { status: "failed", error: "out of disk" })
    await h.drain()
    await h.run(job.id, "builder", { status: "failed", error: "out of disk" })
    expect((await h.job(36)).stage).toBe("needs_human")
    await h.drain()
    expect(h.gh.commentsOn(36).at(-1)?.body).toContain("failed twice for reasons outside the issue")
  })

  it("asks for the blocked builder's reason, and retries missing reviewers only", async () => {
    await h.label(37)
    const job = await h.job(37)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(job.id, "builder", ok(fx.buildReady, { headSha: HEAD }))
    await h.drain()
    await h.run(job.id, "gate", ok(checksAt(HEAD)))
    await h.drain()
    await h.run(job.id, "reviewer_code", ok(fx.reviewPass))
    // Two reviewers die without reporting; retry re-dispatches exactly those two.
    for (const role of ["reviewer_ux", "reviewer_ui"]) {
      const run = await h.pending(job.id, role)
      await agentRunsRepo.finish(h.t.db, run.id, { status: "failed", error: "lost" })
    }
    expect(await h.comment(37, "/factory retry", "maintainer")).toBe("processed")
    const active = (await agentRunsRepo.listByJob(h.t.db, job.id))
      .filter((r) => r.status === "queued")
      .map((r) => r.role)
    expect(active.sort()).toEqual(["reviewer_ui", "reviewer_ux"])

    await h.label(38)
    const blocked = await h.job(38)
    await h.drain()
    await h.run(blocked.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(blocked.id, "spec_writer", ok(fx.spec))
    await h.drain()
    await h.run(blocked.id, "builder", ok(fx.buildBlocked))
    expect((await h.job(38)).stage).toBe("needs_human")
    await h.drain()
    expect(h.gh.commentsOn(38).at(-1)?.body).toContain("The builder is blocked")
  })
})
