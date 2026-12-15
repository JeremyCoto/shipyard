import { cn } from "@/lib/utils"

/** Initials instead of a remote avatar: no third-party request and nothing to break for sample authors. */
export function AuthorAvatar({ login, className }: { login: string; className?: string }) {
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
      <span className="sr-only">Opened by @{login}</span>
    </span>
  )
}
