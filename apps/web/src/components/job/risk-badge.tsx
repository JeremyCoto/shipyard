import type { RiskLevel } from "@shipyard/core"
import { ShieldAlert, ShieldCheck, ShieldHalf } from "lucide-react"
import { cn } from "@/lib/utils"

const RISK = {
  low: { label: "Low risk", Icon: ShieldCheck, className: "text-text-muted border-border-strong" },
  medium: { label: "Medium risk", Icon: ShieldHalf, className: "text-warning border-warning/40" },
  high: { label: "High risk", Icon: ShieldAlert, className: "text-danger border-danger/40" },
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
