import { asc, eq } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import type { JobEventRow } from "../rows"
import { jobEvents } from "../schema"

export interface EventInput {
  readonly jobId: string
  readonly type: string
  readonly actor: string
  readonly payload?: Record<string, unknown>
}

/** Records a non-transition event (transitions are written by `transition_job`). */
export async function append(db: Database, input: EventInput): Promise<JobEventRow> {
  const [row] = await db
    .insert(jobEvents)
    .values({
      jobId: input.jobId,
      type: input.type,
      actor: input.actor,
      payload: input.payload ?? {},
    })
    .returning()
  if (!row) throw new DatabaseError("conflict", "could not append event")
  return row
}

export async function listByJob(db: Database, jobId: string): Promise<JobEventRow[]> {
  return db.select().from(jobEvents).where(eq(jobEvents.jobId, jobId)).orderBy(asc(jobEvents.id))
}
