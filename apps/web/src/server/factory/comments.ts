// The factory's voice on GitHub: short, plain and specific. Each comment links to the job page,
// where the full artifacts live.
import "server-only"

function link(siteUrl: string, slug: string): string {
  return `[Follow this job on Shipyard](${siteUrl}/jobs/${slug})`
}

export function queuedComment(
  siteUrl: string,
  slug: string,
  waitingFor: "capacity" | "paused" | "spend_cap" | "budget" | null,
) {
  const reason =
    waitingFor === "paused"
      ? "The factory is paused, so this issue is queued until an operator resumes it."
      : waitingFor === "spend_cap"
        ? "The factory has reached its total spending cap, so this issue is queued until an operator raises it."
        : waitingFor === "budget"
          ? "Today's spending limit is reached, so this issue is queued until tomorrow."
          : waitingFor === "capacity"
            ? "Other jobs are running, so this issue is queued and starts when a slot frees up."
            : "Intake is reading this issue now."
  return `**Shipyard picked this up.** ${reason}\n\n${link(siteUrl, slug)}`
}

export function spendCapComment(siteUrl: string, slug: string, role: string) {
  return (
    `**Shipyard stopped before the ${role} run.** The factory has reached its total spending cap, ` +
    `so no model was called. Once an operator raises the cap, comment \`/factory retry\` to continue.` +
    `\n\n${link(siteUrl, slug)}`
  )
}

export function notAllowedComment(login: string) {
  return (
    `@${login} only people with triage access or more can send an issue to the factory, ` +
    `so the \`factory\` label was removed. A maintainer can add it back.`
  )
}

export function needsInfoComment(
  siteUrl: string,
  slug: string,
  author: string,
  questions: readonly string[],
) {
  const list = questions.map((q) => `- ${q}`).join("\n")
  return (
    `@${author} before building this, intake needs a little more detail:\n\n${list}\n\n` +
    `Reply here and intake reads the issue again.\n\n${link(siteUrl, slug)}`
  )
}

export function rejectedComment(siteUrl: string, slug: string, reason: string) {
  return `**Not taken on.** ${reason}\n\n${link(siteUrl, slug)}`
}

export function needsHumanComment(
  siteUrl: string,
  slug: string,
  why: string,
  question: string | null,
  retry = false,
) {
  const ask = question ? `\n\n**Question for you:** ${question}` : ""
  // A job stopped by failing runs has nothing to judge yet: the useful moves are retry or reject.
  const options = retry
    ? "- Comment `/factory retry` to run the build again in a new round.\n"
    : "- Merge the pull request if it is right as it is.\n" +
      "- Comment `/factory feedback <what to change>` for another round.\n"
  return (
    `**Waiting on a person.** ${why}${ask}\n\n` +
    options +
    "- Comment `/factory reject <reason>` to close it.\n\n" +
    link(siteUrl, slug)
  )
}

export function retryNeededComment(siteUrl: string, slug: string, role: string) {
  return (
    `**The ${role} run failed twice for reasons outside the issue** (the runner or GitHub). ` +
    "Nothing was lost. A maintainer can comment `/factory retry` to run it again.\n\n" +
    link(siteUrl, slug)
  )
}

export function mergedComment(siteUrl: string, slug: string) {
  return `**Merged.** Thanks for the issue.\n\n${link(siteUrl, slug)}`
}

export function pullRequestBody(siteUrl: string, slug: string, issue: number) {
  return (
    `Closes #${String(issue)}\n\n` +
    "Opened by Shipyard. The gate and the reviewers report on this pull request; the spec, " +
    `every review and the cost are on the job page.\n\n${link(siteUrl, slug)}`
  )
}

export function previewComment(url: string) {
  return `**Preview deployed.** See this branch running at ${url}`
}
