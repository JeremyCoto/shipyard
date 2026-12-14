import { ArrowUpRight, BookOpen, FileText, FolderGit2, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"
import { RESOURCE_LINKS, type ExternalLink } from "@/lib/nav"
import { SearchTrigger } from "./command-palette"
import { LogoMark } from "./logo"
import { SIDEBAR_ROW, SidebarSection } from "./sidebar-item"
import { SidebarNav } from "./sidebar-nav"
import { SidebarStages, SidebarStagesSkeleton } from "./sidebar-stages"

const RESOURCE_ICON: Record<ExternalLink["kind"], LucideIcon> = {
  guide: BookOpen,
  decisions: FileText,
  source: FolderGit2,
}

/** Sidebar contents. Rendered in the desktop rail and in the mobile drawer. */
export function AppSidebar() {
  return (
    <div className="flex h-full flex-col">
      <Link
        href="/"
        className="mb-4 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/5"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-primary text-primary-foreground shadow-sm">
          <LogoMark className="size-[18px]" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="mb-1 truncate text-[13px] leading-none font-medium text-text">
            Shipyard
          </span>
          <span className="text-[11px] leading-none text-text-muted">AI software factory</span>
        </span>
      </Link>

      <div className="flex flex-col gap-0.5">
        <SearchTrigger variant="row" />
        <SidebarNav />
      </div>

      <div className="mt-6 flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-6 overflow-y-auto [&::-webkit-scrollbar]:hidden">
        <SidebarSection title="Pipeline">
          <Suspense fallback={<SidebarStagesSkeleton />}>
            <SidebarStages />
          </Suspense>
        </SidebarSection>
      </div>

      <div className="mt-auto flex flex-col gap-0.5 border-t pt-4">
        <SidebarSection title="Resources">
          <ul className="flex flex-col gap-0.5">
            {RESOURCE_LINKS.map((link) => {
              const Icon = RESOURCE_ICON[link.kind]
              return (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className={`${SIDEBAR_ROW} text-text-muted hover:bg-white/5 hover:text-text`}
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="truncate">{link.label}</span>
                    <ArrowUpRight
                      aria-hidden
                      className="ml-auto size-3.5 text-text-faint transition-colors group-hover:text-text"
                    />
                    <span className="sr-only"> (opens GitHub)</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </SidebarSection>
      </div>
    </div>
  )
}
