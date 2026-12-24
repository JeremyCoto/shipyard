import { builtinModules } from "node:module"
import js from "@eslint/js"
import tseslint from "typescript-eslint"
import globals from "globals"
import { noServerInClient } from "./rules/no-server-in-client.js"

export const shipyardPlugin = {
  meta: { name: "shipyard" },
  rules: { "no-server-in-client": noServerInClient },
}

const IGNORES = [
  "**/dist/**",
  "**/.next/**",
  // Every extra build folder (e2e, local previews), the same set .gitignore leaves out.
  "**/.next-*/**",
  "**/coverage/**",
  "**/node_modules/**",
  "**/.turbo/**",
]

/**
 * Shared TypeScript config: strict-type-checked + stylistic-type-checked.
 * @param {{ tsconfigRootDir: string }} options
 */
export function typescriptConfig({ tsconfigRootDir }) {
  return tseslint.config(
    { ignores: IGNORES },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        globals: { ...globals.node },
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      plugins: { shipyard: shipyardPlugin },
      rules: {
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/consistent-type-imports": [
          "error",
          { fixStyle: "inline-type-imports" },
        ],
        "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "no-console": "error",
        eqeqeq: ["error", "always"],
      },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      ...tseslint.configs.disableTypeChecked,
    },
  )
}

const NODE_BUILTIN_PATTERNS = ["node:*", ...builtinModules.filter((m) => !m.startsWith("_"))]

/**
 * Dependency boundaries between workspace packages.
 * - core: pure domain — relative imports and zod only.
 * - db | github | runner: may depend on core, never on each other or on the app.
 * @type {{ core: import("eslint").Linter.Config, adapter: (self: "db" | "github" | "runner") => import("eslint").Linter.Config }}
 */
export const boundaries = {
  core: {
    files: ["src/**/*.ts"],
    ignores: ["src/**/*.test.ts", "src/**/*.spec.ts", "src/**/__fixtures__/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: NODE_BUILTIN_PATTERNS.filter((m) => !m.includes("*")).map((name) => ({
            name,
            message: "@shipyard/core is pure: no Node APIs.",
          })),
          patterns: [
            {
              group: ["node:*"],
              message: "@shipyard/core is pure: no Node APIs.",
            },
            {
              regex: "^(?!\\.\\.?/)(?!zod(?:/|$))",
              message: "@shipyard/core may only import relative modules and zod.",
            },
          ],
        },
      ],
    },
  },
  adapter(self) {
    const others = ["db", "github", "runner"].filter((p) => p !== self)
    return {
      files: ["src/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  ...others.map((p) => `@shipyard/${p}`),
                  ...others.map((p) => `@shipyard/${p}/*`),
                ],
                message: `@shipyard/${self} may depend on @shipyard/core only.`,
              },
              {
                group: ["@shipyard/web", "@shipyard/web/*", "@/*"],
                message: "Packages never import the app.",
              },
            ],
          },
        ],
      },
    }
  },
}
