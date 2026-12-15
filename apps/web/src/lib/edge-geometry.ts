// Pure geometry for the architecture diagram's connectors, in the diagram's own coordinates.

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface EdgeShape {
  /** SVG path from the source node to the target node. */
  d: string
  /** Where the label sits: on the line, halfway between the two nodes. */
  label: { x: number; y: number }
}

/** Shared width two nodes need to be joined by a straight vertical line. */
const MIN_OVERLAP = 16

// Half-pixel positions keep a 1px stroke on one row of device pixels.
const crisp = (n: number) => Math.round(n) + 0.5

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)

/**
 * Joins two stacked nodes from the facing edges. Nodes that share enough width get a straight
 * line through the middle of what they share; others get a smooth S-curve.
 */
export function edgeShape(from: Box, to: Box): EdgeShape {
  const fromIsAbove = from.top < to.top
  const y1 = fromIsAbove ? from.bottom : from.top
  const y2 = fromIsAbove ? to.top : to.bottom
  const yMid = Math.round((y1 + y2) / 2)
  const lo = Math.max(from.left, to.left)
  const hi = Math.min(from.right, to.right)
  if (hi - lo >= MIN_OVERLAP) {
    const x = crisp((lo + hi) / 2)
    return { d: `M${x} ${y1} L${x} ${y2}`, label: { x: Math.round(x), y: yMid } }
  }
  const x1 = crisp(
    clamp((to.left + to.right) / 2, from.left + MIN_OVERLAP, from.right - MIN_OVERLAP),
  )
  const x2 = crisp(
    clamp((from.left + from.right) / 2, to.left + MIN_OVERLAP, to.right - MIN_OVERLAP),
  )
  return {
    d: `M${x1} ${y1} C${x1} ${yMid} ${x2} ${yMid} ${x2} ${y2}`,
    label: { x: Math.round((x1 + x2) / 2), y: yMid },
  }
}

/**
 * Nudges labels that share a gap between two bands alternately up and down, left to right,
 * so neighbours never sit on the same line.
 */
export function staggerLabels<T extends { label: { x: number; y: number } }>(
  shapes: readonly T[],
  offset: number,
): T[] {
  const rows = new Map<number, T[]>()
  for (const shape of shapes) rows.set(shape.label.y, [...(rows.get(shape.label.y) ?? []), shape])
  const shifted = new Map<T, number>()
  for (const row of rows.values()) {
    ;[...row]
      .sort((a, b) => a.label.x - b.label.x)
      .forEach((shape, i) => shifted.set(shape, i % 2 === 0 ? -offset : offset))
  }
  return shapes.map((shape) => ({
    ...shape,
    label: { x: shape.label.x, y: shape.label.y + (shifted.get(shape) ?? 0) },
  }))
}
