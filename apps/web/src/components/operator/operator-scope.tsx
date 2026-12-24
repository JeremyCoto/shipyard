const PARTS = [
  {
    title: "Admissions",
    body: "Stops or resumes new jobs. Labelled issues wait in the queue; jobs already running finish.",
  },
  { title: "Capacity", body: "How many jobs may run at the same time." },
  { title: "Budgets", body: "A daily limit and a lifetime cap on model spend." },
  {
    title: "Failed effects and deliveries",
    body: "GitHub effects that ran out of retries, to queue again, and the latest webhooks.",
  },
] as const

/** What the operator console holds, described without any of its data or controls. */
export function OperatorScope() {
  return (
    <ul
      aria-label="What this page holds"
      className="hairline-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
    >
      {PARTS.map((part) => (
        <li key={part.title} className="flex flex-col gap-1 py-4">
          <p className="text-label font-medium text-text">{part.title}</p>
          <p className="text-footnote text-pretty text-text-muted">{part.body}</p>
        </li>
      ))}
    </ul>
  )
}
