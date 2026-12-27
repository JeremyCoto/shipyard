import "server-only"
import { tryRequestsRepo, type Database, type TryRequestRow } from "@shipyard/db"
import {
  addLabels,
  closeIssue,
  createIssue,
  type GitHubClient,
  type RepoRef,
} from "@shipyard/github"
import { findTemplate, TRY_LIMITS, type TryTemplate } from "@/lib/try/templates"
import type { Viewer } from "../auth/viewer"
import { admissionBlocker } from "../factory/admission"

export type TryRefusal =
  | "unknown_template"
  | "paused"
  | "spend_cap"
  | "budget"
  | "account_limit"
  | "daily_limit"
  | "github_failed"

export type TryResult =
  | { ok: true; issueNumber: number; issueUrl: string }
  | { ok: false; code: TryRefusal; retryAt?: string }

export interface TryDeps {
  readonly db: Database
  readonly gh: GitHubClient
  readonly repo: RepoRef
  /** The label that puts an issue in the factory's queue (config.json labels.queue). */
  readonly queueLabel: string
  readonly log: { error(obj: object, msg: string): void }
  readonly now?: () => Date
}

const HOUR_MS = 60 * 60 * 1000

/** Why /try cannot take a request right now, before anyone signs in or clicks. */
export async function tryAvailability(
  db: Database,
  now: Date = new Date(),
): Promise<Extract<TryRefusal, "paused" | "spend_cap" | "budget" | "daily_limit"> | null> {
  const blocked = await admissionBlocker(db, now)
  if (blocked) return blocked
  const today = await tryRequestsRepo.countSince(db, new Date(now.getTime() - 24 * HOUR_MS))
  return today >= TRY_LIMITS.dailyTotal ? "daily_limit" : null
}

/** When the viewer may ask again, or null when they may ask now. */
export async function nextAttemptAt(db: Database, viewer: Viewer, now: Date = new Date()) {
  const latest = await tryRequestsRepo.latestFor(db, viewer.userId)
  if (!latest) return null
  const at = new Date(Date.parse(latest.createdAt) + TRY_LIMITS.perAccountHours * HOUR_MS)
  return at > now ? at.toISOString() : null
}

export function issueBody(template: TryTemplate, login: string): string {
  return [
    template.body,
    "",
    "---",
    `Requested by @${login} from Shipyard's Try it page. The request above is a curated template:`,
    "nothing in this issue was typed by the requester.",
  ].join("\n")
}

/**
 * Opens a curated request as an issue in the factory's repository and queues it. The limits are
 * checked and the attempt recorded under one lock, so two clicks cannot both pass; if GitHub
 * fails, the attempt is given back and any half-made issue is closed.
 */
export async function requestTry(
  deps: TryDeps,
  viewer: Viewer,
  templateId: string,
): Promise<TryResult> {
  const template = findTemplate(templateId)
  if (!template) return { ok: false, code: "unknown_template" }
  const now = deps.now?.() ?? new Date()

  const reserved = await deps.db.transaction(async (tx) => {
    await tryRequestsRepo.lockRequests(tx)
    const blocked = await tryAvailability(tx, now)
    if (blocked) return { ok: false as const, code: blocked }
    const retryAt = await nextAttemptAt(tx, viewer, now)
    if (retryAt) return { ok: false as const, code: "account_limit" as const, retryAt }
    const row = await tryRequestsRepo.create(tx, {
      userId: viewer.userId,
      githubLogin: viewer.login,
      templateId: template.id,
    })
    return { ok: true as const, row }
  })
  if (!reserved.ok) return reserved

  return openIssue(deps, reserved.row, template, viewer)
}

async function openIssue(
  deps: TryDeps,
  request: TryRequestRow,
  template: TryTemplate,
  viewer: Viewer,
): Promise<TryResult> {
  let issue: { number: number; url: string } | undefined
  try {
    issue = await createIssue(deps.gh, deps.repo, {
      title: template.title,
      body: issueBody(template, viewer.login),
      labels: [],
    })
    // Labelled separately: the "labeled" event is what queues an issue, as when a person does it.
    await addLabels(deps.gh, deps.repo, issue.number, [deps.queueLabel])
    await tryRequestsRepo.setIssue(deps.db, request.id, issue.number)
    return { ok: true, issueNumber: issue.number, issueUrl: issue.url }
  } catch (error) {
    deps.log.error(
      { err: error instanceof Error ? error.message : String(error), issue: issue?.number },
      "could not open the try issue",
    )
    await tryRequestsRepo.remove(deps.db, request.id)
    if (issue) await closeIssue(deps.gh, deps.repo, issue.number).catch(() => undefined)
    return { ok: false, code: "github_failed" }
  }
}
