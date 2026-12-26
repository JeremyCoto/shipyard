"use client"

import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import Link from "next/link"
import { ErrorState } from "@/components/states/error-state"
import { Button } from "@/components/ui/button"
import "./globals.css"

interface GlobalErrorProps {
  error: unknown
  /** Fetches the data again and re-renders the whole app. */
  retry: () => void
}

/**
 * The last resort when the root layout itself fails. It replaces the layout, so it brings its own
 * document, styles and fonts; the page-level error.tsx handles everything else.
 */
export default function GlobalError({ error, retry }: GlobalErrorProps) {
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <title>Shipyard is unavailable</title>
        <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-4 px-4 py-16 sm:px-6">
          <ErrorState
            title="Shipyard could not load"
            message="The factory data did not come through. It is usually a brief network or database hiccup."
            onRetry={retry}
            headingLevel={1}
            action={
              <Button asChild variant="ghost">
                <Link href="/">Back to the overview</Link>
              </Button>
            }
          />
          {digest ? (
            <p className="text-center font-mono text-caption text-text-faint">Reference {digest}</p>
          ) : null}
        </main>
      </body>
    </html>
  )
}
