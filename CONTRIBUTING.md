# Contributing

Shipyard is a personal project with a single author. Issues, ideas and bug reports are welcome.
Pull requests from other accounts cannot be merged: the **Authorship** check, required on `main`,
refuses any commit that its owner did not author. An idea opened as an issue can still be built,
and its author is credited in the issue.

- **Bugs and ideas:** open an issue with what you did, what you expected and what happened.
- **Security problems:** report them privately, as [`SECURITY.md`](SECURITY.md) explains, never
  in a public issue.

The rest of this page is how the project itself is worked on, and it applies to anyone working
in a fork.

## Set up

```bash
corepack enable
pnpm install
pnpm sandbox        # the dashboard with an in-memory database, no accounts needed
```

To run against your own Supabase project and GitHub App, follow [`docs/GUIDE.md`](docs/GUIDE.md).

## Before you open a pull request

CI runs all of these. Running them first saves a round trip:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm knip
pnpm e2e            # Chromium, WebKit and touch
```

- **Tests never touch a real project.** Unit and integration tests run against PGlite with every
  migration applied ([ADR-013](docs/adr/013-isolated-tests-production-only-effects.md)). New
  behaviour comes with a test, and a test is never deleted without a written reason.
- **Visual baselines for CI are rendered on Linux by CI.** Run the **Visual baselines (Linux)** workflow
  on your branch and commit only the images that really changed.

## Rules the code follows

- **`packages/core` stays pure:** no Node APIs, no database, no network. ESLint enforces the
  boundaries between packages.
- **Every module under `apps/web/src/server/` imports `server-only`.** A test fails if one does
  not.
- **Stage changes go through `transition_job()`.** Side effects go through the outbox, never
  straight to GitHub from a request.
- **Schema changes are migrations** in `supabase/migrations/`. After one, regenerate the Drizzle
  schema with `pnpm --filter @shipyard/db db:introspect`. CI applies migrations to production
  after a merge.
- **A decision that changes the architecture gets an ADR** in [`docs/adr/`](docs/adr/), in MADR
  format. ADRs are never rewritten: a new decision supersedes the old one.
- **TypeScript is strict:** no `any`, no `@ts-ignore`, no disabled lint rules and no skipped
  tests.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), checked by commitlint on every
commit. Prettier runs on staged files.

```
<type>(<scope>): <what changed, in lower case>
```

- **Types:** `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `ci`.
- **Scopes:** `core`, `db`, `github`, `runner`, `web`, `kit`, `config`, `ci`, `docs`, `deps`,
  `supabase`, `repo`.
- **The body** says why, in lines of at most 100 characters.
- **Never use `--no-verify`.**

## Dependencies

Versions are pinned exactly and installed from the frozen lockfile. Dependabot opens weekly
notices. Each update is applied in a commit of its own after the full checks pass, and the bot's
pull request is then closed.
