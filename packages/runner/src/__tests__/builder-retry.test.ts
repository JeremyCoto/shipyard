import { mkdtemp, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { fakeClient } from "../clients/fake"
import { exec, git } from "../exec"
import { makeContext } from "./helpers"

// Real git and real processes: what the builder does on a GitHub runner, against a local remote.
describe("the simulated builder on a real repository", () => {
  async function repo() {
    const root = await mkdtemp(join(tmpdir(), "runner-git-"))
    const remote = join(root, "remote.git")
    const work = join(root, "work")
    await git(exec, root, ["init", "--quiet", "--bare", "--initial-branch=main", remote])
    await git(exec, root, ["clone", "--quiet", remote, work])
    for (const [k, v] of [
      ["user.name", "Test"],
      ["user.email", "test@example.com"],
      ["commit.gpgsign", "false"],
    ] as const) {
      await git(exec, work, ["config", k, v])
    }
    await git(exec, work, ["commit", "--quiet", "--allow-empty", "-m", "init"])
    await git(exec, work, ["push", "--quiet", "origin", "HEAD:refs/heads/main"])
    await git(exec, work, ["checkout", "--quiet", "-b", "factory/004-show-weekly-focus-stats"])
    return { remote, work }
  }

  const task = (cwd: string) => ({
    context: makeContext({ role: "builder", kind: "build" }),
    systemPrompt: "",
    userPrompt: "",
    cwd,
    timeoutMs: 30_000,
  })

  it("commits the note without pushing, and a retried run of the same round adds no commit", async () => {
    const { remote, work } = await repo()
    await fakeClient(exec).run(task(work))
    const first = await git(exec, work, ["rev-parse", "HEAD"])
    await fakeClient(exec).run(task(work))
    expect(await git(exec, work, ["rev-parse", "HEAD"])).toBe(first)
    // Only the push step, with its own token, sends anything to the remote.
    const remoteBranches = await git(exec, remote, ["branch", "--list", "factory/*"])
    expect(remoteBranches).toBe("")
    const note = await readFile(join(work, "docs/factory/004-show-weekly-focus-stats.md"), "utf8")
    expect(note).toContain("Issue #4, round 1.")
  })
})
