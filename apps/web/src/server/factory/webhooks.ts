import "server-only"
import { jobBranch, jobSlug } from "@shipyard/core"
import {
  agentRunsRepo,
  jobsRepo,
  outboxRepo,
  repositoriesRepo,
  tryRequestsRepo,
  type Database,
  type JobRow,
  type RepositoryRow,
} from "@shipyard/db"
import {
  COMMENT_MARKER,
  hasAtLeast,
  isPullRequestMerged,
  permissionOf,
  type GitHubApp,
  type GitHubClient,
  type Permission,
} from "@shipyard/github"
import { randomUUID } from "node:crypto"
import type { z } from "zod"
import { admitQueued } from "./admission"
import { feedbackJob, rejectJob, retryJob } from "./commands"
import { notAllowedComment, previewComment, queuedComment } from "./comments"
import { loadFactoryConfig } from "./config-loader"
import type { FactoryContext } from "./context"
import { toOutbox } from "./effects"
import { failRun } from "./failures"
import { moveJob, TransitionRefused } from "./move"
import {
  deploymentStatusSchema,
  installationSchema,
  issueCommentSchema,
  issuesSchema,
  pullRequestSchema,
  repositorySchema,
  workflowRunSchema,
  type DeploymentStatusPayload,
  type IssueCommentPayload,
  type IssuesPayload,
  type PullRequestPayload,
  type WorkflowRunPayload,
} from "./payloads"
import { startMergeGate } from "./stage-entry"

export interface WebhookLog {
  info(obj: object, msg: string): void
  warn(obj: object, msg: string): void
}

export interface WebhookDeps {
  readonly db: Database
  readonly app: GitHubApp
  readonly siteUrl: string
  /** The one repository this deployment serves (FACTORY_REPO_OWNER / FACTORY_REPO_NAME). */
  readonly factoryRepo: { readonly owner: string; readonly name: string }
  /** The App's slug. Its own bot labels issues for /try, so its labels are trusted. */
  readonly appSlug: string
  readonly log: WebhookLog
}

export type WebhookOutcome = "processed" | "ignored"

interface Scope {
  readonly ctx: FactoryContext
  readonly gh: GitHubClient
}

const FAILED_CONCLUSIONS = new Set(["failure", "cancelled", "timed_out", "startup_failure"])
const COMMAND = /^\/factory\s+(feedback|reject|retry)\b[ \t]*([\s\S]*)$/i

function isFactoryRepo(deps: WebhookDeps, owner: string, name: string): boolean {
  return (
    owner.toLowerCase() === deps.factoryRepo.owner.toLowerCase() &&
    name.toLowerCase() === deps.factoryRepo.name.toLowerCase()
  )
}

/** Routes one verified, first-seen delivery to its handler. Anything unknown is ignored. */
export async function handleWebhook(
  deps: WebhookDeps,
  event: string,
  payload: unknown,
  deliveryId: string,
): Promise<WebhookOutcome> {
  if (event === "installation" || event === "installation_repositories") {
    return syncInstallation(deps, payload)
  }
  const handlers: Record<string, (scope: Scope) => Promise<WebhookOutcome>> = {
    issues: (s) => onIssues(s, deps, parse(issuesSchema, payload), deliveryId),
    issue_comment: (s) => onIssueComment(s, parse(issueCommentSchema, payload)),
    pull_request: (s) => onPullRequest(s, parse(pullRequestSchema, payload)),
    workflow_run: (s) => onWorkflowRun(s, parse(workflowRunSchema, payload)),
    deployment_status: (s) => onDeploymentStatus(s, parse(deploymentStatusSchema, payload)),
  }
  const handler = handlers[event]
  if (!handler) return "ignored"
  const scope = await scopeFor(deps, payload)
  if (!scope) return "ignored"
  return handler(scope)
}

function parse<S extends z.ZodType>(schema: S, payload: unknown): z.infer<S> {
  return schema.parse(payload)
}

