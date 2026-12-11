import type { ArtifactKind } from "@shipyard/core"
import { and, asc, desc, eq } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import type { ArtifactRow } from "../rows"
import { artifacts } from "../schema"

export interface ArtifactInput {
  readonly jobId: string
  readonly round: number
  readonly kind: ArtifactKind
  readonly contentMd: string
  readonly header: Record<string, unknown>
  readonly summary: readonly string[]
  readonly agentRunId?: string | null
}

/** Inserts or replaces the artifact of a kind for a round (unique per job, round, kind). */
export async function upsert(db: Database, input: ArtifactInput): Promise<ArtifactRow> {
  const values = {
    jobId: input.jobId,
    round: input.round,
    kind: input.kind,
    contentMd: input.contentMd,
    header: input.header,
    summary: [...input.summary],
    agentRunId: input.agentRunId ?? null,
  }
  const [row] = await db
    .insert(artifacts)
    .values(values)
    .onConflictDoUpdate({
      target: [artifacts.jobId, artifacts.round, artifacts.kind],
      set: {
        contentMd: values.contentMd,
        header: values.header,
        summary: values.summary,
        agentRunId: values.agentRunId,
      },
    })
    .returning()
  if (!row) throw new DatabaseError("conflict", "could not save artifact")
  return row
}

export async function listByJob(db: Database, jobId: string): Promise<ArtifactRow[]> {
  return db
    .select()
    .from(artifacts)
    .where(eq(artifacts.jobId, jobId))
    .orderBy(asc(artifacts.round), asc(artifacts.createdAt))
}

/** The most recent artifact of a kind, across rounds. */
export async function findLatest(db: Database, jobId: string, kind: ArtifactKind) {
  const [row] = await db
    .select()
    .from(artifacts)
    .where(and(eq(artifacts.jobId, jobId), eq(artifacts.kind, kind)))
    .orderBy(desc(artifacts.round), desc(artifacts.createdAt))
    .limit(1)
  return row
}
