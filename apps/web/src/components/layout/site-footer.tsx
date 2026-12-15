import { SourceLink } from "./source-link"

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="flex flex-col gap-2 px-4 py-8 text-footnote text-text-muted sm:flex-row sm:items-center sm:px-6 lg:px-10">
        <p className="text-pretty">Shipyard — an AI software factory. Built by Jeremy Coto.</p>
        <p className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:ml-auto">
          <SourceLink className="inline-flex touch-target items-center underline-offset-2 hover:text-text hover:underline">
            Source on GitHub
          </SourceLink>
          <span aria-hidden>·</span>
          MIT License
        </p>
      </div>
    </footer>
  )
}
