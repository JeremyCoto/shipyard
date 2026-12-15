"use client"

import Link from "next/link"
import { useState, type ComponentProps } from "react"

type IntentLinkProps = Omit<ComponentProps<typeof Link>, "prefetch">

/**
 * A link that prefetches its whole page once the visitor shows intent: pointer over it, focus
 * or touch (Next.js "hover-triggered prefetch" pattern). Every page is dynamic, so prefetching
 * whatever is merely visible would render several pages per visit that nobody opens.
 */
export function IntentLink({ onPointerEnter, onFocus, onTouchStart, ...props }: IntentLinkProps) {
  const [intent, setIntent] = useState(false)
  return (
    <Link
      {...props}
      prefetch={intent}
      onPointerEnter={(event) => {
        setIntent(true)
        onPointerEnter?.(event)
      }}
      onFocus={(event) => {
        setIntent(true)
        onFocus?.(event)
      }}
      onTouchStart={(event) => {
        setIntent(true)
        onTouchStart?.(event)
      }}
    />
  )
}
