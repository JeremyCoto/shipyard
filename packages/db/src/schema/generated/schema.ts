import {
  pgTable,
  unique,
  pgPolicy,
  uuid,
  bigint,
  text,
  timestamp,
  uniqueIndex,
  index,
  foreignKey,
  check,
  integer,
  boolean,
  jsonb,
  numeric,
  bigserial,
  primaryKey,
  pgView,
  pgEnum,
} from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const agentRole = pgEnum("agent_role", [
  "intake",
  "spec_writer",
  "builder",
  "gate",
  "reviewer_code",
  "reviewer_security",
  "reviewer_ux",
  "reviewer_ui",
  "approver",
])
export const artifactKind = pgEnum("artifact_kind", [
  "intake",
  "spec",
  "build",
  "checks",
  "merge_checks",
  "review_code",
  "review_security",
  "review_ux",
  "review_ui",
  "decision",
  "feedback",
  "rejection",
])
export const jobStage = pgEnum("job_stage", [
  "queued",
  "intake",
  "needs_info",
  "spec",
  "build",
  "gate",
  "review",
  "approve",
  "merging",
  "needs_human",
  "merged",
  "rejected",
])
export const outboxStatus = pgEnum("outbox_status", [
  "pending",
  "processing",
  "done",
  "failed",
  "dead",
])
export const riskLevel = pgEnum("risk_level", ["low", "medium", "high"])
export const runStatus = pgEnum("run_status", [
  "queued",
  "running",
  "succeeded",
  "failed",
  "cancelled",
])

export const repositories = pgTable(
  "repositories",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    githubRepoId: bigint("github_repo_id", { mode: "number" }).notNull(),
    owner: text().notNull(),
    name: text().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    installationId: bigint("installation_id", { mode: "number" }).notNull(),
    defaultBranch: text("default_branch").default("main").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("repositories_github_repo_id_key").on(table.githubRepoId),
    pgPolicy("public read", {
      as: "permissive",
      for: "select",
      to: ["anon", "authenticated"],
      using: sql`true`,
    }),
  ],
)

