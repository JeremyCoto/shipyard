import type { ReactElement, ReactNode } from "react"
import { Kbd } from "./kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip"

interface HintProps {
  /** What the control does or what the element means, in one short line. */
  label: ReactNode
  /** The keyboard shortcut, shown as keys after the label. */
  shortcut?: readonly string[]
  side?: "top" | "right" | "bottom" | "left"
  children: ReactElement
}

/**
 * The product's one tooltip: 12 px, after 400 ms, with the shortcut when there is one. On an
 * element that cannot take focus it only helps a pointer, so the same words must also be in
 * the element's accessible name or description.
 */
export function Hint({ label, shortcut, side = "top", children }: HintProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={6}>
        <span>{label}</span>
        {shortcut ? (
          <span className="flex items-center gap-1">
            {shortcut.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </span>
        ) : null}
      </TooltipContent>
    </Tooltip>
  )
}
