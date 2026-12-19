import type { AdrSummary, TocEntry } from "@/content/docs-source"
import { NAV_ITEMS, RESOURCE_LINKS, SOURCE_UNAVAILABLE } from "./nav"
import type { SearchEntry } from "./search"
import { BOARD_COLUMNS, COLUMN_COPY, isWaiting, STAGE_LABEL } from "./stages"
import type { JobCardView } from "./view-models"

const RISK_LABEL = { low: "Low risk", medium: "Medium risk", high: "High risk" } as const

/** A job as the palette lists it: number, title, stage and risk. */
export function jobEntry(job: JobCardView): SearchEntry {
  const stage = STAGE_LABEL[job.stage]
  const risk = job.risk ? RISK_LABEL[job.risk] : null
  return {
    id: `job-${job.id}`,
    group: "Jobs",
    title: job.issueTitle,
    hint: risk ? `${stage} · ${risk}` : stage,
    href: `/jobs/${job.slug}`,
    keywords: [
      stage,
      ...(risk ? [risk] : []),
      ...job.surfaces,
      ...(isWaiting(job.stage) ? ["waiting on a person"] : []),
      ...(job.isSample ? ["sample"] : []),
    ],
    number: job.issueNumber,
  }
}

/** The usage guide's sections and every decision record. */
export function docEntries(toc: readonly TocEntry[], adrs: readonly AdrSummary[]): SearchEntry[] {
  return [
    ...toc.map((entry) => ({
      id: `guide-${entry.anchor}`,
      group: "Docs" as const,
      title: entry.label.replace(/^\d+\.\s*/, ""),
      hint: "Usage guide",
      href: `/docs/usage#${entry.anchor}`,
      keywords: ["guide"],
    })),
    ...adrs.map((adr) => ({
      id: `adr-${adr.slug}`,
      group: "Docs" as const,
      title: adr.title,
      hint: `ADR-${adr.number}`,
      href: `/docs/decisions/${adr.slug}`,
      keywords: ["adr", "decision", `adr-${adr.number}`, adr.number],
    })),
  ]
}

/** Pages, board stages and the documentation hubs: known without asking the server. */
export const STATIC_ENTRIES: readonly SearchEntry[] = [
  ...NAV_ITEMS.map((item) => ({
    id: `page-${item.href}`,
    group: "Pages" as const,
    title: item.label,
    hint: item.description,
    href: item.href,
    keywords: [],
  })),
  ...BOARD_COLUMNS.map((column) => ({
    id: `stage-${column.id}`,
    group: "Stages" as const,
    title: column.label,
    hint: COLUMN_COPY[column.id].summary,
    href: `/board?column=${column.id}`,
    keywords: ["stage", "column"],
  })),
  ...RESOURCE_LINKS.map((link) => ({
    id: `resource-${link.kind}`,
    group: "Docs" as const,
    title: link.label,
    hint:
      link.kind === "source"
        ? link.href === null
          ? SOURCE_UNAVAILABLE
          : "GitHub repository"
        : "Documentation",
    href: link.href ?? "",
    keywords: link.kind === "source" ? ["github", "code", "repository"] : ["docs"],
    ...(link.kind === "source" ? { external: true, disabled: link.href === null } : {}),
  })),
]

/** What the palette can do besides opening a page, each with the keys that do it anywhere. */
export const ACTION_ENTRIES: readonly SearchEntry[] = [
  {
    id: "action-toggle-sidebar",
    group: "Actions",
    title: "Toggle the sidebar",
    hint: "Show or hide the navigation",
    href: "",
    keywords: ["sidebar", "navigation", "collapse", "expand"],
    action: "toggle-sidebar",
    shortcut: ["⌘", "B"],
  },
  {
    id: "action-copy-link",
    group: "Actions",
    title: "Copy link to this page",
    hint: "With its filters, tab or step",
    href: "",
    keywords: ["copy", "share", "url", "link"],
    action: "copy-link",
  },
  {
    id: "action-show-samples",
    group: "Actions",
    title: "Show sample jobs on the board",
    hint: "Seed examples, never counted in metrics",
    href: "/board?samples=1",
    keywords: ["sample", "seed", "examples"],
  },
]
