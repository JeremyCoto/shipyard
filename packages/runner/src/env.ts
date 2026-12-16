import { z } from "zod"

const MODEL_CLIENTS = ["fake", "claude"] as const

const envSchema = z.object({
  SHIPYARD_URL: z.url(),
  SHIPYARD_JOB_ID: z.uuid(),
  SHIPYARD_AGENT_RUN_ID: z.uuid(),
  SHIPYARD_OIDC_AUDIENCE: z.string().min(1).default("shipyard"),
  // Which model client answers agent roles. `fake` calls no model and costs nothing.
  SHIPYARD_MODEL_CLIENT: z.enum(MODEL_CLIENTS).default("fake"),
  // Where the trusted copy of the base branch (prompts, checks.sh) is checked out.
  SHIPYARD_BASE_DIR: z.string().min(1).default(".shipyard/base"),
  SHIPYARD_WORK_DIR: z.string().min(1).default(".shipyard"),
  ACTIONS_ID_TOKEN_REQUEST_URL: z.url().optional(),
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: z.string().min(1).optional(),
})

export type RunnerEnv = z.infer<typeof envSchema>

export function readEnv(source: Record<string, string | undefined>): RunnerEnv {
  const parsed = envSchema.safeParse(source)
  if (parsed.success) return parsed.data
  const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)
  throw new Error(`Runner environment is incomplete: ${problems.join("; ")}`)
}