/** The repository row, its installation client and its config, for events of the factory repo. */
async function scopeFor(deps: WebhookDeps, payload: unknown): Promise<Scope | null> {
  const envelope = repositorySchema.safeParse((payload as { repository?: unknown }).repository)
  const installationId = (payload as { installation?: { id?: unknown } }).installation?.id
  if (!envelope.success || typeof installationId !== "number") return null
  const repo = envelope.data
  if (!isFactoryRepo(deps, repo.owner.login, repo.name)) return null

  const known = await repositoriesRepo.findByGithubId(deps.db, repo.id)
  const repository = await repositoriesRepo.upsert(deps.db, {
    githubRepoId: repo.id,
    owner: repo.owner.login,
    name: repo.name,
    installationId,
    defaultBranch: repo.default_branch,
  })
  const gh = await deps.app.forInstallation(installationId)
  const config = await loadFactoryConfig(
    gh,
    { owner: repository.owner, repo: repository.name },
    repository.defaultBranch,
  )
  const ctx: FactoryContext = { db: deps.db, config, repository, siteUrl: deps.siteUrl }
  if (!known)
    await outboxRepo.enqueue(
      deps.db,
      toOutbox(null, `labels-${String(repo.id)}`, [{ kind: "ensure_labels" }]),
    )
  return { ctx, gh }
}

async function permission(scope: Scope, login: string): Promise<Permission> {
  const { owner, name } = scope.ctx.repository
  return permissionOf(scope.gh, { owner, repo: name }, login)
}

// ---------------------------------------------------------------------------------------------
// issues

async function onIssues(
  scope: Scope,
  deps: WebhookDeps,
  p: IssuesPayload,
  deliveryId: string,
): Promise<WebhookOutcome> {
  const { ctx } = scope
  if (p.issue.pull_request !== undefined) return "ignored"
  const isQueueLabel = p.label?.name === ctx.config.labels.queue
  const live = await jobsRepo.findLiveByIssue(ctx.db, ctx.repository.id, p.issue.number)

  if (p.action === "labeled" && isQueueLabel) return queueIssue(scope, deps, p, live, deliveryId)
  if (p.action === "unlabeled" && isQueueLabel && live) {
    return rejectJob(
      ctx,
      live.id,
      `human:${p.sender.login}`,
      p.sender.login,
      "The factory label was removed.",
    )
  }
  if (p.action === "closed" && live) {
    if (live.prNumber !== null) {
      const { owner, name } = ctx.repository
      // "Closes #n" closes the issue on merge, sometimes before the PR's own webhook arrives.
      if (await isPullRequestMerged(scope.gh, { owner, repo: name }, live.prNumber))
        return markMerged(ctx, live.id)
    }
    return rejectJob(
      ctx,
      live.id,
      `human:${p.sender.login}`,
      p.sender.login,
      "The issue was closed.",
    )
  }
  if (p.action === "edited" && live && live.issueTitle !== p.issue.title) {
    await jobsRepo.update(ctx.db, live.id, { issueTitle: p.issue.title })
    return "processed"
  }
  return "ignored"
}

async function queueIssue(
  scope: Scope,
  deps: WebhookDeps,
  p: IssuesPayload,
  live: JobRow | undefined,
  deliveryId: string,
): Promise<WebhookOutcome> {
  const { ctx } = scope
  if (live || p.issue.state !== "open") return "ignored"
  const issue = p.issue.number

  // Only people trusted with triage may spend the factory's budget (ADR-011). The App's own bot
  // labels the curated /try requests; no person can act as `<slug>[bot]`.
  const trusted =
    isOwnBot(deps, p.sender) || hasAtLeast(await permission(scope, p.sender.login), "triage")
  if (!trusted) {
    deps.log.info(
      { issue, login: p.sender.login },
      "factory label from a user without triage access",
    )
    await outboxRepo.enqueue(
      ctx.db,
      toOutbox(null, deliveryId, [
        { kind: "comment", issue, key: "not-allowed", body: notAllowedComment(p.sender.login) },
        { kind: "remove_label", issue, label: ctx.config.labels.queue },
      ]),
    )
    return "processed"
  }

  const job = await createJob(ctx, p)
  // The delivery id is also on the endpoint's "webhook handled" line, next to its request id.
  deps.log.info({ jobId: job.id, issue, deliveryId }, "job created")
  const { admitted, waitingFor } = await admitQueued(ctx)
  // An admitted job's intake entry already wrote the comment; a waiting one says why it waits.
  if (admitted.includes(job.id)) return "processed"
  await outboxRepo.enqueue(
    ctx.db,
    toOutbox(job.id, deliveryId, [
      {
        kind: "comment",
        issue,
        key: "queued",
        body: queuedComment(ctx.siteUrl, job.slug, waitingFor),
      },
    ]),
  )
  return "processed"
}

function isOwnBot(deps: WebhookDeps, sender: { login: string; type?: string | undefined }) {
  return (
    sender.type === "Bot" && sender.login.toLowerCase() === `${deps.appSlug}[bot]`.toLowerCase()
  )
}

