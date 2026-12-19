import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

/** A keyboard key, as shown in tooltips, menus and the command palette. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-(--hairline-strong) bg-bg/50 px-1 font-mono text-caption text-text-muted",
        className,
      )}
      {...props}
    />
  )
}
