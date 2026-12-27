import { z } from "zod"
import { MAX_RUN_BUDGET_USD } from "@shipyard/core"
import type { Exec } from "../exec"
import type { AgentTask, ModelClient } from "./types"

/**
 * What each role may do. `dontAsk` refuses anything not listed, so these lists are the whole
 * permission set (ADR-011): intake and the spec writer only read; reviewers and the approver may
 * also read git history; only the builder edits files and runs the project's commands.
 */
const READ = ["Read", "Grep", "Glob"]
const GIT_READ = ["Bash(git diff *)", "Bash(git log *)", "Bash(git show *)", "Bash(git status)"]
const ROLE_TOOLS: Record<string, { tools: string[]; allowed: string[]; maxTurns: number }> = {
  intake: { tools: READ, allowed: [], maxTurns: 12 },
  spec_writer: { tools: READ, allowed: [], maxTurns: 30 },
  builder: {
    tools: [...READ, "Edit", "Write", "Bash"],
    allowed: [
      "Edit",
      "Write",
      "Bash(pnpm install --frozen-lockfile)",
      "Bash(pnpm lint)",
      "Bash(pnpm typecheck)",
      "Bash(pnpm test *)",
      "Bash(pnpm test)",
      "Bash(pnpm build)",
      "Bash(bash factory/checks.sh)",
      "Bash(git add -- *)",
      "Bash(git commit *)",
      ...GIT_READ,
    ],
    maxTurns: 80,
  },
  reviewer: { tools: [...READ, "Bash"], allowed: GIT_READ, maxTurns: 30 },
  approver: { tools: [...READ, "Bash"], allowed: GIT_READ, maxTurns: 30 },
}

export function toolsFor(role: string) {
  const key = role.startsWith("reviewer_") ? "reviewer" : role
  const tools = ROLE_TOOLS[key]
  if (!tools) throw new Error(`The ${role} role is not an agent role`)
  return tools
}

// The CLI's JSON result (code.claude.com/docs/en/headless). Fields beyond `result`, cost and usage
// are optional so a newer CLI that adds or renames one cannot break a run.
const resultSchema = z.object({
  result: z.string().optional(),
  is_error: z.boolean().optional(),
  subtype: z.string().optional(),
  total_cost_usd: z.number().nonnegative().optional(),
  duration_ms: z.number().nonnegative().optional(),
  usage: z
    .object({
      input_tokens: z.number().int().nonnegative().optional(),
      output_tokens: z.number().int().nonnegative().optional(),
      cache_read_input_tokens: z.number().int().nonnegative().optional(),
      cache_creation_input_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
})

export function claudeArgs(task: AgentTask, maxBudgetUsd: number): string[] {
  const model = task.context.run.model
  if (model === null) throw new Error("The control plane sent no model for this run")
  const { tools, allowed, maxTurns } = toolsFor(task.context.run.role)
  // The prompt goes first: `--tools` and `--allowedTools` take a list and would swallow it.
  return [
    task.userPrompt,
    "--print",
    "--bare",
    "--output-format",
    "json",
    "--no-session-persistence",
    "--model",
    model,
    "--append-system-prompt",
    task.systemPrompt,
    "--permission-mode",
    "dontAsk",
    "--tools",
    tools.join(","),
    ...(allowed.length === 0 ? [] : ["--allowedTools", ...allowed]),
    "--max-turns",
    String(maxTurns),
    "--max-budget-usd",
    maxBudgetUsd.toFixed(2),
  ]
}

/** Parses the CLI's JSON output into an agent result, or explains why the run failed. */
export function parseClaudeOutput(stdout: string, exitCode: number) {
  let raw: unknown
  try {
    raw = JSON.parse(stdout.trim())
  } catch {
    throw new Error(`claude printed no JSON result (exit ${exitCode})`)
  }
  const parsed = resultSchema.safeParse(raw)
  if (!parsed.success) throw new Error("claude printed an unexpected JSON result")
  const out = parsed.data
  if (exitCode !== 0 || out.is_error === true || out.result === undefined) {
    throw new Error(`claude did not finish the run (${out.subtype ?? `exit ${exitCode}`})`)
  }
  return {
    artifact: out.result,
    costUsd: out.total_cost_usd ?? 0,
    usage: {
      inputTokens: out.usage?.input_tokens ?? 0,
      outputTokens: out.usage?.output_tokens ?? 0,
      cacheReadTokens: out.usage?.cache_read_input_tokens ?? 0,
      cacheWriteTokens: out.usage?.cache_creation_input_tokens ?? 0,
    },
    durationMs: out.duration_ms ?? 0,
  }
}

/**
 * The control plane's share of the caps for this run, never above the per-run ceiling (ADR-012).
 * A share under one cent means a cap is spent, so the run stops before any model call.
 */
export function budgetFor(task: AgentTask): number {
  const budget = Math.min(MAX_RUN_BUDGET_USD, task.context.run.budgetUsd ?? MAX_RUN_BUDGET_USD)
  if (budget < 0.01) throw new Error("No budget is left under the factory's spending caps")
  return budget
}

/** Claude Code in headless mode. Needs ANTHROPIC_API_KEY in the job's environment. */
export function claudeClient(run: Exec): ModelClient {
  return {
    name: "claude",
    async run(task) {
      const budget = budgetFor(task)
      const started = Date.now()
      const result = await run("claude", claudeArgs(task, budget), {
        cwd: task.cwd,
        timeoutMs: task.timeoutMs,
      })
      const parsed = parseClaudeOutput(result.stdout, result.code)
      return { ...parsed, durationMs: parsed.durationMs || Date.now() - started }
    },
  }
}
