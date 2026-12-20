import type {
  BuildArtifact,
  ChecksArtifact,
  DecisionArtifact,
  HumanArtifact,
  IntakeArtifact,
  ReviewArtifact,
  SpecArtifact,
} from "./artifacts/kinds"
import { DEFAULT_AUTO_MERGE_MAX_RISK, mergeVerdict } from "./merge-policy"
import { err, ok, type Result } from "./result"
import type { RiskLevel } from "./risk"
import type { ReviewerKind } from "./roles"
import { isTerminal, type Stage } from "./stages"
import { isLegalTransition, ROUND_INCREMENTING_SOURCES } from "./transitions"

/** The parts of a job the state machine reasons about. */
export interface JobState {
  readonly stage: Stage
  /** Current build round, starting at 1. */
  readonly round: number
  readonly maxRounds: number
}

/** An artifact tied to the round it was produced in. */
export interface RoundArtifact<A> {
  readonly round: number
  readonly artifact: A
}

/** Why a job is being sent to a human outside the normal verdict paths. */
export type EscalationReason = "infra" | "timeout" | "outbox_dead" | "merge_failed" | "policy"

/**
 * Evidence available when a transition is attempted. Each guard reads only what it needs;
 * missing evidence fails the guard with a message saying what is missing.
 */
export interface Evidence {
  readonly intake?: IntakeArtifact
  readonly spec?: SpecArtifact
  readonly build?: RoundArtifact<BuildArtifact>
  readonly headSha?: string
  readonly checks?: RoundArtifact<ChecksArtifact>
  readonly routedReviewers?: readonly ReviewerKind[]
  readonly reviews?: readonly RoundArtifact<ReviewArtifact>[]
  readonly decision?: RoundArtifact<DecisionArtifact>
  readonly mergeChecks?: RoundArtifact<ChecksArtifact>
  /** The GitHub API confirmed the factory's merge call. */
  readonly mergeConfirmed?: boolean
  /** A `pull_request.closed` webhook reported `merged: true`. */
  readonly prMerged?: boolean
  /** Feedback written by a human after the job reached `needs_human`. */
  readonly newFeedback?: HumanArtifact
  /** Operator rejection, issue closed or label removed. */
  readonly rejection?: { readonly reason: string }
  /** Capacity, budget and kill-switch check (ADR-012). */
  readonly admission?: { readonly allowed: boolean }
  readonly escalation?: { readonly reason: EscalationReason }
  /** The highest risk that may merge without a person (config `auto_merge.max_risk`). */
  readonly autoMergeMaxRisk?: RiskLevel
}

/** Why {@link planTransition} refused a move. */
export type TransitionErrorCode =
  "invalid_job" | "terminal_stage" | "illegal_transition" | "guard_failed"

/** A rejected transition, with a message that says exactly which evidence was missing or wrong. */
export interface TransitionError {
  readonly code: TransitionErrorCode
  readonly from: Stage
  readonly to: Stage
  readonly message: string
}

/** What applying a legal, guarded transition does to the job. */
export interface TransitionPlan {
  readonly from: Stage
  readonly to: Stage
  readonly round: number
  readonly maxRounds: number
  readonly roundIncremented: boolean
}

type Guard = (job: JobState, ev: Evidence) => string | null

const SHA = /^[0-9a-f]{7,40}$/

function inRound<A>(job: JobState, name: string, item: RoundArtifact<A> | undefined): A | string {
  if (item === undefined) return `requires a ${name} artifact`
  if (item.round !== job.round)
    return `${name} artifact is from round ${item.round}, job is at round ${job.round}`
  return item.artifact
}

function hasRoundsLeft(job: JobState): boolean {
  return job.round < job.maxRounds
}

const escalated: Guard = (_job, ev) => (ev.escalation ? null : "requires an escalation reason")

function both(...guards: Guard[]): Guard {
  return (job, ev) => {
    for (const guard of guards) {
      const failure = guard(job, ev)
      if (failure !== null) return failure
    }
    return null
  }
}

