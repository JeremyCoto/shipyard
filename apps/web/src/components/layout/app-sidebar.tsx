import { Suspense } from "react"
import { SearchTrigger } from "./command-palette"
import { LogoMark } from "./logo"
import { SidebarSection } from "./sidebar-item"
import { SidebarNav } from "./sidebar-nav"
import { SidebarResources } from "./sidebar-resources"
import { SidebarStages, SidebarStagesSkeleton } from "./sidebar-stages"
import { IntentLink } from "./intent-link"

/** Sidebar contents. Rendered in the desktop rail and in the mobile drawer. */
export function AppSidebar() {
  return (
    <div className="flex h-full flex-col">
      <IntentLink
        href="/"
        className="mb-4 flex h-12 pressable items-center gap-3 rounded-xl px-2 hover:bg-white/[0.05]"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-card">
          <LogoMark className="size-5" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-label font-semibold text-text">Shipyard</span>
          <span className="text-caption text-text-muted">AI software factory</span>
        </span>
      </IntentLink>

      <div className="flex flex-col gap-1">
        <SearchTrigger variant="row" />
        <SidebarNav />
      </div>

      <div className="mt-8 flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-8 overflow-y-auto [&::-webkit-scrollbar]:hidden">
        <SidebarSection title="Pipeline">
          <Suspense fallback={<SidebarStagesSkeleton />}>
            <SidebarStages />
          </Suspense>
        </SidebarSection>
        {/* On a short screen the stages scroll; a fade at the bottom says there is more. */}
        <div
          aria-hidden
          className="pointer-events-none sticky bottom-0 -mt-8 h-6 shrink-0 bg-linear-to-t from-surface to-transparent"
        />
      </div>

      <div className="mt-auto flex flex-col gap-1 border-t pt-4">
        <SidebarSection title="Resources">
          <SidebarResources />
        </SidebarSection>
      </div>
    </div>
  )
}
