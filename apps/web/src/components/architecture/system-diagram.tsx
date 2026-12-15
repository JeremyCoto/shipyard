"use client"

import { ArrowDownUp } from "lucide-react"
import { IntentLink } from "@/components/layout/intent-link"
import { Section } from "@/components/layout/section"
import { useState } from "react"
import {
  ADRS,
  BOXES,
  DEFAULT_BOX_ID,
  FLOWS,
  PLANES,
  type ArchitectureBox,
} from "@/lib/architecture"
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
    <>
      <Section
        title="The system"
        titleId="system"
        description="Hover, focus or tap any box to see what it is responsible for."
        canvas
      >
        <div className="flex flex-col gap-2">
          {PLANES.map((plane, i) => {
            const flowDown = FLOWS.find((f) => f.from === plane.id && PLANES[i + 1]?.id === f.to)
            const flowUp = FLOWS.find((f) => f.to === plane.id && PLANES[i + 1]?.id === f.from)
            return (
              <div key={plane.id} className="flex flex-col gap-2">
                <section
                  aria-labelledby={`plane-${plane.id}`}
                  className={cn("rounded-xl border border-dashed p-3", PLANE_ACCENT[plane.id])}
                >
                  <header className="mb-2 flex flex-wrap items-baseline gap-x-2 px-1">
                    <h3 id={`plane-${plane.id}`} className="text-label font-semibold text-text">
                      {plane.title}
                    </h3>
                    <p className="text-caption text-text-muted">{plane.subtitle}</p>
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
                            "flex h-full w-full flex-col items-start gap-1 rounded-lg border bg-raised px-3 py-3 text-left shadow-card transition-colors",
                            "hover:bg-raised-hover aria-pressed:border-accent aria-pressed:bg-[color-mix(in_srgb,var(--accent)_12%,var(--raised))]",
                          )}
                        >
                          <span className="text-label font-medium text-text">{box.title}</span>
                          <span className="text-caption text-text-muted">{box.detail}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
                {flowDown && flowUp ? (
                  <div className="flex items-center gap-2 px-3 text-caption text-text-muted">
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
      </Section>
      <Section title="What it does" titleId="system-detail">
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div
            id="architecture-detail"
            aria-live="polite"
            className="flex max-w-2xl flex-col gap-2"
          >
            <p className="font-mono text-caption text-text-muted">
              {PLANES.find((p) => p.id === active.plane)?.title}
            </p>
            <h3 className="text-headline text-text">{active.title}</h3>
            <p className="text-body text-pretty text-text-muted">{active.responsibility}</p>
            {adr ? (
              <IntentLink
                href={adr.href}
                className="w-fit rounded-sm text-label text-accent hover:underline"
              >
                ADR-{adr.number}: {adr.title}
              </IntentLink>
            ) : null}
          </div>
          <ul aria-label="Planes" className="flex flex-col divide-y border-y lg:border-y-0">
            {PLANES.map((plane) => (
              <li key={plane.id} className="flex items-center gap-3 py-3 lg:first:pt-0">
                <span
                  aria-hidden
                  className={cn(
                    "size-3 shrink-0 rounded-sm border border-dashed",
                    PLANE_ACCENT[plane.id],
                  )}
                />
                <span className="text-label font-medium text-text">{plane.title}</span>
                <span className="ml-auto text-right text-footnote text-text-muted">
                  {plane.subtitle}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </>
  )
}
