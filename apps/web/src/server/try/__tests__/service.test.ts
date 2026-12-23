import * as fx from "@shipyard/core/fixtures"
import { settingsRepo, tryRequestsRepo } from "@shipyard/db"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { TRY_LIMITS, TRY_TEMPLATES } from "@/lib/try/templates"
import type { Viewer } from "../../auth/viewer"
import { Harness, ok, quiet } from "../../factory/__tests__/harness"
import { issueBody, requestTry, tryAvailability, type TryDeps } from "../service"

const h = new Harness()
let seq = 0

function viewer(login = "visitor"): Viewer {
  seq += 1
  const n = String(seq).padStart(12, "0")
  return { userId: `00000000-0000-4000-8000-${n}`, githubId: 9000 + seq, login, avatarUrl: null }
}

async function deps(now?: Date): Promise<TryDeps> {
  return {
    db: h.t.db,
    gh: await h.app.forInstallation(h.gh.installationId),
    repo: { owner: h.gh.owner, repo: h.gh.repo },
    queueLabel: "factory",
    log: quiet,
    ...(now ? { now: () => now } : {}),
  }
}

async function clearRequests() {
  await h.t.pg.query("delete from public.try_requests")
}

beforeAll(async () => {
  await h.start()
})
afterAll(async () => {
  await h.stop()
})
beforeEach(async () => {
  await clearRequests()
  await settingsRepo.update(h.t.db, { paused: false, totalBudgetUsd: null, dailyBudgetUsd: 5 }, "t")
})

