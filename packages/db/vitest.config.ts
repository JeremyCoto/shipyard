import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["src/**/*.remote.test.ts", "node_modules/**"],
    // Each file boots its own in-process Postgres (PGlite) and applies every migration.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/test/**",
        "src/schema/generated/**",
        "src/index.ts",
        "src/rows.ts",
      ],
    },
  },
})
