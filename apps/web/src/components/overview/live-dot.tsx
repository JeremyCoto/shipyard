"use client"

import { useLiveStatus } from "@/lib/live-status"
import { cn } from "@/lib/utils"

/**
 * Green only while Realtime is connected; a neutral ring otherwise. The mark always takes its
 * place, so the eyebrow never shifts when the connection lands.
 */
export function LiveDot() {
  const status = useLiveStatus()
  return (
    <span
      aria-hidden
      data-live-dot={status}
      className={cn(
        "size-1.5 rounded-full transition-colors duration-200",
        status === "live" ? "bg-live" : "border border-text-faint",
      )}
    />
  )
}
