# Free-tier pauses

Shipyard runs on free plans, and two of them switch things off when nothing happens for a while.
The **Keep alive** workflow (`.github/workflows/keep-alive.yml`) covers the first; the second is
what can stop that workflow itself.

| What stops                  | When                                                                                                                                  | What it looks like                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Supabase project pauses | A Free project with too few database requests over a week                                                                             | Pages with factory data say _This page could not load_, the sidebar counts show `–`; `/api/health` answers `"status":"degraded"` with `"database":{"ok":false}` |
| Scheduled workflows stop    | GitHub disables `schedule` triggers in a public repository after 60 days with no repository activity (commits, issues, pull requests) | The Actions tab marks **Keep alive** as disabled, and its last run is weeks old                                                                                 |

Keep alive asks production's `/api/health` once a day at 09:17 UTC; the health check queries the
database, which counts as activity. It runs at minute 17 because GitHub delays, and under heavy
load drops, scheduled runs at the start of the hour.

## Confirm

- `gh run list --workflow keep-alive.yml --limit 5` shows a run for each of the last days. A
  failed run means production did not answer 200: read the run's log, which prints the body.
- `curl https://<site>/api/health` answers `"status":"ok"` with `"database":{"ok":true,…}`.

## Fix

- **Keep alive is disabled:** GitHub → the repository → **Actions** → **Keep alive** in the
  left sidebar → **Enable workflow**, or `gh workflow enable keep-alive.yml`. Then
  **Run workflow** (or `gh workflow run keep-alive.yml`) to ping once now.
- **The Supabase project is paused:** open the project in the Supabase dashboard; a paused
  project shows a button to restore it. Restoring takes a few minutes and keeps the data. The
  factory's settings, jobs and secrets in Vault come back as they were.

## Verify

`/api/health` answers `"status":"ok"`, the overview loads with its live line, and the next Keep alive run
(or one started by hand) passes.
