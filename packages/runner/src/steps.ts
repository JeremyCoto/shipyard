import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parseArtifact, type ArtifactKind } from "@shipyard/core"
import type { ModelClient, Usage } from "./clients/types"
import { artifactFileName, issueMarkdown, runContextSchema, type RunContext } from "./context"
import type { RunnerEnv } from "./env"
import { git, type Exec } from "./exec"
import { checksResultSchema, runChecks, verdict } from "./gate"
import type { ControlPlane } from "./http"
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
    const headSha =
      ctx.run.role === "builder" || ctx.run.role === "gate"
        ? await git(deps.run, deps.cwd, ["rev-parse", "HEAD"])
        : undefined
    report = parsed.ok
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
