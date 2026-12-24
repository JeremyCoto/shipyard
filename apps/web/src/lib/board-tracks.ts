/**
 * Board layout on wide screens. The board is one grid of equal tracks, as many as fit at the
 * narrowest card width; each stage gets as many tracks as its cards can use, so a stage with
 * eleven jobs spreads them over several tracks instead of stretching one card across the screen.
 * Rows stay shared across the whole board, so every card keeps the same height.
 *
 * With the card at 256px and a 24px gap, a track is never wider than 396px: just below the width
 * at which one more track would fit.
 */
export const CARD_MIN_PX = 256
export const TRACK_GAP_PX = 24
/** Enough tracks for a 4K screen; wider screens keep this many and widen them. */
const MAX_TRACKS = 16

/**
 * Splits `tracks` between stages holding `counts` cards. Every stage gets one track; each spare
 * track goes to the stage with the most rows left, and never past one track per card.
 */
export function allocateTracks(counts: readonly number[], tracks: number): number[] {
  const spans = counts.map(() => 1)
  for (let spare = tracks - counts.length; spare > 0; spare -= 1) {
    let best = -1
    let bestRows = 1
    counts.forEach((count, i) => {
      const span = spans[i] ?? 1
      const rows = Math.ceil(count / span)
      if (span < count && rows > bestRows) {
        best = i
        bestRows = rows
      }
    })
    if (best < 0) break
    spans[best] = (spans[best] ?? 1) + 1
  }
  return spans
}

/** The rows the board needs when stage `i` spans `spans[i]` tracks. */
export function rowsFor(counts: readonly number[], spans: readonly number[]): number {
  return Math.max(1, ...counts.map((count, i) => Math.ceil(count / (spans[i] ?? 1))))
}

/** The narrowest board, in px, that holds `tracks` cards side by side. */
export function widthFor(tracks: number): number {
  return tracks * CARD_MIN_PX + (tracks - 1) * TRACK_GAP_PX
}

/**
 * The board's layout for stages holding `counts` cards: a base rule, one scrolling column per
 * stage, then container queries from one track per stage up. Each query sets the track count,
 * the shared row count and every stage's span. It is a stylesheet, not inline styles, so the
 * queries can override the base.
 */
export function boardTrackCss(container: string, counts: readonly number[]): string {
  // Narrow boards: one column per stage at its own minimum width, scrolling sideways.
  const rules = [
    `[data-board-grid]{grid-template-columns:repeat(${String(Math.max(counts.length, 1))},minmax(var(--board-col),1fr));--board-rows:${String(
      rowsFor(
        counts,
        counts.map(() => 1),
      ) + 1,
    )};--board-cards:${String(
      rowsFor(
        counts,
        counts.map(() => 1),
      ),
    )}}`,
    counts.map((_, i) => `[data-stage-index="${String(i)}"]{--stage-span:1}`).join(""),
  ]
  for (let tracks = Math.max(counts.length, 1); tracks <= MAX_TRACKS; tracks += 1) {
    const spans = allocateTracks(counts, tracks)
    const rows = rowsFor(counts, spans)
    const grid = `[data-board-grid]{grid-template-columns:repeat(${String(tracks)},minmax(0,1fr));--board-rows:${String(rows + 1)};--board-cards:${String(rows)}}`
    const stages = spans
      .map((span, i) => `[data-stage-index="${String(i)}"]{--stage-span:${String(span)}}`)
      .join("")
    rules.push(
      `@container ${container} (min-width:${String(widthFor(tracks))}px){${grid}${stages}}`,
    )
  }
  return rules.join("")
}
