import { useSyncExternalStore } from "react"

const subscribe = () => () => undefined
const visitorZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
const serverZone = () => "UTC"

/**
 * The visitor's time zone. The server does not know it, so the first paint (and hydration)
 * uses UTC, and the page switches to the visitor's zone right after, without a mismatch.
 */
export function useTimeZone(): string {
  return useSyncExternalStore(subscribe, visitorZone, serverZone)
}
