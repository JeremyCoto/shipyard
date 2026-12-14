"use client"

import { ArrowDownUp } from "lucide-react"
import { useState } from "react"
import {
  ADRS,
  BOXES,
  DEFAULT_BOX_ID,
  FLOWS,
  PLANES,
  type ArchitectureBox,
} from "@/lib/architecture"
import { repoFileUrl } from "@/lib/nav"
import { cn } from "@/lib/utils"

const PLANE_ACCENT = {
  github: "border-text-faint/40",
  control: "border-accent/40",
  data: "border-success/40",
} as const

const FALLBACK_BOX: ArchitectureBox = {
  id: "none",
  plane: "control",
  title: "Shipyard",
  detail: "",
  responsibility: "Pick a box to see what it is responsible for.",
}

/** Section 5.1 as an explorable diagram: hover, focus or tap a box to see what it is for. */
export function SystemDiagram() {
  const [activeId, setActiveId] = useState(DEFAULT_BOX_ID)
  const active = BOXES.find((b) => b.id === activeId) ?? FALLBACK_BOX
  const adr = ADRS.find((a) => a.number === active.adr)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-2">
        {PLANES.map((plane, i) => {
          const flowDown = FLOWS.find((f) => f.from === plane.id && PLANES[i + 1]?.id === f.to)
          const flowUp = FLOWS.find((f) => f.to === plane.id && PLANES[i + 1]?.id === f.from)
          return (
            <div key={plane.id} className="flex flex-col gap-2">
              <section
                aria-labelledby={`plane-${plane.id}`}
                className={cn(
                  "rounded-xl border border-dashed bg-surface p-3",
                  PLANE_ACCENT[plane.id],
                )}
              >
                <header className="mb-2 flex flex-wrap items-baseline gap-x-2 px-1">
                  <h3 id={`plane-${plane.id}`} className="text-sm font-semibold text-text">
                    {plane.title}
                  </h3>
                  <p className="text-2xs text-text-muted">{plane.subtitle}</p>
                </header>
                <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
                  {BOXES.filter((b) => b.plane === plane.id).map((box) => (
                    <li key={box.id}>
                      <button
                        type="button"
                        aria-pressed={active.id === box.id}
                        aria-controls="architecture-detail"
                        onMouseEnter={() => {
                          setActiveId(box.id)
                        }}
                        onFocus={() => {
                          setActiveId(box.id)
                        }}
                        onClick={() => {
                          setActiveId(box.id)
                        }}
                        className={cn(
                          "flex h-full w-full flex-col items-start gap-1 rounded-xl border bg-raised px-3 py-2.5 text-left transition-colors",
                          "hover:bg-raised-hover aria-pressed:border-accent aria-pressed:bg-accent/10",
                        )}
                      >
                        <span className="text-sm font-medium text-text">{box.title}</span>
                        <span className="text-2xs text-text-muted">{box.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              {flowDown && flowUp ? (
                <div className="flex items-center gap-2 px-3 text-2xs text-text-muted">
                  <ArrowDownUp aria-hidden className="size-3.5 shrink-0 text-text-faint" />
                  <span>
                    <span className="sr-only">Down: </span>
                    {flowDown.label}
                    <span aria-hidden> · </span>
                    <span className="sr-only">. Up: </span>
                    {flowUp.label}
                  </span>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      <aside
        id="architecture-detail"
        aria-live="polite"
        className="flex h-fit flex-col gap-3 rounded-xl border glass p-4 lg:sticky lg:top-[calc(var(--topbar-height)+1rem)]"
      >
        <p className="font-mono text-2xs text-text-muted">
          {PLANES.find((p) => p.id === active.plane)?.title}
        </p>
        <h3 className="text-base font-semibold text-text">{active.title}</h3>
        <p className="text-sm text-pretty text-text-muted">{active.responsibility}</p>
        {adr ? (
          <a
            href={repoFileUrl(`docs/adr/${adr.file}`)}
            target="_blank"
            rel="noreferrer"
            className="rounded text-sm text-accent hover:underline"
          >
            ADR-{adr.number}: {adr.title}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
      </aside>
    </div>
  )
}
