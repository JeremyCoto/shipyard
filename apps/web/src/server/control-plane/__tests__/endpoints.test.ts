import { PUSH_ENVIRONMENT } from "@shipyard/core"
import * as fx from "@shipyard/core/fixtures"
import { agentRunsRepo, deliveriesRepo, outboxRepo } from "@shipyard/db"
import { readIssueThread, signWebhookBody } from "@shipyard/github"
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from "jose"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Harness, ok, quiet } from "../../factory/__tests__/harness"
import { createRunnerTokenVerifier } from "../../oidc/runner-token"
import { checkHealth } from "../health"
import {
  completeEndpoint,
  contextEndpoint,
  pushTokenEndpoint,
  startEndpoint,
  type RunnerEndpointDeps,
} from "../runner-endpoints"
import { secretMatches, sweepEndpoint, SWEEP_SECRET_HEADER } from "../sweep-endpoint"
import {
  receiveWebhook,
  WEBHOOK_RATE_PER_MINUTE,
  type WebhookEndpointDeps,
} from "../webhook-endpoint"

const SECRET = "a-webhook-secret-that-is-long-enough"
const h = new Harness()
let privateKey: CryptoKey
let jwk: JWK
let scheduled = 0

beforeAll(async () => {
  await h.start()
  const pair = await generateKeyPair("RS256")
  privateKey = pair.privateKey
  jwk = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" }
})
afterAll(async () => {
  await h.stop()
})

function webhookDeps(): WebhookEndpointDeps {
  return {
    db: h.t.db,
    secret: SECRET,
    handle: (event, payload, id) =>
      import("../../factory/webhooks").then((m) => m.handleWebhook(h.deps, event, payload, id)),
    afterResponse: () => {
      scheduled += 1
    },
    drainOutbox: async () => {
      await h.drain()
    },
    log: quiet,
  }
}

let deliveryCounter = 0
function webhook(
  event: string,
  payload: object,
  options: { secret?: string; delivery?: string } = {},
) {
  const body = JSON.stringify(payload)
  deliveryCounter += 1
  return new Request("https://shipyard.test/api/webhooks/github", {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json",
      "x-github-event": event,
      "x-github-delivery":
        options.delivery ?? `0000000${String(deliveryCounter)}-aaaa-bbbb-cccc-dddddddddddd`,
      "x-hub-signature-256": signWebhookBody(options.secret ?? SECRET, body),
    },
  })
}

const labeled = (issue: number, sender = "maintainer") =>
  h.envelope({
    action: "labeled",
    issue: h.issue(issue),
    label: { name: "factory" },
    sender: { login: sender, type: "User" },
  })

