import { Bot, ShieldCheck, Sparkles, UserCheck } from "lucide-react"

const STEPS = [
  {
    icon: Sparkles,
    title: "Label an issue",
    body: "Someone with triage rights adds the factory label. Intake decides if it is worth building and how risky it is.",
  },
  {
    icon: Bot,
    title: "Agents spec and build",
    body: "A spec writer sets checkable acceptance criteria; a builder writes code and tests on its own branch.",
  },
  {
    icon: ShieldCheck,
    title: "Scripts gate, agents review",
    body: "Lint, typecheck, tests and build must pass before any reviewer looks. Failures loop back, three rounds at most.",
  },
  {
    icon: UserCheck,
    title: "Merge or ask a human",
    body: "The approver merges only what it would ship itself. Anything touching auth, money or deploys goes to a person.",
  },
] as const

/** The four steps of a job, as a numbered list with hairlines between them. */
export function HowItWorks() {
  return (
    <ol className="divide-y border-t">
      {STEPS.map((step, index) => (
        <li key={step.title} className="flex gap-4 gutter-x py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-raised text-text shadow-card">
            <step.icon aria-hidden className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="flex items-baseline gap-2 text-label font-semibold text-text">
              <span className="font-mono text-caption font-normal text-text-faint">
                {String(index + 1).padStart(2, "0")}
              </span>
              {step.title}
            </h3>
            <p className="text-footnote text-pretty text-text-muted">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
