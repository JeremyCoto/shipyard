import { and, desc, eq, gte, sql } from "drizzle-orm"
import type { Database } from "../client"
import type { WebhookDeliveryRow } from "../rows"
import { webhookDeliveries } from "../schema"

/** Stores a delivery id; false when it was already seen (GitHub retry or redelivery). */
export async function recordIfNew(
  db: Database,
  delivery: { deliveryId: string; event: string; action: string | null },
): Promise<boolean> {
  const rows = await db
    .insert(webhookDeliveries)
    .values(delivery)
    .onConflictDoNothing({ target: webhookDeliveries.deliveryId })
    .returning({ id: webhookDeliveries.deliveryId })
  return rows.length === 1
}

/**
 * Takes back a delivery whose handler failed, so a manual redelivery from GitHub runs it again.
 * Only one concurrent redelivery wins; processed and ignored deliveries are never taken back.
 */
export async function reclaimFailed(db: Database, deliveryId: string): Promise<boolean> {
  const rows = await db
    .update(webhookDeliveries)
    .set({ status: "received", error: null, processedAt: null })
    .where(
      and(eq(webhookDeliveries.deliveryId, deliveryId), eq(webhookDeliveries.status, "failed")),
    )
    .returning({ id: webhookDeliveries.deliveryId })
  return rows.length === 1
}

export async function markProcessed(
  db: Database,
  deliveryId: string,
  status: "processed" | "ignored" | "failed",
  error?: string,
): Promise<void> {
  await db
    .update(webhookDeliveries)
    .set({ status, error: error ?? null, processedAt: sql`now()` })
    .where(eq(webhookDeliveries.deliveryId, deliveryId))
}

export async function listRecent(db: Database, limit = 25): Promise<WebhookDeliveryRow[]> {
  return db
    .select()
    .from(webhookDeliveries)
    .orderBy(desc(webhookDeliveries.receivedAt))
    .limit(limit)
}

/** Deliveries received since a moment, for rate limiting. */
export async function countSince(db: Database, since: Date): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(webhookDeliveries)
    .where(gte(webhookDeliveries.receivedAt, since.toISOString()))
  return row?.count ?? 0
}
