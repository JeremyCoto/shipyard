import { beforeEach, describe, expect, it, vi } from "vitest"
import { clearOperatorCache, isOperator } from "../operator"
import type { Viewer } from "../viewer"

const jeremy: Viewer = { userId: "u1", githubId: 100, login: "JeremyCoto", avatarUrl: null }

beforeEach(() => {
  clearOperatorCache()
})

describe("isOperator", () => {
  it("accepts the operator by numeric id, whatever the login's case", async () => {
    const lookup = vi.fn().mockResolvedValue(100)
    expect(await isOperator({ ...jeremy, login: "jeremycoto" }, "JeremyCoto", lookup)).toBe(true)
  })

  it("refuses someone who took the login but has another account id", async () => {
    expect(
      await isOperator({ ...jeremy, githubId: 555 }, "JeremyCoto", () => Promise.resolve(100)),
    ).toBe(false)
  })

  it("refuses other logins without asking GitHub", async () => {
    const lookup = vi.fn()
    expect(await isOperator({ ...jeremy, login: "someone" }, "JeremyCoto", lookup)).toBe(false)
    expect(lookup).not.toHaveBeenCalled()
  })

  it("fails closed when signed out, unconfigured, unknown or GitHub is down", async () => {
    expect(await isOperator(null, "JeremyCoto", () => Promise.resolve(100))).toBe(false)
    expect(await isOperator(jeremy, undefined, () => Promise.resolve(100))).toBe(false)
    expect(await isOperator(jeremy, "JeremyCoto", () => Promise.resolve(null))).toBe(false)
    clearOperatorCache()
    expect(await isOperator(jeremy, "JeremyCoto", () => Promise.reject(new Error("network")))).toBe(
      false,
    )
  })

  it("caches the id for an hour, then asks again", async () => {
    const lookup = vi.fn().mockResolvedValue(100)
    await isOperator(jeremy, "JeremyCoto", lookup, 0)
    await isOperator(jeremy, "JeremyCoto", lookup, 59 * 60 * 1000)
    expect(lookup).toHaveBeenCalledTimes(1)
    await isOperator(jeremy, "JeremyCoto", lookup, 61 * 60 * 1000)
    expect(lookup).toHaveBeenCalledTimes(2)
  })
})
