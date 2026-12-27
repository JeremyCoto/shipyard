import "server-only"
import { agentRunsRepo, type Database } from "@shipyard/db"
import type { IssueThread, PushToken } from "@shipyard/github"
import type { NextResponse } from "next/server"
import { z } from "zod"
import type { RunnerIdentity, RunnerTokenError } from "../oidc/runner-token"
import type { FactoryContext } from "../factory/context"
import {
  completeRun,
  completeSchema,
  grantPush,
  runContext,
  startRun,
  type RunnerResult,
} from "../factory/runner"
import { apiError, apiOk, readJson } from "./api"

const MAX_COMPLETE_BYTES = 512 * 1024
const uuid = z.uuid()

export interface RunnerEndpointDeps {
  readonly db: Database
  readonly verify: (
    authorization: string | null,
    baseBranch: string,
  ) => Promise<{ ok: true; identity: RunnerIdentity } | { ok: false; error: RunnerTokenError }>
  /** The factory context of the one repository this deployment serves. */
  readonly context: () => Promise<FactoryContext>
  /** The issue and people's comments on it, read with the App's installation token. */
  readonly issueThread: (ctx: FactoryContext, issue: number) => Promise<IssueThread>
  /** A fresh App token limited to writing this repository's contents (ADR-015). */
  readonly pushToken: (ctx: FactoryContext) => Promise<PushToken>
  readonly afterResponse: (task: () => Promise<void>) => void
  readonly drainOutbox: () => Promise<void>
  readonly log: { info(o: object, m: string): void; warn(o: object, m: string): void }
}

type Authorized =
  | { ok: true; ctx: FactoryContext; identity: RunnerIdentity }
  | { ok: false; response: NextResponse }

/** Every runner call carries the run's GitHub OIDC token (ADR-006); no shared secret exists. */
async function authorize(
  request: Request,
  deps: RunnerEndpointDeps,
  requestId: string,
): Promise<Authorized> {
  const ctx = await deps.context()
  const verified = await deps.verify(
    request.headers.get("authorization"),
    ctx.repository.defaultBranch,
  )
  if (!verified.ok) {
    deps.log.warn({ requestId, reason: verified.error }, "runner token rejected")
    return {
      ok: false,
      response: apiError(401, verified.error, "The runner token was not accepted", requestId),
    }
  }
  return { ok: true, ctx, identity: verified.identity }
}

/**
 * What every runner log line carries: one search by any of these ids finds the HTTP request, the
 * job, the agent run and the GitHub Actions run together.
 */
async function runFields(
  deps: RunnerEndpointDeps,
  requestId: string,
  agentRunId: string,
  identity: RunnerIdentity,
) {
  // Logging must never turn work that already succeeded into an error.
  const jobId = await agentRunsRepo
    .findById(deps.db, agentRunId)
    .then((run) => run?.jobId ?? null)
    .catch(() => null)
  return { requestId, jobId, agentRunId, githubRunId: identity.runId }
}

function fromResult<T>(result: RunnerResult<T>, requestId: string): NextResponse {
  return result.ok
    ? apiOk(result.value, requestId)
    : apiError(result.status, result.code, result.message, requestId)
}

/** POST /api/runner/agent-runs/[id]/start */
export async function startEndpoint(
  request: Request,
  id: string,
  deps: RunnerEndpointDeps,
  requestId: string,
) {
  if (!uuid.safeParse(id).success)
    return apiError(404, "run_not_found", "No such agent run", requestId)
  const auth = await authorize(request, deps, requestId)
  if (!auth.ok) return auth.response
  const result = await startRun(auth.ctx, id, auth.identity)
  if (result.ok) {
    deps.log.info(
      { ...(await runFields(deps, requestId, id, auth.identity)), ...result.value },
      "agent run started",
    )
  }
  return fromResult(result, requestId)
}

/** GET /api/runner/jobs/[id]/context?agent_run_id=… — only for the run this Actions run started. */
export async function contextEndpoint(
  request: Request,
  jobId: string,
  deps: RunnerEndpointDeps,
  requestId: string,
) {
  const runId = new URL(request.url).searchParams.get("agent_run_id") ?? ""
  if (!uuid.safeParse(jobId).success || !uuid.safeParse(runId).success) {
    return apiError(404, "run_not_found", "No such agent run", requestId)
  }
  const auth = await authorize(request, deps, requestId)
  if (!auth.ok) return auth.response
  const run = await agentRunsRepo.findById(deps.db, runId)
  // A run of another job, or started by another workflow run, gets the same answer as a missing
  // one, so a token cannot probe which runs exist.
  const owner = run?.githubRunId ?? null
  const startedElsewhere = owner !== null && owner !== auth.identity.runId
  if (run?.jobId !== jobId || startedElsewhere)
    return apiError(404, "run_not_found", "No such agent run for this job", requestId)
  return fromResult(
    await runContext(auth.ctx, runId, auth.identity, (issue) => deps.issueThread(auth.ctx, issue)),
    requestId,
  )
}

/** POST /api/runner/agent-runs/[id]/complete — idempotent; the job moves on in one transaction. */
export async function completeEndpoint(
  request: Request,
  id: string,
  deps: RunnerEndpointDeps,
  requestId: string,
) {
  if (!uuid.safeParse(id).success)
    return apiError(404, "run_not_found", "No such agent run", requestId)
  const auth = await authorize(request, deps, requestId)
  if (!auth.ok) return auth.response
  const body = completeSchema.safeParse(await readJson(request, MAX_COMPLETE_BYTES))
  if (!body.success) {
    return apiError(
      422,
      "invalid_report",
      body.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      requestId,
    )
  }
  const result = await completeRun(auth.ctx, id, auth.identity, body.data)
  if (result.ok) {
    deps.afterResponse(deps.drainOutbox)
    deps.log.info(
      { ...(await runFields(deps, requestId, id, auth.identity)), ...result.value },
      "agent run completed",
    )
  }
  return fromResult(result, requestId)
}

/** POST /api/runner/agent-runs/[id]/push-token — the builder's only write credential. */
export async function pushTokenEndpoint(
  request: Request,
  id: string,
  deps: RunnerEndpointDeps,
  requestId: string,
) {
  if (!uuid.safeParse(id).success)
    return apiError(404, "run_not_found", "No such agent run", requestId)
  const auth = await authorize(request, deps, requestId)
  if (!auth.ok) return auth.response
  const result = await grantPush(auth.ctx, id, auth.identity, () => deps.pushToken(auth.ctx))
  if (result.ok) {
    // Never log the token itself.
    deps.log.info(
      {
        ...(await runFields(deps, requestId, id, auth.identity)),
        expiresAt: result.value.expiresAt,
      },
      "push token granted",
    )
  }
  return fromResult(result, requestId)
}
