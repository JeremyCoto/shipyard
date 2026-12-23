import "server-only"
import { z } from "zod"

const postgresUrl = z
  .string()
  .regex(/^postgres(ql)?:\/\/.+/, "must be a postgres:// connection string")

// Validated once at boot (instrumentation.ts). Phases that add integrations extend this schema.
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3200"),
  /** Supabase pooler, transaction mode (port 6543). Server only. */
  DATABASE_URL: postgresUrl,
  /** Connections per server instance. The pooler multiplexes, so keep it small. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(3),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  /** Serves the internal /design catalog in production builds (for e2e only). */
  SHIPYARD_DESIGN_PAGE: z.enum(["0", "1"]).default("0"),

  // Control plane (Phase 5+). Optional so the read-only dashboard runs without them; the
  // endpoints that need them answer 503 until they are set (see factoryEnv).
  /** Set by Vercel: production, preview or development. Only production acts (ADR-013). */
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  // Vercel sets it on every build; the health check reports which commit is live.
  VERCEL_GIT_COMMIT_SHA: z.string().optional(),
  /** Lets a local server act against an in-memory database (tests, local runs). */
  SHIPYARD_ACT: z.enum(["0", "1"]).default("0"),
  GITHUB_APP_ID: z.coerce.number().int().positive().optional(),
  GITHUB_APP_SLUG: z.string().min(1).optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().includes("PRIVATE KEY").optional(),
  GITHUB_WEBHOOK_SECRET: z.string().min(20).optional(),
  /** Base URL of the GitHub API; tests point it at a mock server. */
  GITHUB_API_URL: z.url().default("https://api.github.com"),
  FACTORY_REPO_OWNER: z.string().min(1).optional(),
  FACTORY_REPO_NAME: z.string().min(1).optional(),
  /** The workflow file the factory dispatches in the target repository. */
  FACTORY_WORKFLOW: z
    .string()
    .regex(/^[\w.-]+\.ya?ml$/)
    .default("factory.yml"),
  /** Audience the Actions runner requests in its OIDC token. */
  OIDC_AUDIENCE: z.string().min(1).default("shipyard"),
  /** Issuer and key set for runner tokens; overridden only by tests. */
  OIDC_ISSUER: z.url().default("https://token.actions.githubusercontent.com"),
  OIDC_JWKS_URL: z.url().default("https://token.actions.githubusercontent.com/.well-known/jwks"),
  INTERNAL_SWEEP_SECRET: z.string().min(32).optional(),
  OPERATOR_GITHUB_LOGIN: z.string().min(1).optional(),
})

// CI builds and typechecks without credentials; runtime never sets this.
const buildOnlySchema = serverEnvSchema.partial({
  DATABASE_URL: true,
  NEXT_PUBLIC_SUPABASE_URL: true,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: true,
})

export type ServerEnv = z.infer<typeof buildOnlySchema>

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const schema = source.SKIP_ENV_VALIDATION === "1" ? buildOnlySchema : serverEnvSchema
  const result = schema.safeParse(source)
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
    throw new Error(`Invalid server environment: ${issues}`)
  }
  return result.data
}

export const env: ServerEnv = parseServerEnv(process.env)

/** Side effects (webhooks, runner calls, the sweeper) run only in production or when opted in. */
export function canAct(source: Pick<ServerEnv, "VERCEL_ENV" | "SHIPYARD_ACT"> = env): boolean {
  return source.VERCEL_ENV === "production" || source.SHIPYARD_ACT === "1"
}

export interface FactoryEnv {
  appId: number
  /** The App's slug; its bot account is `<slug>[bot]`. */
  appSlug: string
  privateKey: string
  webhookSecret: string
  apiUrl: string
  owner: string
  repo: string
  workflow: string
  oidc: { audience: string; issuer: string; jwksUrl: string }
  sweepSecret: string
  siteUrl: string
}

const factorySchema = z.object({
  GITHUB_APP_ID: z.number(),
  GITHUB_APP_SLUG: z.string(),
  GITHUB_APP_PRIVATE_KEY: z.string(),
  GITHUB_WEBHOOK_SECRET: z.string(),
  FACTORY_REPO_OWNER: z.string(),
  FACTORY_REPO_NAME: z.string(),
  INTERNAL_SWEEP_SECRET: z.string(),
})

/** The control-plane settings, or the names of the ones still missing. */
export function factoryEnv(
  source: ServerEnv = env,
): { ok: true; value: FactoryEnv } | { ok: false; missing: string[] } {
  const parsed = factorySchema.safeParse(source)
  if (!parsed.success) {
    return { ok: false, missing: parsed.error.issues.map((issue) => issue.path.join(".")) }
  }
  const required = parsed.data
  return {
    ok: true,
    value: {
      appId: required.GITHUB_APP_ID,
      appSlug: required.GITHUB_APP_SLUG,
      privateKey: required.GITHUB_APP_PRIVATE_KEY,
      webhookSecret: required.GITHUB_WEBHOOK_SECRET,
      apiUrl: source.GITHUB_API_URL,
      owner: required.FACTORY_REPO_OWNER,
      repo: required.FACTORY_REPO_NAME,
      workflow: source.FACTORY_WORKFLOW,
      oidc: {
        audience: source.OIDC_AUDIENCE,
        issuer: source.OIDC_ISSUER,
        jwksUrl: source.OIDC_JWKS_URL,
      },
      sweepSecret: required.INTERNAL_SWEEP_SECRET,
      siteUrl: source.NEXT_PUBLIC_SITE_URL,
    },
  }
}

export const isDesignPageEnabled = (): boolean =>
  env.NODE_ENV !== "production" || env.SHIPYARD_DESIGN_PAGE === "1"

/** The database URL, or a clear error when a credential-less build tries to query. */
export function requireDatabaseUrl(): string {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set")
  return env.DATABASE_URL
}
