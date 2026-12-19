// Content for /architecture. Mirrors docs/ARCHITECTURE.md (sections 5.1 and 5.3); the ADR list
// comes from docs/adr through the generated index.
import type { Route } from "next"
import { ADR_INDEX } from "@/content/adr-index.generated"

export interface Adr {
  number: string
  title: string
  file: string
  /** The in-app page for the record. */
  href: Route
}

export const ADRS: readonly Adr[] = ADR_INDEX.map((doc) => ({
  number: doc.number,
  title: doc.title,
  file: `${doc.slug}.md`,
  href: `/docs/decisions/${doc.slug}` as Route,
}))

export type PlaneId = "github" | "control" | "data"

/** Number of node columns in a band of the diagram. */
export const DIAGRAM_COLUMNS = 6

export interface ArchitectureBox {
  id: string
  plane: PlaneId
  title: string
  detail: string
  responsibility: string
  adr?: string
  /** Where the node sits in its band: first column (1-based) and how many it spans. */
  column: { start: number; span: number }
}

export interface Plane {
  id: PlaneId
  title: string
  subtitle: string
  /** What runs there, short enough for the band label. */
  short: string
  /** What the plane is for, in one line. */
  role: string
}

export const PLANES: readonly Plane[] = [
  {
    id: "github",
    title: "GitHub",
    subtitle: "Execution plane and source of truth for code",
    short: "Execution plane",
    role: "Where the work happens: issues come in, agents run in Actions, pull requests go out.",
  },
  {
    id: "control",
    title: "Control plane",
    subtitle: "Next.js on Vercel",
    short: "Next.js on Vercel",
    role: "Decides every step: checks what GitHub sends, moves the job and sends each effect once.",
  },
  {
    id: "data",
    title: "Data plane",
    subtitle: "Supabase Postgres",
    short: "Supabase Postgres",
    role: "The record: jobs, runs, artifacts and the event log, with the rules enforced in Postgres.",
  },
]

/** The box the diagram opens on: where every GitHub event enters. */
export const DEFAULT_BOX_ID = "webhooks"

export const BOXES: readonly ArchitectureBox[] = [
  {
    id: "repo",
    plane: "github",
    title: "Playground repo",
    detail: "Issues, PRs, branch protection",
    responsibility:
      "Where work is requested and shipped. main is protected: a PR and the shipyard/gate check are required.",
    adr: "008",

    column: { start: 1, span: 2 },
  },
  {
    id: "app",
    plane: "github",
    title: "GitHub App",
    detail: "Webhooks + installation token",
    responsibility:
      "Sends signed webhooks to the control plane and gives it a short-lived token to comment, label, open PRs and merge.",
    adr: "007",

    column: { start: 3, span: 1 },
  },
  {
    id: "actions",
    plane: "github",
    title: "GitHub Actions",
    detail: "factory.yml, one run per agent",
    responsibility:
      "Runs each agent (Claude Code headless) or the gate script in a full environment, then reports back with its OIDC identity.",
    adr: "002",

    column: { start: 4, span: 3 },
  },
  {
    id: "dashboard",
    plane: "control",
    title: "Dashboard",
    detail: "Server Components + Realtime",
    responsibility:
      "Reads only public views on the server. In the browser, Realtime changes trigger a server refresh, so the page always matches the database.",
    adr: "009",

    column: { start: 1, span: 1 },
  },
  {
    id: "core",
    plane: "control",
    title: "@shipyard/core",
    detail: "State machine, guards, routing",
    responsibility:
      "Pure domain logic with 100% test coverage. Decides every legal move, the evidence each move needs and which reviewers and models run.",
    adr: "003",

    column: { start: 2, span: 1 },
  },
  {
    id: "webhooks",
    plane: "control",
    title: "Webhook endpoint",
    detail: "Verify HMAC → dedupe → transition",
    responsibility:
      "Checks the signature on the raw body, ignores redeliveries by delivery id and answers in under two seconds; side effects go to the outbox.",
    adr: "005",

    column: { start: 3, span: 1 },
  },
  {
    id: "runner-api",
    plane: "control",
    title: "Runner API",
    detail: "Context and artifact submit",
    responsibility:
      "Gives a run its context and accepts its artifact. Every call carries a GitHub OIDC token checked for issuer, audience, repository, workflow and run.",
    adr: "006",

    column: { start: 4, span: 1 },
  },
  {
    id: "sweep",
    plane: "control",
    title: "Sweeper",
    detail: "Outbox, timeouts, queue",
    responsibility:
      "Every minute: delivers pending side effects, fails runs past their timeout and starts queued jobs when capacity and budget allow.",
    adr: "004",

    column: { start: 5, span: 2 },
  },
  {
    id: "tables",
    plane: "data",
    title: "Tables",
    detail: "jobs, agent_runs, artifacts, events",
    responsibility:
      "Transactional state. job_events is append-only (a trigger blocks edits) and every table has row level security.",

    column: { start: 1, span: 1 },
  },
  {
    id: "rpc",
    plane: "data",
    title: "transition_job()",
    detail: "Last line of defense",
    responsibility:
      "Locks the job row and refuses any move missing from allowed_transitions, a table generated from @shipyard/core and checked in CI.",
    adr: "003",

    column: { start: 2, span: 1 },
  },
  {
    id: "outbox",
    plane: "data",
    title: "Outbox",
    detail: "Effects written with the move",
    responsibility:
      "Dispatches, comments, labels and merges are rows written in the same transaction as the stage change, with idempotency keys. Nothing is lost or doubled.",
    adr: "004",

    column: { start: 3, span: 3 },
  },
  {
    id: "cron",
    plane: "data",
    title: "pg_cron + pg_net",
    detail: "Calls the sweeper",
    responsibility:
      "Calls the sweeper every minute with a secret kept in Vault, so recovery does not depend on traffic.",

    column: { start: 6, span: 1 },
  },
]

