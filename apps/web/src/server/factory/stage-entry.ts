import "server-only"
import { reviewerRole, type AgentRole, type ModelId, type TransitionPlan } from "@shipyard/core"
import { agentRunsRepo, type Database, type JobRow } from "@shipyard/db"
import {
  mergedComment,
  needsHumanComment,
  needsInfoComment,
  queuedComment,
  rejectedComment,
} from "./comments"
import type { FactoryContext } from "./context"
import type { Effect } from "./effects"
import { routedKindsOf } from "./evidence"

/** What a person is told when a job stops for them, or why it was closed. */
export interface Notice {
  readonly why: string
  readonly question?: string | null
  readonly questions?: readonly string[]
  /** The job stopped because its runs kept failing, not because something needs judging. */
  readonly retry?: boolean
}

async function startRun(
  db: Database,
  job: JobRow,
  role: AgentRole,
  model: ModelId | null,
  mode: "normal" | "merge" = "normal",
): Promise<Effect> {
  const run = await agentRunsRepo.create(db, { jobId: job.id, round: job.round, role, model })
  return { kind: "dispatch_workflow", agentRunId: run.id, role, round: job.round, mode }
}

/** Starts the gate on the merge candidate (after update-branch), in merge mode. */
export function startMergeGate(db: Database, job: JobRow): Promise<Effect> {
  return startRun(db, job, "gate", null, "merge")
}

/**
 * Side effects of a job entering its new stage: agent runs to dispatch, comments and labels.
 * Runs inside the transaction that moved the job, so the move and its effects commit together.
 */
export async function enterStage(
  db: Database,
  ctx: FactoryContext,
  job: JobRow,
  plan: TransitionPlan,
  step: string,
  notice: Notice | undefined,
): Promise<Effect[]> {
  const { config, siteUrl } = ctx
  const { labels, models } = config
  const issue = job.issueNumber
  const key = `${job.stage}-${step.slice(0, 8)}`

  switch (job.stage) {
    case "queued":
      return []
    case "intake": {
      const effects: Effect[] = [await startRun(db, job, "intake", models.intake)]
      if (plan.from === "needs_info")
        effects.push({ kind: "remove_label", issue, label: labels.needs_info })
      // A job admitted from the queue updates its "queued" comment in place, however it got in.
      if (plan.from === "queued")
        effects.push({
          kind: "comment",
          issue,
          key: "queued",
          body: queuedComment(siteUrl, job.slug, null),
        })
      return effects
    }
    case "spec":
      return [await startRun(db, job, "spec_writer", models.spec)]
    case "build": {
      const effects: Effect[] = [await startRun(db, job, "builder", models.builder)]
      if (plan.from === "needs_human")
        effects.push({ kind: "remove_label", issue, label: labels.needs_human })
      return effects
    }
    case "gate":
      return [{ kind: "open_pr" }, await startRun(db, job, "gate", null)]
    case "review": {
      const routed = job.routedReviewers as Record<string, ModelId>
      const effects: Effect[] = []
      for (const kind of routedKindsOf(job)) {
        effects.push(await startRun(db, job, reviewerRole(kind), routed[kind] ?? null))
      }
      return effects
    }
    case "approve":
      return [await startRun(db, job, "approver", models.approver)]
    case "merging":
      // GitHub refuses to merge a draft, so the PR leaves draft before the merge gate runs.
      return [{ kind: "pr_ready" }, { kind: "update_branch" }]
    case "needs_info":
      return [
        {
          kind: "comment",
          issue,
          key,
          body: needsInfoComment(siteUrl, job.slug, job.issueAuthor, notice?.questions ?? []),
        },
        { kind: "add_labels", issue, labels: [labels.needs_info] },
      ]
    case "needs_human": {
      const effects: Effect[] = [
        {
          kind: "comment",
          issue,
          key,
          body: needsHumanComment(
            siteUrl,
            job.slug,
            notice?.why ?? "A person needs to decide.",
            notice?.question ?? null,
            notice?.retry ?? false,
          ),
        },
        { kind: "add_labels", issue, labels: [labels.needs_human] },
      ]
      if (job.prNumber !== null) effects.push({ kind: "pr_ready" })
      return effects
    }
    case "rejected":
      return [
        {
          kind: "comment",
          issue,
          key,
          body: rejectedComment(siteUrl, job.slug, notice?.why ?? "Closed."),
        },
        { kind: "remove_label", issue, label: labels.queue },
        { kind: "remove_label", issue, label: labels.needs_info },
        { kind: "remove_label", issue, label: labels.needs_human },
      ]
    case "merged":
      return [
        { kind: "comment", issue, key, body: mergedComment(siteUrl, job.slug) },
        { kind: "remove_label", issue, label: labels.needs_human },
      ]
  }
}
