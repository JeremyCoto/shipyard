import { InlineCode } from "@/components/job/inline-code"

/** The ways a person answers, word for word what the webhook accepts; `short` fits one row. */
export const ANSWER_STEPS = [
  {
    title: "Answer the author's question",
    body: "When intake asked for more information, the issue's author replies on the issue. Intake reads the issue again on its own.",
    short: "The author replies on the issue; intake reads it again.",
  },
  {
    title: "Ask for changes",
    body: "Comment `/factory feedback <what to change>` on the issue. The builder starts one more round with your note.",
    short: "`/factory feedback <what to change>` starts one more round.",
  },
  {
    title: "Approve",
    body: "Merge the pull request on GitHub. The job moves to Done as merged.",
    short: "Merge the pull request on GitHub; the job moves to Done.",
  },
  {
    title: "Retry or reject",
    body: "`/factory retry` starts again whatever failed for reasons outside the issue. `/factory reject <reason>` closes the job.",
    short: "`/factory retry` after an outside failure, `/factory reject <reason>` to close.",
  },
] as const

/**
 * How a person answers the factory, word for word what the webhook accepts. The slash commands
 * need write access to the repository; anyone else's are ignored.
 */
export function AnswerGuide() {
  return (
    <section aria-labelledby="answer-guide" className="flex flex-col gap-3">
      <h3 id="answer-guide" className="text-label font-medium text-text">
        How a person answers
      </h3>
      <p className="text-footnote text-pretty text-text-muted">
        This inbox lists every job the factory paused, the longest wait first. People answer on
        GitHub, on the job&apos;s issue or pull request; this page updates on its own.
      </p>
      <ol className="divide-y border-y">
        {ANSWER_STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3 py-3">
            <span className="font-mono text-caption text-text-faint">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-label font-medium text-text">{step.title}</p>
              <p className="text-footnote text-pretty text-text-muted">
                <InlineCode text={step.body} />
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-footnote text-text-muted">
        Slash commands count only from people with write access to the repository.
      </p>
    </section>
  )
}
