import { REPO_URL } from "@/lib/nav"

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="flex flex-col gap-2 px-4 py-6 text-xs text-text-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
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
