/** Which token pairs must meet which WCAG level. The test reads the real values from globals.css. */

export const SURFACES = ["bg", "surface", "raised", "raised-hover"] as const

/** Used as body or label text. */
export const TEXT_TOKENS = ["text", "text-muted", "text-faint"] as const

/** Used as text on chips and badges, so they need text contrast too. */
export const STATE_TOKENS = ["accent", "success", "warning", "danger", "merged"] as const

/** Focus ring and similar non-text UI. */
export const UI_TOKENS = ["accent"] as const
