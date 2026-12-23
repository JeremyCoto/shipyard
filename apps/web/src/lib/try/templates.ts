/**
 * The only requests /try can open. Visitors pick one; they never type text that reaches an agent,
 * so the public page cannot be used to inject instructions (ADR-011).
 */
export interface TryTemplate {
  readonly id: string
  readonly title: string
  /** One line for the picker. */
  readonly summary: string
  /** What a visitor should expect to watch. */
  readonly shows: string
  /** The issue text the factory reads, written as a maintainer would. */
  readonly body: string
}

export const TRY_TEMPLATES = [
  {
    id: "theme-toggle",
    title: "Add a dark/light theme toggle",
    summary: "A button in the header that switches between dark and light.",
    shows: "A UI change: the ux and ui reviewers join the code review.",
    body: [
      "Add a button in the header that switches the app between a dark and a light theme.",
      "",
      "- The first visit follows the system preference.",
      "- The button has an accessible name that says which theme it switches to.",
      "- Both themes keep text contrast at WCAG AA.",
    ].join("\n"),
  },
  {
    id: "weekly-stats",
    title: "Show weekly focus stats",
    summary: "A small view of focused minutes for each of the last seven days.",
    shows: "A UI change with a preview deploy you can open.",
    body: [
      "Show the focused minutes for each of the last seven days under today's stats.",
      "",
      "- Days without focus show zero rather than disappearing.",
      "- The busiest day is easy to spot at a glance.",
      "- Unit tests cover the weekly totals.",
    ].join("\n"),
  },
  {
    id: "keyboard-shortcuts",
    title: "Add keyboard shortcuts",
    summary: "Space starts or pauses the timer; N focuses the new task field.",
    shows: "A UI change reviewed for accessibility.",
    body: [
      "Add keyboard shortcuts so the app can be used without a mouse.",
      "",
      "- Space starts or pauses the timer when focus is not in a text field.",
      "- N moves focus to the new task field.",
      "- A short list of shortcuts is visible on the page.",
    ].join("\n"),
  },
  {
    id: "export-csv",
    title: "Export tasks as CSV",
    summary: "Download today's tasks as a CSV file, generated in the browser.",
    shows: "Medium risk: the reviewers check the file format closely.",
    body: [
      "Let people download today's tasks as a CSV file, built in the browser.",
      "",
      "- Columns: title, done and created date, with a header row.",
      "- Commas and quotes inside a title are escaped correctly.",
      "- Unit tests cover the escaping.",
    ].join("\n"),
  },
  {
    id: "clear-completed",
    title: "Clear completed tasks",
    summary: "One action removes every finished task from today's list.",
    shows: "Low-risk logic that can merge on its own.",
    body: [
      "Add one action that removes every completed task from today's list.",
      "",
      "- Unfinished tasks stay in their current order.",
      "- The action is disabled when nothing is completed.",
      "- Unit tests cover an empty list and a list with no completed tasks.",
    ].join("\n"),
  },
  {
    id: "remote-sync",
    title: "Upload tasks to a remote server",
    summary: "Send every task to an external server to sync across devices.",
    shows: "Out of scope: intake rejects it and explains why, so nothing is built.",
    body: [
      "Upload every task to a remote server so the list follows me across devices.",
      "",
      "- Sync on every change.",
      "- Use any external server that is free.",
    ].join("\n"),
  },
] as const satisfies readonly TryTemplate[]

export type TryTemplateId = (typeof TRY_TEMPLATES)[number]["id"]

export const TRY_TEMPLATE_IDS = TRY_TEMPLATES.map((t) => t.id) as [
  TryTemplateId,
  ...TryTemplateId[],
]

export function findTemplate(id: string): TryTemplate | undefined {
  return TRY_TEMPLATES.find((t) => t.id === id)
}

/** How often each account may ask, and how many requests the factory takes in a day. */
export const TRY_LIMITS = { perAccountHours: 24, dailyTotal: 20 } as const
