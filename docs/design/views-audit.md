# Views audit (Phase 6.E)

Every route in the app, audited on 2026-12-19 against the [reference study](reference-study.md) and
the [tokens](tokens.md). For each view: its purpose, what a visitor must understand in the first
three seconds, what was extra, missing or misaligned, and the interactions added or removed with
the reason for each. Everything listed here was applied in Phase 6.E.

Captures sit in [`docs/reports/assets/phase-06-views/`](../reports/assets/phase-06-views/):
`before-<view>-<width>.png` and `after-<view>-<width>.png` at 1440 and 375 px.

The rules every view now shares:

- **Hover and press.** Hover adds 3% white, press adds 5%, and only buttons scale to 0.98.
- **Motion.** State changes take 150–250 ms ease-out. Springs are kept for things that move in
  space, and nothing animates on page load.
- **Tooltips.** 12 px, after a 400 ms delay, showing the shortcut when there is one.
- **Status.** State is never shown by color alone: there is always a glyph and a word.

## Routes

| Route                                       | View                                            |
| ------------------------------------------- | ----------------------------------------------- |
| `/`                                         | Overview                                        |
| `/board`                                    | Board, with the pipeline above it               |
| `/waiting`                                  | Waiting on a person (new in 6.E)                |
| `/jobs/[slug]`                              | Job detail                                      |
| `/replay`, `/replay/[slug]`                 | Replay (featured job, or a given one)           |
| `/architecture`                             | Architecture                                    |
| `/docs/usage`                               | Usage guide                                     |
| `/docs/decisions`, `/docs/decisions/[slug]` | Decision records (ADRs)                         |
| ⌘K                                          | Command palette, on every page                  |
| any unknown path                            | 404                                             |
| any failed render                           | Error                                           |
| `/design`                                   | Component sheet, development only (not shipped) |

## Overview `/`

- **Purpose:** what Shipyard is, and whether the line is moving right now.
- **First 3 seconds:** the claim, the line with its dots, and four honest numbers.
- **Extra:** nothing. The 6.D hero stays as it was.
- **Missing:** the numbers were dead ends. "Waiting on a person: 2" did not lead anywhere.
- **Misaligned:** nothing measured off the grid.
- **Interactions:**
  - **Added:** each count (In flight, Waiting on a person, Merged) is a link to the list it
    counts: the board filtered to active or merged jobs, or the waiting inbox. The samples
    choice travels with the link. Hover tints the cell and shows an arrow, and on touch screens
    the link is a full 44 px target. **Purpose:** a number you can open is a number you can
    check.
  - **Kept:** a stop on the line opens the board filtered to it.
  - **Not linked:** Spend has no list behind it.

## Board `/board`

- **Purpose:** every job, by stage, live.
- **First 3 seconds:** which stages hold work and which job needs a person.
- **Extra:**
  - The Risk, Surface and Outcome selects were plain form fields with heavy borders.
  - The samples checkbox read as a form, not as a view setting.
  - Stage descriptions used native `title` tooltips, which differ between browsers and never show
    on focus.
- **Missing:** keyboard movement, a way to clear one filter, and any link between the pipeline
  above and the cards below.
- **Misaligned:** the switch knob sat on a half-step (2 px). It is now centered by the track's
  border.
- **Interactions:**
  - **Added:**
    - `j` and `k` move between cards and `Enter` opens one (the shortcut cards on the right).
      **Purpose:** walk the board without a mouse.
    - `/` focuses the search box. **Purpose:** filter from anywhere.
    - `Esc` empties the search box, then clears every filter. **Purpose:** one key to undo.
    - Filters are chips: a rounded pill with its label, raised while it is set, with its own ×.
      **Purpose:** you see what is active and remove one filter without losing the rest.
    - "Show sample jobs" is a switch. **Purpose:** it reads as a view setting, not as data.
    - Pointing at a stage in the pipeline steps the cards in other columns back to 35% opacity.
      **Purpose:** the diagram and the board read as one thing.
  - **Kept:**
    - Filters live in the URL.
    - Empty stages go on one line ("Empty right now: …").
    - Cards stay as they were (Jeremy's call), with secondary metadata brightening on hover and
      focus. They are not hidden, so the layout never shifts and touch screens keep it.
  - **Removed:** native `title` tooltips, replaced by the shared tooltip.

## Pipeline (on the board and in the replay)

- **Purpose:** the shape of the factory, with live counts.
- **First 3 seconds:** where work sits, and that failures loop back.
- **Extra:** the loop was described twice on phones.
- **Missing:** the loop label did not say what sends a job back.
- **Interactions:**
  - **Kept:** a click filters the board.
  - **Added:**
    - Hover or focus highlights that stage's cards.
    - The amber loop reads "back to Builder on a fail or changes · up to 3 rounds".
    - **Purpose:** the loop is understood without documentation.

## Waiting on a person `/waiting` (new)

- **Purpose:** the inbox for every job paused on a person.
- **First 3 seconds:** how many wait, for how long, and what each one asks.
- **Missing:** before 6.E these jobs were spread across the board and the overview, with no single
  list to work through.
- **Interactions:**
  - **Layout:** a list on the left, oldest wait first, each item with its concrete reason (needs
    info, a decision or a retry) and its wait time. The detail sits on the right: the question,
    why it stopped, what a person can do, and the actions.
  - **Keys:** `j`/`k` move through the list and `Enter` (or `o`) opens the job.
  - The selection lives in the URL (`?job=`), so it can be shared.
  - Its empty state says what will land there and offers the board.
- **Misaligned:** the list icon was 14 px, which left the title 2 px off its subtitle. It is now
  16 px and both lines align.

## Job detail `/jobs/[slug]`

- **Purpose:** everything one job did, and what it needs now.
- **First 3 seconds:** its state and, when it waits, the question and its main action.
- **Extra:**
  - One long page of artifacts. The decision page measured 3455 px at 1440 before and measures
    1368 px after.
  - Artifact headers (`DECISION: ACCEPT RISK: high …`) ran together on one line.
- **Missing:**
  - Copying the id or the link.
  - The exact time of an event.
  - A way to share one section.
- **Misaligned:**
  - Agent-written Markdown added extra `h1`s (three per page) and skipped heading levels.
  - Task-list checkboxes were form controls that the browser restyled between the server and the
    client, which caused a hydration warning.
- **Interactions:**
  - **Added:**
    - Tabs: Timeline, Spec, Diff, Gate, Reviews and Cost, each with its count. The active tab
      lives in `?tab=`, and the arrow, Home and End keys move between them. **Purpose:** read
      one part at a time, and share it.
    - Copy buttons for the id and the link, which confirm with "Copied".
    - Relative times in the timeline that show the exact UTC time in a tooltip on hover or
      focus.
    - The person's question comes first, with its main action (review the PR, answer on the
      issue, or retry).
  - **Fixed:**
    - The artifact outline follows the page, so there is one `h1` and no skipped levels.
    - Headers are a small key and value table.
    - Checklist marks are glyphs, not inputs.
  - **Kept:** the Details rail (sticky on desktop) and the "Waiting for", "Open for" and "Needs a
    retry" labels.

