const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const usdSmall = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})

/** Costs under a dollar keep three decimals so cheap runs are not shown as $0.00. */
export function formatUsd(value: number): string {
  return value > 0 && value < 1 ? usdSmall.format(value) : usd.format(value)
}

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Compact duration such as "45s", "12m", "3h 05m" or "2d 4h". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s < MINUTE) return `${String(s)}s`
  if (s < HOUR) return `${String(Math.floor(s / MINUTE))}m`
  if (s < DAY) {
    const h = Math.floor(s / HOUR)
    const m = Math.floor((s % HOUR) / MINUTE)
    return `${String(h)}h ${String(m).padStart(2, "0")}m`
  }
  return `${String(Math.floor(s / DAY))}d ${String(Math.floor((s % DAY) / HOUR))}h`
}

/** Seconds between two ISO timestamps; `end` defaults to `now`. */
export function elapsedSeconds(startIso: string, endIso: string | null, now: Date): number {
  const end = endIso ? Date.parse(endIso) : now.getTime()
  return (end - Date.parse(startIso)) / 1000
}

export function formatPercent(part: number, total: number): string {
  if (total === 0) return "—"
  return `${String(Math.round((part / total) * 100))}%`
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7)
}

/** What a job's age means at its stage: finished, still waiting to start, paused on a person, or working. */
export function ageLabel(stage: string, finished: boolean): string {
  if (finished) return "Took"
  if (stage === "queued") return "Waiting for"
  if (stage === "needs_human" || stage === "needs_info") return "Open for"
  return "Running for"
}

/** How long ago something happened, in its largest unit: "just now", "5m ago", "3h ago". */
export function formatAgo(iso: string, now: Date): string {
  const s = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 1000))
  if (s < MINUTE) return "just now"
  if (s < HOUR) return `${String(Math.floor(s / MINUTE))}m ago`
  if (s < DAY) return `${String(Math.floor(s / HOUR))}h ago`
  return `${String(Math.floor(s / DAY))}d ago`
}

const EXACT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  hour12: false,
  timeZone: "UTC",
})

/** The exact moment, for the tooltip behind a relative time: "Dec 19, 2026, 21:06 UTC". */
export function formatExact(iso: string): string {
  return `${EXACT.format(new Date(iso))} UTC`
}
