import { FlaskConical } from "lucide-react"

/** Marks seeded demo data so it is never mistaken for a real run. */
export function SampleBadge() {
  return (
    <span
      title="Sample data seeded for the demo. Not counted in metrics."
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-dashed border-border-strong px-2 text-footnote font-medium text-text-muted"
    >
      <FlaskConical aria-hidden className="size-3.5" />
      Sample
    </span>
  )
}
