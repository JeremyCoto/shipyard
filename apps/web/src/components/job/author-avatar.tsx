import { cn } from "@/lib/utils"

/** Initials instead of a remote avatar: no third-party request and nothing to break for sample authors. */
interface AuthorAvatarProps {
  login: string
  className?: string
  /** What a screen reader hears; null when the login is already written next to it. */
  srLabel?: string | null
}

export function AuthorAvatar({ login, className, srLabel }: AuthorAvatarProps) {
  const label = srLabel === undefined ? `Opened by @${login}` : srLabel
  const initials =
    login
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 2)
      .toUpperCase() || "?"
  return (
    <span
      title={`@${login}`}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-raised-hover font-mono text-caption font-semibold text-text-muted ring-1 ring-(--hairline-strong)",
        className,
      )}
    >
      <span aria-hidden>{initials}</span>
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  )
}
