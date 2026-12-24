import type { ComponentProps } from "react"
import type { ExtraProps } from "react-markdown"
import { cn } from "@/lib/utils"

/**
 * A code block that scrolls sideways when a line is long. It takes focus so keyboard users can
 * scroll it too (WCAG 2.1.1); Shiki's own class and inline colours are kept as they come.
 */
export function CodeBlock({ node: _node, ...props }: ComponentProps<"pre"> & ExtraProps) {
  return (
    <pre
      {...props}
      tabIndex={0}
      className={cn(
        props.className,
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
      )}
    />
  )
}
