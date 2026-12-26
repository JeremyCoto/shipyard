import { sql } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createTestDatabase, type TestDatabase } from "../test/pglite"
import * as rateLimits from "./rate-limits"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
})
afterAll(async () => {
  await t.close()
})

describe("rate limits", () => {
  it("allows up to the limit in a window, then refuses", async () => {
    const results: boolean[] = []
    for (let i = 0; i < 4; i++) results.push(await rateLimits.hit(t.db, "search:a", 3, 3600))
    expect(results).toEqual([true, true, true, false])
  })

  it("counts each key on its own", async () => {
    expect(await rateLimits.hit(t.db, "search:b", 1, 3600)).toBe(true)
    expect(await rateLimits.hit(t.db, "sign-in:b", 1, 3600)).toBe(true)
    expect(await rateLimits.hit(t.db, "search:b", 1, 3600)).toBe(false)
  })

  it("counts concurrent hits exactly once each", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => rateLimits.hit(t.db, "search:c", 5, 3600)),
    )
    expect(results.filter(Boolean)).toHaveLength(5)
  })

  it("prunes windows older than a day and keeps the current ones", async () => {
    await t.db.execute(
      sql`insert into public.rate_limits (key, window_start, hits) values ('old', now() - interval '2 days', 9)`,
    )
    expect(await rateLimits.prune(t.db)).toBe(1)
    expect(await rateLimits.hit(t.db, "search:a", 3, 3600)).toBe(false)
  })
})
