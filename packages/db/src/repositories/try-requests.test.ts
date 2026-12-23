import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { makeJob } from "../test/make-job"
import { createTestDatabase, type TestDatabase } from "../test/pglite"
import * as tryRequests from "./try-requests"

let t: TestDatabase
beforeAll(async () => {
  t = await createTestDatabase()
})
afterAll(async () => {
  await t.close()
})

const ALICE = "00000000-0000-4000-8000-00000000000a"
const BOB = "00000000-0000-4000-8000-00000000000b"

describe("try requests", () => {
  it("counts requests per account and for everyone since a moment", async () => {
    const before = new Date(Date.now() - 1000)
    await tryRequests.create(t.db, { userId: ALICE, githubLogin: "alice", templateId: "theme" })
    await tryRequests.create(t.db, { userId: BOB, githubLogin: "bob", templateId: "csv" })

    expect(await tryRequests.countSince(t.db, before, ALICE)).toBe(1)
    expect(await tryRequests.countSince(t.db, before)).toBe(2)
    expect(await tryRequests.countSince(t.db, new Date(Date.now() + 60_000))).toBe(0)
  })

  it("returns an account's latest request and gives the attempt back when removed", async () => {
    const latest = await tryRequests.latestFor(t.db, ALICE)
    expect(latest?.templateId).toBe("theme")
    if (!latest) return

    await tryRequests.remove(t.db, latest.id)
    expect(await tryRequests.latestFor(t.db, ALICE)).toBeUndefined()
  })

  it("records the issue, then links the job the webhook created for it", async () => {
    const row = await tryRequests.create(t.db, {
      userId: ALICE,
      githubLogin: "alice",
      templateId: "stats",
    })
    await tryRequests.setIssue(t.db, row.id, 42)
    const { job } = await makeJob(t.db)
    const { job: later } = await makeJob(t.db)

    await tryRequests.linkJob(t.db, 42, job.id)
    // A later job for the same issue (reopened) never steals the first link.
    await tryRequests.linkJob(t.db, 42, later.id)

    const [recent] = await tryRequests.listRecent(t.db, 1)
    expect(recent).toMatchObject({ issueNumber: 42, jobId: job.id })
  })

  it("serialises requests inside a transaction", async () => {
    await t.db.transaction(async (tx) => {
      await tryRequests.lockRequests(tx)
      expect(await tryRequests.countSince(tx, new Date(0))).toBeGreaterThan(0)
    })
  })
})
