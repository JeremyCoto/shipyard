# ADR-010: Risk-based routing to control cost

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Running every reviewer on the most capable model for every change is expensive and slow. Most changes are low risk and touch no UI or security surface.

## Decision

Intake rates `risk` (low/medium/high) and `surfaces` (ui, security). A pure function `route(risk, surfaces, config)` in core picks reviewers and models from `config.json`: code review always (Haiku for low, Sonnet for medium/high), UX (Sonnet) and UI (Haiku) on `ui`, security (Opus) on `security`. Intake, spec-writer, builder and approver default to Opus. Model IDs are verified against Anthropic's documentation; everything is configurable.

## Alternatives considered

- **One model for everything**: either too costly or too weak where it matters.
- **Let an agent choose reviewers**: non-deterministic and unauditable.

## Consequences

- A low-risk, non-UI change runs one cheap reviewer.
- Routing is visible in one file and testable as a pure function.
