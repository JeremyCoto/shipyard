import { FlaskConical } from "lucide-react"
import { cn } from "@/lib/utils"
import { Hint } from "@/components/ui/hint"

/** Marks seeded example data so it is never mistaken for a real run. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <Hint label="Example data from the seed. Never counted in metrics.">
      <span
        className={cn(
          "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-dashed border-border-strong px-2 text-footnote font-medium text-text-muted",
          className,
        )}
      >
        <FlaskConical aria-hidden className="size-3.5" />
        Sample
      </span>
    </Hint>
  )
}