describe("POST /api/webhooks/github", () => {
  it("rejects a bad signature with 401 and records nothing", async () => {
    const before = (await deliveriesRepo.listRecent(h.t.db, 100)).length
    const res = await receiveWebhook(
      webhook("issues", labeled(40), { secret: "not-the-secret-at-all-xx" }),
      webhookDeps(),
      "r1",
    )
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      error: { code: "invalid_signature", message: "Signature does not match", requestId: "r1" },
    })
    expect((await deliveriesRepo.listRecent(h.t.db, 100)).length).toBe(before)
  })

  it("needs the event and delivery headers and a JSON body", async () => {
    const body = "not json"
    const request = (headers: Record<string, string>) =>
      new Request("https://shipyard.test/x", {
        method: "POST",
        body,
        headers: { "x-hub-signature-256": signWebhookBody(SECRET, body), ...headers },
      })
    expect((await receiveWebhook(request({}), webhookDeps(), "r")).status).toBe(400)
    const res = await receiveWebhook(
      request({ "x-github-event": "issues", "x-github-delivery": "12345678-aaaa" }),
      webhookDeps(),
      "r",
    )
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("invalid_json")
  })

  it("creates the job on a first delivery and changes nothing on a redelivery", async () => {
    const delivery = "11111111-2222-3333-4444-555555555555"
    const first = await receiveWebhook(
      webhook("issues", labeled(41), { delivery }),
      webhookDeps(),
      "r",
    )
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ status: "processed" })
    expect(scheduled).toBeGreaterThan(0)
    const job = await h.job(41)
    const outboxBefore = await outboxRepo.claimDue(h.t.db, 0)
    expect(outboxBefore).toEqual([])
    const runsBefore = await agentRunsRepo.listByJob(h.t.db, job.id)

    const again = await receiveWebhook(
      webhook("issues", labeled(41), { delivery }),
      webhookDeps(),
      "r",
    )
    expect(again.status).toBe(200)
    expect(await again.json()).toEqual({ status: "duplicate" })
    expect(await agentRunsRepo.listByJob(h.t.db, job.id)).toHaveLength(runsBefore.length)
  })

  it("answers 202 for events it does not handle", async () => {
    const res = await receiveWebhook(
      webhook("star", h.envelope({ action: "created" })),
      webhookDeps(),
      "r",
    )
    expect(res.status).toBe(202)
    expect(await res.json()).toEqual({ status: "ignored" })
  })

  it("records a failed delivery and processes it again when GitHub redelivers it", async () => {
    const delivery = "99999999-2222-3333-4444-555555555555"
    const broken = { ...webhookDeps(), handle: () => Promise.reject(new Error("database blip")) }
    const res = await receiveWebhook(webhook("issues", labeled(42), { delivery }), broken, "r")
    expect(res.status).toBe(500)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("handler_failed")
    const redelivered = await receiveWebhook(
      webhook("issues", labeled(42), { delivery }),
      webhookDeps(),
      "r",
    )
    expect(await redelivered.json()).toEqual({ status: "processed" })
    expect((await h.job(42)).stage).toBe("intake")
  })

  it("pushes back with 429 past the per-minute limit", async () => {
    const values = Array.from(
      { length: WEBHOOK_RATE_PER_MINUTE },
      (_, i) => `('flood-${String(i)}', 'ping')`,
    ).join(",")
    await h.t.pg.exec(`insert into public.webhook_deliveries (delivery_id, event) values ${values}`)
    const res = await receiveWebhook(webhook("issues", labeled(43)), webhookDeps(), "r")
    expect(res.status).toBe(429)
    await h.t.pg.exec("delete from public.webhook_deliveries where delivery_id like 'flood-%'")
  })

  it("refuses a body over GitHub's size cap before reading it", async () => {
    const request = new Request("https://shipyard.test/x", {
      method: "POST",
      body: "{}",
      headers: { "content-length": String(26 * 1024 * 1024) },
    })
    expect((await receiveWebhook(request, webhookDeps(), "r")).status).toBe(413)
  })
})

