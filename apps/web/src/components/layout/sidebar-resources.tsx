"use client"

import { BookOpen, FileText, FolderGit2 } from "lucide-react"
import { usePathname } from "next/navigation"
import { isActivePath, RESOURCE_LINKS } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { SIDEBAR_ROW, SidebarItem } from "./sidebar-item"
import { SourceLink } from "./source-link"

export function SidebarResources() {
  const pathname = usePathname()
  return (
    <ul className="flex flex-col gap-1">
      {RESOURCE_LINKS.map((link) => (
        <li key={link.kind}>
          {link.kind === "source" ? (
            <SourceLink
              arrow
              className={cn(SIDEBAR_ROW, "text-text-muted hover:bg-white/[0.05] hover:text-text")}
            >
              <FolderGit2 aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{link.label}</span>
            </SourceLink>
          ) : (
            <SidebarItem
              href={link.href}
              label={link.label}
              icon={
                link.kind === "guide" ? (
                  <BookOpen className="size-4" />
                ) : (
                  <FileText className="size-4" />
                )
              }
              active={isActivePath(pathname, link.href)}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
