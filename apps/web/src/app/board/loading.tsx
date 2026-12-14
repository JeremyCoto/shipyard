import { CardListSkeleton } from "@/components/states/skeletons"
import { Skeleton } from "@/components/ui/skeleton"

export default function BoardLoading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <Skeleton aria-hidden className="h-9 w-1/2" />
      <Skeleton aria-hidden className="h-32 w-full rounded-2xl" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="w-72 shrink-0 rounded-2xl border bg-surface p-3">
            <CardListSkeleton count={2} label={i === 0 ? "Loading the board" : "Loading"} />
          </div>
        ))}
      </div>
    </div>
  )
}
