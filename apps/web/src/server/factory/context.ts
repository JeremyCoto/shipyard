import "server-only"
import type { FactoryConfig } from "@shipyard/core"
import type { Database, RepositoryRow } from "@shipyard/db"

/** What every orchestration step needs, passed in so tests can supply their own. */
export interface FactoryContext {
  readonly db: Database
  readonly config: FactoryConfig
  readonly repository: RepositoryRow
  readonly siteUrl: string
}
