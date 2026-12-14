"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { NAV_ITEMS } from "@/lib/nav"
import { cn } from "@/lib/utils"

/** The current section is marked for assistive tech and styled as active. */
export function NavLinks({ className }: { className?: string }) {
  const pathname = usePathname()
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href))
  return (
    <ul className={cn("flex items-center gap-1", className)}>
      {NAV_ITEMS.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-sm text-text-muted transition-colors hover:bg-raised hover:text-text",
              "aria-[current=page]:bg-raised aria-[current=page]:text-text",
            )}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
