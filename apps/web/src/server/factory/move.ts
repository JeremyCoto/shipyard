import "server-only"
import { randomUUID } from "node:crypto"
import {
  autoMergeMaxRisk,
  planTransition,
  type Evidence,
  type Stage,
  type TransitionError,
} from "@shipyard/core"
import { jobsRepo, outboxRepo, type Database, type JobRow } from "@shipyard/db"
import type { FactoryContext } from "./context"
import { toOutbox } from "./effects"
import { loadEvidence } from "./evidence"
import { enterStage, type Notice } from "./stage-entry"

/** The state machine refused a move; carries core's typed reason. */
export class TransitionRefused extends Error {
  constructor(readonly detail: TransitionError) {
    super(detail.message)
    this.name = "TransitionRefused"
  }
}

export interface MoveInput {
  readonly to: Stage
  /** `system`, `agent:<role>`, `human:<login>` or `github` (the job_events actor). */
  readonly actor: string
  readonly evidence?: Partial<Evidence>
  readonly payload?: Record<string, unknown>
  readonly notice?: Notice
}

/**
 * Moves a locked job one step: core checks the edge and its evidence, the database applies it
 * (and refuses anything off the graph), and the new stage's effects join the same transaction.
 * Call inside `db.transaction` after locking the job.
 */
export async function moveJob(
  tx: Database,
  ctx: FactoryContext,
  job: JobRow,
  input: MoveInput,
): Promise<JobRow> {
  const evidence = await loadEvidence(tx, job, {
    autoMergeMaxRisk: autoMergeMaxRisk(ctx.config),
    ...input.evidence,
  })
  const plan = planTransition(
    { stage: job.stage, round: job.round, maxRounds: job.maxRounds },
    input.to,
    evidence,
  )
  if (!plan.ok) throw new TransitionRefused(plan.error)

  const moved = await jobsRepo.transition(tx, {
    jobId: job.id,
    to: input.to,
    actor: input.actor,
    payload: input.payload ?? {},
    round: plan.value.round,
    maxRounds: plan.value.maxRounds,
  })
  const step = randomUUID()
  const effects = await enterStage(tx, ctx, moved, plan.value, step, input.notice)
  await outboxRepo.enqueue(tx, toOutbox(moved.id, step, effects))
  return moved
}
