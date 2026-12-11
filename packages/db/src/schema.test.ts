import {
  AGENT_ROLES,
  ARTIFACT_KINDS,
  RISK_LEVELS,
  STAGES,
  TRANSITIONS,
  transitionsToSql,
} from "@shipyard/core"
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { loadMigrationSql } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
})
afterAll(async () => {
  await t.close()
})

async function enumValues(name: string): Promise<string[]> {
  const { rows } = await t.pg.query<{ v: string }>(
    `select unnest(enum_range(null::public.${name}))::text as v`,
  )
  return rows.map((r) => r.v)
}

describe("migrations", () => {
  it("apply cleanly to a fresh database and again on top of themselves", async () => {
    for (const { sql } of loadMigrationSql()) await t.pg.exec(sql)
    const { rows } = await t.pg.query<{ n: number }>(
      "select count(*)::int as n from pg_tables where schemaname = 'public'",
    )
    expect(rows[0]?.n).toBe(10)
  })

  it("enable RLS on every table", async () => {
    const { rows } = await t.pg.query<{ relname: string }>(
      "select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
    )
    expect(rows).toEqual([])
  })
})

describe("parity with @shipyard/core", () => {
  it("matches every enum", async () => {
    expect(await enumValues("job_stage")).toEqual([...STAGES])
    expect(await enumValues("agent_role")).toEqual([...AGENT_ROLES])
    expect(await enumValues("artifact_kind")).toEqual([...ARTIFACT_KINDS])
    expect(await enumValues("risk_level")).toEqual([...RISK_LEVELS])
  })

  it("has exactly the core transition graph in allowed_transitions", async () => {
    const { rows } = await t.pg.query<{ e: string }>(
      "select from_stage || '>' || to_stage as e from public.allowed_transitions",
    )
    expect(rows.map((r) => r.e).sort()).toEqual(TRANSITIONS.map((x) => `${x.from}>${x.to}`).sort())
  })

  it("commits the migration exactly as core generates it", () => {
    const file = loadMigrationSql().find((m) => m.name.endsWith("_allowed_transitions.sql"))
    expect(file?.sql).toBe(transitionsToSql())
    expect(
      readFileSync(
        new URL(
          "../../../supabase/migrations/20261210000300_allowed_transitions.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    ).toBe(transitionsToSql())
  })
})
