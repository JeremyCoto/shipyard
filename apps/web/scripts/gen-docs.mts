// Writes src/content/docs.generated.ts from docs/GUIDE.md and docs/adr. `--check` fails when the
// committed file is stale (CI).
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { renderDocsModules } from "../src/content/docs-source"

const docs = fileURLToPath(new URL("../../../docs/", import.meta.url))
const targets = {
  index: fileURLToPath(new URL("../src/content/adr-index.generated.ts", import.meta.url)),
  content: fileURLToPath(new URL("../src/content/docs.generated.ts", import.meta.url)),
}

const read = (path: string) => readFileSync(path, "utf8")
const adrs = readdirSync(`${docs}adr`)
  .filter((name) => /^\d{3}-.+\.md$/.test(name))
  .map((name) => ({ name, source: read(`${docs}adr/${name}`) }))
const expected = renderDocsModules({ name: "GUIDE.md", source: read(`${docs}GUIDE.md`) }, adrs)
const check = process.argv.includes("--check")

for (const key of ["index", "content"] as const) {
  const target = targets[key]
  if (check) {
    let current = ""
    try {
      current = read(target)
    } catch {
      current = ""
    }
    if (current !== expected[key]) {
      process.stderr.write(
        `${target} is out of date. Run \`pnpm --filter @shipyard/web gen:docs\`.\n`,
      )
      process.exit(1)
    }
  } else {
    writeFileSync(target, expected[key])
    process.stdout.write(`wrote ${target}\n`)
  }
}
if (check) process.stdout.write("docs modules are up to date\n")
