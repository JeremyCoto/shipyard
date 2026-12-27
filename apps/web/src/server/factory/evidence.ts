import "server-only"
import {
  isArtifactKind,
  parseArtifact,
  REVIEWER_KINDS,
  type Artifact,
  type ArtifactKind,
  type ArtifactOf,
  type Evidence,
  type ReviewerKind,
  type RoundArtifact,
} from "@shipyard/core"
import { artifactsRepo, type Database, type JobRow } from "@shipyard/db"

interface Stored {
  round: number
  artifact: Artifact
}

function latest<K extends ArtifactKind>(
  items: readonly Stored[],
  kind: K,
): RoundArtifact<ArtifactOf<K>> | undefined {
  let found: Stored | undefined
  for (const item of items)
    if (item.artifact.kind === kind && (!found || item.round >= found.round)) found = item
  return found as RoundArtifact<ArtifactOf<K>> | undefined
}

function inRound<K extends ArtifactKind>(items: readonly Stored[], kind: K, round: number) {
  const item = items.find((i) => i.artifact.kind === kind && i.round === round)
  return item as RoundArtifact<ArtifactOf<K>> | undefined
}

/** The reviewer kinds a job was routed to, read from its `routed_reviewers` column. */
export function routedKindsOf(job: Pick<JobRow, "routedReviewers">): ReviewerKind[] {
  const routed = job.routedReviewers as Record<string, unknown>
  return REVIEWER_KINDS.filter((kind) => typeof routed[kind] === "string")
}

/**
 * Everything the job's stored artifacts prove, shaped for the state machine's guards. Stored
 * artifacts were validated on the way in, so they parse; one that no longer does is skipped,
 * and the guard that needed it reports it missing.
 */
export async function loadEvidence(
  db: Database,
  job: JobRow,
  extra: Partial<Evidence> = {},
): Promise<Evidence> {
  const rows = await artifactsRepo.listByJob(db, job.id)
  const items: Stored[] = []
  for (const row of rows) {
    if (!isArtifactKind(row.kind)) continue
    const parsed = parseArtifact(row.kind, row.contentMd)
    if (parsed.ok) items.push({ round: row.round, artifact: parsed.value })
  }
  const reviews = items.filter((i) => i.artifact.kind.startsWith("review_")) as RoundArtifact<
    ArtifactOf<"review_code">
  >[]
  const evidence: Evidence = {
    ...withValue("intake", latest(items, "intake")?.artifact),
    ...withValue("spec", latest(items, "spec")?.artifact),
    ...withValue("build", inRound(items, "build", job.round)),
    ...withValue("headSha", job.headSha ?? undefined),
    ...withValue("checks", inRound(items, "checks", job.round)),
    routedReviewers: routedKindsOf(job),
    reviews,
    ...withValue("decision", inRound(items, "decision", job.round)),
    ...withValue("mergeChecks", inRound(items, "merge_checks", job.round)),
    ...withValue("newFeedback", inRound(items, "feedback", job.round)?.artifact),
  }
  return { ...evidence, ...extra }
}

// exactOptionalPropertyTypes: an absent value must be an absent key, not `undefined`.
function withValue<K extends keyof Evidence>(
  key: K,
  value: Evidence[K] | undefined,
): Partial<Evidence> {
  return value === undefined ? {} : { [key]: value }
}
