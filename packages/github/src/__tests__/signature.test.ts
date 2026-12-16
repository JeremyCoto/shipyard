import { describe, expect, it } from "vitest"
import { commentKeyMarker, hasKey, withMarkers, COMMENT_MARKER } from "../marker"
import { signWebhookBody, verifyWebhookSignature } from "../signature"

const SECRET = "It's a Secret to Everybody"
const BODY = "Hello, World!"

describe("verifyWebhookSignature", () => {
  it("matches GitHub's documented example", () => {
    // From GitHub's "Validating webhook deliveries" guide.
    const header = "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17"
    expect(verifyWebhookSignature(SECRET, BODY, header)).toBe(true)
    expect(signWebhookBody(SECRET, BODY)).toBe(header)
  })

  it("accepts bytes as well as text", () => {
    const bytes = new TextEncoder().encode(BODY)
    expect(verifyWebhookSignature(SECRET, bytes, signWebhookBody(SECRET, BODY))).toBe(true)
  })

  it.each([
    ["another secret", signWebhookBody("other", BODY)],
    ["a changed body", signWebhookBody(SECRET, BODY + " ")],
    ["no header", null],
    ["an empty header", ""],
    ["the sha1 prefix", signWebhookBody(SECRET, BODY).replace("sha256=", "sha1=")],
    ["a truncated digest", signWebhookBody(SECRET, BODY).slice(0, 40)],
    ["a digest that is not hex", "sha256=" + "z".repeat(64)],
  ])("rejects %s", (_label, header) => {
    expect(verifyWebhookSignature(SECRET, BODY, header)).toBe(false)
  })

  it("rejects everything when no secret is configured", () => {
    expect(verifyWebhookSignature("", BODY, signWebhookBody("", BODY))).toBe(false)
  })
})

describe("comment markers", () => {
  it("wraps a body with the factory marker and its key", () => {
    const text = withMarkers("intake", "  Accepted.  ")
    expect(text).toBe(`${COMMENT_MARKER}\n<!-- shipyard:intake -->\nAccepted.\n`)
    expect(hasKey(text, "intake")).toBe(true)
    expect(hasKey(text, "spec")).toBe(false)
  })

  it("ignores comments a person wrote, even if they mention a key", () => {
    expect(hasKey("<!-- shipyard:intake --> copied by hand", "intake")).toBe(false)
    expect(hasKey(null, "intake")).toBe(false)
  })

  it("refuses keys that could break out of the HTML comment", () => {
    expect(() => commentKeyMarker("a -->")).toThrow("Invalid comment key")
    expect(commentKeyMarker("needs_info:1")).toBe("<!-- shipyard:needs_info:1 -->")
  })
})
