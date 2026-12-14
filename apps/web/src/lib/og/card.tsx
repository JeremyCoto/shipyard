import type { ReactElement } from "react"
import { PALETTE } from "@/lib/palette"

// Open Graph images use inline styles: ImageResponse supports only a subset of CSS.
export const OG_SIZE = { width: 1200, height: 630 }

const COLOR = {
  bg: PALETTE.bg,
  surface: PALETTE.raised,
  border: PALETTE["border-strong"],
  text: PALETTE.text,
  muted: PALETTE["text-muted"],
  accent: PALETTE.accent,
}

const STAGES = ["Intake", "Spec", "Build", "Gate", "Review", "Approve", "Merge"]

export function OgCard({
  eyebrow,
  title,
  footer,
}: {
  eyebrow: string
  title: string
  footer: string
}): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: COLOR.bg,
        color: COLOR.text,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, color: COLOR.muted }}
      >
        <div style={{ width: 18, height: 18, borderRadius: 9, background: COLOR.accent }} />
        {eyebrow}
      </div>
      <div
        style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.12, maxWidth: 1000 }}
      >
        {title}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", gap: 12 }}>
          {STAGES.map((stage) => (
            <div
              key={stage}
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: 12,
                border: `2px solid ${COLOR.border}`,
                background: COLOR.surface,
                fontSize: 24,
                color: COLOR.muted,
              }}
            >
              {stage}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: COLOR.muted }}>{footer}</div>
      </div>
    </div>
  )
}
