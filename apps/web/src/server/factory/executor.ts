import "server-only"
import {
  addLabels,
  dispatchWorkflow,
  ensureLabels,
  markReadyForReview,
  isBehind,
  mergePullRequest,
  openDraftPullRequest,
  publishCheckRun,
  removeLabel,
  updateBranch,
  upsertComment,
  type GitHubClient,
  type RepoRef,
} from "@shipyard/github"
import { agentRunsRepo, jobsRepo, outboxRepo, type JobRow } from "@shipyard/db"
import { randomUUID } from "node:crypto"
import { spendCapReached } from "./budget"
import { pullRequestBody, spendCapComment } from "./comments"
import type { FactoryContext } from "./context"
import { toOutbox, type Effect } from "./effects"
import { moveJob } from "./move"
import { startMergeGate } from "./stage-entry"

export interface ExecutorDeps {
  readonly ctx: FactoryContext
  readonly gh: GitHubClient
  /** Workflow file in the target repo, e.g. `factory.yml`. */
  readonly workflow: string
}

const LABEL_COLORS = { queue: "4c8dff", needs_info: "d9a23a", needs_human: "f2555a" } as const

function repoRef(ctx: FactoryContext): RepoRef {
  return { owner: ctx.repository.owner, repo: ctx.repository.name }
}

function requireJob(job: JobRow | undefined, kind: string): JobRow {
  if (!job) throw new Error(`${kind} needs a job`)
  return job
}

/** Runs one outbox effect against GitHub, and records what it changed. Throws to retry. */
export async function executeEffect(
  deps: ExecutorDeps,
  effect: Effect,
  job: JobRow | undefined,
): Promise<void> {
  const { ctx, gh } = deps
  const repo = repoRef(ctx)
  switch (effect.kind) {
    case "comment":
      await upsertComment(gh, repo, effect.issue, effect.key, effect.body)
      return
    case "add_labels":
      await addLabels(gh, repo, effect.issue, effect.labels)
      return
    case "remove_label":
      await removeLabel(gh, repo, effect.issue, effect.label)
      return
    case "ensure_labels": {
      const { labels } = ctx.config
      await ensureLabels(gh, repo, [
        {
          name: labels.queue,
          color: LABEL_COLORS.queue,
          description: "Send this issue to the Shipyard factory",
        },
        {
          name: labels.needs_info,
          color: LABEL_COLORS.needs_info,
          description: "Shipyard needs more detail",
        },
        {
          name: labels.needs_human,
          color: LABEL_COLORS.needs_human,
          description: "Shipyard waits on a person",
        },
      ])
      return
    }
    case "dispatch_workflow":
      return dispatch(deps, effect, requireJob(job, effect.kind))
    case "open_pr":
      return openPr(deps, requireJob(job, effect.kind))
    case "pr_ready":
      return prReady(deps, requireJob(job, effect.kind))
    case "check_run":
      await publishCheckRun(gh, repo, {
        name: "shipyard/gate",
        headSha: effect.sha,
        conclusion: effect.conclusion,
        title: effect.title,
        summary: effect.summary,
        ...(job ? { detailsUrl: `${ctx.siteUrl}/jobs/${job.slug}`, externalId: job.id } : {}),
      })
      return
    case "update_branch":
      return syncBranch(deps, requireJob(job, effect.kind))
    case "merge":
      return merge(deps, requireJob(job, effect.kind), effect.sha)
  }
}

async function dispatch(
  deps: ExecutorDeps,
  effect: Extract<Effect, { kind: "dispatch_workflow" }>,
  job: JobRow,
) {
  const run = await agentRunsRepo.findById(deps.ctx.db, effect.agentRunId)
  // A run cancelled or finished before its dispatch went out needs no workflow.
  if (run?.status !== "queued") return
  // Every model call is checked against the lifetime cap; the gate runs scripts and costs nothing.
  if (run.role !== "gate" && (await spendCapReached(deps.ctx.db))) {
    await holdForSpendCap(deps.ctx, job, run.id, run.role)
    return
  }
  // Always run the base branch's workflow: a job branch can never change how it is judged.
  await dispatchWorkflow(deps.gh, repoRef(deps.ctx), {
    workflow: deps.workflow,
    ref: deps.ctx.repository.defaultBranch,
    inputs: {
      job_id: job.id,
      agent_run_id: run.id,
      role: run.role,
      round: String(effect.round),
      mode: effect.mode,
      branch: job.branch ?? "",
    },
  })
}

/** Cancels the run before it reaches a model and tells the issue how to resume. */
async function holdForSpendCap(ctx: FactoryContext, job: JobRow, runId: string, role: string) {
  await ctx.db.transaction(async (tx) => {
    const locked = await jobsRepo.lockById(tx, job.id)
    const run = await agentRunsRepo.findById(tx, runId)
    if (run?.status !== "queued") return
    await agentRunsRepo.finish(tx, run.id, { status: "cancelled", error: "spend_cap" })
    const step = randomUUID()
    const effects: Effect[] = [
      {
        kind: "comment",
        issue: locked.issueNumber,
        key: `spend-cap-${step.slice(0, 8)}`,
        body: spendCapComment(ctx.siteUrl, locked.slug, role.replace("_", " ")),
      },
      { kind: "add_labels", issue: locked.issueNumber, labels: [ctx.config.labels.needs_human] },
    ]
    await outboxRepo.enqueue(tx, toOutbox(locked.id, step, effects))
  })
}

