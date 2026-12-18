import type { ReviewerKind, Stage } from "@shipyard/core"
import type { ChipVerdict, StageTone } from "./view-models"

export const STAGE_LABEL: Record<Stage, string> = {
  queued: "Queued",
  intake: "Intake",
  needs_info: "Needs info",
  spec: "Spec",
  build: "Build",
  gate: "Gate",
  review: "Review",
  approve: "Approve",
  merging: "Merging",
  needs_human: "Needs human",
  merged: "Merged",
  rejected: "Rejected",
}

/** One-line explanation for people new to the idea. */
export const STAGE_HINT: Record<Stage, string> = {
  queued: "Waiting for a free slot or budget before work starts.",
  intake: "An agent decides whether the issue is worth building and how risky it is.",
  needs_info: "Intake asked the issue author a question and is waiting for a reply.",
  spec: "An agent turns the issue into a spec with checkable acceptance criteria.",
  build: "An agent writes the code and tests on a branch and opens a draft PR.",
  gate: "Scripts run lint, typecheck, tests and build. No agent judgment here.",
  review: "Specialist reviewers check code, security, UX and UI in parallel.",
  approve: "A final agent approves only what it would merge itself, or escalates.",
  merging: "The branch is updated, the gate runs again and the PR is merged.",
  needs_human:
    "The approver escalated with one concrete question; a person merges, asks for changes or rejects.",
  merged: "The pull request is merged.",
  rejected: "The factory or a person decided not to build this.",
}

export const BOARD_COLUMNS = [
  { id: "intake", label: "Intake", stages: ["queued", "intake", "needs_info"] },
  { id: "spec", label: "Spec", stages: ["spec"] },
  { id: "build", label: "Build", stages: ["build"] },
  { id: "gate", label: "Gate", stages: ["gate"] },
  { id: "review", label: "Review", stages: ["review"] },
  { id: "approve", label: "Approve", stages: ["approve", "merging"] },
  { id: "needs_human", label: "Needs human", stages: ["needs_human"] },
  { id: "done", label: "Done", stages: ["merged", "rejected"] },
] as const satisfies readonly { id: string; label: string; stages: readonly Stage[] }[]

export type BoardColumnId = (typeof BOARD_COLUMNS)[number]["id"]

/** What each board column does: one short line under its title, and the full explanation. */
// The hint continues the summary rather than repeating it: assistive tech reads both.
export const COLUMN_COPY: Record<BoardColumnId, { summary: string; hint: string }> = {
  intake: {
    summary: "Worth building, and how risky",
    hint: "An agent accepts the issue, asks its author a question or rejects it.",
  },
  spec: {
    summary: "The issue becomes a checkable spec",
    hint: "Each acceptance criterion is written so a reviewer can verify it.",
  },
  build: {
    summary: "Code and tests on a branch",
    hint: "An agent writes the change and opens a draft pull request.",
  },
  gate: {
    summary: "Lint, types, tests and build",
    hint: "Scripts only, no agent judgment; a failure sends the job back to build.",
  },
  review: {
    summary: "Code, security, UX and UI",
    hint: "Specialist reviewers run in parallel; a change request starts a new round.",
  },
  approve: {
    summary: "Merges only what it would ship",
    hint: "The approver merges, or escalates to a person with one concrete question.",
  },
  needs_human: {
    summary: "Waiting on a decision",
    hint: "A person merges the pull request, asks for changes or rejects it.",
  },
  done: { summary: "Merged or rejected", hint: "The end of the line." },
}

export function columnOf(stage: Stage): BoardColumnId {
  const column = BOARD_COLUMNS.find((c) => (c.stages as readonly Stage[]).includes(stage))
  // Every stage belongs to a column; the test pins this.
  return column?.id ?? "intake"
}

const WAITING_STAGES: readonly Stage[] = ["needs_human", "needs_info"]

/** Whether a job is paused until a person answers. */
export function isWaiting(stage: Stage): boolean {
  return WAITING_STAGES.includes(stage)
}

/** Jobs paused until a person answers: an operator decision or the issue author's reply. */
export function waitingOnPerson<T extends { stage: Stage }>(jobs: readonly T[]): T[] {
  return jobs.filter((job) => isWaiting(job.stage))
}

export interface LineSummary<T> {
  /** Jobs an agent or script is working on right now. */
  inFlight: number
  /** Jobs waiting for a slot: paused factory, concurrency cap or daily budget. */
  queued: number
  /** Jobs waiting on a person: decisions (Needs human) plus answers (Needs info). */
  waiting: number
  waitingDecision: number
  waitingInfo: number
  merged: number
  /** The job that moved last, or null when there are no jobs. */
  latest: T | null
}

/** The headline numbers of the line, for the overview. */
export function summarizeLine<T extends { stage: Stage; updatedAt: string }>(
  jobs: readonly T[],
): LineSummary<T> {
  const waiting = waitingOnPerson(jobs).length
  const waitingDecision = jobs.filter((job) => job.stage === "needs_human").length
  const finished = jobs.filter((job) => columnOf(job.stage) === "done")
  const queued = jobs.filter((job) => job.stage === "queued").length
  const latest = jobs.reduce<T | null>(
    (best, job) => (best === null || job.updatedAt > best.updatedAt ? job : best),
    null,
  )
  return {
    inFlight: jobs.length - waiting - finished.length - queued,
    queued,
    waiting,
    waitingDecision,
    waitingInfo: waiting - waitingDecision,
    merged: finished.filter((job) => job.stage === "merged").length,
    latest,
  }
}

/**
 * The stage a board card has to spell out because its column does not: Needs info inside
 * Intake, Merging inside Approve, Merged or Rejected inside Done. Null when the column says it.
 */
export function cardStageBadge(stage: Stage): Stage | null {
  return (columnOf(stage) as string) === stage ? null : stage
}

export function stageTone(stage: Stage): StageTone {
  switch (stage) {
    case "queued":
      return "idle"
    case "needs_info":
    case "needs_human":
      return "human"
    case "merged":
      return "merged"
    case "rejected":
      return "rejected"
    default:
      return "running"
  }
}

export const VERDICT_TONE: Record<ChipVerdict, StageTone> = {
  pass: "pass",
  fail: "human",
  changes: "changes",
  running: "running",
  pending: "idle",
}

export const CHECK_LABEL: Record<"gate" | ReviewerKind, string> = {
  gate: "Gate",
  code: "Code",
  security: "Security",
  ux: "UX",
  ui: "UI",
}

/**
 * Text and border classes per tone. Graphite: every tone is neutral and reads by its glyph; only a
 * person blocking the line (or a failed check) takes the muted red, AA on every surface.
 */
/** A stage tone as a text color alone, for glyphs; their shape still tells the state. */
export const TONE_TEXT: Record<StageTone, string> = {
  idle: "text-text-faint",
  running: "text-active",
  pass: "text-success",
  changes: "text-warning",
  human: "text-danger",
  merged: "text-merged",
  rejected: "text-text-faint",
}

export const TONE_CLASS: Record<StageTone, string> = {
  idle: "text-text-muted border-idle bg-idle/20",
  running: "text-active border-active/40 bg-active/6",
  pass: "text-success border-success/40 bg-success/6",
  changes: "text-warning border-warning/40 bg-warning/6",
  human: "text-danger border-danger/40 bg-danger/6",
  merged: "text-merged border-merged/40 bg-merged/6",
  rejected: "text-text-muted border-border-strong bg-raised",
}