export interface ArchitectureEdge {
  from: string
  to: string
  label: string
}

/** Who talks to whom. Each edge joins neighbouring planes, so the diagram draws it straight. */
export const EDGES: readonly ArchitectureEdge[] = [
  { from: "app", to: "webhooks", label: "signed webhooks" },
  { from: "actions", to: "runner-api", label: "OIDC runner calls" },
  { from: "sweep", to: "actions", label: "workflow_dispatch" },
  { from: "core", to: "rpc", label: "allowed transitions" },
  { from: "webhooks", to: "outbox", label: "effects, same tx" },
  { from: "outbox", to: "sweep", label: "pending effects" },
  { from: "cron", to: "sweep", label: "pg_cron sweep" },
  { from: "tables", to: "dashboard", label: "Realtime changes" },
]

export type Actor = "control" | "outbox" | "actions" | "agent" | "postgres" | "dashboard"

export const ACTORS: readonly { id: Actor; label: string }[] = [
  { id: "control", label: "Control plane" },
  { id: "outbox", label: "Outbox" },
  { id: "actions", label: "GitHub Actions" },
  { id: "agent", label: "Agent" },
  { id: "postgres", label: "Postgres" },
  { id: "dashboard", label: "Dashboard" },
]

export interface SequenceStep {
  from: Actor
  to: Actor
  title: string
  body: string
}

/** Section 5.3: one build stage, end to end. */
export const BUILD_SEQUENCE: readonly SequenceStep[] = [
  {
    from: "control",
    to: "outbox",
    title: "Move spec → build",
    body: "One transaction changes the stage and writes dispatch_workflow{job, role: builder, round, agent_run_id} to the outbox.",
  },
  {
    from: "outbox",
    to: "actions",
    title: "Dispatch the workflow",
    body: "After commit, the outbox processor calls workflow_dispatch on factory.yml with the App's installation token.",
  },
  {
    from: "actions",
    to: "control",
    title: "Fetch context with OIDC",
    body: "The run requests its OIDC token and calls GET /api/runner/jobs/{id}/context for the issue, spec, earlier reviews, config and role prompt.",
  },
  {
    from: "actions",
    to: "agent",
    title: "Run Claude Code headless",
    body: "The builder works on factory/<slug>, runs the checks, commits and pushes its branch only.",
  },
  {
    from: "actions",
    to: "control",
    title: "Submit the artifact",
    body: "POST /api/runner/agent-runs/{id}/complete with the artifact, token usage, cost, duration and head SHA.",
  },
  {
    from: "control",
    to: "postgres",
    title: "Validate and advance",
    body: "With the job row locked: validate the artifact contract, store it, close the run, check the guards, move build → gate and queue open_pr_if_missing and the gate dispatch.",
  },
  {
    from: "postgres",
    to: "dashboard",
    title: "Everyone sees it",
    body: "Realtime pushes the change; the board and pipeline update without a reload.",
  },
]