export const jobs = pgTable(
  "jobs",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    slug: text().notNull(),
    repositoryId: uuid("repository_id").notNull(),
    issueNumber: integer("issue_number").notNull(),
    issueTitle: text("issue_title").notNull(),
    issueUrl: text("issue_url").notNull(),
    issueAuthor: text("issue_author").notNull(),
    stage: jobStage().default("queued").notNull(),
    risk: riskLevel(),
    surfaces: text().array().default([]).notNull(),
    rescoped: boolean().default(false).notNull(),
    round: integer().default(1).notNull(),
    maxRounds: integer("max_rounds").default(3).notNull(),
    branch: text(),
    prNumber: integer("pr_number"),
    prUrl: text("pr_url"),
    headSha: text("head_sha"),
    previewUrl: text("preview_url"),
    routedReviewers: jsonb("routed_reviewers").default({}).notNull(),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }).default("0").notNull(),
    isSample: boolean("is_sample").default(false).notNull(),
    queuedAt: timestamp("queued_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
    finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("jobs_one_live_per_issue")
      .using(
        "btree",
        table.repositoryId.asc().nullsLast().op("int4_ops"),
        table.issueNumber.asc().nullsLast().op("int4_ops"),
      )
      .where(sql`(stage <> ALL (ARRAY['merged'::job_stage, 'rejected'::job_stage]))`),
    index("jobs_stage_idx").using("btree", table.stage.asc().nullsLast().op("enum_ops")),
    index("jobs_updated_at_idx").using(
      "btree",
      table.updatedAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    foreignKey({
      columns: [table.repositoryId],
      foreignColumns: [repositories.id],
      name: "jobs_repository_id_fkey",
    }).onDelete("restrict"),
    unique("jobs_slug_key").on(table.slug),
    pgPolicy("public read", {
      as: "permissive",
      for: "select",
      to: ["anon", "authenticated"],
      using: sql`true`,
    }),
    check("jobs_slug_check", sql`slug ~ '^[0-9]{3,}(-[a-z0-9]+)*$'::text`),
    check("jobs_issue_number_check", sql`issue_number > 0`),
    check("jobs_surfaces_check", sql`surfaces <@ ARRAY['ui'::text, 'security'::text]`),
    check("jobs_round_check", sql`round >= 1`),
    check("jobs_max_rounds_check", sql`max_rounds >= 1`),
    check("jobs_head_sha_check", sql`(head_sha IS NULL) OR (head_sha ~ '^[0-9a-f]{7,40}$'::text)`),
    check("jobs_cost_usd_check", sql`cost_usd >= (0)::numeric`),
    check("jobs_round_within_max", sql`round <= max_rounds`),
  ],
)

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    jobId: uuid("job_id").notNull(),
    round: integer().notNull(),
    role: agentRole().notNull(),
    model: text(),
    status: runStatus().default("queued").notNull(),
    verdict: text(),
    attempt: integer().default(1).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    githubRunId: bigint("github_run_id", { mode: "number" }),
    githubRunUrl: text("github_run_url"),
    inputTokens: integer("input_tokens").default(0).notNull(),
    outputTokens: integer("output_tokens").default(0).notNull(),
    cacheReadTokens: integer("cache_read_tokens").default(0).notNull(),
    cacheWriteTokens: integer("cache_write_tokens").default(0).notNull(),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }).default("0").notNull(),
    durationMs: integer("duration_ms"),
    error: text(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
    finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("agent_runs_finished_idx").using(
      "btree",
      table.finishedAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("agent_runs_job_idx").using(
      "btree",
      table.jobId.asc().nullsLast().op("int4_ops"),
      table.round.asc().nullsLast().op("int4_ops"),
    ),
    index("agent_runs_status_idx")
      .using("btree", table.status.asc().nullsLast().op("enum_ops"))
      .where(sql`(status = ANY (ARRAY['queued'::run_status, 'running'::run_status]))`),
    foreignKey({
      columns: [table.jobId],
      foreignColumns: [jobs.id],
      name: "agent_runs_job_id_fkey",
    }).onDelete("cascade"),
    pgPolicy("public read", {
      as: "permissive",
      for: "select",
      to: ["anon", "authenticated"],
      using: sql`true`,
    }),
    check("agent_runs_output_tokens_check", sql`output_tokens >= 0`),
    check("agent_runs_round_check", sql`round >= 1`),
    check("agent_runs_attempt_check", sql`attempt >= 1`),
    check("agent_runs_input_tokens_check", sql`input_tokens >= 0`),
    check("agent_runs_cache_read_tokens_check", sql`cache_read_tokens >= 0`),
    check("agent_runs_cache_write_tokens_check", sql`cache_write_tokens >= 0`),
    check("agent_runs_cost_usd_check", sql`cost_usd >= (0)::numeric`),
    check("agent_runs_duration_ms_check", sql`(duration_ms IS NULL) OR (duration_ms >= 0)`),
  ],
)

export const factorySettings = pgTable(
  "factory_settings",
  {
    id: boolean().default(true).primaryKey().notNull(),
    paused: boolean().default(false).notNull(),
    concurrency: integer().default(2).notNull(),
    dailyBudgetUsd: numeric("daily_budget_usd", { precision: 10, scale: 2 })
      .default("10")
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedBy: text("updated_by"),
    totalBudgetUsd: numeric("total_budget_usd", { precision: 10, scale: 2 }).default("5"),
  },
  (_table) => [
    check("factory_settings_id_check", sql`CHECK (id)`),
    check("factory_settings_concurrency_check", sql`(concurrency >= 1) AND (concurrency <= 20)`),
    check("factory_settings_daily_budget_usd_check", sql`daily_budget_usd > (0)::numeric`),
    check(
      "factory_settings_total_budget_usd_check",
      sql`(total_budget_usd IS NULL) OR (total_budget_usd > (0)::numeric)`,
    ),
  ],
)

