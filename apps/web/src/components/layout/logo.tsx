import { cn } from "@/lib/utils"

/** The Shipyard mark: a slipway with a hull rising from it. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("size-5", className)}>
      <path d="M3 17h18l-2.5 4h-13z" fill="currentColor" opacity="0.35" />
      <path
        d="M6 15V9l6-6 6 6v6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 3v12" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}
