"use client"

import { useState } from "react"
import { IntentLink } from "@/components/layout/intent-link"
import { Section } from "@/components/layout/section"
import { ADRS, BOXES, DEFAULT_BOX_ID, PLANES } from "@/lib/architecture"
import { ArchitectureCanvas } from "./architecture-canvas"
import { ArchitectureScrollButtons, ArchitectureScrollProvider } from "./architecture-scroll"

/** Section 5.1 as an explorable diagram: hover, focus or tap a node to see what it is for. */
export function SystemDiagram() {
  const [activeId, setActiveId] = useState(DEFAULT_BOX_ID)
  const active = BOXES.find((b) => b.id === activeId)
  const adr = ADRS.find((a) => a.number === active?.adr)

  return (
    <>
      <ArchitectureScrollProvider>
        <Section
          title="The system"
          titleId="system"
          tourId="system"
          description="Hover, focus or tap a node: its connections light up and its job is explained below."
          actions={<ArchitectureScrollButtons />}
          canvas
        >
          <ArchitectureCanvas activeId={activeId} onActivate={setActiveId} />
        </Section>
      </ArchitectureScrollProvider>
      <Section title="What it does" titleId="system-detail">
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div
            id="architecture-detail"
            aria-live="polite"
            className="flex max-w-2xl flex-col gap-2"
          >
            <p className="font-mono text-caption text-text-muted">
              {PLANES.find((p) => p.id === active?.plane)?.title}
            </p>
            <h3 className="text-headline text-text">{active?.title}</h3>
            <p className="text-body text-pretty text-text-muted">{active?.responsibility}</p>
            {adr ? (
              <IntentLink
                href={adr.href}
                className="w-fit rounded-sm text-label text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
              >
                ADR-{adr.number}: {adr.title}
              </IntentLink>
            ) : null}
          </div>
          <dl aria-label="Planes" className="flex flex-col divide-y border-y lg:border-y-0">
            {PLANES.map((plane) => (
              <div key={plane.id} className="flex items-baseline gap-3 py-3 lg:first:pt-0">
                <dt className="text-label font-medium text-text">{plane.title}</dt>
                <dd className="ml-auto text-right text-footnote text-text-muted">
                  {plane.subtitle}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>
    </>
  )
}
