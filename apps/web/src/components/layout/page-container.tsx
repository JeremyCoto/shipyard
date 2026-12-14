import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Full-width page body with the shell's gutters. */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex w-full flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8", className)}>
      {children}
    </div>
  )
}
