import { describe, expect, it } from "vitest"
import { edgeShape, staggerLabels } from "../edge-geometry"

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
})

describe("edgeShape", () => {
  it("draws a straight line through the shared width, downward", () => {
    const shape = edgeShape(box(100, 0, 300, 60), box(200, 140, 260, 200))
    expect(shape).toEqual({ d: "M230.5 60 L230.5 140", label: { x: 231, y: 100 } })
  })

  it("draws upward when the source sits below the target", () => {
    const shape = edgeShape(box(0, 140, 100, 200), box(0, 0, 100, 60))
    expect(shape.d).toBe("M50.5 140 L50.5 60")
  })

  it("curves between nodes that do not line up", () => {
    const shape = edgeShape(box(0, 0, 100, 60), box(300, 140, 400, 200))
    expect(shape).toEqual({
      d: "M84.5 60 C84.5 100 316.5 100 316.5 140",
      label: { x: 201, y: 100 },
    })
  })
})

describe("staggerLabels", () => {
  it("alternates labels in the same gap and leaves other gaps alone", () => {
    const at = (x: number, y: number) => ({ label: { x, y } })
    const result = staggerLabels([at(300, 100), at(100, 100), at(200, 100), at(50, 400)], 10)
    expect(result.map((s) => s.label)).toEqual([
      { x: 300, y: 90 },
      { x: 100, y: 90 },
      { x: 200, y: 110 },
      { x: 50, y: 390 },
    ])
  })
})
