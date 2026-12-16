import { describe, expect, it } from "vitest"
import { queueNotice } from "../queue"

describe("queueNotice", () => {
  it("says the factory is paused, whatever the capacity", () => {
    expect(queueNotice({ paused: true, concurrency: 2 }).title).toBe("The factory is paused")
  })

  it("explains the concurrency cap when the factory runs", () => {
    expect(queueNotice({ paused: false, concurrency: 2 }).detail).toContain(
      "Up to 2 jobs run at once",
    )
    expect(queueNotice({ paused: false, concurrency: 1 }).detail).toContain(
      "Up to 1 job runs at once",
    )
  })
})
