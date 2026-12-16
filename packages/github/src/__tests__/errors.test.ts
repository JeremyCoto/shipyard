import { RequestError } from "@octokit/request-error"
import { describe, expect, it } from "vitest"
import { githubStatus, isNotFound } from "../errors"

describe("githubStatus", () => {
  const request = { method: "GET" as const, url: "https://api.github.com/x", headers: {} }

  it("reads the status of a GitHub error", () => {
    const error = new RequestError("Not Found", 404, { request })
    expect(githubStatus(error)).toBe(404)
    expect(isNotFound(error)).toBe(true)
  })

  it("has no status for other failures, such as a network error", () => {
    expect(githubStatus(new TypeError("fetch failed"))).toBeUndefined()
    expect(isNotFound("nope")).toBe(false)
  })
})
