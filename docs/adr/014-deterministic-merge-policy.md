# ADR-014: A deterministic merge policy behind the approver

- Status: accepted
- Date: 2026-12-19
- Deciders: Jeremy Coto

## Context and problem statement

The approver agent decides between APPROVE and ESCALATE, and its prompt tells it to escalate anything touching auth, money, permissions, migrations, CI, deploys or new dependencies. That rule lived only in a prompt: if a model approved a high-risk change by mistake, or was talked into it, the control plane would merge it. "Scripts run the line, agents do the judgment" means the last word on what may merge alone belongs in code.

## Decision

- **A rule in `@shipyard/core` (`mergeVerdict`)**, enforced on the `approve → merging` edge:
  - a job on the **security** surface never merges without a person;
  - a job rated riskier than `auto_merge.max_risk` never merges without a person. The value is in `factory/config.json` and defaults to `medium`.
- **Low and medium risk, with or without the UI surface, may auto-merge** when the approver approves, the gate passed, every routed review passed and the merge gate passes again on the updated branch.
- **When the approver approves a change the policy keeps**, the control plane moves the job to `needs_human` with the escalation reason `policy`. The PR leaves draft and a comment says why it waits and what the person can do: merge, `/factory feedback` or `/factory reject`.
- **The rule reads intake's risk and surfaces**, which intake writes before any code exists, so a builder cannot lower its own risk.

## Alternatives considered

- **Prompt only**: the previous state. One model mistake merges a dangerous change.
- **Only low risk auto-merges**: safer, but most useful changes are medium risk and would all wait for a person, which hides the point of the factory.
- **Human approval for every merge**: the factory becomes a PR generator; review cost moves entirely to people.

## Consequences

- A model can make a job _more_ cautious (ESCALATE) but never less: the policy is a floor.
- The guard is tested in core (100% coverage) and in the control plane's flow tests. A test fails if an approved high-risk job reaches `merging`.
- Raising `auto_merge.max_risk` to `high` is a visible config change in the target repo, reviewed like any other; security changes still always wait.
