// Content for /architecture. Mirrors docs/ARCHITECTURE.md (sections 5.1 and 5.3) and docs/adr;
// a test keeps the ADR list in step with the files.

export interface Adr {
  number: string
  title: string
  file: string
}

export const ADRS: readonly Adr[] = [
  {
    number: "001",
    title: "Separate control, execution and data planes",
    file: "001-separate-control-execution-data-planes.md",
  },
  {
    number: "002",
    title: "Agents run as Claude Code headless inside GitHub Actions",
    file: "002-claude-code-headless-in-github-actions.md",
  },
  {
    number: "003",
    title: "State machine as source of truth, enforced in two layers",
    file: "003-state-machine-enforced-in-two-layers.md",
  },
  {
    number: "004",
    title: "Transactional outbox for every side effect",
    file: "004-transactional-outbox.md",
  },
  { number: "005", title: "Signed, idempotent webhooks", file: "005-idempotent-webhooks.md" },
  {
    number: "006",
    title: "OIDC workload identity for runners",
    file: "006-oidc-workload-identity.md",
  },
  {
    number: "007",
    title: "The control plane opens PRs with the App identity",
    file: "007-control-plane-opens-pull-requests.md",
  },
  {
    number: "008",
    title: "The gate is a required check run",
    file: "008-gate-as-required-check-run.md",
  },
  {
    number: "009",
    title: "Drizzle + postgres.js for writes; supabase-js for Auth and Realtime",
    file: "009-drizzle-for-writes-supabase-js-for-auth-realtime.md",
  },
  {
    number: "010",
    title: "Risk-based routing to control cost",
    file: "010-risk-based-model-routing.md",
  },
  { number: "011", title: "Prompt-injection defense", file: "011-prompt-injection-defense.md" },
  {
    number: "012",
    title: "Daily budget, concurrency cap and kill switch",
    file: "012-budget-and-kill-switch.md",
  },
]

export type PlaneId = "github" | "control" | "data"

export interface ArchitectureBox {
  id: string
  plane: PlaneId
  title: string
  detail: string
  responsibility: string
  adr?: string
}

export const PLANES: readonly { id: PlaneId; title: string; subtitle: string }[] = [
  { id: "github", title: "GitHub", subtitle: "Execution plane and source of truth for code" },
  { id: "control", title: "Control plane", subtitle: "Next.js on Vercel" },
  { id: "data", title: "Data plane", subtitle: "Supabase Postgres" },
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
  },
  {
    id: "app",
    plane: "github",
    title: "GitHub App",
    detail: "Webhooks + installation token",
    responsibility:
      "Sends signed webhooks to the control plane and gives it a short-lived token to comment, label, open PRs and merge.",
    adr: "007",
  },
  {
    id: "actions",
    plane: "github",
    title: "GitHub Actions",
    detail: "factory.yml, one run per agent",
    responsibility:
      "Runs each agent (Claude Code headless) or the gate script in a full environment, then reports back with its OIDC identity.",
    adr: "002",
  },
  {
    id: "webhooks",
    plane: "control",
    title: "Webhook endpoint",
    detail: "Verify HMAC → dedupe → transition",
    responsibility:
      "Checks the signature on the raw body, ignores redeliveries by delivery id and answers in under two seconds; side effects go to the outbox.",
    adr: "005",
  },
  {
    id: "runner-api",
    plane: "control",
    title: "Runner API",
    detail: "Context and artifact submit",
    responsibility:
      "Gives a run its context and accepts its artifact. Every call carries a GitHub OIDC token checked for issuer, audience, repository, workflow and run.",
    adr: "006",
  },
  {
    id: "core",
    plane: "control",
    title: "@shipyard/core",
    detail: "State machine, guards, routing",
    responsibility:
      "Pure domain logic with 100% test coverage. Decides every legal move, the evidence each move needs and which reviewers and models run.",
    adr: "003",
  },
  {
    id: "sweep",
    plane: "control",
    title: "Sweeper",
    detail: "Outbox, timeouts, queue",
    responsibility:
      "Every minute: delivers pending side effects, fails runs past their timeout and starts queued jobs when capacity and budget allow.",
    adr: "004",
  },
  {
    id: "dashboard",
    plane: "control",
    title: "Dashboard",
    detail: "Server Components + Realtime",
    responsibility:
      "Reads only public views on the server. In the browser, Realtime changes trigger a server refresh, so the page always matches the database.",
    adr: "009",
  },
  {
    id: "tables",
    plane: "data",
    title: "Tables",
    detail: "jobs, agent_runs, artifacts, events",
    responsibility:
      "Transactional state. job_events is append-only (a trigger blocks edits) and every table has row level security.",
  },
  {
    id: "rpc",
    plane: "data",
    title: "transition_job()",
    detail: "Last line of defense",
    responsibility:
      "Locks the job row and refuses any move missing from allowed_transitions, a table generated from @shipyard/core and checked in CI.",
    adr: "003",
  },
  {
    id: "outbox",
    plane: "data",
    title: "Outbox",
    detail: "Effects written with the move",
    responsibility:
      "Dispatches, comments, labels and merges are rows written in the same transaction as the stage change, with idempotency keys. Nothing is lost or doubled.",
    adr: "004",
  },
  {
    id: "cron",
    plane: "data",
    title: "pg_cron + pg_net",
    detail: "Calls the sweeper",
    responsibility:
      "Calls the sweeper every minute with a secret kept in Vault, so recovery does not depend on traffic.",
  },
]

export const FLOWS: readonly { from: PlaneId; to: PlaneId; label: string }[] = [
  { from: "github", to: "control", label: "signed webhooks · OIDC-authenticated runner calls" },
  { from: "control", to: "github", label: "workflow_dispatch · comments · PRs · check runs" },
  { from: "control", to: "data", label: "transactions (Drizzle + postgres.js)" },
  { from: "data", to: "control", label: "Realtime changes · pg_cron sweep" },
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
