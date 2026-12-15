import { Skeleton } from "@/components/ui/skeleton"

/** The board below its header while jobs load, in the same bands: pipeline, toolbar, columns. */
export function BoardBodySkeleton() {
  return (
    <div role="status" aria-label="Loading the board" className="flex flex-1 flex-col">
      <div aria-hidden className="flex flex-col gap-4 border-b canvas-dots gutter-x pt-5 pb-8">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
      <div aria-hidden className="flex items-center gap-2 border-b gutter-x py-2">
        <Skeleton className="h-8 w-56 rounded-lg" />
        <Skeleton className="h-8 w-24 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-lg" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      <div aria-hidden className="flex min-h-96 flex-1 overflow-hidden gutter-x">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="flex w-[min(17rem,80vw)] flex-none flex-col gap-3 border-l px-3 py-4 first:border-l-0 md:w-auto md:min-w-58 md:flex-1"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}
