import { ExternalLink } from "lucide-react"
import { formatDuration, formatUsd } from "@/lib/format"
import type { RunRow } from "@/lib/job-detail"

const tokens = new Intl.NumberFormat("en-US")

/** Every agent and script run of a job, with the cost each one added. */
export function RunTable({ runs }: { runs: readonly RunRow[] }) {
  if (runs.length === 0) return <p className="text-label text-text-muted">No runs yet.</p>
  const total = runs.reduce((sum, r) => sum + r.costUsd, 0)
  // Sample jobs never ran in Actions; the column appears once a run has a link to show.
  const hasRunLinks = runs.some((r) => r.runUrl)
  const headings = ["Round", "Role", "Model", "Outcome", "Tokens", "Cost", "Duration"]
  return (
    <div
      role="region"
      aria-label="Agent runs"
      tabIndex={0}
      className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <table className="w-full min-w-[40rem] text-left text-label">
        <thead className="border-y text-caption text-text-muted">
          <tr>
            {(hasRunLinks ? [...headings, "Run"] : headings).map((h) => (
              <th key={h} scope="col" className="px-3 py-3 font-medium first:pl-0 last:pr-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {runs.map((run) => (
            <tr key={run.id} className="transition-colors hover:bg-white/[0.02]">
              <td className="py-3 pr-3 font-mono tabular-nums">{run.round}</td>
              <th scope="row" className="px-3 py-3 font-medium text-text">
                {run.role}
              </th>
              <td className="px-3 py-3 font-mono text-footnote text-text-muted">{run.model}</td>
              <td className="px-3 py-3 font-mono text-footnote">{run.outcome}</td>
              <td className="px-3 py-3 font-mono tabular-nums">{tokens.format(run.tokens)}</td>
              <td className="px-3 py-3 font-mono tabular-nums">{formatUsd(run.costUsd)}</td>
              <td className="px-3 py-3 font-mono tabular-nums">
                {run.durationSeconds === null ? "—" : formatDuration(run.durationSeconds)}
              </td>
              {hasRunLinks ? (
                <td className="py-3 pl-3">
                  {run.runUrl ? (
                    <a
                      href={run.runUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
                    >
                      Actions <ExternalLink aria-hidden className="size-3" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className="text-text-faint">—</span>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t">
          <tr>
            <th
              scope="row"
              colSpan={5}
              className="px-3 py-3 text-right text-caption font-medium text-text-muted"
            >
              Total
            </th>
            <td className="px-3 py-3 font-mono font-medium tabular-nums">{formatUsd(total)}</td>
            <td colSpan={hasRunLinks ? 2 : 1} />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
