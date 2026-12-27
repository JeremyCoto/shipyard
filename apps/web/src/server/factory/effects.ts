import "server-only"
import { AGENT_ROLES } from "@shipyard/core"
import type { outboxRepo } from "@shipyard/db"
import { z } from "zod"

// Every side effect is an outbox row (ADR-004): written in the same transaction as the state
// change that caused it, executed after commit, retried until it succeeds or goes dead.
const effectSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("dispatch_workflow"),
    agentRunId: z.uuid(),
    role: z.enum(AGENT_ROLES),
    round: z.number().int().min(1),
    mode: z.enum(["normal", "merge"]),
  }),
  z.object({
    kind: z.literal("comment"),
    issue: z.number().int().positive(),
    key: z.string().regex(/^[a-z0-9:_-]+$/),
    body: z.string().min(1),
  }),
  z.object({
    kind: z.literal("add_labels"),
    issue: z.number().int().positive(),
    labels: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    kind: z.literal("remove_label"),
    issue: z.number().int().positive(),
    label: z.string().min(1),
  }),
  z.object({ kind: z.literal("ensure_labels") }),
  z.object({ kind: z.literal("open_pr") }),
  z.object({ kind: z.literal("pr_ready") }),
  z.object({
    kind: z.literal("check_run"),
    sha: z.string().regex(/^[0-9a-f]{7,40}$/),
    conclusion: z.enum(["success", "failure"]),
    title: z.string().min(1),
    summary: z.string().min(1),
  }),
  z.object({ kind: z.literal("update_branch") }),
  z.object({ kind: z.literal("merge"), sha: z.string().regex(/^[0-9a-f]{7,40}$/) }),
])

export type Effect = z.infer<typeof effectSchema>

/**
 * Builds the outbox rows for one step. `step` names the cause (a move, a webhook delivery, a
 * runner call); the same step enqueued twice is a no-op thanks to the unique idempotency key.
 */
export function toOutbox(
  jobId: string | null,
  step: string,
  effects: readonly Effect[],
): outboxRepo.OutboxInput[] {
  return effects.map((effect, index) => {
    const { kind, ...payload } = effect
    return {
      jobId,
      kind,
      payload,
      idempotencyKey: `${jobId ?? "repo"}:${step}:${String(index)}:${kind}`,
    }
  })
}

/** Reads an outbox row back into a typed effect; a malformed row is a bug, not a retry. */
export function fromOutbox(kind: string, payload: unknown): Effect {
  return effectSchema.parse({ ...(payload as object), kind })
}
