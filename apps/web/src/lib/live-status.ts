import { useSyncExternalStore } from "react"

export type LiveStatus = "connecting" | "live" | "reconnecting" | "offline"

// One Realtime connection lives in the top bar; anything else that shows its state reads it here.
let current: LiveStatus = "connecting"
const listeners = new Set<() => void>()

export function setLiveStatus(status: LiveStatus): void {
  if (status === current) return
  current = status
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The Realtime connection's state; "connecting" on the server and before the first update. */
export function useLiveStatus(): LiveStatus {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => "connecting",
  )
}
