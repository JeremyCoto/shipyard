import { describe, expect, it } from "vitest"
import { changeKey, describeChange, RecentKeys, type ChangeSource } from "../live"

const change = (over: Partial<ChangeSource>): ChangeSource => ({
  table: "jobs",
  eventType: "UPDATE",
  commit_timestamp: "2026-12-14T10:00:00Z",
  new: { id: "j1", issue_number: 903, stage: "review" },
  ...over,
})

describe("describeChange", () => {
  it("announces job inserts and stage moves", () => {
    expect(describeChange(change({}))).toBe("#903 moved to Review.")
    expect(
      describeChange(change({ eventType: "INSERT", new: { issue_number: 910, stage: "queued" } })),
    ).toBe("New job #910 entered the factory.")
  })

  it("stays quiet for other tables, deletes and malformed rows", () => {
    expect(describeChange(change({ table: "agent_runs" }))).toBeNull()
    expect(describeChange(change({ eventType: "DELETE" }))).toBeNull()
    expect(describeChange(change({ new: { issue_number: "903", stage: "review" } }))).toBeNull()
    expect(describeChange(change({ new: { issue_number: 903, stage: "limbo" } }))).toBeNull()
  })
})

describe("changeKey and RecentKeys", () => {
  it("deduplicates a change delivered twice", () => {
    const keys = new RecentKeys(2)
    expect(keys.add(changeKey(change({})))).toBe(true)
    expect(keys.add(changeKey(change({})))).toBe(false)
    expect(changeKey(change({ new: { id: 5 } }))).toBe("jobs:UPDATE:5:2026-12-14T10:00:00Z")
    expect(changeKey(change({ new: {} }))).toBe("jobs:UPDATE::2026-12-14T10:00:00Z")
  })

  it("forgets the oldest keys past its limit", () => {
    const keys = new RecentKeys(2)
    keys.add("a")
    keys.add("b")
    keys.add("c")
    expect(keys.add("a")).toBe(true)
    expect(keys.add("c")).toBe(false)
  })
})