/** The approver's APPROVE is not enough: a security or too-risky change always goes to a person. */
const policyAllowsMerge: Guard = (_job, ev) => {
  if (!ev.intake) return "requires an intake artifact"
  const verdict = mergeVerdict(ev.intake.header, ev.autoMergeMaxRisk ?? DEFAULT_AUTO_MERGE_MAX_RISK)
  return verdict.allowed ? null : `merge policy: ${verdict.why}`
}

function either(...guards: Guard[]): Guard {
  return (job, ev) => {
    const failures: string[] = []
    for (const guard of guards) {
      const failure = guard(job, ev)
      if (failure === null) return null
      failures.push(failure)
    }
    return failures.join(" or ")
  }
}

function intakeDecision(
  expected: IntakeArtifact["header"]["decision"],
  extra: (intake: IntakeArtifact) => string | null = () => null,
): Guard {
  return (_job, ev) => {
    if (!ev.intake) return "requires an intake artifact"
    if (ev.intake.header.decision !== expected) {
      return `requires intake DECISION: ${expected} (got ${ev.intake.header.decision})`
    }
    return extra(ev.intake)
  }
}

function gate(expected: "PASS" | "FAIL", rounds: "left" | "exhausted" | "any"): Guard {
  return (job, ev) => {
    const checks = inRound(job, "checks", ev.checks)
    if (typeof checks === "string") return checks
    if (checks.header.gate !== expected)
      return `requires GATE: ${expected} (got ${checks.header.gate})`
    if (rounds === "left" && !hasRoundsLeft(job))
      return `round ${job.round} of ${job.maxRounds}: no rounds left`
    if (rounds === "exhausted" && hasRoundsLeft(job))
      return `round ${job.round} of ${job.maxRounds}: rounds left`
    return null
  }
}

function reviewVerdicts(
  job: JobState,
  ev: Evidence,
): Map<ReviewerKind, ReviewArtifact["header"]["verdict"]> | string {
  const routed = ev.routedReviewers ?? []
  if (routed.length === 0) return "requires routed reviewers"
  const verdicts = new Map<ReviewerKind, ReviewArtifact["header"]["verdict"]>()
  for (const review of ev.reviews ?? []) {
    if (review.round !== job.round) continue
    const kind = review.artifact.kind.slice("review_".length) as ReviewerKind
    verdicts.set(kind, review.artifact.header.verdict)
  }
  const missing = routed.filter((k) => !verdicts.has(k))
  if (missing.length > 0) return `waiting for reviewers: ${missing.join(", ")}`
  return verdicts
}

const allReviewsPass: Guard = (job, ev) => {
  const verdicts = reviewVerdicts(job, ev)
  if (typeof verdicts === "string") return verdicts
  const changes = [...verdicts].filter(([, v]) => v === "CHANGES").map(([k]) => k)
  return changes.length === 0 ? null : `reviewers asked for changes: ${changes.join(", ")}`
}

function someReviewChanges(rounds: "left" | "exhausted"): Guard {
  return (job, ev) => {
    const verdicts = reviewVerdicts(job, ev)
    if (typeof verdicts === "string") return verdicts
    if (![...verdicts.values()].includes("CHANGES")) return "requires at least one VERDICT: CHANGES"
    if (rounds === "left" && !hasRoundsLeft(job))
      return `round ${job.round} of ${job.maxRounds}: no rounds left`
    if (rounds === "exhausted" && hasRoundsLeft(job))
      return `round ${job.round} of ${job.maxRounds}: rounds left`
    return null
  }
}

function approverDecision(expected: "APPROVE" | "ESCALATE"): Guard {
  return (job, ev) => {
    const decision = inRound(job, "decision", ev.decision)
    if (typeof decision === "string") return decision
    return decision.header.decision === expected
      ? null
      : `requires decision ${expected} (got ${decision.header.decision})`
  }
}

function buildStatus(expected: "READY" | "BLOCKED"): Guard {
  return (job, ev) => {
    const build = inRound(job, "build", ev.build)
    if (typeof build === "string") return build
    if (build.header.status !== expected)
      return `requires build STATUS: ${expected} (got ${build.header.status})`
    if (expected === "READY" && (ev.headSha === undefined || !SHA.test(ev.headSha))) {
      return "requires the pushed head SHA"
    }
    return null
  }
}

