# Using Shipyard

This guide explains what Shipyard does, what you see in the dashboard and how to run,
test and change the project on your own machine. It assumes no prior knowledge of the
project. For the reasoning behind the design, read [ARCHITECTURE.md](ARCHITECTURE.md) and the
[decision records](adr/).

- [1. What Shipyard is](#1-what-shipyard-is)
- [2. How a job moves through the factory](#2-how-a-job-moves-through-the-factory)
- [3. A tour of the dashboard](#3-a-tour-of-the-dashboard)
- [4. Run it on your machine](#4-run-it-on-your-machine)
- [5. The database](#5-the-database)
- [6. Quality checks](#6-quality-checks)
- [7. Where things live](#7-where-things-live)
- [8. Common tasks](#8-common-tasks)
- [9. Troubleshooting](#9-troubleshooting)
- [10. What works today](#10-what-works-today)

---

## 1. What Shipyard is

Shipyard is an **AI software factory**. You add the label `factory` to a GitHub issue, and a
team of specialised AI agents turns it into a reviewed pull request. People stay in charge of
the decisions that matter: anything risky or unclear is handed to a human with a concrete
question.

Two ideas shape everything:

1. **Scripts run the line, agents do the judgment.** Moving a job between stages, running the
   checks and merging are plain code. Deciding whether an issue is worth building, writing the
   spec, writing code and reviewing it are agent work.
2. **Nothing moves without evidence.** Each agent writes exactly one document (an _artifact_)
   with a header the code can read, such as `DECISION: ACCEPT` or `VERDICT: CHANGES`. A job only
   advances when the right artifact exists, and the database itself refuses any illegal move.

The project has three parts, called _planes_:

| Plane           | Runs on           | Job                                                                 |
| --------------- | ----------------- | ------------------------------------------------------------------- |
| Control plane   | Next.js on Vercel | Receives GitHub events, decides the next step, serves the dashboard |
| Execution plane | GitHub Actions    | Runs each agent (Claude Code, headless) and the checks              |
| Data plane      | Supabase Postgres | Stores every job, run, artifact and event; enforces the rules       |

## 2. How a job moves through the factory

```
Issue labeled "factory"
  → Intake      decides: accept, ask the author a question, or reject
  → Spec        writes checkable acceptance criteria
  → Build       writes code and tests on its own branch; a draft PR opens
  → Gate        scripts run lint, typecheck, tests and build (no AI here)
  → Review      code, security, UX and UI reviewers, as the risk requires
  → Approve     merges only what it would ship itself, or escalates
  → Merged   or   Needs human
```

- If the gate fails or a reviewer asks for changes, the job goes back to **Build** for another
  round. After three rounds it stops and asks a person.
- **Needs human** means the pull request has a specific question waiting. A person can merge it,
  reply with `/factory feedback <text>` for another round, or `/factory reject <reason>`.

## 3. A tour of the dashboard

**The layout.** Every page shares the same frame:

- **Sidebar (left).** The pages, then **Pipeline**: every stage with how many jobs sit in it
  right now. Click a stage to open the board on that column; **Needs human** turns red when a
  person is waited on. At the bottom, **Resources** opens this guide and the decision records
  inside the app; **Source code** turns into a link once the repository is public (until then
  it is greyed out and says so). Hide it with the button at the top left or `⌘B` (`Ctrl+B`); the choice is
  remembered between visits.
- **Top bar.** Where you are (for example `Shipyard / Board / 903-…`), the **Live** badge and
  the search box that opens the command palette.
- **On a phone** the sidebar becomes a menu: tap the menu icon at the top right. The panel slides
  in from the right and closes when you pick a page, press Escape, tap outside or swipe right.
  On the board only the search stays in view; the other filters sit behind **Filters**, which
  shows how many are on.

All pages update live. When a job changes in the database, the page refreshes itself within a
second. The badge shows the connection: **Connecting** on the first attempt, **Live** once
changes stream in, **Reconnecting** only after a connection that worked drops, and **Offline**
when it cannot connect at all.

**New here?** Press **Take the tour** on the Overview: six short stops (the line, the numbers,
the board, one job, the replay and the architecture) in about a minute. It never opens by
itself; `Escape` ends it.

**Wide content scrolls sideways, it is never cut.** If the pipeline or the board columns do not
fit the window, they scroll horizontally. The edge that hides more content fades out, and arrow
buttons scroll it a page at a time (a trackpad or `Shift` + mouse wheel works too).

| Page                                      | What it shows                                                                                                                                                                                           | What you can do                                                                                                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Overview** `/`                          | The line with a dot for every job in flight, four live counts (in flight, waiting on a person, merged, spend against the cap), the metrics from real jobs, the most recent jobs and a short explanation | Click a dot to open its job, a stop to open the board on it, or a count to open the list behind it; watch a replay                                                                                                             |
| **Board** `/board`                        | Every job as a card, in a column per stage; empty stages are listed on one line                                                                                                                         | Filter by risk, surface or outcome (chips, each with its own ×); search by title, `#issue` or author; switch sample jobs on or off. Keys: `j`/`k` move, `Enter` opens, `/` searches, `Esc` clears. Filters are kept in the URL |
| **Job** `/jobs/<slug>`                    | One job in full, in tabs: Timeline, Spec, Diff, Gate, Reviews and Cost; a Details rail with status, risk, round, cost, PR and preview; when it waits on a person, the question first                    | Switch tabs (kept in the URL as `?tab=`); copy the id or the link; hover or focus a time for the exact UTC time; open the issue, PR or preview                                                                                 |
| **Waiting** `/waiting`                    | Every job paused on a person, the longest wait first, each with its reason; the chosen one in detail, with what a person can do                                                                         | `j`/`k` move, `Enter` opens the job; the choice is kept in the URL (`?job=`)                                                                                                                                                   |
| **Replay** `/replay`                      | A recorded job played back step by step from its stored data; `/replay` opens the most instructive one, `/replay/<slug>` any other. No AI is called                                                     | Play or pause (`Space`), step with `←` and `→`, choose 1x, 2x or 4x, or drag the slider; the step is kept in the URL (`?step=`)                                                                                                |
| **Architecture** `/architecture`          | The three planes as an interactive diagram, one stage traced end to end, and every decision record                                                                                                      | Hover or tap a box to see its responsibility; step through the sequence                                                                                                                                                        |
| **Docs** `/docs/usage`, `/docs/decisions` | This guide and every architecture decision record, each with its context, options and consequences                                                                                                      | Read a record; move to the previous or next one                                                                                                                                                                                |

**Waiting on a person.** Two stages pause a job until someone acts: **Needs human** (the
approver asks for a decision) and **Needs info** (intake asks the issue's author a question).
**Waiting on a person** is both together, so its number is the sum, broken down as "1
decision · 1 missing info". A waiting job's card and its Overview row show what it asks; its
page opens with the reason, the question and what a person can do.

**Reading a card.** `#904` is the issue number. A card whose stage is shown inside a wider
column carries a stage badge: in **Intake**, a job waiting on its author says **Needs info**.
The coloured badge with a shield is the risk. The small chips
are the latest gate and reviewer results (green passed, amber asked for changes, red failed, blue
running, grey not started). The mono numbers are the cost so far and the time since the job
started. A **Sample** badge marks example data.

**Sample data.** The database ships with eight sample jobs, one for every possible outcome, so
the dashboard is never empty. They are always marked **Sample**, they never count in the
metrics, and they are hidden automatically once real jobs exist (the board has a toggle to show
them again).

**Keyboard.** Press `⌘K` (or `Ctrl+K`) anywhere to search: type an issue number (`905`), a
word from a title (`stats`), a stage or a topic (`outbox`). Results are grouped into Jobs,
Pages, Stages, Docs and Actions, the closest match first, with your recent picks on top; Enter
opens it, and every action shows its keys. One typo is forgiven in longer words. `⌘B` (`Ctrl+B`)
shows or hides the sidebar. The first `Tab` reaches a "Skip to content" link. The pipeline can be
navigated with the arrow keys, and every tooltip names the shortcut when there is one.

## 4. Run it on your machine

### What you need

| Tool    | Version           | Check with      |
| ------- | ----------------- | --------------- |
| Node.js | 24 (see `.nvmrc`) | `node -v`       |
| pnpm    | 10                | `pnpm -v`       |
| Git     | any recent        | `git --version` |

The Supabase CLI is installed with the project; you do not need Docker.

### First run

```bash
pnpm install                         # install every package of the monorepo
cp .env.example apps/web/.env.local  # then fill in the values (next section)
pnpm preview:prod                    # build, then serve production on http://localhost:3200
```

`pnpm preview:prod` is the way to show the project: production pages open instantly, while the
development server compiles each page the first time it is opened (about 3 s). For day-to-day
work use the development server, which reloads on every change, on the same port:

```bash
pnpm --filter @shipyard/web dev
```

### Environment variables

All variables live in `apps/web/.env.local`, which git never tracks. `.env.example` lists
every one with a comment. They are validated when the server starts: a missing or malformed
value stops it with a message naming the variable.

To run the dashboard you need four of them, all from your Supabase project:

| Variable                               | Where to find it                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co` (the ref is in the dashboard URL)            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_…`)               |
| `SUPABASE_SECRET_KEY`                  | Same page → Secret keys (`sb_secret_…`). Server only                             |
| `DATABASE_URL`                         | **Connect** button → Transaction pooler (port 6543), with your database password |

The browser only ever receives the URL and the publishable key, and reads data as an anonymous
visitor under row level security. The secret key and the database URL stay on the server.

## 5. The database

The schema is plain SQL in [`supabase/migrations/`](../supabase/migrations), applied in order.
It creates the tables, the function that refuses illegal stage changes, the public read-only
views, row level security on every table, the Realtime publication and the scheduled sweeper.
[`supabase/seed.sql`](../supabase/seed.sql) adds the eight sample jobs.

Commands (run from the repository root). They read the credentials from
`apps/web/.env.local`, so no secret is ever typed on the command line:

| Command                                             | What it does                                                                                                                                                                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm sb link`                                      | Connects this folder to your Supabase project (once). Needs `SUPABASE_ACCESS_TOKEN`                                                                                                                                                                                                   |
| `pnpm sb db push --remote --dry-run --include-seed` | Shows what would be applied, without changing anything                                                                                                                                                                                                                                |
| `pnpm db:push --yes`                                | Applies pending migrations and the seed to the linked project                                                                                                                                                                                                                         |
| `pnpm --filter @shipyard/db db:reseed-samples`      | Restores the sample jobs to their seeded state (only sample rows are touched)                                                                                                                                                                                                         |
| `pnpm --filter @shipyard/db test:remote`            | Checks the real project: migrations recorded, pg_cron, pg_net and Vault installed, the sweeper scheduled, Realtime publishing, RLS on, the seed valid, and every RLS and stage-change rule. All writes run inside transactions that are rolled back, so the project is left untouched |

The regular test suite (`pnpm test`) does not need any project: it runs the same migrations in
an in-memory Postgres (PGlite).

## 6. Quality checks

Every change must pass all of these. CI runs them on every push.

| Command          | Checks                                                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`      | ESLint with strict type-aware rules, accessibility rules and package boundaries                                                                                                               |
| `pnpm typecheck` | TypeScript in strict mode across every package                                                                                                                                                |
| `pnpm test`      | Unit and database tests (the domain package is held at 100% coverage)                                                                                                                         |
| `pnpm build`     | Production build of every package and the web app                                                                                                                                             |
| `pnpm e2e`       | Browser tests in Chromium and WebKit, including automated accessibility audits (axe) on every page. They start their own in-memory database with the seed, so they never touch a real project |
| `pnpm knip`      | No unused files, exports or dependencies                                                                                                                                                      |
| `pnpm format`    | Formats everything with Prettier                                                                                                                                                              |

## 7. Where things live

```
apps/web/                 the dashboard and control plane (Next.js)
  src/app/                one folder per page
  src/components/         UI pieces, grouped by feature (layout/ holds the app shell)
  src/hooks/              reusable React hooks (for example, sideways scrolling)
  src/lib/                pure logic shared by pages (mapping rows to views, filters, replay)
  src/server/             server-only code: environment, database access, page data
  e2e/                    browser tests
packages/core/            the domain: stages, legal moves, guards, routing, artifact formats
packages/db/              database client, schema types, repositories, read model, tests
packages/config/          shared TypeScript, ESLint and Prettier settings
supabase/                 migrations, seed and CLI config
docs/                     architecture, decision records, phase reports, this guide
scripts/supabase.mjs      runs the Supabase CLI with credentials from .env.local
```

Two rules keep the code honest, and the linter enforces them: `packages/core` depends on
nothing else in the project, and nothing under `src/server/` can be imported by browser code.

## 8. Common tasks

**Watch a job move live.** Open `/board` in the browser and check the **Live** badge. In the
Supabase SQL editor, paste and run [`supabase/snippets/realtime-check.sql`](../supabase/snippets/realtime-check.sql).
It finishes the open UX and UI reviews of sample job **#908** the way the orchestrator would
(verdict, artifact, cost) and then moves the job to approve, all in one transaction. Without a
reload, the card moves to the **Approve** column, the sidebar and pipeline counts change, and a
notice appears at the bottom right.

The stage change goes through `public.transition_job`, which refuses any move the state machine
does not allow: moving a job in `intake` straight to `'merging'` raises
`illegal transition intake -> merging`.

When you are done, put every sample job back exactly as the seed defines it:

```bash
pnpm --filter @shipyard/db db:reseed-samples
```

It touches only rows of sample jobs, runs in one transaction and rolls back on any error.

**Save a recorded job as JSON.** `pnpm export:replay 907-sign-in-with-github` writes
`replays/907-sign-in-with-github.replay.json`: the steps, runs and artifacts the Replay page
plays (format `shipyard.replay/v1`), read from production's `/api/replays/<slug>`, so it needs
no keys. Add `--from http://localhost:3200` to read your local copy, or `--out <file>`.

**Change a sample job.** Edit the builders in `packages/db/scripts/seed/`, then run
`pnpm --filter @shipyard/db gen:seed`. CI fails if `seed.sql` and the builders disagree.

**Add a migration.** Add a new numbered file in `supabase/migrations/`, run `pnpm test` (it is
applied to the in-memory database), regenerate the schema types with
`pnpm --filter @shipyard/db db:introspect`, then apply it with `pnpm db:push --yes`.

**Change a stage rule.** Edit `packages/core/src/transitions.ts`, run
`pnpm --filter @shipyard/core gen:transitions` to regenerate the SQL table of allowed moves, and
add a migration with the result. A test fails if the TypeScript and SQL rules ever differ.

## 9. Troubleshooting

| Symptom                                               | Cause and fix                                                                                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The server stops with `Invalid server environment: …` | A variable in `apps/web/.env.local` is missing or malformed. The message names it                                                                             |
| `password authentication failed`                      | The password in `DATABASE_URL` is wrong. Reset it in Project Settings → Database and paste it without brackets or quotes                                      |
| The badge stays on **Connecting** or **Offline**      | The browser cannot reach Supabase Realtime. Check `NEXT_PUBLIC_SUPABASE_URL` and the publishable key; the page still works, it just will not update by itself |
| `pnpm sb link` says the token is empty                | Add `SUPABASE_ACCESS_TOKEN` to `apps/web/.env.local`                                                                                                          |
| Pages show only **Sample** jobs                       | Expected until the factory processes its first real issue                                                                                                     |
| A job URL shows "Nothing at this address"             | The slug does not exist; the board lists every job                                                                                                            |

## 10. What works today

The project is built in phases, each closed with a report in [`docs/reports/`](reports/).

| Area                                                                      | Status          |
| ------------------------------------------------------------------------- | --------------- |
| Domain rules, database, security policies, sample data                    | Done            |
| Dashboard: overview, board, job, replay, architecture, docs, live updates | Done            |
| GitHub App, webhooks, runner API, outbox processing                       | Phase 5         |
| Agents running in GitHub Actions, starting with intake                    | Phase 6         |
| The full pipeline to merge or needs human                                 | Phase 7         |
| "Try it" and the operator panel                                           | Phase 8         |
| Production hardening, then the final README                               | Phases 9 and 10 |
