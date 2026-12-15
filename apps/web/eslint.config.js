import nextVitals from "eslint-config-next/core-web-vitals"
import { typescriptConfig } from "@shipyard/config/eslint"

const config = [
  {
    ignores: [
      ".next/**",
      ".next-e2e/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...nextVitals,
  ...typescriptConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: {
      "shipyard/no-server-in-client": [
        "error",
        { patterns: ["@/server/", "@/server", "server-only"] },
      ],
    },
  },
  {
    // Packages are consumed through their public entry points only.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@shipyard/*/src/*"], message: "Import packages by their public entry." },
          ],
        },
      ],
    },
  },
]

export default config