describe("runner endpoints", () => {
  function runnerDeps(): RunnerEndpointDeps {
    return {
      db: h.t.db,
      verify: createRunnerTokenVerifier({
        issuer: "https://token.actions.githubusercontent.com",
        audience: "shipyard",
        keys: createLocalJWKSet({ keys: [jwk] }),
        owner: h.gh.owner,
        repo: h.gh.repo,
        workflow: "factory.yml",
      }),
      context: () => h.ctx(),
      issueThread: async (_ctx, issue) =>
        readIssueThread(
          await h.app.forInstallation(h.gh.installationId),
          { owner: h.gh.owner, repo: h.gh.repo },
          issue,
          { maxComments: 20, maxChars: 8000 },
        ),
      pushToken: () => {
        minted.count += 1
        return Promise.resolve({ token: "ghs_push_only", expiresAt: "2026-12-20T05:00:00Z" })
      },
      afterResponse: () => undefined,
      drainOutbox: () => Promise.resolve(),
      log: quiet,
    }
  }
  const minted = { count: 0 }

  async function bearer(runId: string, claims: Record<string, unknown> = {}) {
    const token = await new SignJWT({
      repository: `${h.gh.owner}/${h.gh.repo}`,
      workflow_ref: `${h.gh.owner}/${h.gh.repo}/.github/workflows/factory.yml@refs/heads/main`,
      event_name: "workflow_dispatch",
      run_id: runId,
      run_attempt: "1",
      ...claims,
    })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer("https://token.actions.githubusercontent.com")
      .setAudience("shipyard")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey)
    return `Bearer ${token}`
  }

  const call = (url: string, auth: string | null, body?: unknown) =>
    new Request(`https://shipyard.test${url}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { ...(auth ? { authorization: auth } : {}), "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })

  it("runs start → context → complete with the run's OIDC token, and nothing without it", async () => {
    h.gh.issues.set(50, {
      title: "Weekly stats",
      body: "Show focus minutes per day for the last 7 days.",
      author: "octocat",
    })
    await h.label(50)
    const job = await h.job(50)
    await h.drain()
    h.gh.comments.push({ id: 9050, issue: 50, body: "A bar per day is enough.", author: "octocat" })
    const run = await h.pending(job.id, "intake")
    const logged: { fields: Record<string, unknown>; message: string }[] = []
    const deps: RunnerEndpointDeps = {
      ...runnerDeps(),
      log: {
        info: (fields, message) => logged.push({ fields: { ...fields }, message }),
        warn: () => undefined,
      },
    }
    const auth = await bearer("777001")

    expect((await startEndpoint(call("/start", null, {}), run.id, deps, "r")).status).toBe(401)
    const wrongWorkflow = await bearer("777001", {
      workflow_ref: `${h.gh.owner}/${h.gh.repo}/.github/workflows/factory.yml@refs/heads/factory/evil`,
    })
    const refused = await startEndpoint(call("/start", wrongWorkflow, {}), run.id, deps, "r")
    expect(refused.status).toBe(401)
    expect(((await refused.json()) as { error: { code: string } }).error.code).toBe(
      "wrong_workflow",
    )

    const started = await startEndpoint(call("/start", auth, {}), run.id, deps, "r")
    expect(await started.json()).toEqual({ role: "intake", round: 1 })

    const ctxRes = await contextEndpoint(
      call(`/ctx?agent_run_id=${run.id}`, auth),
      job.id,
      deps,
      "r",
    )
    const body = (await ctxRes.json()) as {
      job: { slug: string; baseBranch: string }
      run: { artifactKind: string }
      issue: { title: string; body: string; comments: { author: string; body: string }[] }
    }
    expect(body.job).toMatchObject({ slug: job.slug, baseBranch: "main" })
    // The issue text and the author's replies, never the factory's own comments.
    expect(body.issue).toMatchObject({
      title: "Weekly stats",
      body: "Show focus minutes per day for the last 7 days.",
      comments: [{ author: "octocat", body: "A bar per day is enough." }],
    })
    expect(body.run.artifactKind).toBe("intake")
    // The run must belong to the job in the path.
    const other = await h.job(41)
    expect(
      (await contextEndpoint(call(`/ctx?agent_run_id=${run.id}`, auth), other.id, deps, "r"))
        .status,
    ).toBe(404)
    expect((await contextEndpoint(call("/ctx", auth), job.id, deps, "r")).status).toBe(404)
    // Another workflow run learns nothing: the same answer as for a run that does not exist.
    const stranger = await contextEndpoint(
      call(`/ctx?agent_run_id=${run.id}`, await bearer("777999")),
      job.id,
      deps,
      "r",
    )
    expect(stranger.status).toBe(404)

    const invalid = await completeEndpoint(
      call("/complete", auth, { status: "maybe" }),
      run.id,
      deps,
      "r",
    )
    expect(invalid.status).toBe(422)
    const done = await completeEndpoint(
      call("/complete", auth, {
        status: "succeeded",
        artifact: fx.intakeAccept,
        usage: { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        durationMs: 2000,
      }),
      run.id,
      deps,
      "r",
    )
    expect(await done.json()).toEqual({ outcome: "advanced", stage: "spec" })
    // No cost reported: priced from usage with the config's table (Opus input, $/Mtok).
    const finished = await agentRunsRepo.findById(h.t.db, run.id)
    expect(Number(finished?.costUsd)).toBeGreaterThan(0)
    // Each step is logged with the ids that tie the request, the job and the Actions run together.
    expect(logged.map((l) => l.message)).toEqual(["agent run started", "agent run completed"])
    for (const { fields } of logged) {
      expect(fields).toMatchObject({
        requestId: "r",
        jobId: job.id,
        agentRunId: run.id,
        githubRunId: 777001,
      })
    }
    expect((await startEndpoint(call("/start", auth, {}), "not-a-uuid", deps, "r")).status).toBe(
      404,
    )
  })

  it("hands a push token only to the push job of the running builder of this Actions run", async () => {
    await h.label(52)
    const job = await h.job(52)
    await h.drain()
    await h.run(job.id, "intake", ok(fx.intakeAccept))
    await h.drain()
    await h.run(job.id, "spec_writer", ok(fx.spec))
    await h.drain()
    const builder = await h.pending(job.id, "builder")
    const deps = runnerDeps()
    // One Actions run, two jobs: the agent's job names no environment, the push job does.
    const auth = await bearer("777201")
    const pushAuth = await bearer("777201", { environment: PUSH_ENVIRONMENT })
    const code = async (res: Response) =>
      ((await res.json()) as { error: { code: string } }).error.code
    const ask = (token: string | null, id = builder.id) =>
      pushTokenEndpoint(call("/push-token", token, {}), id, deps, "r")

    expect((await ask(null)).status).toBe(401)
    // Not started by this Actions run yet: nothing to grant.
    expect(await code(await ask(pushAuth))).toBe("run_bound_elsewhere")
    await startEndpoint(call("/start", auth, {}), builder.id, deps, "r")
    // Another Actions run cannot borrow it.
    expect(await code(await ask(await bearer("777202", { environment: PUSH_ENVIRONMENT })))).toBe(
      "run_bound_elsewhere",
    )
    // The job where the agent ran holds this run's identity, but never a push token.
    const fromAgentJob = await ask(auth)
    expect(fromAgentJob.status).toBe(403)
    expect(await code(fromAgentJob)).toBe("not_push_job")
    expect(await code(await ask(await bearer("777201", { environment: "production" })))).toBe(
      "not_push_job",
    )
    expect(minted.count).toBe(0)
    const granted = await ask(pushAuth)
    expect(granted.status).toBe(200)
    expect(await granted.json()).toEqual({
      token: "ghs_push_only",
      expiresAt: "2026-12-20T05:00:00Z",
      repository: `${h.gh.owner}/${h.gh.repo}`,
      branch: job.branch,
    })
    expect(minted.count).toBe(1)

    // Any other role is refused, even when its run is bound to the caller.
    const intake = (await agentRunsRepo.listByJob(h.t.db, job.id)).find((r) => r.role === "intake")
    if (!intake?.githubRunId) throw new Error("no intake run")
    const intakeAuth = await bearer(String(intake.githubRunId), { environment: PUSH_ENVIRONMENT })
    expect(await code(await ask(intakeAuth, intake.id))).toBe("not_a_builder")

    // Only the push job reports a build: the agent's job cannot claim one it never pushed.
    const report = {
      status: "succeeded",
      artifact: fx.buildReady,
      costUsd: 0,
      durationMs: 1,
      headSha: "a".repeat(40),
    }
    const claimed = await completeEndpoint(call("/complete", auth, report), builder.id, deps, "r")
    expect(claimed.status).toBe(403)
    expect(await code(claimed)).toBe("not_push_job")
    const reported = await completeEndpoint(
      call("/complete", pushAuth, report),
      builder.id,
      deps,
      "r",
    )
    expect(reported.status).toBe(200)

    // A finished builder run gets nothing more.
    expect(await code(await ask(pushAuth))).toBe("run_finished")
    expect(await code(await ask(pushAuth, "00000000-0000-4000-8000-000000000000"))).toBe(
      "run_not_found",
    )
    expect((await ask(pushAuth, "nope")).status).toBe(404)
    expect(minted.count).toBe(1)
  })
})

describe("POST /api/internal/sweep", () => {
  const sweepDeps = () => ({
    secret: "s".repeat(40),
    executor: async () => ({
      ctx: await h.ctx(),
      gh: await h.app.forInstallation(h.gh.installationId),
      workflow: "factory.yml",
    }),
    log: quiet,
  })

  it("compares the secret in constant time and refuses a wrong one", async () => {
    expect(secretMatches("abc", "abc")).toBe(true)
    expect(secretMatches("abc", "abd")).toBe(false)
    expect(secretMatches("abc", "abcd")).toBe(false)
    expect(secretMatches("abc", null)).toBe(false)
    const res = await sweepEndpoint(new Request("https://x", { method: "POST" }), sweepDeps(), "r")
    expect(res.status).toBe(401)
  })

  it("fails runs that timed out or never started, and runs the outbox", async () => {
    await h.label(60)
    const job = await h.job(60)
    await h.drain()
    const run = await h.pending(job.id, "intake")
    await h.t.pg.query(
      "update public.agent_runs set created_at = now() - interval '1 hour' where id = $1",
      [run.id],
    )
    await h.t.pg.query(
      `insert into public.rate_limits (key, window_start, hits) values
         ('search:old', now() - interval '2 days', 3), ('search:new', now(), 1)`,
    )
    const res = await sweepEndpoint(
      new Request("https://x", {
        method: "POST",
        headers: { [SWEEP_SECRET_HEADER]: "s".repeat(40) },
      }),
      sweepDeps(),
      "r",
    )
    expect(res.status).toBe(200)
    const report = (await res.json()) as {
      neverStarted: number
      outbox: { done: number }
      rateLimitsPruned: number
    }
    expect(report.rateLimitsPruned).toBe(1)
    const { rows } = await h.t.pg.query<{ key: string }>("select key from public.rate_limits")
    expect(rows.map((r) => r.key)).toEqual(["search:new"])
    expect(report.neverStarted).toBeGreaterThanOrEqual(1)
    expect(report.outbox.done).toBeGreaterThanOrEqual(1)
    expect((await agentRunsRepo.findById(h.t.db, run.id))?.status).toBe("failed")
    expect((await h.pending(job.id, "intake")).attempt).toBe(2)
  })
})

describe("GET /api/health", () => {
  it("reports the database, the setup and the live commit", async () => {
    const report = await checkHealth({
      db: h.t.db,
      acting: true,
      configured: true,
      factoryRepo: { owner: h.gh.owner, name: h.gh.repo },
      version: "abc1234",
    })
    expect(report).toMatchObject({
      status: "ok",
      acting: true,
      configured: true,
      installed: true,
      paused: false,
      version: "abc1234",
    })
    expect(report.database.ok).toBe(true)
  })

  it("is degraded without a database, and when the database errors", async () => {
    expect(
      (
        await checkHealth({
          db: null,
          acting: false,
          configured: false,
          factoryRepo: null,
          version: null,
        })
      ).status,
    ).toBe("degraded")
    const broken = {
      select: () => {
        throw new Error("down")
      },
    } as unknown as typeof h.t.db
    const report = await checkHealth({
      db: broken,
      acting: true,
      configured: true,
      factoryRepo: null,
      version: null,
    })
    expect(report).toMatchObject({ status: "degraded", database: { ok: false, latencyMs: null } })
  })
})
