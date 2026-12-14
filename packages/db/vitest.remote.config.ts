import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Credentials stay in apps/web/.env.local (gitignored); never in this repo's config.
const envFile = fileURLToPath(new URL("../../apps/web/.env.local", import.meta.url))
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile)

export default defineConfig({
  test: {
    include: ["src/**/*.remote.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // One connection, one file: keeps the run gentle on the pooler.
    fileParallelism: false,
  },
})
