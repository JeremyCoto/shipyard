# ADR-002: Agents run as Claude Code headless inside GitHub Actions

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Agents need to read a repository, edit files, run commands and report usage. Writing our own tool-use loop against the Messages API would reimplement file editing, shell sandboxing and permission handling. The Claude Code CLI already provides a non-interactive mode with per-run model selection, an allow-list of tools and machine-readable output that includes cost and token usage.

## Decision

Each agent run is one `claude` invocation in print mode (`-p`) inside the Actions job, with `--output-format json`, `--model` from the job context, `--allowedTools` scoped to the role and a maximum number of turns. The exact flags are verified against `claude --help` and the official documentation before use and pinned with the CLI version in `factory.yml`. The runner submits the artifact file plus the JSON result (usage, cost, duration) to the control plane.

## Alternatives considered

- **Custom agent loop on the Messages API / Agent SDK**: more control, much more code to own.
- **Claude Code GitHub Action wrapper**: convenient, but hides the invocation we want to show and audit.

## Consequences

- Role prompts are plain Markdown files in `.factory/agents/`, reviewable in PRs.
- Costs come from a documented output format, with a price-table fallback in `config.json`.
- We depend on CLI flag stability; the version is pinned and upgrades are deliberate.
