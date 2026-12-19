import { MessageCircleQuestion } from "lucide-react"
import { Hint } from "@/components/ui/hint"
import { cn } from "@/lib/utils"
import type { WaitingAsk } from "@/lib/waiting"
import { InlineCode } from "./inline-code"

interface WaitingAskLineProps {
  ask: WaitingAsk
  className?: string
}

/** The one line a list or a card shows for a paused job: the question, or why it stopped. */
export function WaitingAskLine({ ask, className }: WaitingAskLineProps) {
  const lead =
    ask.kind === "info"
      ? "Asks the author"
      : ask.kind === "retry"
        ? "Needs a retry"
        : ask.question
          ? "Asks"
          : "Stopped"
  const text = ask.question ?? ask.reason
  // Two lines at most here; the whole question shows on hover and on the job page.
  return (
    <Hint label={text.replaceAll("`", "")}>
      <p className={cn("flex min-w-0 gap-2 text-footnote text-text-muted", className)}>
        <span className="flex h-4 shrink-0 items-center">
          <MessageCircleQuestion aria-hidden className="size-4 text-danger" />
        </span>
        <span className="line-clamp-2">
          <span className="font-medium text-text">{lead}:</span> <InlineCode text={text} />
        </span>
      </p>
    </Hint>
  )
}
