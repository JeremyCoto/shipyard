import { describe, expect, it } from "vitest"
import { splitHeader, topHeading } from "../markdown-outline"

describe("topHeading", () => {
  it("finds the shallowest heading", () => {
    expect(topHeading("# Spec\n\n## Summary")).toBe(1)
    expect(topHeading("## Summary\n\n### Why")).toBe(2)
  })

  it("ignores lines inside fenced code", () => {
    expect(topHeading("```bash\n# a comment\n```\n\n## Log")).toBe(2)
    expect(topHeading("~~~\n# not a heading\n~~~\n### Notes")).toBe(3)
  })

  it("needs a space after the hashes and at most three spaces before", () => {
    expect(topHeading("#hashtag\n## Real")).toBe(2)
    expect(topHeading("    # indented code\n## Real")).toBe(2)
  })

  it("answers 6 when there is no heading", () => {
    expect(topHeading("Just a paragraph.")).toBe(6)
  })
})

describe("splitHeader", () => {
  it("splits the KEY: value lines from the Markdown below", () => {
    const { fields, body } = splitHeader("DECISION: ACCEPT\nRISK: high\n\n## Summary\n- one")
    expect(fields).toEqual([
      { key: "DECISION", value: "ACCEPT" },
      { key: "RISK", value: "high" },
    ])
    expect(body).toBe("## Summary\n- one")
  })

  it("keeps a body without a header as it is", () => {
    expect(splitHeader("## Summary\nRISK: high")).toEqual({
      fields: [],
      body: "## Summary\nRISK: high",
    })
  })

  it("stops at the first line that is not a field", () => {
    const { fields, body } = splitHeader("VERDICT: PASS\nNot a field: here\n\nText")
    expect(fields).toEqual([{ key: "VERDICT", value: "PASS" }])
    expect(body).toBe("Not a field: here\n\nText")
  })
})
