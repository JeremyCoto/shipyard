import { REPO_URL } from "@/lib/nav"

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-xs text-text-muted sm:flex-row sm:items-center sm:px-6">
        <p>Shipyard — an AI software factory. Built by Jeremy Coto.</p>
        <p className="sm:ml-auto">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="underline-offset-2 hover:text-text hover:underline"
          >
            Source on GitHub
          </a>
          <span aria-hidden> · </span>
          MIT License
        </p>
      </div>
    </footer>
  )
}
