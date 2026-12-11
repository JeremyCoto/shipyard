/** @type {import("@commitlint/types").UserConfig} */
const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      2,
      "always",
      [
        "core",
        "db",
        "github",
        "runner",
        "web",
        "kit",
        "config",
        "ci",
        "docs",
        "deps",
        "supabase",
        "repo",
      ],
    ],
  },
}

export default config
