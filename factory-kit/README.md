# Factory kit

What the Shipyard control plane needs inside a target repository. `install.sh` copies it in.

| Path                            | Role                                                                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/factory.yml` | The execution plane: one dispatched run per agent run, authenticated back to the control plane with its OIDC token.               |
| `factory/checks.sh`             | The gate. Runs from the base branch, so a job branch cannot change how it is judged.                                              |
| `factory/config.json`           | Concurrency, rounds, models per role, reviewer routing, protected paths, timeouts and prices. Validated against `@shipyard/core`. |
| `factory/runner.mjs`            | The runner CLI (`start`, `context`, `agent`, `gate`, `complete`, `fail`), bundled from `packages/runner`. Generated: do not edit. |
| `.factory/agents/*.md`          | One prompt per agent role. Each role writes exactly one artifact in its contract's format.                                        |

## Model client

The repository variable `SHIPYARD_MODEL_CLIENT` picks who answers agent roles:

- unset or `fake`: the simulated client. No model is called and nothing is spent. It decides intake with deterministic heuristics, writes a build note instead of a feature, and its approver always escalates, so every stage runs for real at no cost.
- `claude`: Claude Code in headless mode, with each role limited to the tools it needs. Needs the `ANTHROPIC_API_KEY` secret.

## Regenerating the runner

```sh
pnpm --filter @shipyard/runner bundle
```

CI fails when the committed `runner.mjs` is out of date. Target repositories should exclude it from
their linter and formatter: it is generated, and checked here.
