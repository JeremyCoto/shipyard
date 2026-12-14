import Link from "next/link"
import { CommandPalette } from "./command-palette"
import { Logo } from "./logo"
import { NavLinks } from "./nav-links"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b glass">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Shipyard home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="hidden md:block">
          <NavLinks />
        </nav>
        <div className="ml-auto">
          <CommandPalette />
        </div>
      </div>
      {/* Small screens get the same links on their own row instead of hiding them. */}
      <nav aria-label="Primary (compact)" className="border-t px-2 py-1.5 md:hidden">
        <NavLinks className="justify-center" />
      </nav>
    </header>
  )
}
