import "server-only"
import type { Route } from "next"

const RETURN_PATHS = ["/try", "/operator"] as const satisfies readonly Route[]
export type ReturnPath = (typeof RETURN_PATHS)[number]

/** Where sign-in may send someone back to: only the pages that need it, never another site. */
export function safeReturnPath(value: unknown): ReturnPath {
  return RETURN_PATHS.find((path) => path === value) ?? "/try"
}
