import { LogIn } from "lucide-react"
import { signInWithGitHub } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import type { ReturnPath } from "@/server/auth/return-path"

interface SignInPanelProps {
  next: ReturnPath
  /** One line on why signing in is needed here. */
  reason: string
  /** Why the last attempt did not finish, from the page's `?auth=` value. */
  problem?: string | undefined
}

const PROBLEMS: Record<string, string> = {
  failed: "Sign-in did not finish. Try again; GitHub only shares your public profile.",
  unavailable: "Sign-in is not available right now. Try again in a few minutes.",
  busy: "Too many sign-in attempts from your network. Wait ten minutes and try again.",
}

/** GitHub sign-in as a plain form: it works before any JavaScript loads. */
export function SignInPanel({ next, reason, problem }: SignInPanelProps) {
  const message = problem === undefined ? undefined : PROBLEMS[problem]
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-[64ch] text-label text-pretty text-text-muted">{reason}</p>
      <form action={signInWithGitHub}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit">
          <LogIn aria-hidden strokeWidth={1.5} />
          Sign in with GitHub
        </Button>
      </form>
      {message ? (
        <p role="alert" className="text-label text-danger">
          {message}
        </p>
      ) : null}
    </div>
  )
}
