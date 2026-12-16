import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside a React Server environment; tests run server code directly.
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    // Unit tests never read real credentials; env.test.ts covers validation explicitly.
    env: { SKIP_ENV_VALIDATION: "1", LOG_LEVEL: "silent" },
    // Orchestrator suites create an in-memory Postgres and apply every migration in beforeAll;
    // on a loaded CI runner with coverage that startup can pass 10 s. Same allowance as @shipyard/db.
    hookTimeout: 60_000,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.*", "src/test/**"],
    },
  },
})
