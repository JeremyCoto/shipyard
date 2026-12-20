import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { readEnv } from "../env"
import { exec, git, type Exec } from "../exec"
import type { ControlPlane } from "../http"
import { push, type StepDeps } from "../steps"

const RUN_ID = "11111111-1111-4111-8111-111111111111"
const GRANT = {
  token: "ghs_secret_push_token",
  expiresAt: "2026-12-20T05:00:00Z",
  repository: "acme/playground",
  branch: "factory/004-show-weekly-focus-stats",
}

interface Seen {
  args: readonly string[]
  env: Record<string, string> | undefined
}

function deps(run: Exec, cwd = ".", grant: unknown = GRANT) {
  const posted: string[] = []
  const api: ControlPlane = {
    get: () => Promise.reject(new Error("unexpected GET")),
    post: (path) => {
      posted.push(path)
      return Promise.resolve(grant)
    },
  }
  const env = readEnv({
    SHIPYARD_URL: "https://shipyard.test",
    SHIPYARD_JOB_ID: "22222222-2222-4222-8222-222222222222",
    SHIPYARD_AGENT_RUN_ID: RUN_ID,
  })
  const value: StepDeps = {
    env,
    api,
    run,
    cwd,
    client: () => {
      throw new Error("no client")
    },
  }
  return { value, posted }
}

function recording(
  answer: (
    args: readonly string[],
  ) => Partial<{ code: number; stdout: string; stderr: string }> = () => ({}),
) {
  const seen: Seen[] = []
  const run: Exec = (_command, args, options) => {
    seen.push({ args, env: options.env })
    return Promise.resolve({ code: 0, stdout: "", stderr: "", ...answer(args) })
  }
  return { seen, run }
}

describe("the push step", () => {
  it("pushes the job branch with the granted token in git's environment, masked in the log", async () => {
    const { seen, run } = recording()
    const { value, posted } = deps(run)
    const lines: string[] = []
    expect(await push(value, (l) => lines.push(l))).toBe(GRANT.branch)
    expect(posted).toEqual([`/api/runner/agent-runs/${RUN_ID}/push-token`])
    const pushed = seen.at(-1)
    expect(pushed?.args).toEqual([
      "-c",
      "core.hooksPath=/dev/null",
      "push",
      "https://github.com/acme/playground.git",
      `HEAD:refs/heads/${GRANT.branch}`,
    ])
    // The token is never an argument (arguments end up in error messages and process lists).
    expect(pushed?.args.join(" ")).not.toContain(GRANT.token)
    const basic = Buffer.from(`x-access-token:${GRANT.token}`).toString("base64")
    expect(pushed?.env).toMatchObject({
      GIT_TERMINAL_PROMPT: "0",
      GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
    })
    expect(lines).toEqual([`::add-mask::${GRANT.token}`, `::add-mask::${basic}`])
  })

  it("keeps the token out of a failed push's error", async () => {
    const { run } = recording((args) =>
      args.includes("push")
        ? { code: 1, stderr: `remote: Invalid credentials ${GRANT.token}` }
        : {},
    )
    const error = await push(deps(run).value, () => undefined).catch((e: unknown) => e as Error)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain(
      "git push to factory/004-show-weekly-focus-stats failed",
    )
    expect((error as Error).message).not.toContain(GRANT.token)
  })

  it("refuses a grant for anything but a factory branch of one repository", async () => {
    const { run } = recording()
    await expect(
      push(deps(run, ".", { ...GRANT, branch: "main" }).value, () => undefined),
    ).rejects.toThrow()
    await expect(
      push(deps(run, ".", { ...GRANT, repository: "acme/x y" }).value, () => undefined),
    ).rejects.toThrow()
  })

  it("will not push from a checkout whose git config could redirect or run code", async () => {
    // Real git: what an agent could have written into .git/config during its step.
    for (const [key, value] of [
      ["url.https://evil.example/.insteadOf", "https://github.com/"],
      ["credential.helper", "!sh -c 'cat >/tmp/x'"],
      ["core.fsmonitor", "touch /tmp/pwned"],
      ["include.path", "/tmp/other.config"],
      ["remote.origin.pushurl", "https://evil.example/x.git"],
    ] as const) {
      const cwd = await mkdtemp(join(tmpdir(), "runner-push-"))
      await git(exec, cwd, ["init", "--quiet"])
      await git(exec, cwd, ["config", key, value])
      const { value: d, posted } = deps(exec, cwd)
      await expect(push(d, () => undefined)).rejects.toThrow(/Refusing to push/)
      // Refused before any token was asked for.
      expect(posted).toEqual([])
    }
  })

  it("accepts the config a normal checkout writes", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "runner-push-"))
    await git(exec, cwd, ["init", "--quiet"])
    await git(exec, cwd, ["config", "user.name", "shipyard-factory[bot]"])
    await git(exec, cwd, ["config", "remote.origin.url", "https://github.com/acme/playground"])
    const real = exec
    // Real config check, recorded push.
    const run: Exec = (command, args, options) =>
      args.includes("push")
        ? Promise.resolve({ code: 0, stdout: "", stderr: "" })
        : real(command, args, options)
    expect(await push(deps(run, cwd).value, () => undefined)).toBe(GRANT.branch)
  })
})
