import { afterAll, beforeAll, describe } from "vitest"
import * as jobs from "./repositories/jobs"
import { makeJob } from "./test/make-job"
import type { PrivilegeMode } from "./test/migrations"
import { createTestDatabase, type TestDatabase } from "./test/pglite"
import { defineRlsSuite } from "./test/rls-suite"
import { pgliteHarness } from "./test/sql-harness"

// Both default-privilege modes a Supabase project can be in; our grants must hold in each.
describe.each(["permissive", "restricted"] satisfies PrivilegeMode[])(
  "PGlite, %s default privileges",
  (privileges) => {
    let t: TestDatabase
    let jobId = ""
    beforeAll(async () => {
      t = await createTestDatabase({ privileges })
      const { job } = await makeJob(t.db)
      jobId = job.id
      await jobs.transition(t.db, { jobId, to: "intake", actor: "system" })
    })
    afterAll(async () => {
      await t.close()
    })

    defineRlsSuite(
      () => pgliteHarness(t.pg),
      () => ({ jobId, legalNext: "spec" }),
    )
  },
)
