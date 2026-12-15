"use client"

import { ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { SOURCE_UNAVAILABLE, SOURCE_URL } from "@/lib/nav"
import { cn } from "@/lib/utils"

interface SourceLinkProps {
  className?: string
  children: ReactNode
  /** Adds the external-link arrow at the end of the row. */
  arrow?: boolean
}

/**
 * Opens the repository on GitHub. While the repository is private it renders as a disabled
 * control with a tooltip, so nobody lands on a 404.
 */
export function SourceLink({ className, children, arrow = false }: SourceLinkProps) {
  if (SOURCE_URL) {
    return (
      <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={className}>
        {children}
        {arrow ? (
          <ArrowUpRight
            aria-hidden
            className="ml-auto size-4 text-text-faint transition-colors group-hover:text-text"
          />
        ) : null}
        <span className="sr-only"> (opens GitHub)</span>
      </a>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-disabled="true"
          aria-describedby="source-unavailable"
          className={cn(className, "cursor-not-allowed opacity-60")}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{SOURCE_UNAVAILABLE}</TooltipContent>
      <span id="source-unavailable" className="sr-only">
        {SOURCE_UNAVAILABLE}
      </span>
    </Tooltip>
  )
}
