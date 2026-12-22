import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import * as fx from "@shipyard/core/fixtures"
import { describe, expect, it } from "vitest"
import { exec, git, type Exec } from "../exec"
import type { ControlPlane, Fetch } from "../http"
import { bundle, complete, push, type StepDeps } from "../steps"
import { makeContext, makeEnv } from "./helpers"

const BRANCH = "factory/004-show-weekly-focus-stats"
const TOKEN = "ghs_secret_push_token"
const GRANT = {
  token: TOKEN,
  expiresAt: "2026-12-20T05:00:00Z",
  repository: "acme/playground",
  branch: BRANCH,
}

// Real git throughout. Only the push itself is redirected from github.com to a local bare remote,
// after recording exactly what the runner asked git to do.
async function setup(
  options: { grant?: unknown; pushFails?: boolean; revoke?: number | "down" } = {},
) {
  const root = await mkdtemp(join(tmpdir(), "runner-push-"))
  const remote = join(root, "remote.git")
  const build = join(root, "build")
  const work = join(root, "work")
  await git(exec, root, ["init", "--quiet", "--bare", "--initial-branch=main", remote])
  await git(exec, root, ["init", "--quiet", "--initial-branch=main", build])
  for (const [k, v] of [
    ["user.name", "Test"],
    ["user.email", "test@example.com"],
    ["commit.gpgsign", "false"],
  ] as const) {
    await git(exec, build, ["config", k, v])
  }
  await git(exec, build, ["commit", "--quiet", "--allow-empty", "-m", "init"])
  await git(exec, build, ["checkout", "--quiet", "-b", BRANCH])
  await git(exec, build, ["commit", "--quiet", "--allow-empty", "-m", "build"])
  await mkdir(join(work, "job"), { recursive: true })
  await writeFile(
    join(work, "job", "context.json"),
    JSON.stringify(makeContext({ role: "builder", kind: "build" })),
  )

  const pushes: { args: readonly string[]; env: Record<string, string> | undefined }[] = []
  const run: Exec = (command, args, opts) => {
    const at = args.indexOf("push")
    if (command !== "git" || at === -1) return exec(command, args, opts)
    pushes.push({ args, env: opts.env })
    if (options.pushFails)
      return Promise.resolve({ code: 1, stdout: "", stderr: `denied for x-access-token:${TOKEN}` })
    const refspec = args[args.length - 1] ?? ""
    return exec("git", ["push", "--quiet", remote, refspec], { cwd: opts.cwd })
  }
  const revocations: { url: string; init: RequestInit | undefined }[] = []
  const fetch: Fetch = (url, init) => {
    revocations.push({ url: url instanceof Request ? url.url : url.toString(), init })
    if (options.revoke === "down") return Promise.reject(new Error("offline"))
    return Promise.resolve(new Response(null, { status: options.revoke ?? 204 }))
  }
  const posted: string[] = []
  const api: ControlPlane = {
    get: () => Promise.reject(new Error("unexpected GET")),
    post: (path, body) => {
      posted.push(path)
      return Promise.resolve(path.endsWith("/push-token") ? (options.grant ?? GRANT) : body)
    },
  }
  const deps = (cwd: string): StepDeps => ({
    env: makeEnv({ SHIPYARD_WORK_DIR: work }),
    api,
    run,
    cwd,
    client: () => {
      throw new Error("no client")
    },
    fetch,
  })
  const lines: string[] = []
  return {
    remote,
    build,
    work,
    deps,
    pushes,
    revocations,
    posted,
    lines,
    log: (l: string) => lines.push(l),
  }
}

describe("bundle", () => {
  it("packs only the job's branch, in the agent's job, without any credential", async () => {
    const s = await setup()
    await git(exec, s.build, ["branch", "other"])
    expect(await bundle(s.deps(s.build))).toBe(BRANCH)
    const heads = await git(exec, s.build, [
      "bundle",
      "list-heads",
      join(s.work, "out", "branch.bundle"),
    ])
    expect(heads.split("\n").map((l) => l.split(" ")[1])).toEqual([`refs/heads/${BRANCH}`])
    expect(s.posted).toEqual([])
  })

  it("refuses a job whose branch is not a factory branch", async () => {
    const s = await setup()
    const ctx = makeContext({ role: "builder", kind: "build" })
    await writeFile(
      join(s.work, "job", "context.json"),
      JSON.stringify({ ...ctx, job: { ...ctx.job, branch: "main" } }),
    )
    await expect(bundle(s.deps(s.build))).rejects.toThrow("Not a factory branch: main")
  })
})

