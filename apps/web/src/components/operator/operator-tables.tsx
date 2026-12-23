import type { OutboxRow, WebhookDeliveryRow } from "@shipyard/db"
import { RelativeTime } from "@/components/job/relative-time"
import { RetryButton } from "./retry-button"

function Table({
  label,
  headings,
  children,
}: {
  label: string
  headings: string[]
  children: React.ReactNode
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <table className="w-full min-w-[40rem] text-left text-label">
        <thead className="border-y text-caption text-text-muted">
          <tr>
            {headings.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-3 py-3 font-medium first:pl-0 last:pr-0 last:text-right"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  )
}

/** Effects that ran out of attempts. Each can be sent back to the queue. */
export function DeadEffects({ rows, now }: { rows: readonly OutboxRow[]; now: Date }) {
  if (rows.length === 0)
    return (
      <p className="text-label text-text-muted">
        No dead effects: every effect ran or is still retrying.
      </p>
    )
  return (
    <Table
      label="Dead effects"
      headings={["Effect", "Attempts", "Last error", "Created", "Action"]}
    >
      {rows.map((row) => (
        <tr key={row.id}>
          <th scope="row" className="py-3 pr-3 font-mono text-footnote font-medium text-text">
            {row.kind}
          </th>
          <td className="px-3 py-3 font-mono tabular-nums">{row.attempts}</td>
          <td
            className="max-w-[28rem] truncate px-3 py-3 text-text-muted"
            title={row.lastError ?? ""}
          >
            {row.lastError ?? "—"}
          </td>
          <td className="px-3 py-3">
            <RelativeTime at={row.createdAt} now={now} />
          </td>
          <td className="py-3 pl-3">
            <RetryButton id={row.id} label={row.kind} />
          </td>
        </tr>
      ))}
    </Table>
  )
}

/** The latest webhook deliveries GitHub sent, as recorded before any handling. */
export function RecentDeliveries({
  rows,
  now,
}: {
  rows: readonly WebhookDeliveryRow[]
  now: Date
}) {
  if (rows.length === 0) return <p className="text-label text-text-muted">No deliveries yet.</p>
  return (
    <Table label="Recent deliveries" headings={["Event", "Status", "Delivery", "Received"]}>
      {rows.map((row) => (
        <tr key={row.deliveryId}>
          <th scope="row" className="py-3 pr-3 font-mono text-footnote font-medium text-text">
            {row.action ? `${row.event}.${row.action}` : row.event}
          </th>
          <td
            className={
              row.status === "failed" ? "px-3 py-3 text-danger" : "px-3 py-3 text-text-muted"
            }
          >
            {row.status}
            {row.error ? <span className="sr-only">: {row.error}</span> : null}
          </td>
          <td className="px-3 py-3 font-mono text-footnote text-text-muted">
            {row.deliveryId.slice(0, 8)}
          </td>
          <td className="py-3 pl-3 text-right">
            <RelativeTime at={row.receivedAt} now={now} />
          </td>
        </tr>
      ))}
    </Table>
  )
}
