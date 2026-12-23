import "server-only"
import { repositoriesRepo, type Database } from "@shipyard/db"
import { accountIdOf, createGitHubApp, readIssueThread, type GitHubApp } from "@shipyard/github"
import { after } from "next/server"
import { getDb } from "../db"
import { canAct, factoryEnv, type FactoryEnv } from "../env"
import { loadFactoryConfig } from "../factory/config-loader"
import type { FactoryContext } from "../factory/context"
import type { ExecutorDeps } from "../factory/executor"
import { processOutbox } from "../factory/processor"
import { handleWebhook } from "../factory/webhooks"
import { logger } from "../logger"
import type { OperatorLookup } from "../auth/operator"
import { createRunnerTokenVerifier, githubKeys } from "../oidc/runner-token"
import type { OperatorDeps } from "../operator/service"
import type { TryDeps } from "../try/service"
import type { RunnerEndpointDeps } from "./runner-endpoints"
import type { WebhookEndpointDeps } from "./webhook-endpoint"

export class ControlPlaneUnavailable extends Error {
  constructor(
    readonly code: "not_acting" | "not_configured" | "not_installed",
    message: string,
  ) {
    super(message)
    this.name = "ControlPlaneUnavailable"
  }
}

interface Runtime {
  env: FactoryEnv
  db: Database
  app: GitHubApp
  verifyRunner: RunnerEndpointDeps["verify"]
}

let cached: Runtime | undefined

/**
 * The control plane's dependencies, built once per server instance. Only production acts (or a
 * local run with SHIPYARD_ACT=1): preview deployments never process jobs (ADR-013).
 */
function runtime(): Runtime {
  if (!canAct())
    throw new ControlPlaneUnavailable("not_acting", "This deployment does not process jobs")
  if (cached) return cached
  const parsed = factoryEnv()
  if (!parsed.ok) {
    logger.error({ missing: parsed.missing }, "control plane is not configured")
    throw new ControlPlaneUnavailable("not_configured", "The control plane is not configured")
  }
  const env = parsed.value
  const log = logger.child({ component: "github" })
  cached = {
    env,
    db: getDb(),
    app: createGitHubApp({
      appId: env.appId,
      privateKey: env.privateKey,
      baseUrl: env.apiUrl,
      log: {
        debug: (m, meta) => {
          log.debug(meta ?? {}, m)
        },
        info: (m, meta) => {
          log.info(meta ?? {}, m)
        },
        warn: (m, meta) => {
          log.warn(meta ?? {}, m)
        },
        error: (m, meta) => {
          log.error(meta ?? {}, m)
        },
      },
    }),
    verifyRunner: createRunnerTokenVerifier({
      issuer: env.oidc.issuer,
      audience: env.oidc.audience,
      keys: githubKeys(env.oidc.jwksUrl),
      owner: env.owner,
      repo: env.repo,
      workflow: env.workflow,
    }),
  }
  return cached
}

async function factoryContext(rt: Runtime): Promise<FactoryContext & { installationId: number }> {
  const repository = await repositoriesRepo.findInstalled(rt.db, rt.env.owner, rt.env.repo)
  if (!repository)
    throw new ControlPlaneUnavailable(
      "not_installed",
      "The GitHub App is not installed on the factory repository yet",
    )
  const gh = await rt.app.forInstallation(repository.installationId)
  const config = await loadFactoryConfig(
    gh,
    { owner: repository.owner, repo: repository.name },
    repository.defaultBranch,
  )
  return {
    db: rt.db,
    config,
    repository,
    siteUrl: rt.env.siteUrl,
    installationId: repository.installationId,
  }
}

async function executorDeps(rt: Runtime): Promise<ExecutorDeps> {
  const ctx = await factoryContext(rt)
  return { ctx, gh: await rt.app.forInstallation(ctx.installationId), workflow: rt.env.workflow }
}

/** Runs every due outbox row; errors are logged, never thrown into a response. */
async function drainOutbox(rt: Runtime): Promise<void> {
  try {
    await processOutbox(await executorDeps(rt), logger.child({ component: "outbox" }))
  } catch (error) {
    logger.error(
      { err: error instanceof Error ? error.message : String(error) },
      "outbox drain failed",
    )
  }
}

/** Enough of the issue for an agent to judge it, without letting a long thread flood its context. */
const THREAD_LIMITS = { maxComments: 20, maxChars: 8000 }

const schedule = (task: () => Promise<void>) => {
  after(task)
}

export function webhookDeps(): WebhookEndpointDeps {
  const rt = runtime()
  return {
    db: rt.db,
    secret: rt.env.webhookSecret,
    handle: (event, payload, deliveryId) =>
      handleWebhook(
        {
          db: rt.db,
          app: rt.app,
          siteUrl: rt.env.siteUrl,
          factoryRepo: { owner: rt.env.owner, name: rt.env.repo },
          appSlug: rt.env.appSlug,
          log: logger.child({ component: "webhooks" }),
        },
        event,
        payload,
        deliveryId,
      ),
    afterResponse: schedule,
    drainOutbox: () => drainOutbox(rt),
    log: logger.child({ component: "webhooks" }),
  }
}

export function runnerDeps(): RunnerEndpointDeps {
  const rt = runtime()
  return {
    db: rt.db,
    verify: rt.verifyRunner,
    context: () => factoryContext(rt),
    issueThread: async (ctx, issue) =>
      readIssueThread(
        await rt.app.forInstallation(ctx.repository.installationId),
        { owner: ctx.repository.owner, repo: ctx.repository.name },
        issue,
        THREAD_LIMITS,
      ),
    pushToken: (ctx) =>
      rt.app.pushToken(ctx.repository.installationId, ctx.repository.githubRepoId),
    afterResponse: schedule,
    drainOutbox: () => drainOutbox(rt),
    log: logger.child({ component: "runner" }),
  }
}

export function sweepDeps(): { secret: string; executor: () => Promise<ExecutorDeps> } {
  const rt = runtime()
  return { secret: rt.env.sweepSecret, executor: () => executorDeps(rt) }
}

/** What /try needs to open a curated issue in the factory's repository. */
export async function tryDeps(): Promise<TryDeps> {
  const rt = runtime()
  const ctx = await factoryContext(rt)
  return {
    db: rt.db,
    gh: await rt.app.forInstallation(ctx.installationId),
    repo: { owner: ctx.repository.owner, repo: ctx.repository.name },
    queueLabel: ctx.config.labels.queue,
    log: logger.child({ component: "try" }),
  }
}

export function operatorDeps(): OperatorDeps {
  const rt = runtime()
  return {
    db: rt.db,
    context: () => factoryContext(rt),
    drainOutbox: () => {
      schedule(() => drainOutbox(rt))
    },
  }
}

/** Resolves a login with the App's installation token; used to recognise the operator. */
export function operatorLookup(): OperatorLookup {
  const rt = runtime()
  return async (login) => {
    const repository = await repositoriesRepo.findInstalled(rt.db, rt.env.owner, rt.env.repo)
    if (!repository) return null
    return accountIdOf(await rt.app.forInstallation(repository.installationId), login)
  }
}
