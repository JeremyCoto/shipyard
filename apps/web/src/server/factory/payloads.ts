import "server-only"
import { z } from "zod"

// Only the fields the factory reads; GitHub sends many more. Parsing at the edge means a handler
// never touches an unchecked payload (the official webhook types package is deprecated).

const user = z.object({ login: z.string(), type: z.string().optional() })

export const repositorySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  owner: z.object({ login: z.string() }),
  default_branch: z.string().default("main"),
})

const installation = z.object({ id: z.number().int() })

const base = z.object({
  repository: repositorySchema,
  installation: installation,
  sender: user,
})

const issue = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  html_url: z.url(),
  state: z.string(),
  user: user.nullable(),
  pull_request: z.unknown().optional(),
})

export const issuesSchema = base.extend({
  action: z.string(),
  issue,
  label: z.object({ name: z.string() }).optional(),
})

export const issueCommentSchema = base.extend({
  action: z.string(),
  issue,
  comment: z.object({ id: z.number().int(), body: z.string().nullable(), user: user.nullable() }),
})

export const pullRequestSchema = base.extend({
  action: z.string(),
  pull_request: z.object({
    number: z.number().int().positive(),
    html_url: z.url(),
    merged: z.boolean().nullable().optional(),
    head: z.object({ sha: z.string(), ref: z.string() }),
  }),
})

export const workflowRunSchema = base.extend({
  action: z.string(),
  workflow_run: z.object({
    id: z.number().int(),
    conclusion: z.string().nullable(),
    html_url: z.url(),
    path: z.string().optional(),
    display_title: z.string().optional(),
    event: z.string().optional(),
    head_branch: z.string().nullable().optional(),
  }),
})

export const deploymentStatusSchema = base.extend({
  deployment_status: z.object({
    state: z.string(),
    environment_url: z.string().optional().nullable(),
    target_url: z.string().optional().nullable(),
  }),
  deployment: z.object({ ref: z.string(), sha: z.string(), environment: z.string() }),
})

export const installationSchema = z.object({
  action: z.string(),
  installation,
  repositories: z.array(z.object({ id: z.number().int(), full_name: z.string() })).optional(),
  repositories_added: z.array(z.object({ id: z.number().int(), full_name: z.string() })).optional(),
})

export type IssuesPayload = z.infer<typeof issuesSchema>
export type IssueCommentPayload = z.infer<typeof issueCommentSchema>
export type PullRequestPayload = z.infer<typeof pullRequestSchema>
export type WorkflowRunPayload = z.infer<typeof workflowRunSchema>
export type DeploymentStatusPayload = z.infer<typeof deploymentStatusSchema>
