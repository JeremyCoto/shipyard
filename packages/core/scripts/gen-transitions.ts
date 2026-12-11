// Writes the allowed_transitions migration from the core graph.
// `--check` exits non-zero when the committed migration is out of date (used in CI).
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { transitionsToSql } from "../src/transitions"

const target = fileURLToPath(
  new URL("../../../supabase/migrations/20261210000300_allowed_transitions.sql", import.meta.url),
)
const expected = transitionsToSql()

if (process.argv.includes("--check")) {
  let current = ""
  try {
    current = readFileSync(target, "utf8")
  } catch {
    current = ""
  }
  if (current !== expected) {
    process.stderr.write(`${target} is out of date. Run \`pnpm gen:transitions\`.\n`)
    process.exit(1)
  }
  process.stdout.write("allowed_transitions migration is up to date\n")
} else {
  writeFileSync(target, expected)
  process.stdout.write(`wrote ${target}\n`)
}
