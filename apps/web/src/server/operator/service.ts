import "server-only"
import {
  agentRunsRepo,
  deliveriesRepo,
  jobsRepo,
  outboxRepo,
  settingsRepo,
  tryRequestsRepo,
  type Database,
  type OutboxRow,
  type WebhookDeliveryRow,
} from "@shipyard/db"
import { z } from "zod"

type FactorySettings = settingsRepo.FactorySettings
import type { FactoryContext } from "../factory/context"
import { admissionBlocker, admitQueued, type WaitReason } from "../factory/admission"
import { startOfUtcDay } from "../factory/budget"

export interface OperatorSnapshot {
  readonly settings: FactorySettings
  readonly spentTodayUsd: number
  readonly spentTotalUsd: number
  readonly active: number
  readonly queued: number
  readonly blockedBy: Exclude<WaitReason, "capacity"> | null
  readonly tryRequestsToday: number
  readonly dead: readonly OutboxRow[]
  readonly deliveries: readonly WebhookDeliveryRow[]
}

const QUEUE_PEEK = 50

/** Everything the operator page shows, read in one pass. */
export async function operatorSnapshot(
  db: Database,
  now: Date = new Date(),
): Promise<OperatorSnapshot> {
  const [
    settings,
    spentTodayUsd,
    spentTotalUsd,
    active,
    queued,
    blockedBy,
    tries,
    dead,
    deliveries,
  ] = await Promise.all([
    settingsRepo.get(db),
    agentRunsRepo.spendSince(db, startOfUtcDay(now)),
    agentRunsRepo.spendTotal(db),
    jobsRepo.countActive(db),
    jobsRepo.listQueued(db, QUEUE_PEEK),
    admissionBlocker(db, now),
    tryRequestsRepo.countSince(db, new Date(now.getTime() - 24 * 60 * 60 * 1000)),
    outboxRepo.listDead(db, 25),
    deliveriesRepo.listRecent(db, 15),
  ])
  return {
    settings,
    spentTodayUsd,
    spentTotalUsd,
    active,
    queued: queued.length,
    blockedBy,
    tryRequestsToday: tries,
    dead,
    deliveries,
  }
}

const usd = z.coerce.number().positive().max(100).multipleOf(0.01)

/** What the operator may change. The lifetime cap stays mandatory from this page. */
export const settingsPatchSchema = z.discriminatedUnion("field", [
  z.object({
    field: z.literal("paused"),
    value: z.enum(["true", "false"]).transform((v) => v === "true"),
  }),
  z.object({ field: z.literal("concurrency"), value: z.coerce.number().int().min(1).max(20) }),
  z.object({ field: z.literal("dailyBudgetUsd"), value: usd }),
  z.object({ field: z.literal("totalBudgetUsd"), value: usd }),
])
export type SettingsPatch = z.infer<typeof settingsPatchSchema>

export interface OperatorDeps {
  readonly db: Database
  /** Loads the factory context lazily: only changes that can admit jobs need it. */
  readonly context: () => Promise<FactoryContext>
  /** Runs the outbox after the response (dispatches for newly admitted jobs). */
  readonly drainOutbox: () => void
}

/**
 * Applies one settings change. Lifting the kill switch or adding capacity admits queued jobs at
 * once, as the sweeper would within a minute; pausing only stops admissions (ADR-012).
 */
export async function applySettings(
  deps: OperatorDeps,
  patch: SettingsPatch,
  operatorLogin: string,
): Promise<{ settings: FactorySettings; admitted: number }> {
  const settings = await settingsRepo.update(deps.db, toUpdate(patch), `operator:${operatorLogin}`)
  const pausing = patch.field === "paused" && patch.value
  const waiting = await jobsRepo.listQueued(deps.db, 1)
  if (pausing || waiting.length === 0) return { settings, admitted: 0 }
  const { admitted } = await admitQueued(await deps.context())
  if (admitted.length > 0) deps.drainOutbox()
  return { settings, admitted: admitted.length }
}

function toUpdate(patch: SettingsPatch): Parameters<typeof settingsRepo.update>[1] {
  switch (patch.field) {
    case "paused":
      return { paused: patch.value }
    case "concurrency":
      return { concurrency: patch.value }
    case "dailyBudgetUsd":
      return { dailyBudgetUsd: patch.value }
    case "totalBudgetUsd":
      return { totalBudgetUsd: patch.value }
  }
}

/** Puts a dead effect back in the queue with a fresh attempt budget, then runs the outbox. */
export async function retryDeadEffect(deps: OperatorDeps, id: string): Promise<OutboxRow> {
  const row = await outboxRepo.retryDead(deps.db, z.uuid().parse(id))
  deps.drainOutbox()
  return row
}
