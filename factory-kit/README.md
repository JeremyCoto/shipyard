# Factory kit

What the Shipyard control plane needs inside a target repository. `install.sh` copies it in.

| Path                            | Role                                                                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/factory.yml` | The execution plane: one dispatched run per agent run, authenticated back to the control plane with its OIDC token.                                      |
| `factory/checks.sh`             | The gate. Runs from the base branch, so a job branch cannot change how it is judged.                                                                     |
| `factory/config.json`           | Concurrency, rounds, models per role, reviewer routing, protected paths, timeouts, prices and `auto_merge.max_risk`. Validated against `@shipyard/core`. |
| `factory/runner.mjs`            | The runner CLI (`start`, `context`, `agent`, `checks`, `verdict`, `complete`, `fail`), bundled from `packages/runner`. Generated: do not edit.           |
| `.factory/agents/*.md`          | One prompt per agent role. Each role writes exactly one artifact in its contract's format.                                                               |

## Trust boundaries

- Agent roles read the job's tree; only the builder may push, and only `factory/*` branches.
- The gate is three jobs. `gate-checks` runs the branch's code with no OIDC token and no write
  access. `gate-report` never runs branch code: it reads the commit and the changed paths with git,
  fails any change under a protected path, and is the only job that reports.
- Prompts, `checks.sh` and the runner always come from the base branch's commit.

## Model client

The repository variable `SHIPYARD_MODEL_CLIENT` picks who answers agent roles:

- unset or `fake`: the simulated client. No model is called and nothing is spent. It decides intake with deterministic heuristics, writes a build note instead of a feature, and its approver always escalates, so every stage runs for real at no cost.
- `claude`: Claude Code in headless mode, with each role limited to the tools it needs. Needs the `ANTHROPIC_API_KEY` secret.

## Simulation scenarios

With the simulated model client (the default), a maintainer can add one of these labels next to `factory` to play a branch of the pipeline on purpose. Labels are set only by people with triage access, never read from the issue's text.

| Label                   | What the simulated client does                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `factory:sim:gate-fail` | Round 1 ships a test that fails; the gate sends it back and round 2 fixes the note              |
| `factory:sim:changes`   | The code review asks for a link to the issue in round 1; round 2 adds it                        |
| `factory:sim:escalate`  | The approver hands the decision to a person; `/factory feedback` opens a round that it approves |

Without a label, a low or medium risk job is approved and merges on its own; high risk or the security surface always waits for a person ([ADR-014](../docs/adr/014-deterministic-merge-policy.md)).

## Regenerating the runner

```sh
pnpm --filter @shipyard/runner bundle
```

CI fails when the committed `runner.mjs` is out of date. Target repositories should exclude it from
their linter and formatter: it is generated, and checked here.
