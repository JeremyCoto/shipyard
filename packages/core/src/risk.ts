/** Risk levels intake can assign, lowest first. */
export const RISK_LEVELS = ["low", "medium", "high"] as const
/** One of {@link RISK_LEVELS}. */
export type RiskLevel = (typeof RISK_LEVELS)[number]

/** Surfaces that add reviewers: user-visible UI and security-sensitive code. */
export const SURFACES = ["ui", "security"] as const
/** One of {@link SURFACES}. */
export type Surface = (typeof SURFACES)[number]

/** Type guard for untrusted input. */
export function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === "string" && (RISK_LEVELS as readonly string[]).includes(value)
}

/**
 * Parses a `SURFACES:` header value: `ui, security` | `ui` | `security` | `none`.
 * Returns the surfaces in canonical order, or null when the value is not one of those forms.
 */
export function parseSurfaces(raw: string): Surface[] | null {
  const value = raw.trim().toLowerCase()
  if (value === "none") return []
  const parts = value.split(",").map((p) => p.trim())
  if (parts.some((p) => !(SURFACES as readonly string[]).includes(p))) return null
  if (new Set(parts).size !== parts.length) return null
  return SURFACES.filter((s) => parts.includes(s))
}

/** Formats surfaces back to the header form. */
export function formatSurfaces(surfaces: readonly Surface[]): string {
  return surfaces.length === 0 ? "none" : SURFACES.filter((s) => surfaces.includes(s)).join(", ")
}
