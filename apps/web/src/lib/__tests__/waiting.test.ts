import { describe, expect, it } from "vitest"
import { latestEscalation, sectionOf, waitingAsk, WAITING_OPTIONS } from "../waiting"

const ESCALATE = `ESCALATE

## Summary
- Escalated “Sign in”

## Why
Auth always goes to a person. More text.

## Acceptance criteria
1. Met — it works

## For the human
**Why a person:** Adds sign-in and a new route; policy sends auth to a person

**Question:** Should the app have sign-in at all?

**Your options**
- Approve: merge it.
`

const NEEDS_INFO = `DECISION: NEEDS-INFO

## Summary
- Asked one question

## Why
The issue does not say which view. The code supports either.

## Questions
1. Weekly chart or daily totals?
2. Anything else?
`

describe("sectionOf", () => {
  it("returns the body of a heading up to the next one", () => {
    expect(sectionOf(NEEDS_INFO, "Why")).toBe(
      "The issue does not say which view. The code supports either.",
    )
  })

  it("is null for a missing or empty section", () => {
    expect(sectionOf(NEEDS_INFO, "Blocked")).toBeNull()
    expect(sectionOf("## Empty\n\n## Next\nx", "Empty")).toBeNull()
  })
})

describe("waitingAsk", () => {
  it("reads the approver's reason and question from an escalation", () => {
    expect(waitingAsk("needs_human", [{ kind: "decision", content: ESCALATE }])).toEqual({
      kind: "decision",
      reason: "Adds sign-in and a new route; policy sends auth to a person.",
      question: "Should the app have sign-in at all?",
    })
  })

  it("falls back to the first sentence of an escalation written without labels", () => {
    const plain = ESCALATE.replace(/\*\*Why a person:\*\* .*\n/, "").replace(
      /\*\*Question:\*\* /,
      "",
    )
    expect(waitingAsk("needs_human", [{ kind: "decision", content: plain }])).toEqual({
      kind: "decision",
      reason: "Auth always goes to a person.",
      question: "Should the app have sign-in at all?",
    })
  })

  it("reads intake's first question for a job that needs info", () => {
    expect(waitingAsk("needs_info", [{ kind: "intake", content: NEEDS_INFO }])).toEqual({
      kind: "info",
      reason: "The issue does not say which view.",
      question: "Weekly chart or daily totals?",
    })
  })

  it("explains a blocked build", () => {
    const blocked =
      "STATUS: BLOCKED\n\n## Blocked\nThe spec needs a database the app does not have.\n"
    expect(waitingAsk("needs_human", [{ kind: "build", content: blocked }])).toEqual({
      kind: "decision",
      reason: "The spec needs a database the app does not have.",
      question: null,
    })
  })

  it("uses a plain reason when no artifact explains the pause", () => {
    expect(waitingAsk("needs_human", [])?.question).toBeNull()
    expect(waitingAsk("needs_info", [])?.reason).toMatch(/more detail/)
  })

  it("is null for jobs nobody is waiting on", () => {
    expect(waitingAsk("review", [{ kind: "decision", content: ESCALATE }])).toBeNull()
  })

  it("offers merge, feedback and reject for a decision", () => {
    expect(WAITING_OPTIONS.decision.map((o) => o.label)).toEqual([
      "Approve",
      "Ask for changes",
      "Reject",
    ])
  })
})

describe("jobs stopped by failing runs", () => {
  const infra = { reason: "infra", role: "builder" }

  it("read the latest move into needs_human", () => {
    expect(latestEscalation([])).toBeNull()
    expect(
      latestEscalation([
        { toStage: "needs_human", payload: { reason: "approver" } },
        { toStage: "build", payload: {} },
        { toStage: "needs_human", payload: { reason: "infra", role: "builder" } },
      ]),
    ).toEqual(infra)
    expect(latestEscalation([{ toStage: "needs_human", payload: null }])).toEqual({
      reason: null,
      role: null,
    })
  })

  it("ask for a retry, with retry and reject as the only options", () => {
    expect(waitingAsk("needs_human", [], infra)).toEqual({
      kind: "retry",
      reason: "The builder run failed twice for reasons outside the issue (the runner or GitHub).",
      question: null,
    })
    expect(WAITING_OPTIONS.retry.map((o) => o.label)).toEqual(["Retry", "Reject"])
  })

  it("keep an escalation by the approver a decision", () => {
    expect(waitingAsk("needs_human", [], { reason: "approver", role: null })?.kind).toBe("decision")
    expect(waitingAsk("build", [], infra)).toBeNull()
  })
})
