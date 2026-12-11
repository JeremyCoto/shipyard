import { eq } from "drizzle-orm"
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
