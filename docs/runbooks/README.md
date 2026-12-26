# Runbooks

Short procedures for the failures an operator of Shipyard is most likely to meet. Each one says
how to recognise the problem, how to confirm it, how to fix it and how to check the fix.

| Runbook                                      | When                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| [Webhooks are not arriving](webhook-down.md) | A labeled issue never shows up on the board                                    |
| [Dead outbox effects](dead-outbox.md)        | `/operator` lists dead effects, or a job is in Needs human with reason `infra` |
| [Budget exhausted](budget-exhausted.md)      | New jobs stay in Queued and `/try` says the factory is not taking requests     |
| [Rotating keys](key-rotation.md)             | A secret may have leaked, or on a routine schedule                             |
| [Free-tier pauses](free-tier-pauses.md)      | Pages say _This page could not load_, or the daily Keep alive run is missing   |

Control-plane logs are JSON, and each kind of line carries the ids that link it to the next:

| Line                                                                    | Ids it carries                                     |
| ----------------------------------------------------------------------- | -------------------------------------------------- |
| `webhook handled` / `webhook handler failed`                            | `requestId` (Vercel's `x-vercel-id`), `deliveryId` |
| `job created`                                                           | `deliveryId`, `jobId`, `issue`                     |
| `agent run started` / `agent run completed` / `push token granted`      | `requestId`, `jobId`, `agentRunId`, `githubRunId`  |
| `outbox effect done` / `outbox effect failed, will retry` / `… is dead` | `outboxId`, `kind`, `jobId`                        |

So a search in the Vercel logs goes from a webhook's `deliveryId` to its `jobId`, and from the
`jobId` to every agent run and the GitHub Actions run (`githubRunId`) that did the work.
