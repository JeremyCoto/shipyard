"use client"

import { RotateCw, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ErrorStateProps {
  title?: string
  /** A human sentence, never a stack trace. */
  message: string
  onRetry?: () => void
}

export function ErrorState({ title = "Something went wrong", message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-xl border border-danger/30 bg-danger/[0.04] px-6 py-12 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-xl bg-danger/6 text-danger">
        <TriangleAlert aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-headline text-text">{title}</h3>
        <p className="max-w-sm text-body text-pretty text-text-muted">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden />
          Try again
        </Button>
      )}
    </div>
  )
}
