# Runbooks

Short procedures for the failures an operator of Shipyard is most likely to meet. Each one says
how to recognise the problem, how to confirm it, how to fix it and how to check the fix.

| Runbook                                      | When                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| [Webhooks are not arriving](webhook-down.md) | A labeled issue never shows up on the board                                    |
| [Dead outbox effects](dead-outbox.md)        | `/operator` lists dead effects, or a job is in Needs human with reason `infra` |
| [Budget exhausted](budget-exhausted.md)      | New jobs stay in Queued and `/try` says the factory is not taking requests     |
| [Rotating keys](key-rotation.md)             | A secret may have leaked, or on a routine schedule                             |

Every log line from the control plane is JSON with a `requestId` (Vercel's `x-vercel-id`). Job
and runner lines also carry `jobId`, `agentRunId` and, from the runner, the Actions `runId`, so
one search in the Vercel logs follows a request from the webhook to the Actions run.
