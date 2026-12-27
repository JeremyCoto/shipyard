# Demo script: 60 seconds

A screen recording for a portfolio or a first conversation with a recruiter. Everything runs on
the live dashboard, and nothing is staged.

**Before recording**

- Browser at 1440 × 900, dark mode, zoom 100%, with no extensions in view.
- Open these tabs:
  1. [Overview](https://shipyard-steel.vercel.app)
  2. [Replay of #36](https://shipyard-steel.vercel.app/replay/036-show-the-number-of)
  3. [Job #36](https://shipyard-steel.vercel.app/jobs/036-show-the-number-of)
  4. [Architecture](https://shipyard-steel.vercel.app/architecture)
  5. [PR #37 in the playground](https://github.com/JeremyCoto/shipyard-playground/pull/37)
- On the Replay tab, pick **4×** in advance.
- Speak slowly. About 130 words fit in the minute.

| Time      | On screen                                                            | Say                                                                                                                                                                                                                                                                |
| --------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:08 | **Overview.** Point at the line and the counts.                      | "This is Shipyard, an AI software factory. You label a GitHub issue, and it comes back as a reviewed pull request."                                                                                                                                                |
| 0:08–0:25 | **Replay of #36.** Click **Play** at 4× and let it run.              | "Here is a real job. Intake accepts it, a spec is written, the builder writes the code, and the gate runs the repository's own checks. Three reviewers pass it, the approver approves, and it merges. That took five and a half minutes, with no person involved." |
| 0:25–0:35 | **Job #36.** Open the **Gate** tab, then **Cost**.                   | "Every step leaves an artifact: the spec, the diff, the gate log and each review. Cost is tracked per run, and this one is zero because it ran on the simulated model client."                                                                                     |
| 0:35–0:50 | **Architecture.** Hover **Webhook endpoint**, then **Outbox**.       | "Underneath there are three planes. Webhooks are signed and idempotent. Every side effect goes through a transactional outbox. Postgres itself refuses an illegal stage change, and runners prove who they are with OIDC instead of shared secrets."               |
| 0:50–1:00 | **PR #37 on GitHub.** Show the merged badge and the required checks. | "And a model never has the last word: the gate is a required check, and anything risky goes to a person with one concrete question. It's all open source, with sixteen decision records."                                                                          |

**If there is a follow-up question**, the answers are in the
[case study](case-study.md): why three planes, how the outbox works, what the live runs broke,
and what comes next.
