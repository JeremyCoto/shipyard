import {
  defaultConfig,
  estimateCostUsd,
  isLegalTransition,
  jobBranch,
  jobSlug,
  parseArtifact,
  type AgentRole,
  type ArtifactKind,
  type Stage,
} from "@shipyard/core"
import type { Story } from "./artifacts"

interface SeedRun {
  id: string
  round: number
  role: AgentRole
  model: string | null
  status: "succeeded" | "failed" | "running"
  verdict: string | null
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  costUsd: number
  durationMs: number | null
  startedAt: Date
  finishedAt: Date | null
}

interface SeedArtifact {
  round: number
  kind: ArtifactKind
  content: string
  header: Record<string, unknown>
  summary: readonly string[]
  runId: string | null
  createdAt: Date
}

interface SeedEvent {
  type: string
  from: Stage | null
  to: Stage | null
  actor: string
  payload: Record<string, unknown>
  at: Date
}

export interface SeedJob {
  id: string
  slug: string
  story: Story
  stage: Stage
  round: number
  maxRounds: number
  rescoped: boolean
  routed: Record<string, string>
  branch: string | null
  headSha: string | null
  /** Set when the draft pull request is opened. */
  prNumber: number | null
  queuedAt: Date
  startedAt: Date | null
  finishedAt: Date | null
  runs: SeedRun[]
  artifacts: SeedArtifact[]
  events: SeedEvent[]
}

const PR_OFFSET = 10
const SECOND = 1000
const MINUTE = 60 * SECOND

/** Token profile per role, scaled by a per-run factor so jobs differ. */
const TOKENS: Record<AgentRole, [number, number, number, number]> = {
  intake: [6_000, 900, 18_000, 6_000],
  spec_writer: [9_000, 2_200, 30_000, 9_000],
  builder: [22_000, 9_500, 160_000, 24_000],
  gate: [0, 0, 0, 0],
  reviewer_code: [12_000, 1_400, 40_000, 12_000],
  reviewer_security: [14_000, 1_800, 42_000, 14_000],
  reviewer_ux: [11_000, 1_500, 38_000, 11_000],
  reviewer_ui: [9_000, 1_000, 30_000, 9_000],
  approver: [16_000, 1_600, 52_000, 16_000],
}

/** Builds one sample job step by step, enforcing the graph and the artifact contracts. */
export class Timeline {
  private clock: Date
  private seq = 0
  readonly job: SeedJob

  constructor(index: number, story: Story, queuedAt: Date) {
    this.clock = new Date(queuedAt)
    const slug = jobSlug(story.issue, story.title)
    this.job = {
      id: `5a000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      slug,
      story,
      stage: "queued",
      round: 1,
      maxRounds: defaultConfig.max_rounds,
      rescoped: false,
      routed: {},
      branch: null,
      headSha: null,
      prNumber: null,
      queuedAt,
      startedAt: null,
      finishedAt: null,
      runs: [],
      artifacts: [],
      events: [],
    }
  }

  private advance(ms: number): Date {
    this.clock = new Date(this.clock.getTime() + ms)
    return new Date(this.clock)
  }

  move(
    to: Stage,
    actor: string,
    payload: Record<string, unknown> = {},
    round?: number,
    maxRounds?: number,
  ): this {
    const from = this.job.stage
    if (!isLegalTransition(from, to)) throw new Error(`${this.job.slug}: illegal ${from} → ${to}`)
    const at = this.advance(4 * SECOND)
    if (from === "queued") this.job.startedAt = at
    if (to === "merged" || to === "rejected") this.job.finishedAt = at
    this.job.stage = to
    if (round !== undefined) this.job.round = round
    if (maxRounds !== undefined) this.job.maxRounds = maxRounds
    this.job.events.push({ type: "transition", from, to, actor, payload, at })
    return this
  }

  event(type: string, actor: string, payload: Record<string, unknown> = {}): this {
    if (type === "pr_opened") {
      // Issues and pull requests share GitHub's numbering; samples keep theirs apart by 10.
      this.job.prNumber = this.job.story.issue + PR_OFFSET
      payload = { ...payload, number: this.job.prNumber }
    }
    this.job.events.push({
      type,
      from: null,
      to: null,
      actor,
      payload,
      at: this.advance(2 * SECOND),
    })
    return this
  }

  run(
    role: AgentRole,
    model: string | null,
    minutes: number,
    output?: { kind: ArtifactKind; content: string },
    options: { scale?: number; status?: "succeeded" | "failed" | "running" } = {},
  ): this {
    const status = options.status ?? "succeeded"
    const startedAt = this.advance(20 * SECOND)
    const id = `5a000000-0000-4000-8001-${this.job.id.slice(-6)}${String(++this.seq).padStart(6, "0")}`
    const scale = options.scale ?? 1
    const [i, o, cr, cw] = TOKENS[role].map((n) => Math.round(n * scale)) as [
      number,
      number,
      number,
      number,
    ]
    const price = model ? defaultConfig.prices_usd_per_mtok[model] : undefined
    const running = status === "running"
    const usage = { inputTokens: i, outputTokens: o, cacheReadTokens: cr, cacheWriteTokens: cw }
    const costUsd = price && !running ? estimateCostUsd(usage, price) : 0

    let verdict: string | null = null
    let finishedAt: Date | null = null
    if (!running) {
      finishedAt = this.advance(minutes * MINUTE)
      if (output) verdict = this.addArtifact(output.kind, output.content, id, finishedAt)
    }
    this.job.runs.push({
      id,
      round: this.job.round,
      role,
      model,
      status,
      verdict,
      ...(running
        ? { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
        : usage),
      costUsd,
      durationMs: running ? null : Math.round(minutes * MINUTE),
      startedAt,
      finishedAt,
    })
    return this
  }

  private addArtifact(
    kind: ArtifactKind,
    content: string,
    runId: string | null,
    at: Date,
  ): string | null {
    const parsed = parseArtifact(kind, content)
    if (!parsed.ok) throw new Error(`${this.job.slug}: ${parsed.error.message}`)
    const header: Record<string, unknown> = { ...parsed.value.header }
    this.job.artifacts.push({
      round: this.job.round,
      kind,
      content,
      header,
      summary: parsed.value.summary,
      runId,
      createdAt: at,
    })
    const verdict = header.decision ?? header.status ?? header.gate ?? header.verdict
    return typeof verdict === "string" ? verdict : null
  }

  set(patch: Partial<Pick<SeedJob, "routed" | "rescoped" | "headSha">>): this {
    Object.assign(this.job, patch)
    if (patch.headSha) this.job.branch = jobBranch(this.job.slug)
    return this
  }
}
