import "server-only"
import { z } from "zod"

// Validated once at boot. Phases that add integrations extend this schema.
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  /** Serves the internal /design catalog in production builds (for e2e only). */
  SHIPYARD_DESIGN_PAGE: z.enum(["0", "1"]).default("0"),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source)
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
    throw new Error(`Invalid server environment: ${issues}`)
  }
  return result.data
}

export const env: ServerEnv = parseServerEnv(process.env)

export const isDesignPageEnabled = (): boolean =>
  env.NODE_ENV !== "production" || env.SHIPYARD_DESIGN_PAGE === "1"
