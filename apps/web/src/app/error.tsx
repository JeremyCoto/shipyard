"use client"

import { IntentLink } from "@/components/layout/intent-link"
import { ErrorState } from "@/components/states/error-state"
import { Button } from "@/components/ui/button"

interface PageErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

// Server-side details stay in the server logs; the digest ties this view to them.
export default function PageError({ error, reset }: PageErrorProps) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16 sm:px-6">
      <ErrorState
        title="This page could not load"
        message="The factory data did not come through. It is usually a brief network or database hiccup."
        onRetry={reset}
        headingLevel={1}
        action={
          <Button asChild variant="ghost">
            <IntentLink href="/">Back to the overview</IntentLink>
          </Button>
        }
      />
      {error.digest ? (
        <p className="text-center font-mono text-caption text-text-faint">
          Reference {error.digest}
        </p>
      ) : null}
    </div>
  )
}
