/** Which token pairs must meet which WCAG level. The test reads the real values from globals.css. */

export const SURFACES = ["bg", "surface", "raised", "raised-hover"] as const

/** Used as body or label text. */
export const TEXT_TOKENS = ["text", "text-muted", "text-faint"] as const

/** The only two hues: the live dot and the muted red for a real blocker. Both appear as text. */
export const STATE_TOKENS = ["live", "danger"] as const

/** Focus ring and similar non-text UI. */
export const UI_TOKENS = ["focus"] as const
