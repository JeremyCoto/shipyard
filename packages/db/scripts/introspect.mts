// Rebuilds src/schema/generated from the SQL migrations: apply them to a temporary PGlite
// data directory, then run `drizzle-kit pull` against it.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createTestDatabase } from "../src/test/pglite"

const dir = mkdtempSync(join(tmpdir(), "shipyard-introspect-"))
try {
  const database = await createTestDatabase({ dataDir: dir })
  await database.close()
  execFileSync("pnpm", ["exec", "drizzle-kit", "pull"], {
    stdio: "inherit",
    env: { ...process.env, SHIPYARD_INTROSPECT_DIR: dir },
  })
  // drizzle-kit also emits a migration and snapshots; migrations are SQL-first here, so drop them.
  const out = new URL("../src/schema/generated/", import.meta.url)
  rmSync(new URL("meta/", out), { recursive: true, force: true })
  for (const file of readdirSync(out)) if (file.endsWith(".sql")) rmSync(new URL(file, out))
  // Known introspection quirk: an empty text[] default is read back as [""].
  const schemaFile = new URL("schema.ts", out)
  const generated = readFileSync(schemaFile, "utf8")
    .replaceAll('.default([""])', ".default([])")
    // Extra-config callbacks that never read `table` would fail noUnusedParameters.
    .replace(/\}, \(table\) => \[([\s\S]*?)\n\]\);/g, (block, body: string) =>
      body.includes("table.") ? block : block.replace("(table) =>", "(_table) =>"),
    )
  writeFileSync(schemaFile, generated)
  // Format like the rest of the repo, so regenerating is byte-identical to what is committed.
  execFileSync(
    "pnpm",
    [
      "exec",
      "prettier",
      "--write",
      "src/schema/generated/schema.ts",
      "src/schema/generated/relations.ts",
    ],
    {
      stdio: "inherit",
    },
  )
} finally {
  rmSync(dir, { recursive: true, force: true })
}
