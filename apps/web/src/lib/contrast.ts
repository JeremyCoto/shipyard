/** WCAG 2.2 relative luminance and contrast ratio for #rrggbb colors. */

function channel(value: number): number {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!match) throw new Error(`Expected #rrggbb, got ${hex}`)
  const [r, g, b] = [match[1], match[2], match[3]].map((h) =>
    channel(Number.parseInt(h ?? "0", 16)),
  )
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05)
}

/** WCAG 2.2 AA minimums. */
export const AA_TEXT = 4.5
export const AA_UI = 3
