import { join, resolve } from "node:path"
import type { RunContext } from "./context"
import { git, type Exec } from "./exec"
import { protectedChanges } from "./glob"

const LOG_LINES = 80

export interface GateOutcome {
  passed: boolean
  commit: string
  artifact: string
  durationMs: number
}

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

/**
 * Runs the base branch's checks.sh inside the job's tree (ADR-008): the branch cannot change the
 * script that judges it, and any change under a protected path fails the gate on its own.
 */
export async function runGate(
  ctx: RunContext,
  options: { cwd: string; baseDir: string; run: Exec; timeoutMs: number },
): Promise<GateOutcome> {
  const { cwd, run } = options
  const base = ctx.job.baseBranch
  await git(run, cwd, ["fetch", "--no-tags", "origin", base])
  const commit = await git(run, cwd, ["rev-parse", "HEAD"])
  const changed = (await git(run, cwd, ["diff", "--name-only", `origin/${base}...HEAD`]))
    .split("\n")
    .filter(Boolean)
  const protectedHits = protectedChanges(changed, ctx.config.protectedPaths)
  const started = Date.now()
  const script = resolve(join(options.baseDir, "factory", "checks.sh"))
  // One stream, in order: stderr folded into stdout. The path is an argument, never shell text.
  const result = await run("bash", ["-c", 'bash "$0" 2>&1', script], {
    cwd,
    timeoutMs: options.timeoutMs,
    env: { CI: "true" },
  })
  const durationMs = Date.now() - started
  const passed = result.code === 0 && protectedHits.length === 0
  return {
    passed,
    commit,
    durationMs,
    artifact: checksArtifact({
      passed,
      commit,
      protectedHits,
      exitCode: result.code,
      seconds: Math.round(durationMs / 1000),
      log: result.stdout + result.stderr,
    }),
  }
}
