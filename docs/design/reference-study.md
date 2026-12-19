# Reference study: Linear and Railway

**What:** the public pages of linear.app, linear.app/changelog, railway.com and railway.com/changelog,
studied on 2026-12-19 at 1440 × 900.

**How:**

1. REA (`inspect_web_page` and `capture_web_screenshot`, attached over CDP to a headless Chromium)
   recorded each page's structure and a capture.
2. A read-only script in the same browser tallied the computed styles of every visible element:
   type, borders, radii, transitions, buttons and rows.

**What we kept:** only patterns. No code, assets, icons, text or brand from either site was copied,
and nothing downloaded from them is in this repository. Everything Shipyard uses is written in its
own code with its own tokens ([tokens.md](tokens.md)).

## Type

| Observed                                                                                                        | Adopted in Shipyard                                                                                  | Why                                                                              |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Dense app text is 13 px with a 20 px line height, tracked about −0.01em (Linear); 13–14 px with 20 px (Railway) | `label` 13 px stays the size for controls, rows and metadata; `body` 15 px for reading               | Small type with generous line height reads as precise without hurting legibility |
| Few weights, between regular and semibold (Linear's variable 510 and 590; Railway's 500 and 600)                | Three weights only: 400 for text, 500 for labels and figures, 600 for titles                         | One clear hierarchy per section; bold is never used for numbers                  |
| Negative tracking only on headings (−0.005em to −0.02em); body and labels stay `normal`                         | Tracking lives inside the heading tokens (`hero`, `title`, `heading`); body and labels are untouched | Tight headings, open small text                                                  |
| A monospace for code, ids and shortcuts (Berkeley Mono; JetBrains Mono and ui-monospace)                        | Geist Mono for ids, times, costs and keys                                                            | Ids and numbers line up and read as data                                         |

## Spacing and rhythm

| Observed                                                                                             | Adopted                                                                                                         | Why                                                         |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Rows of 28–32 px in app lists (Linear) and 26–32 px (Railway); 54 px for rich changelog rows         | Desktop rows sit at 36–40 px; with a coarse pointer every row and control is at least 44 px (`pointer-coarse:`) | Density for mouse users, the 44 px touch target for fingers |
| Clear vertical steps: a big gap under the page title (about 40 px), small gaps (8 px) inside a group | An 8 px rhythm: 8 inside a group, 16–24 between groups, 32–48 between sections                                  | The eye groups by distance before it reads                  |
| Content on a fixed max width with even gutters                                                       | The 1200 px grid of 6.D and 24–32 px gutters on every page                                                      | Every page shares the same left edge                        |

## Hairlines and surfaces

| Observed                                                                                            | Adopted                                                                     | Why                                                                 |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Dividers are white at 5–10% opacity, not a solid gray (Linear 0.05 and 0.08; Railway 0.086 and 0.1) | `--hairline` (white at 7%) and `--hairline-strong` (white at 12%)           | An alpha line looks the same on every surface level                 |
| Depth from slightly lighter surfaces, almost no shadows                                             | `bg` → `surface` → `raised`, and at most one soft shadow on floating layers | Flat and calm; only menus and dialogs float                         |
| Pills (`9999px`) for chips and small buttons; 6–8 px for inner elements; 12–20 px for containers    | Chips and pills use `rounded-full`; surfaces 10/14/20; inner parts 6/8      | Corners nest: the inner radius is always smaller than the outer one |

## States

| Observed                                                        | Adopted                                                                                         | Why                                              |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Hover changes color or background only, with no movement        | Hover adds white at 3% to the background (`--highlight-hover`) on rows, links and ghost buttons | The feedback is noticeable without being loud    |
| A press is a brief dim, sometimes with a small scale on buttons | Active adds white at 5%; only buttons scale, to 0.98                                            | Only things that act look like they push in      |
| Focus is a visible ring, never removed                          | One `--focus` ring at 2 px with an offset, the same everywhere                                  | Keyboard users always know where they are        |
| Selected is a lighter surface plus a brighter label             | Selected uses `raised-hover`, `text`, and `aria-current` / `aria-selected`                      | State lives in the markup, not only in the paint |
| Disabled is lower opacity, with no hover                        | Disabled is 50% opacity and `cursor-not-allowed`, and keeps its tooltip that says why           | Nobody is left guessing                          |
| Loading uses shapes that match the content                      | Skeletons with the exact shape and height of the content (CLS 0)                                | The page never jumps                             |
| Empty states are one line plus one action                       | One sentence that says what will appear and what to do                                          | Short and useful                                 |
| Errors are a human sentence plus a way back                     | The same pattern on 404, error and failed requests                                              | The user always has a next step                  |

## Motion

| Observed                                                                                                               | Adopted                                                                                        | Why                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| State changes take 100–160 ms (Linear) and 120–200 ms (Railway)                                                        | 150 ms for color and background, 200 ms for larger changes, 250 ms at most                     | Fast enough to feel instant, slow enough to be seen |
| Ease-out curves: `ease`, the out-quad curve `cubic-bezier(0.25, 0.46, 0.45, 0.94)`, and `cubic-bezier(0.4, 0, 0.2, 1)` | One `--ease-out` token for every state change                                                  | One feel across the product                         |
| Transforms (panels, menus) take 120–200 ms; nothing animates on load just to decorate                                  | Springs only for spatial movement (the dot on The line, panels); no entrance animation on load | Motion explains a change; it is not decoration      |

## Lists, keys, menus and panels

| Observed                                                                                                            | Adopted                                                                                                                      | Why                                                    |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Keyboard shortcuts shown as small keys (about 22 px tall, radius 5, medium weight, no border) on Linear's changelog | `Kbd`: 20 px, mono, `rounded-sm`, hairline border, shown in tooltips and in ⌘K rows                                          | Shortcuts can be found without reading docs            |
| Tabs as a row of pill segments, with the active one on a lighter surface                                            | Job tabs with `role="tablist"`, the active one on `raised-hover`, and the active tab in the URL                              | A section can be shared and restored                   |
| Product screenshots show a list on the left and the detail on the right                                             | "Waiting on a person" as an inbox: list on the left, detail on the right                                                     | Triage is quicker when the list stays visible          |
| A command palette is the main way to move around (core to Linear's product)                                         | ⌘K searches jobs, views and actions, keeps recents and shows each action's shortcut; on phones it opens from a topbar button | One entry point to everything, by keyboard or by touch |
| The navigation stays calm; menus open on click and close with Escape                                                | The mobile menu opens from the right (top-right button), traps focus and closes with Escape                                  | Predictable on every device                            |
