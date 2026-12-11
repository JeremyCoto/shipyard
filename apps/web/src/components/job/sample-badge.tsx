import { FlaskConical } from "lucide-react"

/** Marks seeded demo data so it is never mistaken for a real run. */
export function SampleBadge() {
  return (
    <span
      title="Sample data seeded for the demo. Not counted in metrics."
      className="inline-flex h-5 items-center gap-1 rounded border border-dashed border-border-strong px-1.5 text-2xs font-medium text-text-muted"
    >
      <FlaskConical aria-hidden className="size-3" />
      Sample
    </span>
  )
}