export const artifacts = pgTable(
  "artifacts",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    jobId: uuid("job_id").notNull(),
    round: integer().notNull(),
    kind: artifactKind().notNull(),
    contentMd: text("content_md").notNull(),
    header: jsonb().default({}).notNull(),
    summary: text().array().default([]).notNull(),
    agentRunId: uuid("agent_run_id"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.agentRunId],
      foreignColumns: [agentRuns.id],
      name: "artifacts_agent_run_id_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.jobId],
      foreignColumns: [jobs.id],
      name: "artifacts_job_id_fkey",
    }).onDelete("cascade"),
    unique("artifacts_job_id_round_kind_key").on(table.round, table.kind, table.jobId),
    pgPolicy("public read", {
      as: "permissive",
      for: "select",
      to: ["anon", "authenticated"],
      using: sql`true`,
    }),
    check("artifacts_round_check", sql`round >= 1`),
  ],
)

export const outbox = pgTable(
  "outbox",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    jobId: uuid("job_id"),
    kind: text().notNull(),
    payload: jsonb().default({}).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    status: outboxStatus().default("pending").notNull(),
    attempts: integer().default(0).notNull(),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("outbox_due_idx")
      .using("btree", table.nextAttemptAt.asc().nullsLast().op("timestamptz_ops"))
      .where(sql`(status = ANY (ARRAY['pending'::outbox_status, 'failed'::outbox_status]))`),
    foreignKey({
      columns: [table.jobId],
      foreignColumns: [jobs.id],
      name: "outbox_job_id_fkey",
    }).onDelete("cascade"),
    unique("outbox_idempotency_key_key").on(table.idempotencyKey),
    check("outbox_attempts_check", sql`attempts >= 0`),
  ],
)

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    deliveryId: text("delivery_id").primaryKey().notNull(),
    event: text().notNull(),
    action: text(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true, mode: "string" }),
    status: text().default("received").notNull(),
    error: text(),
  },
  (table) => [
    index("webhook_deliveries_received_idx").using(
      "btree",
      table.receivedAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    check(
      "webhook_deliveries_status_check",
      sql`status = ANY (ARRAY['received'::text, 'processed'::text, 'ignored'::text, 'failed'::text])`,
    ),
  ],
)

export const jobEvents = pgTable(
  "job_events",
  {
    id: bigserial({ mode: "bigint" }).primaryKey().notNull(),
    jobId: uuid("job_id").notNull(),
    type: text().notNull(),
    fromStage: jobStage("from_stage"),
    toStage: jobStage("to_stage"),
    actor: text().notNull(),
    payload: jsonb().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("job_events_job_idx").using(
      "btree",
      table.jobId.asc().nullsLast().op("int8_ops"),
      table.id.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.jobId],
      foreignColumns: [jobs.id],
      name: "job_events_job_id_fkey",
    }).onDelete("restrict"),
    pgPolicy("public read", {
      as: "permissive",
      for: "select",
      to: ["anon", "authenticated"],
      using: sql`true`,
    }),
    check(
      "job_events_actor_check",
      sql`actor ~ '^(system|github|agent:[a-z_]+|human:[A-Za-z0-9-]+)$'::text`,
    ),
  ],
)

