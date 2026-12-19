"use client"

import { RotateCw, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"

interface ErrorStateProps {
  /** The title's heading level: 1 when the state is the whole page, 2 or 3 inside one. */
  headingLevel?: 1 | 2 | 3
  title?: string
  /** A human sentence, never a stack trace. */
  message: string
  onRetry?: () => void
  /** A second way out, such as a link back to a page that works. */
  action?: ReactNode
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  action,
  headingLevel = 3,
}: ErrorStateProps) {
  const Heading = `h${String(headingLevel)}` as "h1" | "h2" | "h3"
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-xl border border-danger/30 bg-danger/[0.04] px-6 py-12 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-xl bg-danger/6 text-danger">
        <TriangleAlert aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <Heading className="text-headline text-text">{title}</Heading>
        <p className="max-w-sm text-body text-pretty text-text-muted">{message}</p>
      </div>
      {onRetry || action ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onRetry ? (
            <Button variant="outline" onClick={onRetry}>
              <RotateCw aria-hidden />
              Try again
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  )
}
