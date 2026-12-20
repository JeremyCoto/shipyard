import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { git, type Exec } from "../exec"
import { fakeIntake } from "./fake-intake"
import {
  buildNote,
  fakeBuild,
  fakeDecision,
  fakeReview,
  fakeSpec,
  notePath,
  notePathTest,
  noteTest,
} from "./fake-roles"
import { NO_USAGE, type AgentTask, type ModelClient } from "./types"

/** Commits and pushes the build note: the one real change a simulated build makes. */
async function pushBuildNote(task: AgentTask, run: Exec): Promise<void> {
  const { context, cwd } = task
  const branch = context.job.branch
  if (branch === null) throw new Error("The job has no branch to build on")
  const path = notePath(context)
  await mkdir(dirname(join(cwd, path)), { recursive: true })
  await writeFile(join(cwd, path), buildNote(context))
  const paths = [path]
  if (context.simulation.scenario === "gate-fail") {
    const test = notePathTest(context)
    await mkdir(dirname(join(cwd, test)), { recursive: true })
    await writeFile(join(cwd, test), noteTest(context))
    paths.push(test)
  }
  await git(run, cwd, ["add", "--", ...paths])
  // A retried run finds its note already committed; it only needs to push.
  const staged = await run("git", ["diff", "--cached", "--quiet"], { cwd })
  if (staged.code !== 0) await commitNote(run, cwd, context)
  await git(run, cwd, ["push", "origin", `HEAD:refs/heads/${branch}`])
}

async function commitNote(run: Exec, cwd: string, context: AgentTask["context"]): Promise<void> {
  await git(run, cwd, [
    "commit",
    "-m",
    `docs: record the build note for #${context.job.issueNumber}`,
    "-m",
    `Round ${context.run.round}, written by the simulated model client.`,
  ])
}

/**
 * Answers every agent role without a model, for free (the factory's default until the real client
 * is switched on with SHIPYARD_MODEL_CLIENT=claude).
 */
export function fakeClient(run: Exec): ModelClient {
  return {
    name: "fake",
    async run(task) {
      const started = Date.now()
      const ctx = task.context
      const role = ctx.run.role
      let artifact: string
      if (role === "intake") artifact = fakeIntake(ctx)
      else if (role === "spec_writer") artifact = fakeSpec(ctx)
      else if (role === "builder") {
        await pushBuildNote(task, run)
        artifact = fakeBuild(ctx)
      } else if (role === "approver") artifact = fakeDecision(ctx)
      else if (role.startsWith("reviewer_"))
        artifact = fakeReview(ctx, role.slice("reviewer_".length))
      else throw new Error(`The ${role} role is not an agent role`)
      return { artifact, costUsd: 0, usage: NO_USAGE, durationMs: Date.now() - started }
    },
  }
}
