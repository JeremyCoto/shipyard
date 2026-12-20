import type { RunContext } from "../context"
import type { RunnerEnv } from "../env"
import type { Exec, ExecResult } from "../exec"

const JOB_ID = "11111111-1111-4111-8111-111111111111"
export const RUN_ID = "22222222-2222-4222-8222-222222222222"

export function makeEnv(overrides: Partial<RunnerEnv> = {}): RunnerEnv {
  return {
    SHIPYARD_URL: "https://shipyard.test",
    SHIPYARD_JOB_ID: JOB_ID,
    SHIPYARD_AGENT_RUN_ID: RUN_ID,
    SHIPYARD_OIDC_AUDIENCE: "shipyard",
    SHIPYARD_MODEL_CLIENT: "fake",
    SHIPYARD_BASE_DIR: ".shipyard/base",
    SHIPYARD_WORK_DIR: ".shipyard",
    ACTIONS_ID_TOKEN_REQUEST_URL: "https://actions.test/token?x=1",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "request-token",
    ...overrides,
  }
}

export function makeContext(
  overrides: {
    role?: string
    kind?: string
    title?: string
    body?: string
    comments?: RunContext["issue"]["comments"]
    artifacts?: RunContext["artifacts"]
    round?: number
    model?: string | null
    scenario?: RunContext["simulation"]["scenario"]
    risk?: string
    surfaces?: string[]
  } = {},
): RunContext {
  const title = overrides.title ?? "Show weekly focus stats"
  return {
    run: {
      id: RUN_ID,
      role: overrides.role ?? "intake",
      round: overrides.round ?? 1,
      model: overrides.model === undefined ? "claude-opus-5-5" : overrides.model,
      mode: "normal",
      artifactKind: overrides.kind ?? "intake",
    },
    job: {
      id: JOB_ID,
      slug: "004-show-weekly-focus-stats",
      issueNumber: 4,
      issueTitle: title,
      issueUrl: "https://github.com/acme/playground/issues/4",
      issueAuthor: "ana",
      branch: "factory/004-show-weekly-focus-stats",
      baseBranch: "main",
      round: overrides.round ?? 1,
      maxRounds: 3,
      risk: overrides.risk ?? "low",
      surfaces: overrides.surfaces ?? ["ui"],
      prNumber: null,
      headSha: null,
    },
    issue: {
      title,
      body:
        overrides.body ??
        "Add a panel that shows focus minutes for each of the last seven days, so I can see my week.",
      author: "ana",
      comments: overrides.comments ?? [],
    },
    artifacts: overrides.artifacts ?? [],
    config: {
      protectedPaths: ["factory/**", ".factory/**", ".github/workflows/**"],
      timeoutMinutes: 10,
    },
    simulation: { scenario: overrides.scenario ?? null },
  }
}

export interface Call {
  command: string
  args: readonly string[]
  cwd: string
}

/** An Exec that records every call and answers from a script of results. */
export function scriptedExec(answer: (call: Call) => Partial<ExecResult> = () => ({})) {
  const calls: Call[] = []
  const run: Exec = (command, args, options) => {
    const call = { command, args, cwd: options.cwd }
    calls.push(call)
    return Promise.resolve({ code: 0, stdout: "", stderr: "", ...answer(call) })
  }
  return { calls, run }
}
