import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const MIGRATIONS_DIR = fileURLToPath(new URL("../../../../supabase/migrations/", import.meta.url))
const BOOTSTRAP = fileURLToPath(new URL("./supabase-bootstrap.sql", import.meta.url))

/** Supabase bootstrap followed by every migration, in filename order. */
export function loadMigrationSql(): { name: string; sql: string }[] {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
  return [
    { name: "supabase-bootstrap.sql", sql: readFileSync(BOOTSTRAP, "utf8") },
    ...files.map((name) => ({ name, sql: readFileSync(`${MIGRATIONS_DIR}${name}`, "utf8") })),
  ]
}

/** Path of the seed file. */
export const SEED_PATH = fileURLToPath(new URL("../../../../supabase/seed.sql", import.meta.url))
