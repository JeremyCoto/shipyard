import { describe, expect, it } from "vitest"
import { exec, git } from "../exec"

describe("exec", () => {
  it("runs a program without a shell, with input, env and exit code", async () => {
    const script =
      "process.stdin.on('data', d => process.stdout.write(String(d).toUpperCase())); process.stderr.write(process.env.RUNNER_TEST ?? ''); process.on('exit', () => { process.exitCode = 3 })"
    const result = await exec(process.execPath, ["-e", script], {
      cwd: process.cwd(),
      input: "hi; rm -rf /",
      env: { RUNNER_TEST: "seen" },
    })
    expect(result).toEqual({ code: 3, stdout: "HI; RM -RF /", stderr: "seen" })
  })

  it("rejects when the program does not exist", async () => {
    await expect(exec("no-such-program-shipyard", [], { cwd: process.cwd() })).rejects.toThrow()
  })

  it("returns git's output and fails loudly on an error", async () => {
    expect(await git(exec, process.cwd(), ["--version"])).toMatch(/^git version/)
    await expect(git(exec, process.cwd(), ["no-such-subcommand"])).rejects.toThrow(
      /git no-such-subcommand failed/,
    )
  })
})
