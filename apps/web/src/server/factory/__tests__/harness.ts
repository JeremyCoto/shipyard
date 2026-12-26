import { PUSH_ENVIRONMENT } from "@shipyard/core"
import { createTestDatabase, type TestDatabase } from "@shipyard/db/testing"
import { agentRunsRepo, jobsRepo, repositoriesRepo, settingsRepo, type JobRow } from "@shipyard/db"
import { setupServer } from "msw/node"
import { FakeGitHub, fakeApp } from "@/test/fake-github"
import type { RunnerIdentity } from "../../oidc/runner-token"
import { loadFactoryConfig, clearConfigCache } from "../config-loader"
import type { FactoryContext } from "../context"
import { processOutbox, type ProcessLog } from "../processor"
import { completeRun, startRun, type CompleteReport } from "../runner"
import { handleWebhook, type WebhookDeps, type WebhookLog } from "../webhooks"

const noop = (): undefined => undefined
export const quiet: ProcessLog & WebhookLog = { info: noop, warn: noop, error: noop }

const SITE = "https://shipyard.test"
export const HEAD = "5ab9cce24525bddb2af2ab8bf263808806e6d809"

/** One factory wired to PGlite and a fake GitHub, with helpers that play GitHub and the runner. */
export class Harness {
  readonly gh = new FakeGitHub()
  readonly app = fakeApp()
  readonly server = setupServer()
  private deliveries = 0
  private runIds = 5000
  /** Where the factory's logs go; a test can swap in a recorder. */
  log: ProcessLog & WebhookLog = quiet
  t!: TestDatabase

  async start(): Promise<void> {
    this.t = await createTestDatabase()
    this.server.listen({ onUnhandledFrame: "error" })
    this.server.use(...this.gh.handlers())
    this.gh.permissions.set("maintainer", "admin")
    this.gh.permissions.set("triager", "triage")
    this.gh.permissions.set("reader", "read")
    // Each test brings its own jobs; capacity and spend caps are tested on their own.
    await settingsRepo.update(this.t.db, { concurrency: 20, totalBudgetUsd: null }, "test")
  }

  async stop(): Promise<void> {
    this.server.close()
    await this.t.close()
  }

  get deps(): WebhookDeps {
    return {
      db: this.t.db,
      app: this.app,
      siteUrl: SITE,
      factoryRepo: { owner: this.gh.owner, name: this.gh.repo },
      appSlug: "shipyard-test",
      log: this.log,
    }
  }

  async ctx(): Promise<FactoryContext> {
    const repository = await repositoriesRepo.findByGithubId(this.t.db, this.gh.repoId)
    if (!repository) throw new Error("repository not synced yet")
    const client = await this.app.forInstallation(this.gh.installationId)
    clearConfigCache()
    const config = await loadFactoryConfig(
      client,
      { owner: repository.owner, repo: repository.name },
      "main",
    )
    return { db: this.t.db, config, repository, siteUrl: SITE }
  }

  /** Delivers a webhook the way the route does after signature and idempotency checks. */
  async deliver(event: string, payload: Record<string, unknown>) {
    this.deliveries += 1
    return handleWebhook(
      this.deps,
      event,
      this.envelope(payload),
      `delivery-${String(this.deliveries)}`,
    )
  }

  envelope(payload: Record<string, unknown>) {
    return {
      repository: {
        id: this.gh.repoId,
        name: this.gh.repo,
        owner: { login: this.gh.owner },
        default_branch: "main",
      },
      installation: { id: this.gh.installationId },
      sender: { login: "maintainer", type: "User" },
      ...payload,
    }
  }

  issue(number: number, title = "Add a dark/light theme toggle", author = "octocat") {
    return {
      number,
      title,
      html_url: `https://github.com/${this.gh.owner}/${this.gh.repo}/issues/${String(number)}`,
      state: "open",
      user: { login: author },
    }
  }

  label(number: number, sender = "maintainer") {
    return this.deliver("issues", {
      action: "labeled",
      issue: this.issue(number),
      label: { name: "factory" },
      sender: { login: sender, type: "User" },
    })
  }

  comment(number: number, body: string, login: string) {
    return this.deliver("issue_comment", {
      action: "created",
      issue: this.issue(number),
      comment: { id: 1, body, user: { login } },
      sender: { login, type: "User" },
    })
  }

  /** Runs every due outbox row until none is left (retries scheduled later stay queued). */
  async drain() {
    const executor = {
      ctx: await this.ctx(),
      gh: await this.app.forInstallation(this.gh.installationId),
      workflow: "factory.yml",
    }
    let total = { done: 0, failed: 0, dead: 0 }
    for (;;) {
      const r = await processOutbox(executor, this.log)
      total = {
        done: total.done + r.done,
        failed: total.failed + r.failed,
        dead: total.dead + r.dead,
      }
      if (r.done + r.failed + r.dead === 0) return total
    }
  }

  async job(issue: number): Promise<JobRow> {
    const repository = (await this.ctx()).repository
    const found = await jobsRepo.findLiveByIssue(this.t.db, repository.id, issue)
    if (found) return found
    const { rows } = await this.t.pg.query<{ id: string }>(
      "select id from public.jobs where issue_number = $1 order by created_at desc limit 1",
      [issue],
    )
    const last = rows[0] ? await jobsRepo.findById(this.t.db, rows[0].id) : undefined
    if (!last) throw new Error(`no job for issue ${String(issue)}`)
    return last
  }

  /** The dispatched-but-unfinished run for a role, as the runner would see it. */
  async pending(jobId: string, role: string) {
    const runs = await agentRunsRepo.listByJob(this.t.db, jobId)
    const run = runs.find(
      (r) => r.role === role && (r.status === "queued" || r.status === "running"),
    )
    if (!run)
      throw new Error(
        `no pending ${role} run (have: ${runs.map((r) => `${r.role}:${r.status}`).join(", ")})`,
      )
    return run
  }

  /** Plays the Actions runner: start, then complete with the given report. */
  async run(jobId: string, role: string, report: CompleteReport) {
    const run = await this.pending(jobId, role)
    const identity = this.identity()
    const started = await startRun(await this.ctx(), run.id, identity)
    if (!started.ok) throw new Error(`start refused: ${started.code}`)
    // A builder starts in the agent's job and reports from the push job (ADR-015).
    const reporter = role === "builder" ? { ...identity, environment: PUSH_ENVIRONMENT } : identity
    const done = await completeRun(await this.ctx(), run.id, reporter, report)
    if (!done.ok) throw new Error(`complete refused: ${done.code}`)
    return { run, identity, result: done.value }
  }

  identity(): RunnerIdentity {
    this.runIds += 1
    return {
      repository: `${this.gh.owner}/${this.gh.repo}`,
      runId: this.runIds,
      runAttempt: 1,
      runUrl: `https://github.com/${this.gh.owner}/${this.gh.repo}/actions/runs/${String(this.runIds)}`,
      environment: null,
    }
  }
}

export function ok(artifact: string, extra: Partial<CompleteReport> = {}): CompleteReport {
  return { status: "succeeded", artifact, costUsd: 0.01, durationMs: 1000, ...extra }
}
