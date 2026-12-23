import { formatUsd } from "@/lib/format"
import { TRY_LIMITS } from "@/lib/try/templates"
import { cn } from "@/lib/utils"
import type { OperatorSnapshot } from "@/server/operator/service"

const BLOCKED: Record<NonNullable<OperatorSnapshot["blockedBy"]>, string> = {
  paused: "Paused by the kill switch",
  spend_cap: "Total cap reached",
  budget: "Daily budget used",
}

/** The factory's state in one hairline row: admissions, load, spend and /try traffic. */
export function OperatorStatus({ snapshot: s }: { snapshot: OperatorSnapshot }) {
  const cap = s.settings.totalBudgetUsd
  const items = [
    {
      label: "Admissions",
      value: s.blockedBy ? "Stopped" : "Open",
      detail: s.blockedBy ? BLOCKED[s.blockedBy] : "New jobs start when a slot is free",
      alert: s.blockedBy !== null,
    },
    {
      label: "In flight",
      value: `${String(s.active)} of ${String(s.settings.concurrency)}`,
      detail: `${String(s.queued)} queued`,
      alert: false,
    },
    {
      label: "Spent today",
      value: formatUsd(s.spentTodayUsd),
      detail: `of ${formatUsd(s.settings.dailyBudgetUsd)} a day`,
      alert: s.spentTodayUsd >= s.settings.dailyBudgetUsd,
    },
    {
      label: "Spent in total",
      value: formatUsd(s.spentTotalUsd),
      detail: cap === null ? "No total cap" : `of ${formatUsd(cap)} cap`,
      alert: cap !== null && s.spentTotalUsd >= cap,
    },
    {
      label: "Try requests",
      value: `${String(s.tryRequestsToday)} of ${String(TRY_LIMITS.dailyTotal)}`,
      detail: "in the last 24 hours",
      alert: false,
    },
  ]
  return (
    <dl className="grid grid-cols-2 gutter-x md:grid-cols-5">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cn(
            "flex min-w-0 flex-col gap-1 py-4 md:px-6 md:first:pl-0",
            i > 0 && "md:border-l",
            i % 2 === 1 && "border-l pl-4 md:pl-6",
            i >= 2 && "border-t md:border-t-0",
          )}
        >
          <dt className="text-label text-text-muted">{item.label}</dt>
          <dd className={cn("text-figure tabular-nums", item.alert ? "text-danger" : "text-text")}>
            {item.value}
          </dd>
          <dd className="truncate text-footnote text-text-muted">{item.detail}</dd>
        </div>
      ))}
    </dl>
  )
}