async function createJob(ctx: FactoryContext, p: IssuesPayload): Promise<JobRow> {
  const base = jobSlug(p.issue.number, p.issue.title)
  let slug = base
  // An issue that comes back after being closed gets a fresh slug and branch.
  for (let n = 2; await jobsRepo.findBySlug(ctx.db, slug); n++) slug = `${base}-r${String(n)}`
  const job = await jobsRepo.create(ctx.db, {
    slug,
    repositoryId: ctx.repository.id,
    issueNumber: p.issue.number,
    issueTitle: p.issue.title,
    issueUrl: p.issue.html_url,
    issueAuthor: p.issue.user?.login ?? "ghost",
    branch: jobBranch(slug),
    maxRounds: ctx.config.max_rounds,
  })
  // A request from /try now has its job, so its page can follow it.
  await tryRequestsRepo.linkJob(ctx.db, p.issue.number, job.id)
  return job
}

// ---------------------------------------------------------------------------------------------
// issue comments

async function onIssueComment(scope: Scope, p: IssueCommentPayload): Promise<WebhookOutcome> {
  const { ctx } = scope
  const body = p.comment.body ?? ""
  const login = p.comment.user?.login ?? p.sender.login
  // The factory's own comments, and any bot's, never drive the factory.
  if (p.action !== "created" || body.includes(COMMENT_MARKER) || p.sender.type === "Bot")
    return "ignored"
  const job = await jobsRepo.findLiveByIssue(ctx.db, ctx.repository.id, p.issue.number)
  if (!job) return "ignored"

  const command = COMMAND.exec(body.trim())
  if (command) {
    if (!hasAtLeast(await permission(scope, login), "write")) return "ignored"
    const verb = (command[1] ?? "").toLowerCase()
    const text = (command[2] ?? "").trim()
    if (verb === "feedback") return feedbackJob(ctx, job.id, login, text)
    if (verb === "reject")
      return rejectJob(ctx, job.id, `human:${login}`, login, text || `Rejected by @${login}.`)
    return retryJob(ctx, job.id, login)
  }

  // The author answered intake's questions: read the issue again.
  if (job.stage === "needs_info" && login.toLowerCase() === job.issueAuthor.toLowerCase()) {
    return ctx.db.transaction(async (tx): Promise<WebhookOutcome> => {
      const locked = await jobsRepo.lockById(tx, job.id)
      if (locked.stage !== "needs_info") return "ignored"
      await moveJob(tx, ctx, locked, {
        to: "intake",
        actor: `human:${login}`,
        payload: { comment: p.comment.id },
      })
      return "processed"
    })
  }
  return "ignored"
}

// ---------------------------------------------------------------------------------------------
// pull requests

/**
 * Moves the job to merged on GitHub's word. In `merging` the graph also wants the merge gate's
 * PASS (section 8.3); a person merging before it reported is logged and left to the operator.
 */
async function markMerged(ctx: FactoryContext, jobId: string): Promise<WebhookOutcome> {
  try {
    return await ctx.db.transaction(async (tx): Promise<WebhookOutcome> => {
      const job = await jobsRepo.lockById(tx, jobId)
      if (job.stage === "merged") return "ignored"
      await moveJob(tx, ctx, job, { to: "merged", actor: "github", evidence: { prMerged: true } })
      return "processed"
    })
  } catch (error) {
    if (error instanceof TransitionRefused) return "ignored"
    throw error
  }
}

async function onPullRequest(scope: Scope, p: PullRequestPayload): Promise<WebhookOutcome> {
  const { ctx } = scope
  const job = await jobsRepo.findLiveByPr(ctx.db, ctx.repository.id, p.pull_request.number)
  if (!job) return "ignored"

  if (p.action === "closed") {
    if (p.pull_request.merged === true) return markMerged(ctx, job.id)
    return rejectJob(
      ctx,
      job.id,
      `human:${p.sender.login}`,
      p.sender.login,
      "The pull request was closed without merging.",
    )
  }

  if (p.action === "synchronize") {
    return ctx.db.transaction(async (tx): Promise<WebhookOutcome> => {
      const locked = await jobsRepo.lockById(tx, job.id)
      const updated = await jobsRepo.update(tx, locked.id, { headSha: p.pull_request.head.sha })
      // After update-branch pushed main into the PR, the merge gate runs on the new head.
      if (updated.stage !== "merging") return "processed"
      const running = await agentRunsRepo.listActive(tx, updated.id, "gate", updated.round)
      if (running.length > 0) return "processed"
      const effect = await startMergeGate(tx, updated)
      await outboxRepo.enqueue(tx, toOutbox(updated.id, randomUUID(), [effect]))
      return "processed"
    })
  }
  return "ignored"
}

