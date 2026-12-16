import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const MIGRATIONS_DIR = fileURLToPath(new URL("../../../../supabase/migrations/", import.meta.url))
const BOOTSTRAP = fileURLToPath(new URL("./supabase-bootstrap.sql", import.meta.url))

/**
 * Default privileges a Supabase project may give the API roles on new objects in `public`.
 * - permissive: what the real Shipyard project reports (pg_default_acl grants everything).
 * - restricted: "Automatically expose new tables" off, per Supabase docs: read/write revoked,
 *   but truncate/references/trigger on tables and update on sequences remain.
 *   https://supabase.com/docs/guides/api/securing-your-api#revoke-default-privileges
 * Our migrations must be correct in both.
 */
export type PrivilegeMode = "permissive" | "restricted"

const DEFAULT_PRIVILEGES: Record<PrivilegeMode, string> = {
  permissive: `
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`,
  restricted: `
    alter default privileges in schema public
      grant truncate, references, trigger on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant update on sequences to anon, authenticated, service_role;`,
}

/** Test-only stand-in for the Supabase platform. Never apply it to a real project. */
export function bootstrapSql(mode: PrivilegeMode): string {
  return `${readFileSync(BOOTSTRAP, "utf8")}\n${DEFAULT_PRIVILEGES[mode]}\n`
}

/** Every migration in `supabase/migrations`, in filename order: exactly what `db push` applies. */
export function loadMigrations(): { name: string; sql: string }[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(`${MIGRATIONS_DIR}${name}`, "utf8") }))
}

/** Path of the seed file. */
export const SEED_PATH = fileURLToPath(new URL("../../../../supabase/seed.sql", import.meta.url))
export const REALTIME_CHECK_PATH = fileURLToPath(
  new URL("../../../../supabase/snippets/realtime-check.sql", import.meta.url),
)
