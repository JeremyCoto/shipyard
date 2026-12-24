import { CircleCheck, CirclePause, Clock } from "lucide-react"
import type { ReactNode } from "react"
import { LocalMoment } from "@/components/ui/local-moment"
import { TRY_LIMITS } from "@/lib/try/templates"
import { cn } from "@/lib/utils"

type Availability = "paused" | "spend_cap" | "budget" | "daily_limit" | null

const STATE: Record<Exclude<Availability, null>, string> = {
  paused: "Paused",
  spend_cap: "Spending cap reached",
  budget: "Today's budget used",
  daily_limit: "Today's requests taken",
}

interface FactoryStatusProps {
  availability: Availability
  requestsToday: number
  signedIn: boolean
  retryAt: string | null
  now: Date
}

/** Three facts in one hairline row: is it open, how busy today, and when you can ask. */
export function FactoryStatus({
  availability,
  requestsToday,
  signedIn,
  retryAt,
  now,
}: FactoryStatusProps) {
  const open = availability === null
  const items: { label: string; value: ReactNode; icon: typeof Clock }[] = [
    {
      label: "Taking requests",
      value: open ? "Open" : STATE[availability],
      icon: open ? CircleCheck : CirclePause,
    },
    {
      label: "Requests in the last 24 hours",
      value: `${String(requestsToday)} of ${String(TRY_LIMITS.dailyTotal)}`,
      icon: Clock,
    },
    {
      label: "Your next request",
      value: !signedIn ? (
        "After you sign in"
      ) : retryAt ? (
        <LocalMoment at={retryAt} mode="until" now={now} />
      ) : (
        "Now"
      ),
      icon: Clock,
    },
  ]
  return (
    <dl className="grid grid-cols-1 gutter-x sm:grid-cols-3">
      {items.map(({ label, value, icon: Icon }, i) => (
        <div
          key={label}
          className={cn(
            "flex min-w-0 flex-col gap-1 py-4",
            i > 0 && "border-t sm:border-t-0 sm:border-l sm:pl-6",
            i < items.length - 1 && "sm:pr-6",
          )}
        >
          <dt className="text-label text-text-muted">{label}</dt>
          <dd className="flex items-center gap-2 text-body font-medium text-text tabular-nums">
            <Icon aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-text-muted" />
            <span className="truncate">{value}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
