import { join, resolve } from "node:path"
import { z } from "zod"
import type { RunContext } from "./context"
import { git, type Exec } from "./exec"
import { protectedChanges } from "./glob"

const LOG_LINES = 80
const LOG_MAX_CHARS = 200_000

/** The last lines of a log, made safe to sit inside a Markdown fence. */
export function logTail(log: string, lines = LOG_LINES): string {
  return log
    .replace(/\r\n?/g, "\n")
    .trimEnd()
    .split("\n")
    .slice(-lines)
    .map((line) => line.replaceAll("```", "ˋˋˋ"))
    .join("\n")
}

export function checksArtifact(input: {
  passed: boolean
  commit: string
  protectedHits: readonly string[]
  exitCode: number
  seconds: number
  log: string
}): string {
  const verdict = input.passed ? "PASS" : "FAIL"
  const checks =
    input.exitCode === 0
      ? `checks.sh passed in ${input.seconds}s`
      : `checks.sh failed with exit ${input.exitCode} after ${input.seconds}s`
  const guarded =
    input.protectedHits.length === 0
      ? "Protected paths: none changed"
      : `Protected paths changed: ${input.protectedHits.length}, which fails the gate`
  return `GATE: ${verdict}
COMMIT: ${input.commit}

## Summary
- ${checks}
- ${guarded}
- Commit ${input.commit.slice(0, 7)}

## Protected paths
${input.protectedHits.length === 0 ? "None changed." : input.protectedHits.map((p) => `- \`${p}\``).join("\n")}

## Log
\`\`\`
${logTail(input.log) || "(no output)"}
\`\`\`
`
}

/** What the checks job hands to the verdict: untrusted, since the branch's code produced it. */
export const checksResultSchema = z.object({
  exitCode: z.number().int(),
  durationMs: z.number().int().min(0),
  log: z.string().max(LOG_MAX_CHARS),
})

export type ChecksResult = z.infer<typeof checksResultSchema>

/**
 * Runs the base branch's checks.sh inside the job's tree (ADR-008). This is the only step that
 * runs the branch's code, so it runs in a job with no OIDC token and no write access.
 */
export async function runChecks(options: {
  cwd: string
  baseDir: string
  run: Exec
  timeoutMs: number
}): Promise<ChecksResult> {
  const script = resolve(join(options.baseDir, "factory", "checks.sh"))
  const started = Date.now()
  // One stream, in order: stderr folded into stdout. The path is an argument, never shell text.
  const result = await options.run("bash", ["-c", 'bash "$0" 2>&1', script], {
    cwd: options.cwd,
    timeoutMs: options.timeoutMs,
    env: { CI: "true" },
  })
  return {
    exitCode: result.code,
    durationMs: Date.now() - started,
    log: logTail(result.stdout + result.stderr).slice(-LOG_MAX_CHARS),
  }
}

/**
 * The gate's verdict, from trusted code only: it reads the commit and the changed paths with git
 * (which runs nothing from the branch) and fails any change under a protected path, whatever the
 * checks reported.
 */
export async function verdict(
  ctx: RunContext,
  checks: ChecksResult,
  options: { cwd: string; run: Exec },
): Promise<{ artifact: string; passed: boolean }> {
  const { cwd, run } = options
  const base = ctx.job.baseBranch
  await git(run, cwd, ["fetch", "--no-tags", "origin", base])
  const commit = await git(run, cwd, ["rev-parse", "HEAD"])
  const changed = (await git(run, cwd, ["diff", "--name-only", `origin/${base}...HEAD`]))
    .split("\n")
    .filter(Boolean)
  const protectedHits = protectedChanges(changed, ctx.config.protectedPaths)
  const passed = checks.exitCode === 0 && protectedHits.length === 0
  return {
    passed,
    artifact: checksArtifact({
      passed,
      commit,
      protectedHits,
      exitCode: checks.exitCode,
      seconds: Math.round(checks.durationMs / 1000),
      log: checks.log,
    }),
  }
}
