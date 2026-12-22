import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { parseArtifact, type ArtifactKind } from "@shipyard/core"
import { z } from "zod"
import type { ModelClient, Usage } from "./clients/types"
import { artifactFileName, issueMarkdown, runContextSchema, type RunContext } from "./context"
import type { RunnerEnv } from "./env"
import { git, type Exec } from "./exec"
import { checksResultSchema, runChecks, verdict } from "./gate"
import type { ControlPlane, Fetch } from "./http"
import { userPrompt } from "./prompt"

/** What a finished step leaves for `complete`, in `<work>/out/result.json`. */
interface StepResult {
  status: "succeeded" | "failed"
  costUsd: number
  usage: Usage
  durationMs: number
  error?: string
}

export interface StepDeps {
  env: RunnerEnv
  api: ControlPlane
  run: Exec
  /** The job's checkout. */
  cwd: string
  client: () => ModelClient
  fetch: Fetch
}

const jobDir = (env: RunnerEnv) => join(env.SHIPYARD_WORK_DIR, "job")
const outDir = (env: RunnerEnv) => join(env.SHIPYARD_WORK_DIR, "out")
const MINUTE_MS = 60_000
const CHECKS_FILE = "checks.json"

async function writeOut(env: RunnerEnv, artifact: string | null, result: StepResult) {
  await mkdir(outDir(env), { recursive: true })
  if (artifact !== null) await writeFile(join(outDir(env), "artifact.md"), artifact)
  await writeFile(join(outDir(env), "result.json"), JSON.stringify(result, null, 2))
}

async function loadContext(env: RunnerEnv): Promise<RunContext> {
  const raw: unknown = JSON.parse(await readFile(join(jobDir(env), "context.json"), "utf8"))
  return runContextSchema.parse(raw)
}

/** Binds this agent run to this Actions run; nothing else can act for it afterwards. */
export async function start(deps: StepDeps): Promise<void> {
  await deps.api.post(`/api/runner/agent-runs/${deps.env.SHIPYARD_AGENT_RUN_ID}/start`, {})
}

/** Fetches the run's context and lays it out as files the agent can read. */
export async function context(deps: StepDeps): Promise<RunContext> {
  const { env } = deps
  const query = new URLSearchParams({ agent_run_id: env.SHIPYARD_AGENT_RUN_ID })
  const ctx = runContextSchema.parse(
    await deps.api.get(`/api/runner/jobs/${env.SHIPYARD_JOB_ID}/context?${query.toString()}`),
  )
  const dir = jobDir(env)
  await mkdir(join(dir, "artifacts"), { recursive: true })
  await writeFile(join(dir, "context.json"), JSON.stringify(ctx, null, 2))
  await writeFile(join(dir, "issue.md"), issueMarkdown(ctx))
  for (const artifact of ctx.artifacts) {
    await writeFile(join(dir, "artifacts", artifactFileName(artifact)), artifact.markdown)
  }
  return ctx
}

const pushGrantSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.string(),
  repository: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  branch: z.string().regex(/^factory\/[\w./-]+$/),
})

const pushedSchema = z.object({ branch: z.string(), headSha: z.string().regex(/^[0-9a-f]{40}$/) })

const BUNDLE_FILE = "branch.bundle"
const PUSHED_FILE = "pushed.json"
const GITHUB_API = "https://api.github.com"

/**
 * Packs the job branch for the push job (ADR-015). Runs after the agent, in the agent's job, which
 * holds no write credential: the bundle is only data, and the push job decides what to push.
 */
export async function bundle(deps: StepDeps): Promise<string> {
  const { env } = deps
  const branch = (await loadContext(env)).job.branch
  if (!branch?.startsWith("factory/")) throw new Error(`Not a factory branch: ${String(branch)}`)
  await mkdir(outDir(env), { recursive: true })
  await git(deps.run, deps.cwd, [
    "bundle",
    "create",
    join(outDir(env), BUNDLE_FILE),
    `refs/heads/${branch}`,
  ])
  return branch
}

