import Link from "next/link"
import { NAV_ITEMS } from "@/lib/nav"
import { CommandPalette } from "./command-palette"
import { Logo } from "./logo"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b glass">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Shipyard home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-2.5 py-1.5 text-sm text-text-muted transition-colors hover:bg-raised hover:text-text"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto">
          <CommandPalette />
        </div>
      </div>
    </header>
  )
}
