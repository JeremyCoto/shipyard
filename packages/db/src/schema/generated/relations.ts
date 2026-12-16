import { relations } from "drizzle-orm/relations"
import { repositories, jobs, agentRuns, artifacts, outbox, jobEvents, tryRequests } from "./schema"

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  repository: one(repositories, {
    fields: [jobs.repositoryId],
    references: [repositories.id],
  }),
  agentRuns: many(agentRuns),
  artifacts: many(artifacts),
  outboxes: many(outbox),
  jobEvents: many(jobEvents),
  tryRequests: many(tryRequests),
}))

export const repositoriesRelations = relations(repositories, ({ many }) => ({
  jobs: many(jobs),
}))

export const agentRunsRelations = relations(agentRuns, ({ one, many }) => ({
  job: one(jobs, {
    fields: [agentRuns.jobId],
    references: [jobs.id],
  }),
  artifacts: many(artifacts),
}))

export const artifactsRelations = relations(artifacts, ({ one }) => ({
  agentRun: one(agentRuns, {
    fields: [artifacts.agentRunId],
    references: [agentRuns.id],
  }),
  job: one(jobs, {
    fields: [artifacts.jobId],
    references: [jobs.id],
  }),
}))

export const outboxRelations = relations(outbox, ({ one }) => ({
  job: one(jobs, {
    fields: [outbox.jobId],
    references: [jobs.id],
  }),
}))

export const jobEventsRelations = relations(jobEvents, ({ one }) => ({
  job: one(jobs, {
    fields: [jobEvents.jobId],
    references: [jobs.id],
  }),
}))

export const tryRequestsRelations = relations(tryRequests, ({ one }) => ({
  job: one(jobs, {
    fields: [tryRequests.jobId],
    references: [jobs.id],
  }),
}))
