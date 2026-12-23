"use client"

import {
  Boxes,
  FlaskConical,
  LayoutDashboard,
  PlayCircle,
  SquareKanban,
  UserRound,
  type LucideIcon,
} from "lucide-react"
import { usePathname } from "next/navigation"
import { isActivePath, NAV_ITEMS } from "@/lib/nav"
import { SidebarItem } from "./sidebar-item"

const ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/board": SquareKanban,
  "/waiting": UserRound,
  "/replay": PlayCircle,
  "/architecture": Boxes,
  "/try": FlaskConical,
}

export function SidebarNav() {
  const pathname = usePathname()
  const iconFor = (href: string) => {
    const Icon = ICONS[href] ?? LayoutDashboard
    return <Icon className="size-4" />
  }
  return (
    <nav aria-label="Primary">
      <ul className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <SidebarItem
              href={item.href}
              label={item.label}
              icon={iconFor(item.href)}
              active={isActivePath(pathname, item.href)}
            />
          </li>
        ))}
      </ul>
    </nav>
  )
}
