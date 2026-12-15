import { Fragment } from "react"

/** Plain text where `backticked` spans render as code, as agents write them. */
export function InlineCode({ text }: { text: string }) {
  return text.split("`").map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} className="rounded-sm bg-white/[0.06] px-1 font-mono text-[0.92em] text-text">
        {part}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}
