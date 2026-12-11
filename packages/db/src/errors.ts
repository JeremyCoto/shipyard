/** A database call failed for a reason the caller can act on. */
export class DatabaseError extends Error {
  override readonly name = "DatabaseError"
  constructor(
    readonly code: "not_found" | "transition_rejected" | "conflict",
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options)
  }
}

/** Pulls the Postgres error message out of a driver error (postgres.js or PGlite). */
export function postgresMessage(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as { cause?: unknown }).cause
    return cause instanceof Error ? cause.message : error.message
  }
  return String(error)
}
