import { Skeleton } from "@/components/ui/skeleton"

function JobCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 rounded-xl border bg-raised p-3.5">
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-3/5" />
      <div className="flex gap-1.5">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-14" />
      </div>
      <div className="flex gap-1">
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
      </div>
    </div>
  )
}

export function MetricTileSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 rounded-2xl border bg-surface p-4">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-20" />
      <Skeleton className="h-6 w-full" />
    </div>
  )
}

/** Loading state for any list of cards; screen readers hear one status message. */
export function CardListSkeleton({
  count = 3,
  label = "Loading jobs",
}: {
  count?: number
  label?: string
}) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </div>
  )
}
