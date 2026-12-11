import type { Database } from "../client"
import * as jobs from "../repositories/jobs"
import * as repositories from "../repositories/repositories"

let counter = 0

/** Creates a repository and a queued job with unique identifiers. */
export async function makeJob(db: Database) {
  counter++
  const repo = await repositories.upsert(db, {
    githubRepoId: 1000 + counter,
    owner: "acme",
    name: `repo-${counter}`,
    installationId: 42,
    defaultBranch: "main",
  })
  const job = await jobs.create(db, {
    slug: `${String(counter).padStart(3, "0")}-test-job`,
    repositoryId: repo.id,
    issueNumber: counter,
    issueTitle: "Test job",
    issueUrl: `https://github.com/acme/repo-${counter}/issues/${counter}`,
    issueAuthor: "octocat",
  })
  return { repo, job }
}