describe("push", () => {
  it("pushes only the job's ref to the branch the control plane named, then revokes the token", async () => {
    const s = await setup()
    await bundle(s.deps(s.build))
    expect(await push(s.deps(s.work), s.log)).toBe(BRANCH)

    expect(s.posted).toEqual([
      `/api/runner/agent-runs/${makeEnv().SHIPYARD_AGENT_RUN_ID}/push-token`,
    ])
    const [only] = s.pushes
    expect(s.pushes).toHaveLength(1)
    expect(only?.args.slice(-2)).toEqual([
      "https://github.com/acme/playground.git",
      `refs/heads/${BRANCH}:refs/heads/${BRANCH}`,
    ])
    expect(only?.args).toContain("core.hooksPath=/dev/null")
    // The token rides in git's environment for one command, never in its arguments.
    expect(only?.args.join(" ")).not.toContain(TOKEN)
    const basic = Buffer.from(`x-access-token:${TOKEN}`).toString("base64")
    expect(only?.env).toMatchObject({
      GIT_TERMINAL_PROMPT: "0",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
    })
    expect(s.lines).toContain(`::add-mask::${TOKEN}`)
    expect(s.lines).toContain(`::add-mask::${basic}`)

    const remoteHead = await git(exec, s.remote, ["rev-parse", `refs/heads/${BRANCH}`])
    expect(await git(exec, s.build, ["rev-parse", BRANCH])).toBe(remoteHead)
    expect(await git(exec, s.remote, ["branch", "--list"])).toBe(BRANCH)
    expect(JSON.parse(await readFile(join(s.work, "out", "pushed.json"), "utf8"))).toEqual({
      branch: BRANCH,
      headSha: remoteHead,
    })

    expect(s.revocations).toHaveLength(1)
    expect(s.revocations[0]?.url).toBe("https://api.github.com/installation/token")
    expect(s.revocations[0]?.init?.method).toBe("DELETE")
    expect(s.revocations[0]?.init?.headers).toMatchObject({ authorization: `Bearer ${TOKEN}` })
    expect(s.lines.at(-1)).toBe("Push token revoked")
  })

  it("works with the relative work dir Actions uses, from the job's own directory", async () => {
    const s = await setup()
    await bundle(s.deps(s.build))
    const root = join(s.work, "..")
    const relative: StepDeps = {
      ...s.deps(root),
      env: makeEnv({ SHIPYARD_WORK_DIR: "work" }),
    }
    expect(await push(relative, s.log)).toBe(BRANCH)
    expect(await git(exec, s.remote, ["branch", "--list"])).toBe(BRANCH)
  })

  it("revokes the token even when the push fails, and keeps it out of the error", async () => {
    const s = await setup({ pushFails: true })
    await bundle(s.deps(s.build))
    const failure = push(s.deps(s.work), s.log)
    await expect(failure).rejects.toThrow(
      `git push to ${BRANCH} failed: denied for x-access-token:***`,
    )
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain(TOKEN)
    })
    expect(s.revocations).toHaveLength(1)
    expect(s.lines.at(-1)).toBe("Push token revoked")
  })

  it.each([
    [
      "another branch as well",
      (b: string) => ["bundle", "create", b, `refs/heads/${BRANCH}`, "refs/heads/main"],
    ],
    ["only main", (b: string) => ["bundle", "create", b, "refs/heads/main"]],
  ])("refuses a bundle holding %s, pushes nothing and still revokes", async (_label, args) => {
    const s = await setup()
    await mkdir(join(s.work, "out"), { recursive: true })
    await git(exec, s.build, args(join(s.work, "out", "branch.bundle")))
    await expect(push(s.deps(s.work), s.log)).rejects.toThrow(
      `Refusing to push: the bundle must hold exactly refs/heads/${BRANCH}`,
    )
    expect(s.pushes).toEqual([])
    expect(await git(exec, s.remote, ["branch", "--list"])).toBe("")
    expect(s.revocations).toHaveLength(1)
  })

  it("refuses a grant for any branch outside factory/, before touching git", async () => {
    const s = await setup({ grant: { ...GRANT, branch: "main" } })
    await bundle(s.deps(s.build))
    await expect(push(s.deps(s.work), s.log)).rejects.toThrow()
    expect(s.pushes).toEqual([])
    expect(s.revocations).toEqual([])
  })

  it.each([
    ["refuses", 500, "GitHub refused to revoke the push token (HTTP 500)"],
    ["cannot be reached", "down" as const, "Could not reach GitHub to revoke the push token"],
  ])(
    "warns when GitHub %s the revocation, without undoing a good push",
    async (_label, revoke, warning) => {
      const s = await setup({ revoke })
      await bundle(s.deps(s.build))
      expect(await push(s.deps(s.work), s.log)).toBe(BRANCH)
      expect(s.lines.at(-1)).toBe(`::warning::${warning}; it expires at ${GRANT.expiresAt}`)
    },
  )
})

describe("complete for a build", () => {
  async function finished(s: Awaited<ReturnType<typeof setup>>) {
    await mkdir(join(s.work, "out"), { recursive: true })
    await writeFile(join(s.work, "out", "artifact.md"), fx.buildReady)
    await writeFile(
      join(s.work, "out", "result.json"),
      JSON.stringify({
        status: "succeeded",
        costUsd: 0,
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        durationMs: 5,
      }),
    )
  }

  it("reports the commit the push job pushed, not whatever the checkout points at", async () => {
    const s = await setup()
    await bundle(s.deps(s.build))
    await push(s.deps(s.work), s.log)
    await finished(s)
    const pushed = await git(exec, s.remote, ["rev-parse", `refs/heads/${BRANCH}`])
    expect(await complete(s.deps(s.work))).toMatchObject({ status: "succeeded", headSha: pushed })
  })

  it("reports a build that was never pushed as failed", async () => {
    const s = await setup()
    await finished(s)
    expect(await complete(s.deps(s.work))).toMatchObject({
      status: "failed",
      error: "The build was never pushed",
    })
  })
})
