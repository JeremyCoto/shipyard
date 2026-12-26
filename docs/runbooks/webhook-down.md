# Webhooks are not arriving

**Symptom.** An issue was labeled `factory` but no job appears on the board after a minute.

## Confirm

1. GitHub → your App's settings → **Advanced** → **Recent Deliveries**. Find the `issues`
   delivery for that issue.
   - **No delivery:** the App is not installed on the repository, or it is not subscribed to
     the `issues` event. Check **Install App** and **Permissions & events**.
   - **Red delivery:** open it and read the response.
2. Match the response code:

| Code                    | Meaning                                                                   | Fix                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 401 `invalid_signature` | The webhook secret in GitHub and `GITHUB_WEBHOOK_SECRET` in Vercel differ | Set the same value in both (see [key rotation](key-rotation.md)) and redeploy                                                                                       |
| 503                     | The control plane is not configured or the database is down               | `curl https://<site>/api/health` and read `checks`                                                                                                                  |
| 5xx or timeout          | The deployment failed                                                     | Vercel → Deployments: is the latest production deployment Ready?                                                                                                    |
| 202 `ignored`           | Shipyard received it and chose not to act                                 | Expected for labels other than `factory` and for events it does not handle. A sender without triage permission gets a comment on the issue and the label is removed |

## Fix and verify

After fixing the cause, press **Redeliver** on the failed delivery. Deliveries are idempotent
(ADR-005): a delivery already processed answers without doing anything twice. The job
appears on the board within seconds, and `/operator` → **Recent deliveries** lists it.
