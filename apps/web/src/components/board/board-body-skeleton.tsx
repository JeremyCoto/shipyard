import { Skeleton } from "@/components/ui/skeleton"

/** The board below its header while jobs load: pipeline, filters and columns. */
export function BoardBodySkeleton() {
  return (
    <div role="status" aria-label="Loading the board" className="flex flex-col gap-8">
      <Skeleton aria-hidden className="h-60 w-full rounded-2xl" />
      <Skeleton aria-hidden className="h-24 w-full rounded-2xl" />
      <div aria-hidden className="flex gap-4 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-80 w-72 shrink-0 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}
