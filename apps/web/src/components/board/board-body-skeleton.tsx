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
      {/* Same column tracks as the board itself, so nothing shifts when the cards arrive. */}
      <div
        aria-hidden
        className="grid min-h-96 flex-1 grid-cols-[repeat(4,minmax(var(--board-col),1fr))] gap-x-6 overflow-hidden gutter-x [--board-col:min(17rem,80vw)] md:[--board-col:14.5rem]"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="relative flex min-w-0 flex-col gap-3 py-4 not-first:before:absolute not-first:before:inset-y-0 not-first:before:-left-3 not-first:before:border-l not-first:before:border-border"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}
