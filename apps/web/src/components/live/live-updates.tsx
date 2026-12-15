"use client"

import {
  REALTIME_SUBSCRIBE_STATES,
  type RealtimePostgresChangesPayload,
} from "@supabase/supabase-js"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { startTransition, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { changeKey, describeChange, RecentKeys } from "@/lib/live"
import { getBrowserSupabase } from "@/lib/supabase/browser"
import { cn } from "@/lib/utils"

type Status = "connecting" | "live" | "reconnecting" | "offline"

const REFRESH_DEBOUNCE_MS = 350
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
  const supabase = getBrowserSupabase()
  const [status, setStatus] = useState<Status>(supabase ? "connecting" : "offline")
  const [announcement, setAnnouncement] = useState("")
  const seen = useRef(new RecentKeys())
  const lastChangeAt = useRef(0)
  const pathname = usePathname()
  const search = useSearchParams().toString()

  // A prefetched page may predate a change seen while elsewhere. If one arrived within the
  // prefetch lifetime, refetch the page just opened; it shows at once and settles quietly.
  useEffect(() => {
    if (Date.now() - lastChangeAt.current > PREFETCH_TTL_MS) return
    startTransition(() => {
      router.refresh()
    })
  }, [pathname, search, router])

  useEffect(() => {
    if (!supabase) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let wasDisconnected = false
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

    let channel = supabase.channel("shipyard:all", {
      config: { postgres_changes_options: { wait: true } },
    })
    for (const table of LIVE_TABLES) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange)
    }
    channel.subscribe((state) => {
      if (state === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
        setStatus("live")
        // Changes made while disconnected were not delivered: refetch once.
        if (wasDisconnected) refresh()
        wasDisconnected = false
        return
      }
      wasDisconnected = true
      setStatus(state === REALTIME_SUBSCRIBE_STATES.CLOSED ? "offline" : "reconnecting")
    })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [supabase, router])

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
            status === "live" && "animate-pulse-soft bg-success",
            status === "connecting" && "bg-accent",
            status === "reconnecting" && "bg-warning",
            status === "offline" && "bg-idle",
          )}
        />
        <span>{STATUS_TEXT[status]}</span>
        <span className="sr-only"> updates</span>
      </span>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  )
}
