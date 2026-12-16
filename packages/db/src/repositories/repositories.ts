import { and, eq, gt, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import type { RepositoryRow } from "../rows"
import { repositories } from "../schema"

export interface RepositoryInput {
  readonly githubRepoId: number
  readonly owner: string
  readonly name: string
  readonly installationId: number
  readonly defaultBranch: string
}

/** Inserts or refreshes a repository from installation webhooks. */
export async function upsert(db: Database, input: RepositoryInput): Promise<RepositoryRow> {
  const [row] = await db
    .insert(repositories)
    .values(input)
    .onConflictDoUpdate({
      target: repositories.githubRepoId,
      set: {
        owner: input.owner,
        name: input.name,
        installationId: input.installationId,
        defaultBranch: input.defaultBranch,
      },
    })
    .returning()
  if (!row)
    throw new DatabaseError("conflict", `could not save repository ${input.owner}/${input.name}`)
  return row
}

export async function findByGithubId(db: Database, githubRepoId: number) {
  const [row] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.githubRepoId, githubRepoId))
    .limit(1)
  return row
}

export async function findById(db: Database, id: string) {
  const [row] = await db.select().from(repositories).where(eq(repositories.id, id)).limit(1)
  return row
}

/**
 * The installed repository `owner/name` (case-insensitive). The seed's sample repository shares
 * the name but has no real GitHub id, so it never matches.
 */
export async function findInstalled(db: Database, owner: string, name: string) {
  const [row] = await db
    .select()
    .from(repositories)
    .where(
      and(
        gt(repositories.githubRepoId, 0),
        sql`lower(${repositories.owner}) = lower(${owner})`,
        sql`lower(${repositories.name}) = lower(${name})`,
      ),
    )
    .limit(1)
  return row
}
