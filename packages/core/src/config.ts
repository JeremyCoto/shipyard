import { z } from "zod"
import { err, ok, type Result } from "./result"
import { AGENT_ROLES, REVIEWER_KINDS } from "./roles"
import { RISK_LEVELS } from "./risk"

/** A Claude model ID, e.g. `claude-sonnet-5-5`. Verified against Anthropic's docs before use. */
export const modelIdSchema = z
  .string()
  .regex(/^claude-[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a Claude model ID")
/** A validated Claude model ID. */
export type ModelId = z.infer<typeof modelIdSchema>

const reviewerModels = z.partialRecord(z.enum(REVIEWER_KINDS), modelIdSchema)

const priceSchema = z.object({
  input: z.number().nonnegative(),
  output: z.number().nonnegative(),
  cache_write_5m: z.number().nonnegative(),
  cache_write_1h: z.number().nonnegative(),
  cache_read: z.number().nonnegative(),
})
/** USD per million tokens for each token class. */
export type ModelPrice = z.infer<typeof priceSchema>

const label = z.string().min(1).max(50)

/** Schema of `factory/config.json` (section 8.6). */
export const factoryConfigSchema = z
  .object({
    concurrency: z.number().int().min(1).max(20),
    max_rounds: z.number().int().min(1).max(10),
    base_branch: z.string().min(1),
    merge_method: z.enum(["merge", "squash", "rebase"]),
    labels: z.object({ queue: label, needs_info: label, needs_human: label }),
    models: z.object({
      intake: modelIdSchema,
      spec: modelIdSchema,
      builder: modelIdSchema,
      approver: modelIdSchema,
    }),
    routing: z.record(z.enum(RISK_LEVELS), reviewerModels),
    surface_reviewers: z.object({ ui: reviewerModels, security: reviewerModels }),
    protected_paths: z.array(z.string().min(1)).min(1),
    timeouts_minutes: z.record(z.enum(AGENT_ROLES), z.number().int().min(1).max(360)),
    daily_budget_usd: z.number().positive(),
    /** Optional: the highest risk that merges without a person (default medium). */
    auto_merge: z
      .object({ max_risk: z.enum(RISK_LEVELS) })
      .strict()
      .optional(),
    prices_usd_per_mtok: z.record(modelIdSchema, priceSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    for (const [path, model] of referencedModels(config)) {
      if (!(model in config.prices_usd_per_mtok)) {
        ctx.addIssue({
          code: "custom",
          path: ["prices_usd_per_mtok"],
          message: `no price for ${model} (used by ${path})`,
        })
      }
    }
  })

/** A validated `factory/config.json`. */
export type FactoryConfig = z.infer<typeof factoryConfigSchema>

function referencedModels(config: Omit<FactoryConfig, never>): [string, string][] {
  const refs: [string, string][] = Object.entries(config.models).map(([role, m]) => [
    `models.${role}`,
    m,
  ])
  for (const [risk, reviewers] of Object.entries(config.routing)) {
    for (const [kind, m] of Object.entries(reviewers)) refs.push([`routing.${risk}.${kind}`, m])
  }
  for (const [surface, reviewers] of Object.entries(config.surface_reviewers)) {
    for (const [kind, m] of Object.entries(reviewers))
      refs.push([`surface_reviewers.${surface}.${kind}`, m])
  }
  return refs
}

/** Every problem found in a config, with its path. */
export interface ConfigError {
  readonly code: "invalid_config"
  readonly issues: readonly string[]
  readonly message: string
}

/** Validates untrusted config (e.g. the parsed `factory/config.json`). */
export function parseFactoryConfig(input: unknown): Result<FactoryConfig, ConfigError> {
  const parsed = factoryConfigSchema.safeParse(input)
  if (parsed.success) return ok(parsed.data)
  const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
  return err({
    code: "invalid_config",
    issues,
    message: `factory/config.json: ${issues.join("; ")}`,
  })
}

const HAIKU = "claude-haiku-5-5"
const SONNET = "claude-sonnet-5-5"
const OPUS = "claude-opus-5-5"

/** The default factory configuration (section 8.4 routing table). */
export const defaultConfig: FactoryConfig = {
  concurrency: 2,
  max_rounds: 3,
  base_branch: "main",
  merge_method: "squash",
  labels: {
    queue: "factory",
    needs_info: "factory:needs-info",
    needs_human: "factory:needs-human",
  },
  models: { intake: OPUS, spec: OPUS, builder: OPUS, approver: OPUS },
  routing: { low: { code: HAIKU }, medium: { code: SONNET }, high: { code: SONNET } },
  surface_reviewers: { ui: { ux: SONNET, ui: HAIKU }, security: { security: OPUS } },
  protected_paths: ["factory/**", ".factory/**", ".github/workflows/**"],
  timeouts_minutes: {
    intake: 10,
    spec_writer: 15,
    builder: 45,
    gate: 20,
    reviewer_code: 15,
    reviewer_security: 20,
    reviewer_ux: 20,
    reviewer_ui: 15,
    approver: 15,
  },
  daily_budget_usd: 10,
  auto_merge: { max_risk: "medium" },
  // USD per million tokens (platform.claude.com/docs/en/about-claude/pricing, 2026-12-10; Haiku at the
  // ≤100k-token prompt tier). Fallback only: the CLI's JSON result reports cost directly.
  prices_usd_per_mtok: {
    [OPUS]: { input: 4, output: 20, cache_write_5m: 5, cache_write_1h: 8, cache_read: 0.2 },
    [SONNET]: { input: 2, output: 10, cache_write_5m: 2.5, cache_write_1h: 4, cache_read: 0.1 },
    [HAIKU]: {
      input: 0.1,
      output: 0.5,
      cache_write_5m: 0.125,
      cache_write_1h: 0.2,
      cache_read: 0.01,
    },
  },
}
