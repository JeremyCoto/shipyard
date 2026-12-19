# Design tokens

Every color, size and radius in Shipyard comes from a token in
[`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css). The same hex values live in
[`apps/web/src/lib/palette.ts`](../../apps/web/src/lib/palette.ts) for places CSS cannot reach (Open
Graph images), and a test keeps the two equal.

**Rule:** no new color without a token, a row in this file and a reason. Two tests enforce it:

- `src/__tests__/graphite.test.ts` (the palette guard):
  - no Tailwind hue classes;
  - hex values only in the two token files;
  - each hue only in the files that own it.
- `src/lib/__tests__/contrast.test.ts`:
  - every text token reaches WCAG 2.2 AA (4.5:1) on every surface, including on its own tint;
  - every non-text token reaches 3:1.

## Color: graphite chrome, colored work

The interface is gray: links, buttons, focus, surfaces, risk badges and the hero. Color appears
only where it means something about the work moving through the factory.

### Surfaces and text

| Token                                 | Value                 | Use                                                    |
| ------------------------------------- | --------------------- | ------------------------------------------------------ |
| `--bg`                                | `#0a0a0a`             | Page background                                        |
| `--surface`                           | `#111111`             | Sections and panels                                    |
| `--raised`                            | `#171717`             | Cards, popovers, nodes                                 |
| `--raised-hover`                      | `#1f1f1f`             | Hover surface; also shadcn's `accent` slot (not a hue) |
| `--border-subtle` / `--border-strong` | `#262626` / `#333333` | Solid borders                                          |
| `--hairline` / `--hairline-strong`    | white at 7% / 12%     | 1px dividers on any surface                            |
| `--highlight`                         | white at 4%           | Inner top highlight on cards                           |
| `--text`                              | `#fafafa`             | Primary text                                           |
| `--text-muted`                        | `#a1a1a1`             | Secondary text                                         |
| `--text-faint`                        | `#8f8f8f`             | Tertiary text (still AA)                               |
| `--idle`                              | `#404040`             | Empty stage dot                                        |
| `--focus`                             | `#d4d4d4`             | The one focus ring, 3:1 on every surface               |
| `--primary-fill`                      | `#ededed`             | Primary button fill                                    |

### Semantic hues

| Token       | Value     | Meaning                                     | Where it may appear                                                      |
| ----------- | --------- | ------------------------------------------- | ------------------------------------------------------------------------ |
| `--active`  | `#4c8dff` | A stage with work in progress               | Pipeline nodes, stage chips, sidebar stage dots, dots on The line        |
| `--success` | `#3fb950` | A stage or check that passed                | Pipeline and stage chips; the "to" actor on Architecture                 |
| `--warning` | `#d9a23a` | Changes asked; the loop back to the builder | The pipeline's loop, reviewer verdicts                                   |
| `--danger`  | `#f2555a` | Needs human, or a real failure              | Needs human column and chips, errors                                     |
| `--merged`  | `#a78bfa` | Merged / done                               | Stage chips and the Done dot. **Never on Architecture.**                 |
| `--flow`    | `#8b5cf6` | Data moving between parts                   | **Only on Architecture:** moving arrows, active links, the control plane |
| `--live`    | `#3fb950` | Realtime connected                          | The live indicator and the Overview eyebrow dot only                     |

`--success` and `--live` share a value on purpose, since both mean "healthy". They are separate tokens
so each one can be guarded on its own.

### Merged and flow

Both are violet: 255° and 258° in hue, 76% and 66% in lightness, a 1.56:1 contrast between them.
Side by side they would be hard to tell apart, so **they never share a view**. The palette guard
fails if `merged` appears in `components/architecture/` or if `flow` appears outside it.

### State is never color alone

Every stage state also has a glyph (`StatusGlyph`) and a text label, so color only reinforces what
the shape and the words already say (WCAG 1.4.1):

| State              | Glyph                 |
| ------------------ | --------------------- |
| active             | dot with a soft pulse |
| queued or idle     | empty ring            |
| passed or merged   | check                 |
| changes            | arrow back            |
| failed or rejected | x                     |

## Type

Geist Sans for text, Geist Mono for ids, times and code. Sizes are tokens: arbitrary `text-[…]`
sizes fail `design-scale.test.ts`.

| Token                         | Size / line height                  | Use                                 |
| ----------------------------- | ----------------------------------- | ----------------------------------- |
| `hero` / `hero-sm`            | 52/56 · 34/40, weight 600, −0.025em | Overview headline (desktop / phone) |
| `display-lg`, `display`       | 56, 48                              | Large statements                    |
| `title`, `heading`, `title-2` | 28/36, 24/32, 22                    | Page and section titles             |
| `figure`                      | 22/28, weight 500, tabular          | Numbers in the metrics strip        |
| `lead`, `headline`            | 17/28, 17                           | Lead paragraph, emphasised lines    |
| `body`                        | 15                                  | Body text                           |
| `label`                       | 13                                  | Labels, controls                    |
| `footnote`                    | 12                                  | Captions, tooltips, eyebrows        |
| `caption`                     | 11                                  | Mono metadata                       |

## Radius and spacing

- Surfaces use 10 / 14 / 20 px (`rounded-lg`, `rounded-xl`, `rounded-2xl`).
- Elements inside them (keys, inline chips, focus outlines) use 6 / 8 px (`rounded-sm`, `rounded-md`)
  so their corners nest inside the parent's.
- Dots and pills use `rounded-full`.
- Spacing sits on a 4 px grid with 8 px rhythm; half steps fail `design-scale.test.ts`.
