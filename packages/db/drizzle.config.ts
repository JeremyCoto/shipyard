import { defineConfig } from "drizzle-kit"

// Introspection only: migrations are hand-written SQL in supabase/migrations (ADR-009).
// `pnpm db:introspect` applies them to a throwaway PGlite database and pulls the schema from it.
export default defineConfig({
  dialect: "postgresql",
  driver: "pglite",
  dbCredentials: { url: process.env.SHIPYARD_INTROSPECT_DIR ?? ".introspect-db" },
  schemaFilter: ["public"],
  out: "./src/schema/generated",
  introspect: { casing: "camel" },
})
