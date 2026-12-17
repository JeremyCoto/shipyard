import { spawn } from "node:child_process"

export interface ExecResult {
  code: number
  stdout: string
  stderr: string
}

export type Exec = (
  command: string,
  args: readonly string[],
  options: { cwd: string; input?: string; timeoutMs?: number; env?: Record<string, string> },
) => Promise<ExecResult>

/** Runs a program without a shell, so no argument is ever parsed as shell syntax. */
export const exec: Exec = (command, args, options) =>
  new Promise((resolve, reject) => {
    const hasInput = options.input !== undefined
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      // No input means no stdin pipe: a program that exits at once cannot break a write to it.
      stdio: [hasInput ? "pipe" : "ignore", "pipe", "pipe"],
      ...(options.timeoutMs === undefined ? {} : { timeout: options.timeoutMs }),
    })
    let stdout = ""
    let stderr = ""
    child.stdout?.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk))
    child.stderr?.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk))
    child.on("error", reject)
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr })
    })
    if (child.stdin) {
      // A program may exit without reading its input; that is its answer, not our error.
      child.stdin.on("error", () => undefined)
      child.stdin.end(options.input)
    }
  })

/** Runs a git command and fails loudly on a non-zero exit. */
export async function git(run: Exec, cwd: string, args: readonly string[]): Promise<string> {
  const result = await run("git", args, { cwd })
  if (result.code !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim() || result.stdout.trim()}`)
  }
  return result.stdout.trim()
}