// ---------------------------------------------------------------------------------------------
// workflow runs, deployments and installations

async function onWorkflowRun(scope: Scope, p: WorkflowRunPayload): Promise<WebhookOutcome> {
  const { ctx } = scope
  const { conclusion, id } = p.workflow_run
  if (p.action !== "completed" || conclusion === null || !FAILED_CONCLUSIONS.has(conclusion))
    return "ignored"
  const run =
    (await agentRunsRepo.findByGithubRunId(ctx.db, id)) ?? (await unboundRun(ctx, p.workflow_run))
  if (!run || (run.status !== "queued" && run.status !== "running")) return "ignored"
  await ctx.db.transaction(async (tx) => {
    const job = await jobsRepo.lockById(tx, run.jobId)
    const locked = await agentRunsRepo.lockById(tx, run.id)
    await failRun(
      tx,
      ctx,
      job,
      locked,
      `workflow run ${conclusion}`,
      conclusion === "cancelled" ? "cancelled" : "failed",
    )
  })
  return "processed"
}

/** `run-name` of the factory workflow: `shipyard <role> <agent run id>`. */
const RUN_TITLE = /^shipyard ([a-z_]+) ([0-9a-f-]{36})$/

/**
 * A run whose workflow died before it called start is not bound to the Actions run yet; the
 * dispatch title names it, so the failure is caught at once instead of by the sweeper.
 */
async function unboundRun(ctx: FactoryContext, wr: WorkflowRunPayload["workflow_run"]) {
  const match = RUN_TITLE.exec(wr.display_title ?? "")
  if (!match || wr.event !== "workflow_dispatch") return undefined
  if (wr.head_branch !== ctx.repository.defaultBranch) return undefined
  const [, role, runId] = match
  if (role === undefined || runId === undefined) return undefined
  const run = await agentRunsRepo.findById(ctx.db, runId)
  if (run?.jobId === undefined || run.role !== role || run.githubRunId !== null) return undefined
  const job = await jobsRepo.findById(ctx.db, run.jobId)
  return job?.repositoryId === ctx.repository.id ? run : undefined
}

async function onDeploymentStatus(
  scope: Scope,
  p: DeploymentStatusPayload,
): Promise<WebhookOutcome> {
  const { ctx } = scope
  const { state, environment_url, target_url } = p.deployment_status
  const url = environment_url ?? target_url ?? ""
  if (state !== "success" || p.deployment.environment.toLowerCase().includes("production"))
    return "ignored"
  if (!url.startsWith("https://")) return "ignored"
  // Vercel names the deployed commit in `ref`; other providers name the branch.
  const job =
    (await jobsRepo.findLatestByBranch(ctx.db, ctx.repository.id, p.deployment.ref)) ??
    (await jobsRepo.findLatestByHeadSha(ctx.db, ctx.repository.id, p.deployment.sha))
  if (!job) return "ignored"
  if (job.previewUrl === url) return "ignored"
  await ctx.db.transaction(async (tx) => {
    await jobsRepo.update(tx, job.id, { previewUrl: url })
    if (job.prNumber === null) return
    // One preview comment per PR, edited in place as new deployments land.
    await outboxRepo.enqueue(
      tx,
      toOutbox(job.id, `preview-${url}`, [
        { kind: "comment", issue: job.prNumber, key: "preview", body: previewComment(url) },
      ]),
    )
  })
  return "processed"
}

async function syncInstallation(deps: WebhookDeps, payload: unknown): Promise<WebhookOutcome> {
  const p = installationSchema.parse(payload)
  if (p.action !== "created" && p.action !== "added") return "ignored"
  const wanted = `${deps.factoryRepo.owner}/${deps.factoryRepo.name}`.toLowerCase()
  const listed = [...(p.repositories ?? []), ...(p.repositories_added ?? [])]
  const match = listed.find((r) => r.full_name.toLowerCase() === wanted)
  if (!match) return "ignored"
  const gh = await deps.app.forInstallation(p.installation.id)
  const { data } = await gh.rest.repos.get({
    owner: deps.factoryRepo.owner,
    repo: deps.factoryRepo.name,
  })
  const repository: RepositoryRow = await repositoriesRepo.upsert(deps.db, {
    githubRepoId: data.id,
    owner: data.owner.login,
    name: data.name,
    installationId: p.installation.id,
    defaultBranch: data.default_branch,
  })
  await outboxRepo.enqueue(
    deps.db,
    toOutbox(null, `labels-${String(repository.githubRepoId)}`, [{ kind: "ensure_labels" }]),
  )
  return "processed"
}
