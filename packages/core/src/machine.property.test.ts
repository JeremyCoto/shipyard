import fc from "fast-check"
import { describe, expect, it } from "vitest"
import * as fx from "./__fixtures__/artifacts"
import { parseArtifact, type ArtifactKind, type ReviewArtifact } from "./artifacts/kinds"
import { planTransition, type Evidence, type JobState } from "./guards"
import { REVIEWER_KINDS } from "./roles"
import { isTerminal, STAGES, type Stage } from "./stages"
import { isLegalTransition, ROUND_INCREMENTING_SOURCES } from "./transitions"

function must<K extends ArtifactKind>(kind: K, source: string) {
  const r = parseArtifact(kind, source)
  if (!r.ok) throw new Error(r.error.message)
  return r.value
}

const stage = fc.constantFrom(...STAGES)
const round = fc.integer({ min: 1, max: 6 })

const intakeArb = fc
  .constantFrom(fx.intakeAccept, fx.intakeNeedsInfo, fx.intakeReject)
  .map((s) => must("intake", s))
const buildArb = fc.constantFrom(fx.buildReady, fx.buildBlocked).map((s) => must("build", s))
const checksArb = fc.constantFrom(fx.checksPass, fx.checksFail).map((s) => must("checks", s))
const mergeArb = fc.constantFrom(fx.checksPass, fx.checksFail).map((s) => must("merge_checks", s))
const decisionArb = fc
  .constantFrom(fx.decisionApprove, fx.decisionEscalate)
  .map((s) => must("decision", s))
const reviewArb: fc.Arbitrary<ReviewArtifact> = fc
  .tuple(fc.constantFrom(...REVIEWER_KINDS), fc.constantFrom(fx.reviewPass, fx.reviewChanges))
  .map(([k, s]) => must(`review_${k}`, s))

/** Arbitrary evidence built from real, valid artifacts in arbitrary combinations and rounds. */
const evidence: fc.Arbitrary<Evidence> = fc.record(
  {
    intake: intakeArb,
    spec: fc.constant(must("spec", fx.spec)),
    build: fc.record({ round, artifact: buildArb }),
    headSha: fc.constantFrom("5ab9cce", "nope"),
    checks: fc.record({ round, artifact: checksArb }),
    routedReviewers: fc.subarray([...REVIEWER_KINDS]),
    reviews: fc.array(fc.record({ round, artifact: reviewArb }), { maxLength: 6 }),
    decision: fc.record({ round, artifact: decisionArb }),
    mergeChecks: fc.record({ round, artifact: mergeArb }),
    mergeConfirmed: fc.boolean(),
    prMerged: fc.boolean(),
    newFeedback: fc.constant(must("feedback", fx.feedback)),
    rejection: fc.record({ reason: fc.constantFrom("", "closed") }),
    admission: fc.record({ allowed: fc.boolean() }),
    escalation: fc.record({
      reason: fc.constantFrom(
        "infra" as const,
        "timeout" as const,
        "outbox_dead" as const,
        "merge_failed" as const,
      ),
    }),
  },
  { requiredKeys: [] },
)

const jobState: fc.Arbitrary<JobState> = fc
  .tuple(stage, fc.integer({ min: 1, max: 5 }), fc.integer({ min: 0, max: 3 }))
  .map(([s, r, extra]) => ({ stage: s, round: r, maxRounds: r + extra }))

// Thousands of generated cases per property: a fixed amount of work that finishes in well under a
// second alone, but can take several on a CI runner shared with the PGlite suites under coverage.
const PROPERTY_TIMEOUT_MS = 30_000

describe("state machine properties", () => {
  it(
    "never produces an illegal transition, whatever the evidence",
    () => {
      fc.assert(
        fc.property(jobState, stage, evidence, (job, to, ev) => {
          const result = planTransition(job, to, ev)
          if (!result.ok) return
          const plan = result.value
          expect(isTerminal(job.stage)).toBe(false)
          expect(isLegalTransition(plan.from, plan.to)).toBe(true)
          const increments =
            to === "build" && (ROUND_INCREMENTING_SOURCES as readonly Stage[]).includes(job.stage)
          expect(plan.round).toBe(increments ? job.round + 1 : job.round)
          expect(plan.maxRounds).toBeGreaterThanOrEqual(job.maxRounds)
          expect(plan.round).toBeLessThanOrEqual(plan.maxRounds)
        }),
        { numRuns: 5000 },
      )
    },
    PROPERTY_TIMEOUT_MS,
  )

  it(
    "keeps every walk inside the graph and within its round budget",
    () => {
      fc.assert(
        fc.property(fc.array(fc.tuple(stage, evidence), { maxLength: 40 }), (events) => {
          let job: JobState = { stage: "queued", round: 1, maxRounds: 3 }
          let feedbacks = 0
          for (const [to, ev] of events) {
            const result = planTransition(job, to, ev)
            if (!result.ok) continue
            expect(isLegalTransition(job.stage, result.value.to)).toBe(true)
            if (job.stage === "needs_human" && to === "build") feedbacks++
            job = {
              stage: result.value.to,
              round: result.value.round,
              maxRounds: result.value.maxRounds,
            }
            expect(job.round).toBeLessThanOrEqual(job.maxRounds)
            expect(job.maxRounds).toBe(3 + feedbacks)
          }
          if (isTerminal(job.stage)) {
            for (const to of STAGES) expect(planTransition(job, to, {}).ok).toBe(false)
          }
        }),
        { numRuns: 2000 },
      )
    },
    PROPERTY_TIMEOUT_MS,
  )
})
