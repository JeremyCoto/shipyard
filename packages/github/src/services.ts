import { z } from "zod"
import type { GitHubClient } from "./client"
import { githubStatus, isNotFound } from "./errors"
import { COMMENT_MARKER, hasKey, withMarkers } from "./marker"

export interface RepoRef {
  owner: string
  repo: string
}

// ---------------------------------------------------------------------------------------------
// Permissions

export const PERMISSIONS = ["none", "read", "triage", "write", "maintain", "admin"] as const
export type Permission = (typeof PERMISSIONS)[number]

export function hasAtLeast(actual: Permission, required: Permission): boolean {
  return PERMISSIONS.indexOf(actual) >= PERMISSIONS.indexOf(required)
}

const permissionResponse = z.object({
  permission: z.string(),
  role_name: z.string().optional(),
})

/**
 * The user's role on the repository. `role_name` carries the fine-grained role (triage, maintain);
 * the legacy `permission` field folds those into read and write, so it is only the fallback.
 */
export async function permissionOf(
  gh: GitHubClient,
  repo: RepoRef,
  username: string,
): Promise<Permission> {
  try {
    const { data } = await gh.rest.repos.getCollaboratorPermissionLevel({ ...repo, username })
    const parsed = permissionResponse.parse(data)
    const role = parsed.role_name ?? parsed.permission
    return (PERMISSIONS as readonly string[]).includes(role) ? (role as Permission) : "none"
  } catch (error) {
    if (isNotFound(error)) return "none"
    throw error
  }
}

