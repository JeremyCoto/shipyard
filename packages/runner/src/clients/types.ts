import type { RunContext } from "../context"

export interface Usage {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

/** One agent role's work for one run. */
export interface AgentTask {
  readonly context: RunContext
  /** The role's instructions, from `.factory/agents/<role>.md` on the base branch. */
  readonly systemPrompt: string
  /** What to do this run, with the paths of the job's files. */
  readonly userPrompt: string
  /** The job's checkout; builders edit and commit here. */
  readonly cwd: string
  readonly timeoutMs: number
}

interface AgentResult {
  /** The artifact markdown: the agent's whole final reply. */
  readonly artifact: string
  readonly costUsd: number
  readonly usage: Usage
  readonly durationMs: number
}

export interface ModelClient {
  readonly name: string
  run(task: AgentTask): Promise<AgentResult>
}

export const NO_USAGE: Usage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
}
