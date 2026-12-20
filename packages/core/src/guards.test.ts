import { describe, expect, it } from "vitest"
import * as fx from "./__fixtures__/artifacts"
import { parseArtifact, type ArtifactKind, type ReviewArtifact } from "./artifacts/kinds"
import { planTransition, type Evidence, type JobState } from "./guards"
import type { Stage } from "./stages"

function must<K extends ArtifactKind>(kind: K, source: string) {
  const r = parseArtifact(kind, source)
  if (!r.ok) throw new Error(r.error.message)
  return r.value
}

const A = {
  accept: must("intake", fx.intakeAccept),
  needsInfo: must("intake", fx.intakeNeedsInfo),
  reject: must("intake", fx.intakeReject),
  spec: must("spec", fx.spec),
  ready: must("build", fx.buildReady),
  blocked: must("build", fx.buildBlocked),
  pass: must("checks", fx.checksPass),
  fail: must("checks", fx.checksFail),
  mergePass: must("merge_checks", fx.checksPass),
  mergeFail: must("merge_checks", fx.checksFail),
  approve: must("decision", fx.decisionApprove),
  escalate: must("decision", fx.decisionEscalate),
  feedback: must("feedback", fx.feedback),
}

function review(kind: "code" | "ux" | "ui" | "security", verdict: "PASS" | "CHANGES", round = 1) {
  const artifact: ReviewArtifact = must(
    `review_${kind}`,
    verdict === "PASS" ? fx.reviewPass : fx.reviewChanges,
  )
  return { round, artifact }
}

const job = (stage: Stage, round = 1, maxRounds = 3): JobState => ({ stage, round, maxRounds })

function expectOk(j: JobState, to: Stage, ev: Evidence) {
  const r = planTransition(j, to, ev)
  if (!r.ok) throw new Error(r.error.message)
  return r.value
}

function expectGuard(j: JobState, to: Stage, ev: Evidence, message: RegExp) {
  const r = planTransition(j, to, ev)
  expect(r.ok).toBe(false)
  if (!r.ok) {
    expect(r.error.code).toBe("guard_failed")
    expect(r.error.message).toMatch(message)
  }
}

describe("structural rejections", () => {
  it("rejects invalid job state", () => {
    for (const bad of [job("build", 0), job("build", 1, 0), job("build", 1.5)]) {
      const r = planTransition(bad, "gate", {})
      expect(!r.ok && r.error.code).toBe("invalid_job")
    }
  })

  it("rejects moves out of terminal stages", () => {
    const r = planTransition(job("merged"), "build", {})
    expect(!r.ok && r.error).toEqual({
      code: "terminal_stage",
      from: "merged",
      to: "build",
      message: "merged is terminal",
    })
  })

  it("rejects illegal edges before checking evidence", () => {
    const r = planTransition(job("intake"), "merging", {
      decision: { round: 1, artifact: A.approve },
    })
    expect(!r.ok && r.error.code).toBe("illegal_transition")
    expect(!r.ok && r.error.message).toBe("intake → merging is not a legal transition")
  })
})

describe("queued and intake", () => {
  it("admits only with capacity", () => {
    expectOk(job("queued"), "intake", { admission: { allowed: true } })
    expectGuard(job("queued"), "intake", { admission: { allowed: false } }, /requires admission/)
    expectGuard(job("queued"), "intake", {}, /requires admission/)
  })

  it("routes intake by decision", () => {
    expectOk(job("intake"), "spec", { intake: A.accept })
    expectGuard(job("intake"), "spec", {}, /requires an intake artifact/)
    expectGuard(
      job("intake"),
      "spec",
      { intake: A.reject },
      /requires intake DECISION: ACCEPT \(got REJECT\)/,
    )
    expectOk(job("intake"), "needs_info", { intake: A.needsInfo })
    expectGuard(job("intake"), "needs_info", { intake: A.accept }, /NEEDS-INFO/)
    expectGuard(
      job("intake"),
      "needs_info",
      { intake: { ...A.needsInfo, questions: [] } },
      /at least one question/,
    )
    expectOk(job("intake"), "rejected", { intake: A.reject })
    expectOk(job("intake"), "rejected", { rejection: { reason: "issue closed" } })
    expectGuard(
      job("intake"),
      "rejected",
      { intake: A.accept },
      /REJECT.*or requires a rejection reason/,
    )
  })

  it("re-enters intake from needs_info without extra evidence", () => {
    expectOk(job("needs_info"), "intake", {})
  })
})

