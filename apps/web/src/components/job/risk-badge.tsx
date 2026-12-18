import type { RiskLevel } from "@shipyard/core"
import { ShieldAlert, ShieldCheck, ShieldHalf } from "lucide-react"
import { cn } from "@/lib/utils"

const RISK = {
  low: {
    label: "Low risk",
    Icon: ShieldCheck,
    className: "text-text-muted border-(--hairline-strong)",
  },
  // Risk reads by its shield glyph and label; it is not a failure, so it stays neutral.
  medium: {
    label: "Medium risk",
    Icon: ShieldHalf,
    className: "text-text border-(--hairline-strong)",
  },
  high: { label: "High risk", Icon: ShieldAlert, className: "text-text border-border-strong" },
} as const

export function RiskBadge({ risk, className }: { risk: RiskLevel | null; className?: string }) {
  if (risk === null) return null
  const { label, Icon, className: tone } = RISK[risk]
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-footnote font-medium",
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  )
}