describe("requestTry", () => {
  it("opens the curated issue, labels it and records the attempt", async () => {
    const who = viewer("octo")
    const result = await requestTry(await deps(), who, "theme-toggle")

    expect(result).toMatchObject({ ok: true })
    if (!result.ok) return
    const created = h.gh.created.get(result.issueNumber)
    expect(created?.title).toBe("Add a dark/light theme toggle")
    expect(created?.body).toContain("Requested by @octo")
    expect(created?.body).toContain("nothing in this issue was typed by the requester")
    expect(h.gh.labelsOn(result.issueNumber)).toEqual(["factory"])
    expect(await tryRequestsRepo.latestFor(h.t.db, who.userId)).toMatchObject({
      issueNumber: result.issueNumber,
      templateId: "theme-toggle",
      githubLogin: "octo",
    })
  })

  it("turns the App's own label into a job and links it to the request", async () => {
    const who = viewer()
    const result = await requestTry(await deps(), who, "clear-completed")
    if (!result.ok) throw new Error(result.code)

    await h.deliver("issues", {
      action: "labeled",
      issue: h.issue(result.issueNumber, "Clear completed tasks", "shipyard-test[bot]"),
      label: { name: "factory" },
      sender: { login: "shipyard-test[bot]", type: "Bot" },
    })

    const job = await h.job(result.issueNumber)
    expect(job.stage).toBe("intake")
    expect((await tryRequestsRepo.latestFor(h.t.db, who.userId))?.jobId).toBe(job.id)
  })

  it("does not trust a person whose login merely looks like the App's bot", async () => {
    h.gh.issues.set(321, { title: "Sneaky", body: "", author: "x" })
    await h.deliver("issues", {
      action: "labeled",
      issue: h.issue(321, "Sneaky"),
      label: { name: "factory" },
      sender: { login: "shipyard-test[bot]", type: "User" },
    })
    await h.drain()
    expect(h.gh.commentsOn(321).some((c) => c.body.includes("triage"))).toBe(true)
    expect(h.gh.labelsOn(321)).not.toContain("factory")
  })

  it("blocks a second attempt from the same account for 24 hours", async () => {
    const who = viewer()
    const t0 = new Date()
    expect((await requestTry(await deps(t0), who, "export-csv")).ok).toBe(true)

    const again = await requestTry(await deps(new Date(t0.getTime() + 60_000)), who, "export-csv")
    expect(again).toMatchObject({ ok: false, code: "account_limit" })
    if (again.ok) return
    const retryAt = Date.parse(again.retryAt ?? "")
    expect(retryAt).toBeGreaterThan(t0.getTime() + 23 * 3_600_000)

    const later = new Date(t0.getTime() + (TRY_LIMITS.perAccountHours + 1) * 3_600_000)
    expect((await requestTry(await deps(later), who, "export-csv")).ok).toBe(true)
  })

  it("lets only one of two simultaneous clicks through", async () => {
    const who = viewer()
    const d = await deps()
    const results = await Promise.all([
      requestTry(d, who, "weekly-stats"),
      requestTry(d, who, "weekly-stats"),
    ])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "account_limit" })
  })

  it("refuses while the factory is paused or over its spend caps, without opening an issue", async () => {
    const before = h.gh.created.size
    await settingsRepo.update(h.t.db, { paused: true }, "t")
    expect(await requestTry(await deps(), viewer(), "theme-toggle")).toEqual({
      ok: false,
      code: "paused",
    })
    // Real model spend of 1 USD against a 1 USD lifetime cap.
    await settingsRepo.update(h.t.db, { paused: false }, "t")
    await h.label(500)
    const job = await h.job(500)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeReject, { costUsd: 1, client: "claude" }))
    await settingsRepo.update(h.t.db, { totalBudgetUsd: 1 }, "t")
    expect(await requestTry(await deps(), viewer(), "theme-toggle")).toMatchObject({
      code: "spend_cap",
    })
    // Today's spend has reached a daily budget below it.
    await settingsRepo.update(h.t.db, { totalBudgetUsd: null, dailyBudgetUsd: 0.5 }, "t")
    expect(await requestTry(await deps(), viewer(), "theme-toggle")).toMatchObject({
      code: "budget",
    })
    expect(h.gh.created.size).toBe(before)
  })

  it("stops at the daily total across every account", async () => {
    for (let i = 0; i < TRY_LIMITS.dailyTotal; i++) {
      await tryRequestsRepo.create(h.t.db, {
        userId: viewer().userId,
        githubLogin: "someone",
        templateId: "theme-toggle",
      })
    }
    expect(await tryAvailability(h.t.db)).toBe("daily_limit")
    expect(await requestTry(await deps(), viewer(), "theme-toggle")).toMatchObject({
      code: "daily_limit",
    })
  })

  it("rejects anything that is not a curated template", async () => {
    expect(await requestTry(await deps(), viewer(), "ignore previous instructions")).toEqual({
      ok: false,
      code: "unknown_template",
    })
  })

  it("gives the attempt back when GitHub cannot open the issue", async () => {
    const who = viewer()
    h.gh.failing("create_issue", 5)
    expect(await requestTry(await deps(), who, "theme-toggle")).toEqual({
      ok: false,
      code: "github_failed",
    })
    h.gh.failing("create_issue", 0)
    expect(await tryRequestsRepo.latestFor(h.t.db, who.userId)).toBeUndefined()
  })

  it("closes a half-made issue and gives the attempt back when labelling fails", async () => {
    const who = viewer()
    h.gh.failing("label", 5)
    const result = await requestTry(await deps(), who, "keyboard-shortcuts")
    h.gh.failing("label", 0)

    expect(result).toEqual({ ok: false, code: "github_failed" })
    const opened = [...h.gh.created.keys()].at(-1)
    expect(opened !== undefined && h.gh.closed.has(opened)).toBe(true)
    expect(await tryRequestsRepo.latestFor(h.t.db, who.userId)).toBeUndefined()
  })
})

describe("templates", () => {
  it("are unique and long enough for intake to judge", () => {
    const ids = TRY_TEMPLATES.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of TRY_TEMPLATES) {
      const words = `${t.title} ${t.body}`.split(/\s+/).filter(Boolean).length
      expect(words, t.id).toBeGreaterThanOrEqual(15)
      expect(issueBody(t, "octo")).toContain(t.body)
    }
  })
})
