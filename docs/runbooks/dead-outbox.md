# Dead outbox effects

Every side effect (dispatching a workflow, a comment, a label, a merge) is a row in the outbox
written in the same transaction as the stage change (ADR-004). A failed effect is retried with
exponential backoff and jitter; after 5 failed attempts it is **dead** and its job goes to Needs
human with reason `infra`.

## Confirm

1. Open `/operator` signed in as the operator. **Dead effects** lists each one with its kind,
   its job, the attempts made and the last error.
2. Read the last error:

| Error contains                    | Usual cause                                             | Fix                                                                        |
| --------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `401` / `Bad credentials`         | The App's private key in Vercel is wrong or was revoked | Rotate it ([key rotation](key-rotation.md))                                |
| `403` / `Resource not accessible` | The App lacks a permission the effect needs             | App settings → Permissions; accept the new permissions on the installation |
| `404`                             | The issue, PR or workflow file no longer exists         | Nothing to retry: close the job with `/factory reject <reason>`            |
| `422` on merge                    | Branch protection or a conflict blocked the merge       | Resolve on GitHub, then retry                                              |
| `rate limit`                      | GitHub's API limit                                      | Wait for the reset time in the error, then retry                           |

## Fix and verify

Fix the cause first, then press **Retry** next to the effect. It goes back to the queue with
its original idempotency key, so it cannot run twice. The next sweep (every minute) or the
next request processes it; the row leaves **Dead effects** and the job's timeline shows it.
If the job went to Needs human because of it, continue it with `/factory retry` on the issue.

If no effect is processed at all, check the sweeper: in the Supabase SQL editor,
`select * from cron.job_run_details order by start_time desc limit 5;` shows its last runs.
