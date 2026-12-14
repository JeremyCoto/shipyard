import { CardListSkeleton, MetricTileSkeleton } from "@/components/states/skeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6">
      <div aria-hidden className="flex flex-col gap-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <Skeleton aria-hidden className="h-40 w-full rounded-2xl" />
      <div aria-hidden className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <MetricTileSkeleton key={i} />
        ))}
      </div>
      <CardListSkeleton count={3} label="Loading the factory" />
    </div>
  )
}
