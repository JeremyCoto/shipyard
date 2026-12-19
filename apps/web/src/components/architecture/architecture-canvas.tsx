"use client"

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { BOXES, EDGES, PLANES, type ArchitectureBox, type PlaneId } from "@/lib/architecture"
import { edgeShape, staggerLabels, type Box, type EdgeShape } from "@/lib/edge-geometry"
import { edgeMask, useScrollEdges } from "@/hooks/use-scroll-edges"
import { cn } from "@/lib/utils"
import { useArchitectureScroll } from "./architecture-scroll"

const PLANE_DOT: Record<PlaneId, string> = {
  github: "bg-text-faint",
  control: "bg-flow",
  data: "bg-success",
}

const LABEL_STAGGER = 10

interface DrawnEdge extends EdgeShape {
  from: string
  to: string
  text: string
}

interface ArchitectureCanvasProps {
  activeId: string
  onActivate: (id: string) => void
}

/**
 * The three planes as labelled bands of nodes. From a medium canvas up the nodes sit in a
 * six-column grid and SVG connectors join the ones that talk (scrolling sideways when the grid
 * does not fit); on a narrow one the bands stack and the connections read as a list.
 */
export function ArchitectureCanvas({ activeId, onActivate }: ArchitectureCanvasProps) {
  // The plane being pointed at: its nodes stay lit, the others step back.
  const [plane, setPlane] = useState<PlaneId | null>(null)
  const focusedPlane = PLANES.find((p) => p.id === plane)
  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const nodes = useRef(new Map<string, HTMLElement>())
  const edges = useConnectors(containerRef, svgRef, nodes)
  const markerId = useId()
  const own = useScrollEdges<HTMLDivElement>()
  const { ref: scrollerRef, edges: scrollEdges } = useArchitectureScroll() ?? own
  const linked = new Set(
    EDGES.flatMap((e) => (e.from === activeId ? [e.to] : e.to === activeId ? [e.from] : [])),
  )
  const isOn = (edge: { from: string; to: string }) =>
    edge.from === activeId || edge.to === activeId
  const title = (id: string) => BOXES.find((b) => b.id === id)?.title ?? id

  return (
    <div className="@container">
      {/* Room for two lines is kept, so naming a plane never moves the diagram. */}
      <p
        aria-live="polite"
        className="mb-4 line-clamp-2 min-h-8 text-footnote text-pretty text-text-muted"
      >
        {focusedPlane ? (
          <>
            <span className="font-medium text-text">{focusedPlane.title}</span> ·{" "}
            {focusedPlane.role}
          </>
        ) : (
          "Point at a plane to see its part, or at a node to light up its links and explain it below."
        )}
      </p>
      <div
        ref={scrollerRef}
        className="@2xl:-mx-1 @2xl:overflow-x-auto @2xl:overscroll-x-contain @2xl:px-1 @2xl:py-1"
        style={{
          maskImage: edgeMask(scrollEdges, 32),
          WebkitMaskImage: edgeMask(scrollEdges, 32),
        }}
      >
        <div ref={containerRef} className="relative @2xl:min-w-[64rem]">
          <svg
            ref={svgRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 hidden size-full overflow-visible @2xl:block"
          >
            <defs>
              {(["off", "on"] as const).map((state) => (
                <marker
                  key={state}
                  id={`${markerId}-${state}`}
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path
                    d="M0 0 L8 4 L0 8 z"
                    className={state === "on" ? "fill-flow" : "fill-text-faint/70"}
                  />
                </marker>
              ))}
            </defs>
            {edges.map((edge) => {
              const on = isOn(edge)
              return (
                <g key={`${edge.from}-${edge.to}`} data-edge data-on={on || undefined}>
                  <path
                    d={edge.d}
                    markerEnd={`url(#${markerId}-${on ? "on" : "off"})`}
                    className={cn(
                      "fill-none stroke-1 transition-colors",
                      on ? "stroke-flow" : "stroke-text-faint/70",
                    )}
                  />
                  {on ? (
                    <path
                      d={edge.d}
                      className="fill-none stroke-flow stroke-2 [stroke-dasharray:1_7] [stroke-linecap:round] motion-safe:animate-flow"
                    />
                  ) : null}
                </g>
              )
            })}
          </svg>
          <div aria-hidden className="pointer-events-none absolute inset-0 hidden @2xl:block">
            {edges.map((edge) => (
              // A zero-size box centred on the point: the label stays on whole pixels.
              <div
                key={`${edge.from}-${edge.to}`}
                className="absolute flex size-0 items-center justify-center"
                style={{ left: edge.label.x, top: edge.label.y }}
              >
                <span
                  className={cn(
                    "rounded-md border bg-bg px-2 py-1 text-caption whitespace-nowrap transition-colors",
                    isOn(edge) ? "border-flow/50 text-text" : "border-(--hairline) text-text-muted",
                  )}
                >
                  {edge.text}
                </span>
              </div>
            ))}
          </div>

          <div className="relative flex flex-col gap-6 @2xl:gap-20">
            {PLANES.map((band) => (
              <section
                key={band.id}
                aria-labelledby={`plane-${band.id}`}
                data-plane={band.id}
                data-dim={plane !== null && plane !== band.id ? "" : undefined}
                onPointerEnter={() => {
                  setPlane(band.id)
                }}
                onPointerLeave={() => {
                  setPlane(null)
                }}
                className="grid gap-3 transition-opacity duration-150 data-dim:opacity-40 @2xl:grid-cols-[8.5rem_minmax(0,1fr)] @2xl:items-center @2xl:gap-4"
              >
                <header
                  className={cn(
                    "flex flex-col gap-1 border-l-2 pl-3 transition-colors",
                    plane === band.id ? "border-flow" : "border-(--hairline-strong)",
                  )}
                >
                  <h3 id={`plane-${band.id}`} className="text-label font-semibold text-text">
                    <button
                      type="button"
                      aria-describedby={`plane-${band.id}-role`}
                      onFocus={() => {
                        setPlane(band.id)
                      }}
                      onBlur={() => {
                        setPlane(null)
                      }}
                      className="flex touch-target items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <span aria-hidden className={cn("size-2 rounded-full", PLANE_DOT[band.id])} />
                      {band.title}
                    </button>
                  </h3>
                  <p className="text-caption text-text-muted">{band.short}</p>
                  <span id={`plane-${band.id}-role`} className="sr-only">
                    {band.role}
                  </span>
                </header>
                <ul className="grid gap-2 @sm:grid-cols-2 @2xl:grid-cols-3 @2xl:grid-cols-6 @2xl:gap-4">
                  {BOXES.filter((b) => b.plane === band.id).map((box) => (
                    <Node
                      key={box.id}
                      box={box}
                      active={box.id === activeId}
                      linked={linked.has(box.id)}
                      onActivate={onActivate}
                      register={(el) => {
                        if (el) nodes.current.set(box.id, el)
                        return () => {
                          nodes.current.delete(box.id)
                        }
                      }}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 @2xl:sr-only">
        <h3 className="mb-2 text-footnote font-medium text-text-muted">How they talk</h3>
        <ul aria-label="Connections" className="divide-y border-y">
          {EDGES.map((edge) => (
            <li
              key={`${edge.from}-${edge.to}`}
              className={cn(
                "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-footnote",
                isOn(edge) ? "text-text" : "text-text-muted",
              )}
            >
              <span>
                {title(edge.from)} <span aria-hidden>→</span>
                <span className="sr-only"> to </span> {title(edge.to)}
              </span>
              <span className="font-mono text-caption">{edge.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

interface NodeProps {
  box: ArchitectureBox
  active: boolean
  linked: boolean
  onActivate: (id: string) => void
  register: (el: HTMLButtonElement | null) => () => void
}

function Node({ box, active, linked, onActivate, register }: NodeProps) {
  const activate = () => {
    onActivate(box.id)
  }
  return (
    <li
      className="@2xl:[grid-column:var(--col)]"
      style={
        {
          "--col": `${String(box.column.start)} / span ${String(box.column.span)}`,
        } as CSSProperties
      }
    >
      <button
        ref={register}
        type="button"
        aria-pressed={active}
        aria-controls="architecture-detail"
        onMouseEnter={activate}
        onFocus={activate}
        onClick={activate}
        className={cn(
          "flex h-full min-h-16 w-full flex-col items-start justify-center gap-1 rounded-lg border bg-raised px-3 py-3 text-left shadow-card transition-colors",
          "hover:bg-raised-hover",
          linked && "border-flow/40",
          "aria-pressed:border-flow aria-pressed:bg-[color-mix(in_srgb,var(--flow)_12%,var(--raised))]",
        )}
      >
        <span className="text-label font-medium [overflow-wrap:anywhere] text-text">
          {box.title}
        </span>
        <span className="text-caption text-text-muted">{box.detail}</span>
      </button>
    </li>
  )
}

/** Measures the nodes and keeps the connectors on them as the canvas resizes. */
function useConnectors(
  containerRef: RefObject<HTMLDivElement | null>,
  svgRef: RefObject<SVGSVGElement | null>,
  nodes: RefObject<Map<string, HTMLElement>>,
): DrawnEdge[] {
  const [edges, setEdges] = useState<DrawnEdge[]>([])

  useLayoutEffect(() => {
    const container = containerRef.current
    const svg = svgRef.current
    if (!container || !svg) return
    let cancelled = false
    const measure = () => {
      if (cancelled) return
      // Narrow canvases hide the connectors and list them instead.
      if (getComputedStyle(svg).display === "none") {
        setEdges((prev) => (prev.length === 0 ? prev : []))
        return
      }
      const origin = container.getBoundingClientRect()
      const boxOf = (id: string): Box | null => {
        const r = nodes.current.get(id)?.getBoundingClientRect()
        return r
          ? {
              left: r.left - origin.left,
              top: r.top - origin.top,
              right: r.right - origin.left,
              bottom: r.bottom - origin.top,
            }
          : null
      }
      const drawn = EDGES.flatMap((edge) => {
        const from = boxOf(edge.from)
        const to = boxOf(edge.to)
        return from && to
          ? [{ ...edgeShape(from, to), from: edge.from, to: edge.to, text: edge.label }]
          : []
      })
      setEdges(staggerLabels(drawn, LABEL_STAGGER))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [containerRef, svgRef, nodes])

  return edges
}