async function openPr(deps: ExecutorDeps, job: JobRow) {
  if (job.prNumber !== null || job.branch === null) return
  const pr = await openDraftPullRequest(deps.gh, repoRef(deps.ctx), {
    branch: job.branch,
    base: deps.ctx.repository.defaultBranch,
    title: job.issueTitle,
    body: pullRequestBody(deps.ctx.siteUrl, job.slug, job.issueNumber),
  })
  await jobsRepo.update(deps.ctx.db, job.id, { prNumber: pr.number, prUrl: pr.url })
}

async function prReady(deps: ExecutorDeps, job: JobRow) {
  if (job.prNumber === null || job.prUrl === null) return
  const { data } = await deps.gh.rest.pulls.get({ ...repoRef(deps.ctx), pull_number: job.prNumber })
  if (data.state !== "open") return
  await markReadyForReview(deps.gh, {
    number: data.number,
    url: data.html_url,
    nodeId: data.node_id,
    headSha: data.head.sha,
    draft: data.draft ?? false,
  })
}

/** Brings the PR up to date with the base branch before the merge gate (section 4.2). */
async function syncBranch(deps: ExecutorDeps, job: JobRow) {
  const { ctx } = deps
  if (job.stage !== "merging") return
  if (job.prNumber === null || job.headSha === null) {
    return escalate(deps, job, "The job has no pull request to merge.")
  }
  const result = await updateBranch(deps.gh, repoRef(ctx), {
    pr: job.prNumber,
    base: ctx.repository.defaultBranch,
    headSha: job.headSha,
  })
  if (result === "conflict") {
    return escalate(
      deps,
      job,
      `The branch conflicts with ${ctx.repository.defaultBranch}; a person has to resolve it.`,
    )
  }
  // "updated" pushes a merge commit; its pull_request.synchronize webhook starts the merge gate
  // with the new head. Already up to date: the gate runs on the current head now.
  if (result === "up_to_date") {
    await ctx.db.transaction(async (tx) => {
      const locked = await jobsRepo.lockById(tx, job.id)
      if (locked.stage !== "merging") return
      const effect = await startMergeGate(tx, locked)
      await outboxRepo.enqueue(tx, toOutbox(locked.id, randomUUID(), [effect]))
    })
  }
}

// How many times one round may bring its branch up to date and re-run the merge gate when other
// merges land first. Beyond that the base is moving too fast and a person decides.
const MAX_MERGE_GATES = 3

async function merge(deps: ExecutorDeps, job: JobRow, sha: string) {
  const { ctx } = deps
  if (job.stage !== "merging" || job.prNumber === null) return
  const result = await mergePullRequest(deps.gh, repoRef(ctx), job.prNumber, {
    method: ctx.config.merge_method,
    sha,
  })
  if (
    !result.merged &&
    result.reason === "not_mergeable" &&
    (await retryAfterBaseMoved(deps, job, sha))
  )
    return
  if (!result.merged) {
    const why =
      result.reason === "head_moved"
        ? "Someone pushed to the branch after the gate passed, so the factory did not merge it."
        : "GitHub refused the merge (branch protection or a required check)."
    return escalate(deps, job, why)
  }
  // The pull_request.closed webhook moves the job to merged; it carries GitHub's word for it.
}

/**
 * Another job merged after this one's merge gate, so a branch protection that requires
 * up-to-date branches refuses the merge. That is a race, not a judgment call: bring the branch
 * up to date again and re-run the merge gate on the new head.
 */
async function retryAfterBaseMoved(deps: ExecutorDeps, job: JobRow, sha: string) {
  const { ctx } = deps
  const behind = await isBehind(deps.gh, repoRef(ctx), {
    base: ctx.repository.defaultBranch,
    headSha: sha,
  })
  if (!behind) return false
  const runs = await agentRunsRepo.listByJob(ctx.db, job.id)
  // The round's first gate run is the normal gate; the rest are merge gates.
  const mergeGates = runs.filter((r) => r.role === "gate" && r.round === job.round).length - 1
  if (mergeGates >= MAX_MERGE_GATES) return false
  await outboxRepo.enqueue(
    ctx.db,
    toOutbox(job.id, `resync-${sha}-${String(mergeGates)}`, [{ kind: "update_branch" }]),
  )
  return true
}

async function escalate(deps: ExecutorDeps, job: JobRow, why: string) {
  await deps.ctx.db.transaction(async (tx) => {
    const locked = await jobsRepo.lockById(tx, job.id)
    if (locked.stage !== "merging") return
    await moveJob(tx, deps.ctx, locked, {
      to: "needs_human",
      actor: "system",
      evidence: { escalation: { reason: "merge_failed" } },
      payload: { reason: "merge_failed" },
      notice: { why },
    })
  })
}
