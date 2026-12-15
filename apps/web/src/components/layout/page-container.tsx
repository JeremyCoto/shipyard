import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The page body: full-width bands stacked top to bottom, each one separated by a hairline.
 * It grows to fill the main area, so pages like the board can stretch to the bottom edge.
 */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn("flex w-full flex-1 flex-col", className)}>{children}</div>
}
