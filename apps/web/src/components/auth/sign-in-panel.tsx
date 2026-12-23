import { LogIn } from "lucide-react"
import { signInWithGitHub } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import type { ReturnPath } from "@/server/auth/return-path"

interface SignInPanelProps {
  next: ReturnPath
  /** One line on why signing in is needed here. */
  reason: string
  failed?: boolean
}

/** GitHub sign-in as a plain form: it works before any JavaScript loads. */
export function SignInPanel({ next, reason, failed = false }: SignInPanelProps) {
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
      {failed ? (
        <p role="alert" className="text-label text-danger">
          Sign-in did not finish. Try again; GitHub only shares your public profile.
        </p>
      ) : null}
    </div>
  )
}
