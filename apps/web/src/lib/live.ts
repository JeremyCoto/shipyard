import { isStage } from "@shipyard/core"
import { STAGE_LABEL } from "./stages"

// Pure helpers behind the Realtime listener, kept apart so they are easy to test.

export interface ChangeSource {
  table: string
  eventType: "INSERT" | "UPDATE" | "DELETE"
  commit_timestamp: string
  new: Record<string, unknown>
}

/** A stable key per change, so a change delivered twice is announced once. */
export function changeKey(change: ChangeSource): string {
  const id = change.new.id
  return `${change.table}:${change.eventType}:${typeof id === "string" || typeof id === "number" ? String(id) : ""}:${change.commit_timestamp}`
}

/** A short sentence for screen readers and the toast, or null when not worth announcing. */
export function describeChange(change: ChangeSource): string | null {
  if (change.table !== "jobs") return null
  const issue = change.new.issue_number
  const stage = change.new.stage
  if (typeof issue !== "number" || !isStage(stage)) return null
  if (change.eventType === "INSERT") return `New job #${String(issue)} entered the factory.`
  if (change.eventType === "UPDATE") return `#${String(issue)} moved to ${STAGE_LABEL[stage]}.`
  return null
}

/** Remembers recent keys only, so a long-lived page does not grow without bound. */
export class RecentKeys {
  private readonly keys: string[] = []
  constructor(private readonly limit = 200) {}

  /** True the first time a key is seen. */
  add(key: string): boolean {
    if (this.keys.includes(key)) return false
    this.keys.push(key)
    if (this.keys.length > this.limit) this.keys.shift()
    return true
  }
}
