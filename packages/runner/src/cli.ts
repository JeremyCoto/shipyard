import { claudeClient } from "./clients/claude"
import { fakeClient } from "./clients/fake"
import type { ModelClient } from "./clients/types"
import { readEnv, type RunnerEnv } from "./env"
import { exec, type Exec } from "./exec"
import { controlPlane, requestOidcToken, type Fetch } from "./http"
import {
  agent,
  bundle,
  checks,
  complete,
  context,
  judge,
  push,
  start,
  type StepDeps,
} from "./steps"

export const COMMANDS = [
  "start",
  "context",
  "agent",
  "bundle",
  "push",
  "checks",
  "verdict",
  "complete",
  "fail",
] as const
type Command = (typeof COMMANDS)[number]

/** Upper bound on one model run's spend, on top of the factory's own caps (ADR-012). */
const MAX_RUN_BUDGET_USD = 1

export function chooseClient(env: RunnerEnv, run: Exec): ModelClient {
  return env.SHIPYARD_MODEL_CLIENT === "claude"
    ? claudeClient(run, MAX_RUN_BUDGET_USD)
    : fakeClient(run)
}

export interface CliIo {
  env: Record<string, string | undefined>
  fetch: Fetch
  run: Exec
  cwd: string
  log: (line: string) => void
}

const USAGE = `usage: runner.mjs <${COMMANDS.join("|")}> [message]`

/** Runs one command; returns the process exit code. */
export async function main(argv: readonly string[], io: CliIo): Promise<number> {
  const [command, ...rest] = argv
  if (!COMMANDS.includes(command as Command)) {
    io.log(USAGE)
    return 2
  }
  const env = readEnv(io.env)
  // Only steps that talk to the control plane ask for a token. `checks` runs the branch's code in a
  // job that cannot mint one at all.
  const needsApi =
    command !== "agent" && command !== "bundle" && command !== "checks" && command !== "verdict"
  const token = needsApi ? await requestOidcToken(env, io.fetch) : ""
  const deps: StepDeps = {
    env,
    api: controlPlane(env, token, io.fetch),
    run: io.run,
    cwd: io.cwd,
    client: () => chooseClient(env, io.run),
    fetch: io.fetch,
  }
  switch (command as Command) {
    case "start":
      await start(deps)
      break
    case "context": {
      const ctx = await context(deps)
      io.log(`Context for ${ctx.run.role}, issue #${ctx.job.issueNumber}, round ${ctx.run.round}`)
      break
    }
    case "agent":
      io.log(`Model client: ${env.SHIPYARD_MODEL_CLIENT}`)
      await agent(deps)
      break
    case "bundle":
      io.log(`Bundled ${await bundle(deps)}`)
      break
    case "push":
      io.log(`Pushed ${await push(deps, io.log)}`)
      break
    case "checks":
      await checks(deps)
      break
    case "verdict":
      await judge(deps)
      break
    case "complete":
      io.log(JSON.stringify(await complete(deps)))
      break
    case "fail":
      io.log(JSON.stringify(await complete(deps, rest.join(" ") || "A workflow step failed")))
      break
  }
  return 0
}

export const defaultIo = (): CliIo => ({
  env: process.env,
  fetch: globalThis.fetch,
  run: exec,
  cwd: process.cwd(),
  log: (line) => {
    process.stdout.write(`${line}\n`)
  },
})
