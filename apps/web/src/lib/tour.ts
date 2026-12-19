// The guided tour: one short explanation per part of the product, in the order a first-time
// visitor meets them. Each stop names the page and the element (data-tour) it points at.

export interface TourStop {
  id: string
  /** The page to open, or a way to find it on the current page (the job behind a card). */
  path: string | ((doc: Document) => string | null)
  /** data-tour values to point at, first match wins. */
  targets: readonly string[]
  title: string
  body: string
}

const WAITING_CARD = '[data-column="needs_human"] a[data-card-link]'
const ANY_CARD = "a[data-card-link]"

/** The job the tour opens: one waiting on a person if the board has one, else the first card. */
function tourJobPath(doc: Document): string | null {
  const link = doc.querySelector(WAITING_CARD) ?? doc.querySelector(ANY_CARD)
  return link?.getAttribute("href") ?? null
}

export const TOUR_STOPS: readonly TourStop[] = [
  {
    id: "pipeline",
    path: "/",
    targets: ["pipeline"],
    title: "The line",
    body: "Every job in flight is a dot on its stage, from intake to merge. A dot slides on when its job moves; pick a stage to open the board on it.",
  },
  {
    id: "glance",
    path: "/",
    targets: ["glance"],
    title: "The numbers",
    body: "What is in flight, what waits on a person, what shipped and what it cost. Each count opens the list behind it, and it updates by itself.",
  },
  {
    id: "board",
    path: "/board",
    targets: ["board"],
    title: "The board",
    body: "One column per stage. A card shows its risk, the checks of the current round and what it has cost so far.",
  },
  {
    id: "job",
    path: tourJobPath,
    targets: ["waiting", "job"],
    title: "One job, end to end",
    body: "Why it stopped and what it asks a person first, then every stage, artifact, review and agent run with its cost.",
  },
  {
    id: "replay",
    path: "/replay",
    targets: ["replay-controls"],
    title: "Replay",
    body: "Play a recorded job step by step at 1x, 4x or 16x. It is stored data: no model is called.",
  },
  {
    id: "architecture",
    path: "/architecture",
    targets: ["system"],
    title: "How it is built",
    body: "GitHub runs the agents, Next.js decides what happens next and Postgres records every move. Point at a node to see what it talks to.",
  },
]
