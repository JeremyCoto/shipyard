import { LogOut } from "lucide-react"
import { signOut } from "@/app/auth/actions"
import { AuthorAvatar } from "@/components/job/author-avatar"
import { Button } from "@/components/ui/button"
import type { ReturnPath } from "@/server/auth/return-path"

/** Who is signed in, and the way out. */
export function ViewerBar({ login, next }: { login: string; next: ReturnPath }) {
  return (
    <div className="flex items-center gap-3">
      <AuthorAvatar login={login} srLabel={null} className="size-7" />
      <span className="text-label text-text">
        Signed in as <span className="font-mono">@{login}</span>
      </span>
      <form action={signOut}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="ghost" size="sm">
          <LogOut aria-hidden strokeWidth={1.5} />
          Sign out
        </Button>
      </form>
    </div>
  )
}