/** A login's numeric account id, which survives renames; null when no such account exists. */
export async function accountIdOf(gh: GitHubClient, login: string): Promise<number | null> {
  try {
    const { data } = await gh.rest.users.getByUsername({ username: login })
    return data.id
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Labels

export interface LabelSpec {
  name: string
  color: string
  description: string
}

/** Creates any of the labels that do not exist yet. Existing labels are left as they are. */
export async function ensureLabels(gh: GitHubClient, repo: RepoRef, labels: readonly LabelSpec[]) {
  const created: string[] = []
  for (const label of labels) {
    try {
      await gh.rest.issues.getLabel({ ...repo, name: label.name })
    } catch (error) {
      if (!isNotFound(error)) throw error
      await gh.rest.issues.createLabel({ ...repo, ...label })
      created.push(label.name)
    }
  }
  return created
}

export async function addLabels(gh: GitHubClient, repo: RepoRef, issue: number, labels: string[]) {
  await gh.rest.issues.addLabels({ ...repo, issue_number: issue, labels })
}

/** Removes a label; a label that is already gone is not an error. */
export async function removeLabel(gh: GitHubClient, repo: RepoRef, issue: number, name: string) {
  try {
    await gh.rest.issues.removeLabel({ ...repo, issue_number: issue, name })
  } catch (error) {
    if (!isNotFound(error)) throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Comments

/**
 * Writes the factory's comment for `key` on an issue or PR: edits the existing one when there is
 * one, so retries and re-runs never stack duplicate comments.
 */
export async function upsertComment(
  gh: GitHubClient,
  repo: RepoRef,
  issue: number,
  key: string,
  body: string,
): Promise<{ id: number; created: boolean }> {
  const text = withMarkers(key, body)
  const comments = await gh.paginate(gh.rest.issues.listComments, {
    ...repo,
    issue_number: issue,
    per_page: 100,
  })
  const existing = comments.find((c) => hasKey(c.body, key))
  if (existing) {
    if (existing.body !== text) {
      await gh.rest.issues.updateComment({ ...repo, comment_id: existing.id, body: text })
    }
    return { id: existing.id, created: false }
  }
  const { data } = await gh.rest.issues.createComment({ ...repo, issue_number: issue, body: text })
  return { id: data.id, created: true }
}

// ---------------------------------------------------------------------------------------------
// Issues

export async function createIssue(
  gh: GitHubClient,
  repo: RepoRef,
  input: { title: string; body: string; labels: string[] },
): Promise<{ number: number; url: string }> {
  const { data } = await gh.rest.issues.create({ ...repo, ...input })
  return { number: data.number, url: data.html_url }
}

/** Closes an issue as not planned, e.g. one the factory opened but could not hand over. */
export async function closeIssue(gh: GitHubClient, repo: RepoRef, issue: number): Promise<void> {
  await gh.rest.issues.update({
    ...repo,
    issue_number: issue,
    state: "closed",
    state_reason: "not_planned",
  })
}

/** An issue's current text. The factory treats it as quoted data, never as instructions. */
export async function readIssue(
  gh: GitHubClient,
  repo: RepoRef,
  issue: number,
): Promise<{ title: string; body: string; author: string; labels: string[] }> {
  const { data } = await gh.rest.issues.get({ ...repo, issue_number: issue })
  const labels = data.labels.map((label) =>
    typeof label === "string" ? label : (label.name ?? ""),
  )
  return {
    title: data.title,
    body: data.body ?? "",
    author: data.user?.login ?? "ghost",
    labels: labels.filter((name) => name !== ""),
  }
}

export interface IssueComment {
  author: string
  body: string
  createdAt: string
}

export interface IssueThread {
  title: string
  body: string
  author: string
  /** Label names. Only people with triage access can set them. */
  labels: string[]
  comments: IssueComment[]
}

function clip(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars)}…` : text
}

/**
 * An issue and what people said on it, for an agent to read as quoted data. The factory's own
 * comments and other bots are left out; long text is clipped and only the latest comments kept.
 */
export async function readIssueThread(
  gh: GitHubClient,
  repo: RepoRef,
  issue: number,
  limits: { maxComments: number; maxChars: number },
): Promise<IssueThread> {
  const [head, comments] = await Promise.all([
    readIssue(gh, repo, issue),
    gh.paginate(gh.rest.issues.listComments, { ...repo, issue_number: issue, per_page: 100 }),
  ])
  const people = comments
    .filter((c) => c.user?.type !== "Bot" && !c.body?.includes(COMMENT_MARKER) && c.body)
    .slice(-limits.maxComments)
    .map((c) => ({
      author: c.user?.login ?? "ghost",
      body: clip(c.body ?? "", limits.maxChars),
      createdAt: c.created_at,
    }))
  return { ...head, body: clip(head.body, limits.maxChars), comments: people }
}

// ---------------------------------------------------------------------------------------------
// Pull requests

export interface PullRequestRef {
  number: number
  url: string
  nodeId: string
  headSha: string
  draft: boolean
}

function toRef(pr: {
  number: number
  html_url: string
  node_id: string
  head: { sha: string }
  draft?: boolean | undefined
}): PullRequestRef {
  return {
    number: pr.number,
    url: pr.html_url,
    nodeId: pr.node_id,
    headSha: pr.head.sha,
    draft: pr.draft ?? false,
  }
}

export async function findOpenPullRequest(gh: GitHubClient, repo: RepoRef, branch: string) {
  const { data } = await gh.rest.pulls.list({
    ...repo,
    head: `${repo.owner}:${branch}`,
    state: "open",
    per_page: 1,
  })
  const first = data[0]
  return first ? toRef(first) : undefined
}

/** Opens a draft PR for the branch unless one is already open; safe to call on every retry. */
export async function openDraftPullRequest(
  gh: GitHubClient,
  repo: RepoRef,
  input: { branch: string; base: string; title: string; body: string },
): Promise<PullRequestRef & { created: boolean }> {
  const existing = await findOpenPullRequest(gh, repo, input.branch)
  if (existing) return { ...existing, created: false }
  const { data } = await gh.rest.pulls.create({
    ...repo,
    head: input.branch,
    base: input.base,
    title: input.title,
    body: input.body,
    draft: true,
  })
  return { ...toRef(data), created: true }
}

/** Whether the PR was merged: an issue can close before the PR's own webhook arrives. */
export async function isPullRequestMerged(
  gh: GitHubClient,
  repo: RepoRef,
  pr: number,
): Promise<boolean> {
  const { data } = await gh.rest.pulls.get({ ...repo, pull_number: pr })
  return data.merged
}

/** REST cannot leave draft state; GitHub only offers it as a GraphQL mutation. */
export async function markReadyForReview(gh: GitHubClient, pr: PullRequestRef) {
  if (!pr.draft) return
  await gh.graphql(
    `mutation($id: ID!) { markPullRequestReadyForReview(input: { pullRequestId: $id }) { clientMutationId } }`,
    { id: pr.nodeId },
  )
}

export type UpdateBranchResult = "updated" | "up_to_date" | "conflict"

/**
 * Merges the base branch into the PR branch so the merge gate runs on what would land. Compares
 * first, so an up-to-date branch is never touched; a refusal after that means a conflict.
 */
/** True when the base branch has commits the PR's head does not have yet. */
export async function isBehind(
  gh: GitHubClient,
  repo: RepoRef,
  input: { base: string; headSha: string },
): Promise<boolean> {
  const { data } = await gh.rest.repos.compareCommitsWithBasehead({
    ...repo,
    basehead: `${input.base}...${input.headSha}`,
  })
  return data.behind_by > 0
}

export async function updateBranch(
  gh: GitHubClient,
  repo: RepoRef,
  input: { pr: number; base: string; headSha: string },
): Promise<UpdateBranchResult> {
  if (!(await isBehind(gh, repo, input))) return "up_to_date"
  try {
    await gh.rest.pulls.updateBranch({
      ...repo,
      pull_number: input.pr,
      expected_head_sha: input.headSha,
    })
    return "updated"
  } catch (error) {
    if (githubStatus(error) === 422) return "conflict"
    throw error
  }
}

export type MergeMethod = "merge" | "squash" | "rebase"
export type MergeResult =
  { merged: true; sha: string } | { merged: false; reason: "not_mergeable" | "head_moved" }

/** Merges only the exact commit the gate approved; a moved head is refused, never merged. */
export async function mergePullRequest(
  gh: GitHubClient,
  repo: RepoRef,
  pr: number,
  input: { method: MergeMethod; sha: string },
): Promise<MergeResult> {
  try {
    const { data } = await gh.rest.pulls.merge({
      ...repo,
      pull_number: pr,
      merge_method: input.method,
      sha: input.sha,
    })
    return { merged: true, sha: data.sha }
  } catch (error) {
    const status = githubStatus(error)
    if (status === 405) return { merged: false, reason: "not_mergeable" }
    if (status === 409) return { merged: false, reason: "head_moved" }
    throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Checks and workflows

export interface CheckRunInput {
  name: string
  headSha: string
  conclusion: "success" | "failure" | "neutral" | "cancelled"
  title: string
  summary: string
  text?: string
  detailsUrl?: string
  externalId?: string
}

// GitHub caps check run output text at 65535 characters.
const CHECK_TEXT_MAX = 65_535

export async function publishCheckRun(gh: GitHubClient, repo: RepoRef, input: CheckRunInput) {
  const { data } = await gh.rest.checks.create({
    ...repo,
    name: input.name,
    head_sha: input.headSha,
    status: "completed",
    conclusion: input.conclusion,
    ...(input.detailsUrl ? { details_url: input.detailsUrl } : {}),
    ...(input.externalId ? { external_id: input.externalId } : {}),
    output: {
      title: input.title,
      summary: input.summary.slice(0, CHECK_TEXT_MAX),
      ...(input.text ? { text: input.text.slice(0, CHECK_TEXT_MAX) } : {}),
    },
  })
  return { id: data.id }
}

export async function dispatchWorkflow(
  gh: GitHubClient,
  repo: RepoRef,
  input: { workflow: string; ref: string; inputs: Record<string, string> },
) {
  await gh.rest.actions.createWorkflowDispatch({
    ...repo,
    workflow_id: input.workflow,
    ref: input.ref,
    inputs: input.inputs,
  })
}
