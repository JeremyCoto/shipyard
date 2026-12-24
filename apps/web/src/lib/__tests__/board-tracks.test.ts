import { describe, expect, it } from "vitest"
import {
  allocateTracks,
  boardTrackCss,
  CARD_MIN_PX,
  rowsFor,
  TRACK_GAP_PX,
  widthFor,
} from "../board-tracks"

describe("allocateTracks", () => {
  it("gives every stage one track when there are no spare ones", () => {
    expect(allocateTracks([1, 11], 2)).toEqual([1, 1])
  })

  it("hands spare tracks to the stage with the most rows left", () => {
    expect(allocateTracks([1, 11], 5)).toEqual([1, 4])
    expect(allocateTracks([3, 3, 1], 5)).toEqual([2, 2, 1])
  })

  it("never gives a stage more tracks than cards", () => {
    expect(allocateTracks([1, 2], 8)).toEqual([1, 2])
  })

  it("breaks ties in pipeline order", () => {
    expect(allocateTracks([2, 2], 3)).toEqual([2, 1])
  })
})

describe("rowsFor", () => {
  it("is the deepest stage's row count", () => {
    expect(rowsFor([1, 11], [1, 4])).toBe(3)
    expect(rowsFor([0], [1])).toBe(1)
  })
})

describe("track width", () => {
  it("stays between the card minimum and 400px for every track count", () => {
    for (let tracks = 2; tracks <= 16; tracks += 1) {
      // The widest board that still holds this many tracks, just below one more.
      const board = widthFor(tracks + 1) - 1
      const track = (board - (tracks - 1) * TRACK_GAP_PX) / tracks
      expect(track).toBeGreaterThanOrEqual(CARD_MIN_PX)
      expect(track).toBeLessThan(400)
    }
  })
})

describe("boardTrackCss", () => {
  const css = boardTrackCss("board", [1, 11])

  it("starts with one scrolling column per stage, each one track wide", () => {
    expect(
      css.startsWith(
        '[data-board-grid]{grid-template-columns:repeat(2,minmax(var(--board-col),1fr));--board-rows:12;--board-cards:11}[data-stage-index="0"]{--stage-span:1}[data-stage-index="1"]{--stage-span:1}@container',
      ),
    ).toBe(true)
  })

  it("starts at one track per stage and widens in order", () => {
    const widths = [...css.matchAll(/min-width:(\d+)px/g)].map((m) => Number(m[1]))
    expect(widths[0]).toBe(widthFor(2))
    expect(widths).toEqual([...widths].sort((a, b) => a - b))
  })

  it("sets the tracks, the shared rows and each stage's span", () => {
    expect(css).toContain(
      `@container board (min-width:${String(widthFor(5))}px){[data-board-grid]{grid-template-columns:repeat(5,minmax(0,1fr));--board-rows:4;--board-cards:3}[data-stage-index="0"]{--stage-span:1}[data-stage-index="1"]{--stage-span:4}}`,
    )
  })
})
