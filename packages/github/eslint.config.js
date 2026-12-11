import { boundaries, typescriptConfig } from "@shipyard/config/eslint"

export default [
  ...typescriptConfig({ tsconfigRootDir: import.meta.dirname }),
  boundaries.adapter("github"),
]