describe("spec and build", () => {
  it("needs a spec with criteria", () => {
    expectOk(job("spec"), "build", { spec: A.spec })
    expectGuard(job("spec"), "build", {}, /requires a spec artifact/)
    expectGuard(
      job("spec"),
      "build",
      { spec: { ...A.spec, acceptanceCriteria: [] } },
      /acceptance criterion/,
    )
    expectOk(job("spec"), "needs_human", { escalation: { reason: "infra" } })
    expectGuard(job("spec"), "needs_human", {}, /escalation reason/)
  })

  it("needs a READY build of this round with a SHA", () => {
    const sha = "5ab9cce"
    expectOk(job("build"), "gate", { build: { round: 1, artifact: A.ready }, headSha: sha })
    expectGuard(job("build"), "gate", { headSha: sha }, /requires a build artifact/)
    expectGuard(
      job("build", 2),
      "gate",
      { build: { round: 1, artifact: A.ready }, headSha: sha },
      /from round 1, job is at round 2/,
    )
    expectGuard(job("build"), "gate", { build: { round: 1, artifact: A.ready } }, /head SHA/)
    expectGuard(
      job("build"),
      "gate",
      { build: { round: 1, artifact: A.ready }, headSha: "main" },
      /head SHA/,
    )
    expectGuard(
      job("build"),
      "gate",
      { build: { round: 1, artifact: A.blocked }, headSha: sha },
      /READY \(got BLOCKED\)/,
    )
  })

  it("sends BLOCKED builds or infra failures to a human", () => {
    expectOk(job("build"), "needs_human", { build: { round: 1, artifact: A.blocked } })
    expectOk(job("build"), "needs_human", { escalation: { reason: "timeout" } })
    expectGuard(job("build"), "needs_human", { build: { round: 1, artifact: A.ready } }, /BLOCKED/)
  })
})

describe("gate", () => {
  const pass = { checks: { round: 1, artifact: A.pass } }
  const fail = { checks: { round: 1, artifact: A.fail } }

  it("moves to review on PASS", () => {
    expectOk(job("gate"), "review", pass)
    expectGuard(job("gate"), "review", fail, /GATE: PASS \(got FAIL\)/)
    expectGuard(job("gate"), "review", {}, /requires a checks artifact/)
  })

  it("loops back to build on FAIL with rounds left, incrementing the round", () => {
    expect(expectOk(job("gate"), "build", fail)).toEqual({
      from: "gate",
      to: "build",
      round: 2,
      maxRounds: 3,
      roundIncremented: true,
    })
    expectGuard(job("gate"), "build", pass, /GATE: FAIL/)
    expectGuard(
      job("gate", 3),
      "build",
      { checks: { round: 3, artifact: A.fail } },
      /no rounds left/,
    )
  })

  it("escalates on FAIL in the last round", () => {
    expectOk(job("gate", 3), "needs_human", { checks: { round: 3, artifact: A.fail } })
    expectGuard(job("gate"), "needs_human", fail, /rounds left/)
    expectOk(job("gate"), "needs_human", { escalation: { reason: "infra" } })
  })
})

describe("review", () => {
  const routed = ["code", "ux", "ui"] as const

  it("approves when every routed reviewer passed this round", () => {
    expectOk(job("review"), "approve", {
      routedReviewers: routed,
      reviews: [
        review("code", "PASS"),
        review("ux", "PASS"),
        review("ui", "PASS"),
        review("security", "CHANGES", 0),
      ],
    })
  })

  it("waits for every routed reviewer, ignoring older rounds", () => {
    expectGuard(
      job("review", 2),
      "approve",
      { routedReviewers: routed, reviews: [review("code", "PASS", 2), review("ux", "PASS", 1)] },
      /waiting for reviewers: ux, ui/,
    )
    expectGuard(job("review"), "approve", { reviews: [] }, /requires routed reviewers/)
    expectGuard(
      job("review"),
      "approve",
      { routedReviewers: ["code"] },
      /waiting for reviewers: code/,
    )
  })

  it("names reviewers that asked for changes", () => {
    expectGuard(
      job("review"),
      "approve",
      {
        routedReviewers: ["code", "ui"],
        reviews: [review("code", "CHANGES"), review("ui", "PASS")],
      },
      /reviewers asked for changes: code/,
    )
  })

  it("rebuilds on CHANGES with rounds left", () => {
    const ev = { routedReviewers: ["code"] as const, reviews: [review("code", "CHANGES")] }
    expect(expectOk(job("review"), "build", ev).round).toBe(2)
    expectGuard(
      job("review"),
      "build",
      { routedReviewers: ["code"], reviews: [review("code", "PASS")] },
      /CHANGES/,
    )
    expectGuard(
      job("review"),
      "build",
      { routedReviewers: ["code"], reviews: [] },
      /waiting for reviewers/,
    )
    expectGuard(
      job("review", 3),
      "build",
      { routedReviewers: ["code"], reviews: [review("code", "CHANGES", 3)] },
      /no rounds left/,
    )
  })

  it("escalates CHANGES in the last round", () => {
    expectOk(job("review", 3), "needs_human", {
      routedReviewers: ["code"],
      reviews: [review("code", "CHANGES", 3)],
    })
    expectGuard(
      job("review"),
      "needs_human",
      { routedReviewers: ["code"], reviews: [review("code", "CHANGES")] },
      /rounds left/,
    )
  })
})