const mergeChecksPass: Guard = (job, ev) => {
  const checks = inRound(job, "merge_checks", ev.mergeChecks)
  if (typeof checks === "string") return checks
  if (checks.header.gate !== "PASS") return "requires merge_checks GATE: PASS"
  return ev.mergeConfirmed === true || ev.prMerged === true ? null : "requires merge confirmation"
}

const mergeChecksFail: Guard = (job, ev) => {
  const checks = inRound(job, "merge_checks", ev.mergeChecks)
  if (typeof checks === "string") return checks
  return checks.header.gate === "FAIL" ? null : "requires merge_checks GATE: FAIL"
}

const prMerged: Guard = (_job, ev) =>
  ev.prMerged === true ? null : "requires the pull request to be merged"

const rejected: Guard = (_job, ev) =>
  ev.rejection && ev.rejection.reason.trim().length > 0 ? null : "requires a rejection reason"

const GUARDS: Readonly<Partial<Record<`${Stage}>${Stage}`, Guard>>> = {
  "queued>intake": (_job, ev) =>
    ev.admission?.allowed === true ? null : "requires admission (capacity and budget)",
  "intake>spec": intakeDecision("ACCEPT"),
  "intake>needs_info": intakeDecision("NEEDS-INFO", (intake) =>
    intake.questions.length > 0 ? null : "requires at least one question",
  ),
  "intake>rejected": either(intakeDecision("REJECT"), rejected),
  "needs_info>intake": () => null,
  "spec>build": (_job, ev) => {
    if (!ev.spec) return "requires a spec artifact"
    return ev.spec.acceptanceCriteria.length > 0
      ? null
      : "requires at least one acceptance criterion"
  },
  "spec>needs_human": escalated,
  "build>gate": buildStatus("READY"),
  "build>needs_human": either(buildStatus("BLOCKED"), escalated),
  "gate>review": gate("PASS", "any"),
  "gate>build": gate("FAIL", "left"),
  "gate>needs_human": either(gate("FAIL", "exhausted"), escalated),
  "review>approve": allReviewsPass,
  "review>build": someReviewChanges("left"),
  "review>needs_human": either(someReviewChanges("exhausted"), escalated),
  "approve>merging": both(approverDecision("APPROVE"), policyAllowsMerge),
  "approve>needs_human": either(approverDecision("ESCALATE"), escalated),
  "merging>merged": mergeChecksPass,
  "merging>needs_human": either(mergeChecksFail, escalated),
  "needs_human>build": (_job, ev) => (ev.newFeedback ? null : "requires new feedback from a human"),
}

function guardFor(from: Stage, to: Stage): Guard {
  const specific = GUARDS[`${from}>${to}`]
  if (specific) return specific
  // The remaining edges are the "any live stage" ones (section 8.2).
  return to === "merged" ? prMerged : rejected
}

function validJob(job: JobState): boolean {
  return (
    Number.isInteger(job.round) &&
    Number.isInteger(job.maxRounds) &&
    job.round >= 1 &&
    job.maxRounds >= 1
  )
}

/**
 * Decides whether `job` may move to `to` given the evidence, and what the move does to rounds.
 * Pure: the caller applies the plan inside a transaction.
 */
export function planTransition(
  job: JobState,
  to: Stage,
  evidence: Evidence,
): Result<TransitionPlan, TransitionError> {
  const from = job.stage
  const fail = (code: TransitionErrorCode, message: string) =>
    err<TransitionError>({ code, from, to, message })

  if (!validJob(job)) return fail("invalid_job", `invalid round ${job.round}/${job.maxRounds}`)
  if (isTerminal(from)) return fail("terminal_stage", `${from} is terminal`)
  if (!isLegalTransition(from, to))
    return fail("illegal_transition", `${from} → ${to} is not a legal transition`)

  const failure = guardFor(from, to)(job, evidence)
  if (failure !== null) return fail("guard_failed", `${from} → ${to}: ${failure}`)

  const roundIncremented =
    to === "build" && (ROUND_INCREMENTING_SOURCES as readonly Stage[]).includes(from)
  return ok({
    from,
    to,
    round: roundIncremented ? job.round + 1 : job.round,
    maxRounds: from === "needs_human" && to === "build" ? job.maxRounds + 1 : job.maxRounds,
    roundIncremented,
  })
}