export const tryRequests = pgTable(
  "try_requests",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    githubLogin: text("github_login").notNull(),
    templateId: text("template_id").notNull(),
    issueNumber: integer("issue_number"),
    jobId: uuid("job_id"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("try_requests_created_idx").using(
      "btree",
      table.createdAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    index("try_requests_user_idx").using(
      "btree",
      table.userId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    foreignKey({
      columns: [table.jobId],
      foreignColumns: [jobs.id],
      name: "try_requests_job_id_fkey",
    }).onDelete("set null"),
  ],
)

export const allowedTransitions = pgTable(
  "allowed_transitions",
  {
    fromStage: jobStage("from_stage").notNull(),
    toStage: jobStage("to_stage").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.toStage, table.fromStage], name: "allowed_transitions_pkey" }),
  ],
)

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text().notNull(),
    windowStart: timestamp("window_start", { withTimezone: true, mode: "string" }).notNull(),
    hits: integer().default(1).notNull(),
  },
  (table) => [
    index("rate_limits_window_idx").using(
      "btree",
      table.windowStart.asc().nullsLast().op("timestamptz_ops"),
    ),
    primaryKey({ columns: [table.windowStart, table.key], name: "rate_limits_pkey" }),
    check("rate_limits_key_check", sql`(char_length(key) >= 1) AND (char_length(key) <= 200)`),
    check("rate_limits_hits_check", sql`hits > 0`),
  ],
)
export const publicJobCards = pgView("public_job_cards", {
  id: uuid(),
  slug: text(),
  issueNumber: integer("issue_number"),
  issueTitle: text("issue_title"),
  issueUrl: text("issue_url"),
  issueAuthor: text("issue_author"),
  stage: jobStage(),
  risk: riskLevel(),
  surfaces: text(),
  round: integer(),
  maxRounds: integer("max_rounds"),
  prNumber: integer("pr_number"),
  prUrl: text("pr_url"),
  previewUrl: text("preview_url"),
  routedReviewers: jsonb("routed_reviewers"),
  costUsd: numeric("cost_usd", { precision: 12, scale: 6 }),
  isSample: boolean("is_sample"),
  queuedAt: timestamp("queued_at", { withTimezone: true, mode: "string" }),
  startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
  finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
})
  .with({ securityInvoker: true })
  .as(
    sql`SELECT id, slug, issue_number, issue_title, issue_url, issue_author, stage, risk, surfaces, round, max_rounds, pr_number, pr_url, preview_url, routed_reviewers, cost_usd, is_sample, queued_at, started_at, finished_at, updated_at FROM jobs j`,
  )

export const publicJobDetail = pgView("public_job_detail", {
  id: uuid(),
  slug: text(),
  issueNumber: integer("issue_number"),
  issueTitle: text("issue_title"),
  issueUrl: text("issue_url"),
  issueAuthor: text("issue_author"),
  stage: jobStage(),
  risk: riskLevel(),
  surfaces: text(),
  round: integer(),
  maxRounds: integer("max_rounds"),
  prNumber: integer("pr_number"),
  prUrl: text("pr_url"),
  previewUrl: text("preview_url"),
  routedReviewers: jsonb("routed_reviewers"),
  costUsd: numeric("cost_usd", { precision: 12, scale: 6 }),
  isSample: boolean("is_sample"),
  queuedAt: timestamp("queued_at", { withTimezone: true, mode: "string" }),
  startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
  finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  rescoped: boolean(),
  branch: text(),
  headSha: text("head_sha"),
  repoOwner: text("repo_owner"),
  repoName: text("repo_name"),
})
  .with({ securityInvoker: true })
  .as(
    sql`SELECT c.id, c.slug, c.issue_number, c.issue_title, c.issue_url, c.issue_author, c.stage, c.risk, c.surfaces, c.round, c.max_rounds, c.pr_number, c.pr_url, c.preview_url, c.routed_reviewers, c.cost_usd, c.is_sample, c.queued_at, c.started_at, c.finished_at, c.updated_at, j.rescoped, j.branch, j.head_sha, r.owner AS repo_owner, r.name AS repo_name FROM public_job_cards c JOIN jobs j ON j.id = c.id JOIN repositories r ON r.id = j.repository_id`,
  )