describe("approve and merging", () => {
  it("follows the approver's decision", () => {
    expectOk(job("approve"), "merging", {
      intake: A.accept,
      decision: { round: 1, artifact: A.approve },
    })
    expectGuard(
      job("approve"),
      "merging",
      { decision: { round: 1, artifact: A.escalate } },
      /APPROVE \(got ESCALATE\)/,
    )
    expectGuard(job("approve"), "merging", {}, /requires a decision artifact/)
    expectOk(job("approve"), "needs_human", { decision: { round: 1, artifact: A.escalate } })
    expectGuard(
      job("approve"),
      "needs_human",
      { decision: { round: 1, artifact: A.approve } },
      /ESCALATE/,
    )
  })

  it("never auto-merges a security or too-risky change, whatever the approver says", () => {
    const approved = { round: 1, artifact: A.approve }
    const withIntake = (risk: "low" | "medium" | "high", surfaces: ("ui" | "security")[]) => ({
      ...A.accept,
      header: { ...A.accept.header, risk, surfaces },
    })
    expectOk(job("approve"), "merging", {
      intake: withIntake("medium", ["ui"]),
      decision: approved,
    })
    expectGuard(
      job("approve"),
      "merging",
      { intake: withIntake("high", []), decision: approved },
      /merge policy: .*high risk/,
    )
    expectGuard(
      job("approve"),
      "merging",
      { intake: withIntake("low", ["security"]), decision: approved },
      /merge policy: .*security/,
    )
    expectGuard(
      job("approve"),
      "merging",
      { intake: withIntake("medium", []), decision: approved, autoMergeMaxRisk: "low" },
      /up to low risk/,
    )
    expectGuard(job("approve"), "merging", { decision: approved }, /requires an intake artifact/)
    expectOk(job("approve"), "needs_human", {
      intake: withIntake("high", []),
      decision: approved,
      escalation: { reason: "policy" },
    })
  })

  it("merges only with passing merge checks and confirmation", () => {
    const mergeChecks = { round: 1, artifact: A.mergePass }
    expectOk(job("merging"), "merged", { mergeChecks, mergeConfirmed: true })
    expectOk(job("merging"), "merged", { mergeChecks, prMerged: true })
    expectGuard(job("merging"), "merged", { mergeChecks }, /merge confirmation/)
    expectGuard(
      job("merging"),
      "merged",
      { mergeChecks: { round: 1, artifact: A.mergeFail } },
      /GATE: PASS/,
    )
    expectGuard(job("merging"), "merged", { prMerged: true }, /requires a merge_checks artifact/)
  })

  it("escalates failed merge checks or merge errors", () => {
    expectOk(job("merging"), "needs_human", { mergeChecks: { round: 1, artifact: A.mergeFail } })
    expectOk(job("merging"), "needs_human", { escalation: { reason: "merge_failed" } })
    expectGuard(
      job("merging"),
      "needs_human",
      { mergeChecks: { round: 1, artifact: A.mergePass } },
      /FAIL/,
    )
    expectGuard(job("merging"), "needs_human", {}, /merge_checks artifact/)
  })
})

describe("needs_human", () => {
  it("starts a new round with an extra round allowed on feedback", () => {
    expect(expectOk(job("needs_human", 3, 3), "build", { newFeedback: A.feedback })).toEqual({
      from: "needs_human",
      to: "build",
      round: 4,
      maxRounds: 4,
      roundIncremented: true,
    })
    expectGuard(job("needs_human"), "build", {}, /new feedback/)
  })

  it("rejects with a reason", () => {
    expectOk(job("needs_human"), "rejected", { rejection: { reason: "not worth it" } })
    expectGuard(job("needs_human"), "rejected", { rejection: { reason: "  " } }, /rejection reason/)
  })
})

describe("any live stage", () => {
  const live: Stage[] = [
    "queued",
    "intake",
    "needs_info",
    "spec",
    "build",
    "gate",
    "review",
    "approve",
    "needs_human",
  ]

  it.each(live)("%s → merged when the PR is merged on GitHub", (stage) => {
    expect(expectOk(job(stage), "merged", { prMerged: true }).roundIncremented).toBe(false)
    expectGuard(job(stage), "merged", {}, /pull request to be merged/)
  })

  it.each(live)("%s → rejected with a reason", (stage) => {
    expectOk(job(stage), "rejected", { rejection: { reason: "closed" } })
  })

  it("does not increment the round when entering build from spec", () => {
    expect(expectOk(job("spec"), "build", { spec: A.spec }).round).toBe(1)
  })
})
