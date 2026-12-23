import type {
  agentRuns,
  artifacts,
  factorySettings,
  jobEvents,
  jobs,
  outbox,
  repositories,
  tryRequests,
  webhookDeliveries,
} from "./schema"

export type RepositoryRow = typeof repositories.$inferSelect
export type JobRow = typeof jobs.$inferSelect
export type NewJob = typeof jobs.$inferInsert
export type AgentRunRow = typeof agentRuns.$inferSelect
export type ArtifactRow = typeof artifacts.$inferSelect
export type JobEventRow = typeof jobEvents.$inferSelect
export type OutboxRow = typeof outbox.$inferSelect
export type WebhookDeliveryRow = typeof webhookDeliveries.$inferSelect
export type FactorySettingsRow = typeof factorySettings.$inferSelect
export type TryRequestRow = typeof tryRequests.$inferSelect