export const publicMetrics = pgView("public_metrics", {
  jobsTotal: integer("jobs_total"),
  jobsActive: integer("jobs_active"),
  jobsMerged: integer("jobs_merged"),
  jobsRejected: integer("jobs_rejected"),
  jobsNeedsHuman: integer("jobs_needs_human"),
  jobsEverEscalated: integer("jobs_ever_escalated"),
  jobsAutoMerged: integer("jobs_auto_merged"),
  avgCostUsd: numeric("avg_cost_usd", { precision: 12, scale: 6 }),
  totalCostUsd: numeric("total_cost_usd", { precision: 12, scale: 6 }),
  medianLeadTimeSeconds: integer("median_lead_time_seconds"),
})
  .with({ securityInvoker: true })
  .as(
    sql`WITH real_jobs AS ( SELECT jobs.id, jobs.slug, jobs.repository_id, jobs.issue_number, jobs.issue_title, jobs.issue_url, jobs.issue_author, jobs.stage, jobs.risk, jobs.surfaces, jobs.rescoped, jobs.round, jobs.max_rounds, jobs.branch, jobs.pr_number, jobs.pr_url, jobs.head_sha, jobs.preview_url, jobs.routed_reviewers, jobs.cost_usd, jobs.is_sample, jobs.queued_at, jobs.started_at, jobs.finished_at, jobs.created_at, jobs.updated_at FROM jobs WHERE NOT jobs.is_sample ), finished AS ( SELECT real_jobs.id, real_jobs.slug, real_jobs.repository_id, real_jobs.issue_number, real_jobs.issue_title, real_jobs.issue_url, real_jobs.issue_author, real_jobs.stage, real_jobs.risk, real_jobs.surfaces, real_jobs.rescoped, real_jobs.round, real_jobs.max_rounds, real_jobs.branch, real_jobs.pr_number, real_jobs.pr_url, real_jobs.head_sha, real_jobs.preview_url, real_jobs.routed_reviewers, real_jobs.cost_usd, real_jobs.is_sample, real_jobs.queued_at, real_jobs.started_at, real_jobs.finished_at, real_jobs.created_at, real_jobs.updated_at FROM real_jobs WHERE real_jobs.finished_at IS NOT NULL ) SELECT (( SELECT count(*) AS count FROM real_jobs))::integer AS jobs_total, (( SELECT count(*) AS count FROM real_jobs WHERE real_jobs.stage <> ALL (ARRAY['merged'::job_stage, 'rejected'::job_stage])))::integer AS jobs_active, (( SELECT count(*) AS count FROM finished WHERE finished.stage = 'merged'::job_stage))::integer AS jobs_merged, (( SELECT count(*) AS count FROM finished WHERE finished.stage = 'rejected'::job_stage))::integer AS jobs_rejected, (( SELECT count(*) AS count FROM real_jobs WHERE real_jobs.stage = 'needs_human'::job_stage))::integer AS jobs_needs_human, (( SELECT count(*) AS count FROM real_jobs j WHERE (EXISTS ( SELECT 1 FROM job_events e WHERE e.job_id = j.id AND e.to_stage = 'needs_human'::job_stage))))::integer AS jobs_ever_escalated, (( SELECT count(*) AS count FROM finished j WHERE j.stage = 'merged'::job_stage AND NOT (EXISTS ( SELECT 1 FROM job_events e WHERE e.job_id = j.id AND e.to_stage = 'needs_human'::job_stage)) AND (EXISTS ( SELECT 1 FROM job_events e WHERE e.job_id = j.id AND e.from_stage = 'merging'::job_stage AND e.to_stage = 'merged'::job_stage))))::integer AS jobs_auto_merged, COALESCE(( SELECT avg(finished.cost_usd) AS avg FROM finished), 0::numeric)::numeric(12,6) AS avg_cost_usd, COALESCE(( SELECT sum(real_jobs.cost_usd) AS sum FROM real_jobs), 0::numeric)::numeric(12,6) AS total_cost_usd, ( SELECT EXTRACT(epoch FROM percentile_cont(0.5::double precision) WITHIN GROUP (ORDER BY (finished.finished_at - finished.queued_at)))::integer AS "extract" FROM finished WHERE finished.stage = 'merged'::job_stage) AS median_lead_time_seconds`,
  )