/** Revokes the token now rather than letting it live out its hour; never throws. */
async function revoke(
  deps: StepDeps,
  grant: z.infer<typeof pushGrantSchema>,
  log: (line: string) => void,
) {
  try {
    const res = await deps.fetch(`${GITHUB_API}/installation/token`, {
      method: "DELETE",
      headers: {
        authorization: `Bearer ${grant.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    })
    if (res.status === 204) log("Push token revoked")
    else
      log(
        `::warning::GitHub refused to revoke the push token (HTTP ${String(res.status)}); it expires at ${grant.expiresAt}`,
      )
  } catch {
    log(
      `::warning::Could not reach GitHub to revoke the push token; it expires at ${grant.expiresAt}`,
    )
  }
}

/**
 * Pushes the builder's commits (ADR-015), in a job of its own that never runs the agent's code. The
 * token comes from the control plane, can write only this repository's contents and is revoked
 * as soon as the push ends, failed or not. Only the job's own branch leaves the bundle: a fresh
 * repository of ours takes that one ref and pushes it to the branch the control plane named.
 */
export async function push(deps: StepDeps, log: (line: string) => void): Promise<string> {
  const { env } = deps
  const grant = pushGrantSchema.parse(
    await deps.api.post(`/api/runner/agent-runs/${env.SHIPYARD_AGENT_RUN_ID}/push-token`, {}),
  )
  const basic = Buffer.from(`x-access-token:${grant.token}`).toString("base64")
  // Actions replaces masked values with *** in every later log line.
  log(`::add-mask::${grant.token}`)
  log(`::add-mask::${basic}`)
  const ref = `refs/heads/${grant.branch}`
  // git runs inside the fresh repository, so every path here is absolute against the job's dir.
  const repo = resolve(deps.cwd, env.SHIPYARD_WORK_DIR, "push")
  const out = resolve(deps.cwd, outDir(env))
  const isolated = { GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" }
  const gitIn = (args: string[], extra: Record<string, string> = {}) =>
    deps.run("git", ["-c", "core.hooksPath=/dev/null", ...args], {
      cwd: repo,
      env: { ...isolated, ...extra },
    })
  const must = async (args: string[], what: string) => {
    const result = await gitIn(args)
    if (result.code !== 0) throw new Error(`${what} failed: ${result.stderr.trim()}`)
    return result.stdout.trim()
  }
  try {
    await mkdir(repo, { recursive: true })
    await must(["init", "--quiet"], "git init")
    const bundlePath = join(out, BUNDLE_FILE)
    const heads = (await must(["bundle", "list-heads", bundlePath], "Reading the bundle"))
      .split("\n")
      .map((line) => line.trim().split(" ")[1])
      .filter((name) => name !== undefined)
    if (heads.length !== 1 || heads[0] !== ref)
      throw new Error(
        `Refusing to push: the bundle must hold exactly ${ref}, it holds ${heads.join(", ") || "nothing"}`,
      )
    await must(["fetch", "--quiet", "--no-tags", bundlePath, `${ref}:${ref}`], "Reading the build")
    const headSha = await must(["rev-parse", ref], "git rev-parse")
    const result = await gitIn(
      ["push", `https://github.com/${grant.repository}.git`, `${ref}:${ref}`],
      {
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
      },
    )
    if (result.code !== 0) {
      const reason = (result.stderr.trim() || result.stdout.trim()).split(grant.token).join("***")
      throw new Error(`git push to ${grant.branch} failed: ${reason}`)
    }
    await writeFile(join(out, PUSHED_FILE), JSON.stringify({ branch: grant.branch, headSha }))
    return grant.branch
  } finally {
    await revoke(deps, grant, log)
  }
}

/** Runs the role's agent through the chosen model client. */
export async function agent(deps: StepDeps): Promise<void> {
  const { env } = deps
  const ctx = await loadContext(env)
  // Prompts come from the base branch's checkout: a job branch cannot rewrite its own instructions.
  const promptFile = join(
    env.SHIPYARD_BASE_DIR,
    ".factory",
    "agents",
    `${ctx.run.role.replaceAll("_", "-")}.md`,
  )
  const result = await deps.client().run({
    context: ctx,
    systemPrompt: await readFile(promptFile, "utf8"),
    userPrompt: userPrompt(ctx, jobDir(env)),
    cwd: deps.cwd,
    timeoutMs: ctx.config.timeoutMinutes * MINUTE_MS,
  })
  await writeOut(env, result.artifact, {
    status: "succeeded",
    costUsd: result.costUsd,
    usage: result.usage,
    durationMs: result.durationMs,
  })
}

/** Runs the base branch's checks.sh on the job's tree and records the raw result. */
export async function checks(deps: StepDeps): Promise<void> {
  const { env } = deps
  const ctx = await loadContext(env)
  const result = await runChecks({
    cwd: deps.cwd,
    baseDir: env.SHIPYARD_BASE_DIR,
    run: deps.run,
    timeoutMs: ctx.config.timeoutMinutes * MINUTE_MS,
  })
  await mkdir(outDir(env), { recursive: true })
  await writeFile(join(outDir(env), CHECKS_FILE), JSON.stringify(result))
}

/** Turns the checks job's result into the gate's artifact. A failing gate is a result, not an error. */
export async function judge(deps: StepDeps): Promise<void> {
  const { env } = deps
  const ctx = await loadContext(env)
  const raw = await readFile(join(outDir(env), CHECKS_FILE), "utf8").catch(() => null)
  if (raw === null) throw new Error("The checks job left no result")
  const parsed = checksResultSchema.safeParse(JSON.parse(raw))
  if (!parsed.success) throw new Error("The checks job left a malformed result")
  const outcome = await verdict(ctx, parsed.data, { cwd: deps.cwd, run: deps.run })
  await writeOut(env, outcome.artifact, {
    status: "succeeded",
    costUsd: 0,
    usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    durationMs: parsed.data.durationMs,
  })
}

/**
 * The commit a build or gate run reports: what the push job pushed, or what the gate checked.
 * Null when a build was never pushed, which can only be reported as a failure.
 */
async function headOf(deps: StepDeps, role: string): Promise<string | undefined | null> {
  if (role === "gate") return git(deps.run, deps.cwd, ["rev-parse", "HEAD"])
  if (role !== "builder") return undefined
  const raw = await readFile(join(outDir(deps.env), PUSHED_FILE), "utf8").catch(() => null)
  return raw === null ? null : pushedSchema.parse(JSON.parse(raw)).headSha
}

async function readOut(
  env: RunnerEnv,
): Promise<{ result: StepResult | null; artifact: string | null }> {
  const read = (name: string) => readFile(join(outDir(env), name), "utf8").catch(() => null)
  const [rawResult, artifact] = await Promise.all([read("result.json"), read("artifact.md")])
  return { result: rawResult === null ? null : (JSON.parse(rawResult) as StepResult), artifact }
}

/**
 * Reports the run. An artifact that breaks its contract is reported as a failure with the
 * parser's exact complaint, so the control plane never stores one.
 */
export async function complete(deps: StepDeps, failure?: string): Promise<unknown> {
  const { env } = deps
  const ctx = await loadContext(env).catch(() => null)
  const { result, artifact } = await readOut(env)
  let report: Record<string, unknown>
  if (failure !== undefined || result === null || artifact === null || ctx === null) {
    report = {
      status: "failed",
      error: (failure ?? "The run ended before it produced an artifact").slice(0, 4000),
      ...(result
        ? { costUsd: result.costUsd, usage: result.usage, durationMs: result.durationMs }
        : {}),
    }
  } else {
    const parsed = parseArtifact(ctx.run.artifactKind as ArtifactKind, artifact)
    const headSha = await headOf(deps, ctx.run.role)
    report =
      headSha === null
        ? {
            status: "failed",
            error: "The build was never pushed",
            costUsd: result.costUsd,
            usage: result.usage,
            durationMs: result.durationMs,
          }
        : parsed.ok
          ? {
              status: "succeeded",
              artifact,
              costUsd: result.costUsd,
              usage: result.usage,
              durationMs: result.durationMs,
              ...(headSha === undefined ? {} : { headSha }),
            }
          : {
              status: "failed",
              error:
                `The ${ctx.run.artifactKind} artifact broke its contract: ${parsed.error.message}`.slice(
                  0,
                  4000,
                ),
              costUsd: result.costUsd,
              usage: result.usage,
              durationMs: result.durationMs,
            }
  }
  // Lets the control plane record which client answered, so simulated runs never pass as real ones.
  report = { ...report, client: env.SHIPYARD_MODEL_CLIENT }
  return deps.api.post(`/api/runner/agent-runs/${env.SHIPYARD_AGENT_RUN_ID}/complete`, report)
}
