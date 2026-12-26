# Budget exhausted

Shipyard stops admitting jobs when real agent runs have cost the **daily budget** today or the
**total cap** in all (ADR-012). Jobs already running finish their current step; new and queued
jobs wait in Queued, and `/try` says the factory is not taking requests. Nothing is lost.

## Confirm

`/operator` → **Now** shows _Spent today_ against the daily budget and _Spent in total_
against the total cap. _Admissions_ says which limit stopped it. `curl https://<site>/api/health`
reports whether the kill switch is on (`paused`).

## Fix

- **The daily budget:** it resets at 00:00 UTC; queued jobs start on the next sweep after it.
- **Raise a limit on purpose:** `/operator` → **Controls** → change _Daily budget_ or _Total
  cap_ and save. The answer says how many queued jobs started. Raise the total cap only after
  checking the cost per job on each job's **Cost** tab: it is real money on the Anthropic
  account.
- **Stop everything now:** `/operator` → **Kill switch** → _Pause the factory_. Resume it the
  same way.

## Verify

After saving, _Admissions_ reads _Open_ and the oldest queued job moves to Intake on the board.
