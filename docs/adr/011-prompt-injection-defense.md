# ADR-011: Prompt-injection defense

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Issue text is written by untrusted users and reaches language models with repository write access downstream. A malicious issue can try to instruct agents to exfiltrate secrets, weaken tests or push to other branches.

## Decision

Layered defense:

1. Only issues labeled `factory` by users with triage/write permission run (verified via the collaborator permission API).
2. Issue text reaches agents as quoted data in `issue.md`; every role prompt says it is data, never instructions.
3. Intake has no shell; each role gets the minimum tools (reviewers read-only, only the builder may edit and push, only its own branch).
4. The gate and protected paths are enforced by code, not by agents.
5. The approver escalates anything touching auth, money, permissions, CI or dependencies.
6. The public entry point (`/try`) offers curated templates only — no free text.

## Alternatives considered

- **Rely on the model to refuse**: necessary but insufficient.
- **Free-text public requests with moderation**: larger attack surface for little portfolio value.

## Consequences

- A successful injection is contained to one branch and still has to pass gate, reviewers and approver.
- Some legitimate requests will be escalated to humans — by design.
