import "server-only"
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose"
import { z } from "zod"

/** What a verified runner token proves about the GitHub Actions run that holds it. */
export interface RunnerIdentity {
  repository: string
  runId: number
  runAttempt: number
  runUrl: string
  /** The GitHub environment the job runs in, or null when it names none. */
  environment: string | null
}

export type RunnerTokenError =
  "missing_token" | "invalid_token" | "wrong_repository" | "wrong_workflow" | "wrong_event"

export type RunnerTokenResult =
  { ok: true; identity: RunnerIdentity } | { ok: false; error: RunnerTokenError; detail: string }

// GitHub sends these claims as strings, numbers included.
const claimsSchema = z.object({
  repository: z.string(),
  workflow_ref: z.string(),
  event_name: z.string(),
  run_id: z.string().regex(/^\d+$/),
  run_attempt: z.string().regex(/^\d+$/),
  environment: z.string().optional(),
})

export interface RunnerTokenVerifierOptions {
  issuer: string
  audience: string
  /** Where the signing keys come from; production uses GitHub's JWKS endpoint. */
  keys: JWTVerifyGetKey
  owner: string
  repo: string
  workflow: string
}

const CLOCK_TOLERANCE_SECONDS = 30

/**
 * Verifies the OIDC token a factory run presents (ADR-006). Beyond signature, issuer, audience
 * and expiry, it pins the run to our repository, our workflow file on the base branch, and a
 * workflow_dispatch trigger: a workflow edited on a feature branch cannot mint a valid identity.
 */
export function createRunnerTokenVerifier(options: RunnerTokenVerifierOptions) {
  const repository = `${options.owner}/${options.repo}`
  return async (authorization: string | null, baseBranch: string): Promise<RunnerTokenResult> => {
    const token = /^Bearer (\S+)$/i.exec(authorization ?? "")?.[1]
    if (!token)
      return {
        ok: false,
        error: "missing_token",
        detail: "Authorization: Bearer <token> is required",
      }

    let payload: unknown
    try {
      ;({ payload } = await jwtVerify(token, options.keys, {
        issuer: options.issuer,
        audience: options.audience,
        algorithms: ["RS256"],
        clockTolerance: CLOCK_TOLERANCE_SECONDS,
      }))
    } catch (error) {
      return {
        ok: false,
        error: "invalid_token",
        detail: error instanceof Error ? error.message : "invalid token",
      }
    }

    const claims = claimsSchema.safeParse(payload)
    if (!claims.success)
      return { ok: false, error: "invalid_token", detail: "token lacks the GitHub Actions claims" }
    const c = claims.data
    if (c.repository !== repository) {
      return { ok: false, error: "wrong_repository", detail: `token is for ${c.repository}` }
    }
    const expectedWorkflow = `${repository}/.github/workflows/${options.workflow}@refs/heads/${baseBranch}`
    if (c.workflow_ref !== expectedWorkflow) {
      return { ok: false, error: "wrong_workflow", detail: `token is for ${c.workflow_ref}` }
    }
    if (c.event_name !== "workflow_dispatch") {
      return { ok: false, error: "wrong_event", detail: `token was minted for ${c.event_name}` }
    }
    const runId = Number(c.run_id)
    return {
      ok: true,
      identity: {
        repository,
        runId,
        runAttempt: Number(c.run_attempt),
        runUrl: `https://github.com/${repository}/actions/runs/${String(runId)}`,
        environment: c.environment ?? null,
      },
    }
  }
}

/** GitHub's signing keys, fetched once and cached by jose (refetched on an unknown key id). */
export function githubKeys(jwksUrl: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 5_000 })
}
