import { describe, expect, it } from "vitest"
import { edgeMask, scrollEdges } from "../use-scroll-edges"

describe("scrollEdges", () => {
  it("reports no overflow when everything fits", () => {
    expect(scrollEdges(0, 1000, 1000)).toEqual({ left: false, right: false })
  })

  it("only has more to the right at the start", () => {
    expect(scrollEdges(0, 800, 2400)).toEqual({ left: false, right: true })
  })

  it("has more on both sides in the middle", () => {
    expect(scrollEdges(600, 800, 2400)).toEqual({ left: true, right: true })
  })

  it("only has more to the left at the end", () => {
    expect(scrollEdges(1600, 800, 2400)).toEqual({ left: true, right: false })
  })

  it("ignores sub-pixel rounding near both edges", () => {
    expect(scrollEdges(1.5, 800, 2400)).toEqual({ left: false, right: true })
    expect(scrollEdges(1598.5, 800, 2400)).toEqual({ left: true, right: false })
  })
})

describe("edgeMask", () => {
  it("is fully opaque when nothing is hidden", () => {
    expect(edgeMask({ left: false, right: false })).toBe(
      "linear-gradient(to right, black, black, black, black)",
    )
  })

  it("fades only the sides that hide content", () => {
    expect(edgeMask({ left: true, right: true }, 24)).toBe(
      "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)",
    )
  })
})