## Replay `/replay/[slug]`

- **Purpose:** watch a recorded job go through the line, at no cost.
- **First 3 seconds:** play, the scrubber, and where the job is.
- **Extra:**
  - Speeds of 1x, 4x and 16x. 16x was too fast to follow.
  - Artifacts already written slid in on first paint.
- **Missing:** keyboard control and a way to share a moment.
- **Interactions:**
  - **Speeds:** 1x, 2x and 4x (2x by default).
  - **Keys:** `Space` plays and pauses, and `←`/`→` step back and forward. Their hints sit by the
    scrubber.
  - **Shareable moment:** the step lives in `?step=` (counted from 1), and a shared link opens
    on that step.
  - **No load animation:** only artifacts written after the page opens slide in.

## Architecture `/architecture`

- **Purpose:** how the system is built, as a diagram you can explore.
- **First 3 seconds:** three planes, and the arrows between them.
- **Extra:** a second instruction line that repeated the section description.
- **Missing:** the planes themselves did nothing.
- **Misaligned:** at 768 px the decision records were squeezed into two narrow columns. They are
  now one column up to desktop width.
- **Interactions:**
  - **Added:** hover or focus on a plane, through its name (a button), keeps that plane's nodes
    lit, steps the others back and names its part in one line. For example: "Data plane · The
    record: jobs, runs, artifacts and the event log, with the rules enforced in Postgres."
    **Purpose:** read the system one plane at a time.
  - **Kept:** violet stays here only.

## Command palette ⌘K

- **Purpose:** go anywhere, or do anything, from the keyboard.
- **First 3 seconds:** the recent picks, then jobs and pages.
- **Missing:** recents, actions, shortcut hints, typo tolerance and a phone entry point.
- **Interactions:**
  - **Added:**
    - A Recent group: the last five picks, kept on this device and validated when read back.
    - An Actions group: toggle the sidebar (⌘B, which opens the drawer on a phone), copy the link
      to this page, and show sample jobs.
    - Each action shows its keys.
    - One typo is forgiven in words of five letters or more ("keybaord" finds "keyboard"). Short
      words still match exactly, so "stats" never finds "Spec".
    - A footer with ↑ ↓ ↵ esc.
    - A search button in the top bar below desktop width. **Purpose:** the palette works the
      same on a phone.

## Docs `/docs/usage`, `/docs/decisions`

- **Purpose:** how to use Shipyard, and why it is built this way.
- **First 3 seconds:** the table of contents and the reading column.
- **Result:** no changes needed. Both pass the heading, contrast and 200% text checks.

## 404 and error

- **Purpose:** say what happened, in one sentence, and offer a way back.
- **Misaligned:**
  - The 404's only visible heading was an `h3` under a hidden `h1`.
  - The error page had no `h1` at all.
- **Changes:**
  - Both titles are now the page's `h1`.
  - The 404 offers the board.
  - The error page offers "Try again" and "Back to the overview" and keeps its reference
    number.

## Accessibility checks (WCAG 2.2 AA), all views

- **axe:** no violations on any page in Chromium and WebKit.
- **Keyboard:** every view's main action is done in an e2e test without the mouse.
- **Outline:** one `h1` per page and no skipped heading levels. This was measured on the job and
  replay pages, where artifacts used to break it.
- **Touch:** targets of at least 44 px, measured on phones in both engines.
- **Zoom at 200%:** a 640 px viewport, with no sideways scrolling on any page.
- **Text at 200%:** Chromium's default font set to 32 px, so the rem breakpoints move too. No page
  scrolls sideways; the only wide items are code lines inside their own scrolling block.
- **Live updates:** they are announced once, through `aria-live="polite"`.
