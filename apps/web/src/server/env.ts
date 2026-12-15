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

export const isDesignPageEnabled = (): boolean =>
  env.NODE_ENV !== "production" || env.SHIPYARD_DESIGN_PAGE === "1"

/** The database URL, or a clear error when a credential-less build tries to query. */
export function requireDatabaseUrl(): string {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set")
  return env.DATABASE_URL
}
