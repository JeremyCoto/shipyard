import { FlaskConical } from "lucide-react"
import { cn } from "@/lib/utils"

/** Marks seeded demo data so it is never mistaken for a real run. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      title="Sample data seeded for the demo. Not counted in metrics."
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-dashed border-border-strong px-2 text-footnote font-medium text-text-muted",
        className,
      )}
    >
      <FlaskConical aria-hidden className="size-3.5" />
      Sample
    </span>
  )
}
