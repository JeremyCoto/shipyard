"use client"

import {
  REALTIME_SUBSCRIBE_STATES,
  type RealtimePostgresChangesPayload,
} from "@supabase/realtime-js"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { startTransition, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { changeKey, describeChange, RecentKeys } from "@/lib/live"
import { setLiveStatus } from "@/lib/live-status"
import { getBrowserRealtime } from "@/lib/supabase/browser"
import { cn } from "@/lib/utils"

const STATUSES = ["connecting", "live", "reconnecting", "offline"] as const
type Status = (typeof STATUSES)[number]

const REFRESH_DEBOUNCE_MS = 350
/** A first connection that takes longer than this is reported as offline until it lands. */
const CONNECT_TIMEOUT_MS = 10_000
/** How long Next.js keeps a fully prefetched page (staleTimes.static, 5 minutes by default). */
const PREFETCH_TTL_MS = 5 * 60 * 1000
const LIVE_TABLES = ["jobs", "agent_runs", "job_events"] as const

interface LiveUpdatesProps {
  className?: string
}

const STATUS_TEXT: Record<Status, string> = {
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  offline: "Offline",
}

/**
 * Realtime is an invalidation signal, not a second source of truth: a change re-renders the
 * page on the server (router.refresh), so what you see always matches the database.
 * Bursts are debounced, duplicates are ignored and a reconnect refetches what was missed.
 */
export function LiveUpdates({ className }: LiveUpdatesProps) {
  const router = useRouter()
  const realtime = getBrowserRealtime()
  const [status, setStatus] = useState<Status>(realtime ? "connecting" : "offline")
  const [announcement, setAnnouncement] = useState("")
  const seen = useRef(new RecentKeys())
  const lastChangeAt = useRef(0)
  const pathname = usePathname()
  const search = useSearchParams().toString()

  useEffect(() => {
    setLiveStatus(status)
  }, [status])

  // A prefetched page may predate a change seen while elsewhere. If one arrived within the
  // prefetch lifetime, refetch the page just opened; it shows at once and settles quietly.
  useEffect(() => {
    if (Date.now() - lastChangeAt.current > PREFETCH_TTL_MS) return
    startTransition(() => {
      router.refresh()
    })
  }, [pathname, search, router])

  useEffect(() => {
    if (!realtime) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let wasDisconnected = false
    // "Reconnecting" only after a real drop: failed attempts before the first connection are
    // still connecting. Callbacks after cleanup (a remount in development) are ignored.
    let connectedOnce = false
    let disposed = false
    const connectTimer = setTimeout(() => {
      if (!connectedOnce && !disposed) setStatus("offline")
    }, CONNECT_TIMEOUT_MS)
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        startTransition(() => {
          router.refresh()
        })
      }, REFRESH_DEBOUNCE_MS)
    }
    const onChange = (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      const change = {
        table: payload.table,
        eventType: payload.eventType,
        commit_timestamp: payload.commit_timestamp,
        new: payload.new,
      }
      if (!seen.current.add(changeKey(change))) return
      lastChangeAt.current = Date.now()
      refresh()
      const message = describeChange(change)
      if (message) {
        setAnnouncement(message)
        toast(message, { id: "live-update" })
      }
    }

    let channel = realtime.channel("shipyard:all", {
      config: { postgres_changes_options: { wait: true } },
    })
    for (const table of LIVE_TABLES) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange)
    }
    channel.subscribe((state) => {
      if (disposed) return
      if (state === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
        connectedOnce = true
        clearTimeout(connectTimer)
        setStatus("live")
        // Changes made while disconnected were not delivered: refetch once.
        if (wasDisconnected) refresh()
        wasDisconnected = false
        return
      }
      if (!connectedOnce) return
      wasDisconnected = true
      setStatus(state === REALTIME_SUBSCRIBE_STATES.CLOSED ? "offline" : "reconnecting")
    })

    return () => {
      disposed = true
      clearTimeout(connectTimer)
      clearTimeout(timer)
      void realtime.removeChannel(channel)
    }
  }, [realtime, router])

  return (
    <>
      <span
        data-volatile
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-caption font-medium text-text-muted",
          className,
        )}
      >
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full",
            // Green means connected and nothing else; every other state is a neutral shape.
            status === "live" && "bg-live motion-safe:animate-pulse-soft",
            status === "connecting" && "border border-text-muted",
            status === "reconnecting" && "border border-text-muted motion-safe:animate-pulse-soft",
            status === "offline" && "bg-idle",
          )}
        />
        {/* Every label shares one grid cell, so the badge is as wide as the longest and never
            resizes (no layout shift) when the connection state changes. */}
        <span className="inline-grid">
          {STATUSES.map((s) => (
            <span
              key={s}
              aria-hidden={s !== status}
              className={cn("[grid-area:1/1]", s !== status && "invisible")}
            >
              {STATUS_TEXT[s]}
            </span>
          ))}
        </span>
        <span className="sr-only"> updates</span>
      </span>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  )
}
