"use client"

import type { Route } from "next"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { IntentLink } from "@/components/layout/intent-link"
import { ADR_INDEX } from "@/content/adr-index.generated"
import type { TocEntry } from "@/content/docs-source"
import { useActiveAnchor } from "@/hooks/use-active-anchor"
import { cn } from "@/lib/utils"

const USAGE_PATH = "/docs/usage"
const DECISIONS_PATH = "/docs/decisions"

interface DocsNavProps {
  toc: readonly TocEntry[]
  /** Which groups to list: both, or one of them when the two sit on either side of the text. */
  show?: "all" | "guide" | "decisions"
}

/** The documentation index: the guide and its sections, then every decision record. */
export function DocsNav({ toc, show = "all" }: DocsNavProps) {
  const pathname = usePathname()
  const onGuide = pathname === USAGE_PATH
  const active = useActiveAnchor(onGuide ? toc.map((entry) => entry.anchor) : [])

  return (
    <nav
      aria-label={show === "decisions" ? "Decision records" : "Documentation"}
      className="flex flex-col gap-6"
    >
      {show === "decisions" ? null : (
        <Group title="Usage guide" href={USAGE_PATH} current={onGuide}>
          {toc.map((entry) => (
            <Item
              key={entry.anchor}
              href={`${USAGE_PATH}#${entry.anchor}` as Route}
              current={onGuide && active === entry.anchor ? "location" : undefined}
            >
              {entry.label}
            </Item>
          ))}
        </Group>
      )}
      {show === "guide" ? null : (
        <Group
          title="Decision records"
          href={DECISIONS_PATH}
          current={pathname === DECISIONS_PATH}
          flow={show === "decisions"}
        >
          {ADR_INDEX.map((adr) => {
            const href = `${DECISIONS_PATH}/${adr.slug}`
            return (
              <Item
                key={adr.slug}
                href={href as Route}
                current={pathname === href ? "page" : undefined}
              >
                <span className="mr-2 font-mono text-caption text-text-faint">{adr.number}</span>
                {adr.title}
              </Item>
            )
          })}
        </Group>
      )}
    </nav>
  )
}

interface GroupProps {
  title: string
  href: string
  current: boolean
  /**
   * Lay the items out in as many columns as the rail fits. On a very wide screen the records
   * rail is several times the width of one title; columns fill it instead of a single list.
   */
  flow?: boolean
  children: ReactNode
}

function Group({ title, href, current, flow = false, children }: GroupProps) {
  return (
    <div className="flex flex-col gap-1">
      <IntentLink
        href={href as Route}
        aria-current={current ? "page" : undefined}
        className={cn(
          "-mx-2 rounded-md px-2 py-1 text-label font-semibold transition-colors hover:text-text",
          current ? "text-text" : "text-text-muted",
        )}
      >
        {title}
      </IntentLink>
      <ul
        className={
          flow
            ? "grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-x-6 [&>li]:border-l"
            : "flex flex-col border-l"
        }
      >
        {children}
      </ul>
    </div>
  )
}

interface ItemProps {
  href: Route
  current: "page" | "location" | undefined
  children: ReactNode
}

function Item({ href, current, children }: ItemProps) {
  return (
    <li>
      <IntentLink
        href={href}
        aria-current={current}
        className={cn(
          "-ml-px flex touch-target min-h-8 items-center border-l py-1 pr-2 pl-3 text-footnote transition-colors",
          current
            ? "border-text font-medium text-text"
            : "border-transparent text-text-muted hover:border-(--hairline-strong) hover:text-text",
        )}
      >
        <span className="line-clamp-2">{children}</span>
      </IntentLink>
    </li>
  )
}
