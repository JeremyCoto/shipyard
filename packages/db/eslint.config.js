import { boundaries, typescriptConfig } from "@shipyard/config/eslint"

export default [
  { ignores: ["src/schema/generated/**"] },
  ...typescriptConfig({ tsconfigRootDir: import.meta.dirname }),
  boundaries.adapter("db"),
]
