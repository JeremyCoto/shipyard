# Architecture Decision Records

Format: [MADR](https://adr.github.io/madr/). One file per decision, numbered, never rewritten — superseded decisions get a new ADR.

- [ADR-001: Separate control, execution and data planes](001-separate-control-execution-data-planes.md)
- [ADR-002: Agents run as Claude Code headless inside GitHub Actions](002-claude-code-headless-in-github-actions.md)
- [ADR-003: State machine as source of truth, enforced in two layers](003-state-machine-enforced-in-two-layers.md)
- [ADR-004: Transactional outbox for every side effect](004-transactional-outbox.md)
- [ADR-005: Signed, idempotent webhooks](005-idempotent-webhooks.md)
- [ADR-006: OIDC workload identity for runners](006-oidc-workload-identity.md)
- [ADR-007: The control plane opens PRs with the App identity](007-control-plane-opens-pull-requests.md)
- [ADR-008: The gate is a required check run](008-gate-as-required-check-run.md)
- [ADR-009: Drizzle + postgres.js for writes; supabase-js for Auth and Realtime](009-drizzle-for-writes-supabase-js-for-auth-realtime.md)
- [ADR-010: Risk-based routing to control cost](010-risk-based-model-routing.md)
- [ADR-011: Prompt-injection defense](011-prompt-injection-defense.md)
- [ADR-012: Spending caps, concurrency cap and kill switch](012-budget-and-kill-switch.md)
- [ADR-013: Isolated tests, production-only effects](013-isolated-tests-production-only-effects.md)
- [ADR-014: A deterministic merge policy behind the approver](014-deterministic-merge-policy.md)
- [ADR-015: The builder pushes with a scoped, short-lived App token](015-builder-pushes-with-a-scoped-app-token.md)
- [ADR-016: Public "Try it" requests and operator access](016-try-it-and-operator-access.md)
