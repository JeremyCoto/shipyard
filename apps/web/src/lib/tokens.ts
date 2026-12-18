/** Which token pairs must meet which WCAG level. The test reads the real values from globals.css. */

export const SURFACES = ["bg", "surface", "raised", "raised-hover"] as const

/** Used as body or label text. */
export const TEXT_TOKENS = ["text", "text-muted", "text-faint"] as const

/** The hues that appear as text: the live dot and the stage tones. */
export const STATE_TOKENS = ["live", "active", "success", "warning", "danger", "merged"] as const

/** Focus ring and similar non-text UI. */
export const UI_TOKENS = ["focus", "flow"] as const
