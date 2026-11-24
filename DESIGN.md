---
name: fsloopUI
description: «Поля» — a night proof sheet with one ruled margin; ink for the run's data, one pencil blue for what is the operator's own, colour only as a signal dot.
colors:
  shell: "#0d0c12"
  sheet: "#15141c"
  raised: "#1e1d28"
  muted: "#22212e"
  hairline: "#2e2c3c"
  rule: "#3d3a52"
  ink-1: "#eceaf3"
  ink-2: "#bcb9cc"
  ink-3: "#908da6"
  pencil: "#8ea7ff"
  on-pencil: "#0d0c12"
  signal-danger: "#f0675e"
  signal-warning: "#e0a640"
  signal-success: "#4fa874"
  overlay: "#08070cb8"
typography:
  xl:
    fontFamily: "Segoe UI Variable Display, Segoe UI, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "-0.01em"
  lg:
    fontFamily: "Segoe UI Variable Display, Segoe UI, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.5rem"
    letterSpacing: "normal"
  base:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.5rem"
    letterSpacing: "normal"
  sm:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.25rem"
    letterSpacing: "normal"
  xs:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
    letterSpacing: "normal"
  mono:
    fontFamily: "Cascadia Mono, ui-monospace, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
    letterSpacing: "normal"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  dot: "8px"
  margin: "1.5rem"
  sidebar: "20rem"
  facts: "28rem"
  thumb-w: "118px"
  thumb-h: "74px"
  count: "3ch"
  strip: "1.75rem"
  measure: "75ch"
components:
  button-primary:
    backgroundColor: "{colors.pencil}"
    textColor: "{colors.on-pencil}"
    typography: "{typography.sm}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 10px"
  button-ghost:
    textColor: "{colors.ink-2}"
    typography: "{typography.sm}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 8px"
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink-1}"
  button-outline:
    textColor: "{colors.ink-1}"
    typography: "{typography.sm}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 10px"
  input-default:
    textColor: "{colors.ink-1}"
    typography: "{typography.sm}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 8px"
  status-dot:
    backgroundColor: "{colors.ink-3}"
    size: "{spacing.dot}"
  list-row:
    textColor: "{colors.ink-1}"
    typography: "{typography.sm}"
    height: "44px"
    padding: "4px 12px 4px 0"
  list-row-current:
    backgroundColor: "{colors.muted}"
  group-heading:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-2}"
    typography: "{typography.xs}"
    height: "28px"
  setting-row:
    textColor: "{colors.ink-1}"
    typography: "{typography.sm}"
    height: "44px"
    padding: "4px 12px 4px 0"
  tree-row:
    textColor: "{colors.ink-1}"
    typography: "{typography.mono}"
    height: "32px"
  tab:
    textColor: "{colors.ink-2}"
    typography: "{typography.sm}"
    height: "40px"
    padding: "0 8px"
  table-row:
    typography: "{typography.sm}"
    height: "32px"
    padding: "0 8px"
  table-header:
    textColor: "{colors.ink-3}"
    typography: "{typography.xs}"
    height: "32px"
    padding: "0 8px"
  status-bar:
    textColor: "{colors.ink-3}"
    typography: "{typography.xs}"
    height: "32px"
  overlay-surface:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink-1}"
    rounded: "{rounded.lg}"
    padding: "4px"
  inline-code:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink-1}"
    typography: "{typography.mono}"
    rounded: "{rounded.sm}"
    padding: "0 4px"
  frame-thumb:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.sm}"
    width: "{spacing.thumb-w}"
    height: "{spacing.thumb-h}"
---

# Design System: fsloopUI

Visual system only: tokens, colour, type, depth and the look of the shared components. Who the product is for, its voice and its glossary live in `PRODUCT.md`; how to build UI — `.claude/rules/ui.md` (the project's rules) over fsloop's `skills/fsloop/law/ui.md`, `ux.md`, `table.md`. The theme is `fsloopui/src/styles/index.css`; the shared components are `fsloopui/src/ui/`, built on ui-sdk (`@ui-sdk/react`, `.claude/rules/ui.md` → Components 1) and styled from the theme's tokens through the parts' state attributes — ui-sdk's own `web.css` is not imported, and no other component library is installed. Every shared part in its states is on the kit page, `/kit` in dev (`fsloopui/src/kit/`).

## Overview

**Creative North Star: «Поля»**

The ruled margin of a Russian exercise book, or of a proof sheet: the reviewer's mark stands in the margin, and the editor countersigns in blue pencil. fsloopUI is where one operator comes back, after hours or days away, to read what unattended agents did and judged in his projects and to countersign their judgments. The scene is his own desk in the evening, a dark room, a 1440 or 900 px window beside his editor — so the product is dark first, and every frame of it is dark (`rules/ui` → Strict 3).

The world lends the product four things and no more: a palette, a type scale, a density, and one signature move. Navigation, controls and the table stay the standard parts of ui-sdk and the web.

The signature move is one system, «синий — ваше», in two parts. **The ruled margin:** every list and every table opens with the same 24 px margin column, closed by a 1 px `rule` line that runs the list's full height. The margin holds the row's leading mark — a flat list's lead status dot, a table's selection checkbox — so scanning down the margin answers «где мне смотреть» in every view. **The pencil:** one blue marks only what is the operator's own — his place (the current row, the chosen tab, focus), his selection, his verdict, his commit. The run's data is ink. Amber and red are dots, for what waits; green is a dot, for what is done.

**Key Characteristics:**
- Two grounds — the shell darker than the sheet — and their step is the separation: no cards, no boxed sections.
- Ink in three steps (ink-1, ink-2, ink-3) carries the hierarchy; weight 600 and the display step carry the lead.
- Pencil is the operator's alone; a link, a state or a decoration is never pencil.
- A state's colour is an 8 px dot in the margin or beside a plain word, never a badge.
- Type steps 12 → 13 → 15 → 18 → 22: the run's lead fact is the largest text on screen.
- Nothing moves on its own: every late part has its box, a live list holds its order, only an overlay animates.

## Colors

A restrained palette with a committed two-layer shell: a night ground with a violet-ink cast, paper-white ink, one pencil, and three signal tones that appear only as dots. The frontmatter holds the dark set, the one the product is framed in; the light set stays in the product, never framed, held by `fsloopui/src/ui/tokens.test.ts`.

| Token (theme variable) | Dark | Light | Role |
|---|---|---|---|
| Shell (`--shell`) | `#0d0c12` | `#e9e8ef` | The sidebar and the band below 980 px: the darker layer |
| Sheet (`--background`) | `#15141c` | `#f6f5f9` | The run page and every view on it |
| Raised (`--popover`) | `#1e1d28` | `#ffffff` | Every overlay: popover, menu, select, combobox, dialog, tooltip, toast |
| Muted (`--muted`, `--code`) | `#22212e` | `#ecebf2` | Hover, an open row, the current row's ground, the code ground |
| Hairline (`--border`) | `#2e2c3c` | `#dddbe6` | Rows' rules, field strokes, a bordered box |
| Rule (`--rule`) | `#3d3a52` | `#c6c3d4` | The margin's rule, the line under a sticky heading, the run header and the tab strip, an overlay's border, the open row's frame |
| Ink-1 (`--foreground`) | `#eceaf3` | `#18171f` | Names, values, a row's first line, what waits |
| Ink-2 (`--ink-2`) | `#bcb9cc` | `#47445a` | Second lines, the goal, values that follow a lead, ghost buttons, a group heading |
| Ink-3 (`--muted-foreground`) | `#908da6` | `#625f78` | Labels, column headers, meta, counts, a row's third line, the neutral dot, the edge mark |
| Pencil (`--pencil`, `--primary`, `--ring`) | `#8ea7ff` | `#3552d4` | The operator's own: the current row's bar, the chosen tab's underline, focus, a checked box, a pressed toggle, the verdict's square, the primary button |
| On pencil (`--primary-foreground`) | `#0d0c12` | `#ffffff` | Text on the primary button and on a selection |
| Danger (`--destructive`) | `#f0675e` | `#c4372c` | critical; a whole run that could not be read |
| Warning (`--warning`) | `#e0a640` | `#a36a0d` | Waits on the operator: a stage check failed, a blocked unit, a run silent past its threshold; major; a part that failed |
| Success (`--success`) | `#4fa874` | `#2a8547` | Committed, fixed, goal met — dimmer than amber, because green asks nothing |
| Overlay (`--overlay`) | `#08070cb8` | `#18171f99` | The scrim under a dialog |

A field's stroke is the hairline (`FIELD`, `border-border`). `--code` is the muted ground under code's name, `--ring` the pencil under the focus outline's (`outline-ring`), `--primary` the pencil's other name, which no part reads yet. The theme holds no other colour token; `tokens.test.ts` fails on a token nothing reads.

### Named Rules

**The Pencil Rule — «синий — ваше».** Pencil marks only what is the operator's own: his place (the current or target row's bar, the chosen tab's underline, focus), his selection (a checked checkbox, a text selection), his verdict (the pressed toggle, the 6 px square after a rated finding's severity on every row) and his commit (the primary button — «Сохранить заметку», a dialog's confirm). A link, a state, a count or a decoration is never pencil (`ux 8`; `rules/ui` → Conventions 2, 9).

**The Signal-Only Rule.** A hue other than pencil is a state the operator should act on (red, amber) or a thing done (green); work in progress — writing, verifying, landing — is neutral, because the run carries it and nothing is asked (`rules/ui` → Conventions 2). Severity is the one category with a tone: critical red, major amber, minor neutral.

**The Dot Rule.** A state's colour is a dot, never a fill, a badge, a border or coloured text (`ui` → Status color is a dot).

**The Contrast Floor.** Every ink step and the pencil as text hold 4.5:1 on every ground they sit on — shell, sheet, raised, muted and code — in both themes; a mark — a signal dot, the neutral dot, the pencil's bar and square, the focus ring — holds 3:1 on every ground. `fsloopui/src/ui/tokens.test.ts` computes both from the token values (dark: ink-3 4.9:1 on muted, 5.7:1 on the sheet; on-pencil on pencil 8.5:1; amber 7.3:1, red 5.1:1, green 5.4:1, pencil 6.9:1 on muted).

**The Focus Rule.** Focus is pencil at full strength: a 2 px ring or outline, the focused row's inset 2 px frame (`shadow-focus-row`), or a field's border turning pencil. A translucent halo is drawn only beside such a full-strength indicator, never as the indicator alone — pencil at half strength falls under 3:1 on every ground (2.8:1 dark, 2.1:1 light). The theme's own outline for every element is `outline-ring`, full. `tokens.test.ts` takes each element's class string and computes its strongest ring draw on every ground.

## Typography

**Text face:** `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`. **Display face**, for lg and xl only: `"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`. **Mono:** `"Cascadia Mono", ui-monospace, Consolas, monospace`. System faces only, so every glyph is on the first paint and no font swap moves a line (`rules/ui` → Strict 1). Weights 400 and 600 only. No uppercase or tracked labels.

### Hierarchy
- **xl** (display 600, 22/28, −0.01em, `title-xl`): the run page's lead fact, and the title of a page-level message (an empty root, a run not found). Nothing else.
- **lg** (display 600, 18/24, `title-lg`): a document's title inside a view — the report reader's title, the head of an opened unit's detail, which shows the full title its cell cuts.
- **base** (400, 15/24, `text-base`): running text — the goal, a finding's text, a report, a journal decision, a convention's solution — at the 75 ch measure; mono 13/20 inside it.
- **sm** (400, 13/20, `text-sm`): the UI body — cells, fact values, menus, buttons, tabs, a row's first line; a row's name (project, pattern, question) at 600; mono 12/16 inside it.
- **xs** (400, 12/16, `text-xs`): fact labels, column headers, the status bar, captions, a row's second and third lines; a group heading at 600.

The steps 12 → 13 → 15 → 18 → 22 put the top step 9 px above the body, so what leads reads first. A size is chosen by its utility; the display face comes only with `title-lg` or `title-xl`, never paired with a size by hand at a call site, and an expanded row of a flat list takes no lg head.

### Named Rules

**The Tabular Rule.** Every number that changes or aligns — a count, a tab's count, a time, an age, an id — is set in tabular numerals, and a count that changes keeps a box three digits wide (`min-w-count`).

**The Measure Rule.** Running text stops at 75 characters (`max-w-measure`); a table or a code block inside it scrolls sideways in its own bordered box instead of widening the column.

**The Lead Rule.** One thing leads each surface. On the run page it is the lead row of the fact list at xl: «Ждёт вас» while something waits, else «Итог» for a closed run, else «Этап». In a row, after the amber dot, what waits is the one line in ink-1, everything else ink-2 and ink-3.

## Layout

**The shell.** A grid of `[20rem | minmax(0, 1fr)]` (`w-sidebar`): the sidebar on the shell ground, the opened run's page — or «Окружение агента», reached from the sidebar's foot row — on the sheet. The grid owns the only viewport breakpoint, 980 px. Below it the sidebar becomes a 40 px band above the page on the shell ground, with a 1 px hairline under it: the product, «Прогоны · 2 ждут вас» (or «Прогоны · 70» when none waits) and the lost-connection fact; its button opens a ui-sdk popover anchored to the band, capped at 70 vh (`max-h-popover`) and scrolling inside, holding the same groups and rows — an overlay moves nothing (Strict 1). It is the one list popover (`ListPopover`, `src/ui/list-popover.tsx`), which the environment's tree takes below a 52 rem container too: choosing an item closes it and puts focus on the page's or the reader's title. Every region — sidebar, run header, view body — is a size container, and a component adapts by container query to the region it sits in (`rules/ui` → Layout 1). From 52 rem a view may set a second column (the journal's stage rail, a finding article's decision and verdict).

**The grid.** 4 px, in steps of 4 · 8 · 12 · 16 · 24 · 32. The sheet's gutter is 24 px from a 60 rem container (`--container-sheet`, `@min-sheet`) and 16 px below it — one constant each in `src/ui/frame.ts`: `GUTTER` for the page's parts, `VIEW_FRAME` for every view's region, «Отчёты» included. Sidebar rows are full-bleed: the margin starts at the region's edge, with 12 px on the right.

**Heights.** Controls 28 px in toolbars and inline, 32 px in a dialog's footer. A table's header and row 32 (`table #6`). A list row of one line 32, of two lines 44 (4 + 20 + 16 + 4), of three lines 60. A sticky group heading 28, 48 with its fact line. A setting's row 44, 52 in its `across` form. A tree row 32. The tab strip 40. The status bar 32. The held strip 28. A fact list's row 28.

**The margin column.** Every list row, list heading and table row starts with one 24 px margin cell, `w-margin border-r border-rule`; the rule is drawn on every row and heading, so it runs the list's full height and moves with sticky headings and the table's sticky header. In a table the cell holds the selection checkbox. In a flat list it holds the row's lead dot (8 px, `size-dot`), centred at 12 px on the first line's centre, with content starting at 32 px. The dot appears only when the row has a state; a row with none — a convention, a decision — keeps its margin empty, no decorative dot. The current mark and the edge mark sit on the margin's left edge.

**The run page.** The identity line, then the goal and the fact list; from a 60 rem header the identity and goal (at most 75 ch) stand beside the fact list in its fixed `w-facts` column (28 rem), below that they stack. Then the sticky tab strip, then the view's region and its status bar. Budget: the header with tabs about 230 px at 1440, about 320 px plus the 40 px band at 900, so the state, the next action and the start of the product share the first viewport (`ux 9`).

**The Reserved-Box Rule.** Anything that appears after first paint has its box before it appears: a frame thumbnail (118 × 74), a count (three digits), the held strip's line (28 px), a loading state the size of the region it fills, `scrollbar-gutter: stable` on a scrolling region (`rules/ui` → Strict 1).

## Elevation & Depth

Two grounds, the shell and the sheet; their step is the separation, with no border between them except the band's hairline below 980 px. Inside the sheet there are no cards and no boxed sections: rows are ruled by a hairline, and `rule` sits under sticky headings, the run header and the tab strip. A bordered box — 1 px hairline, 6 px radius — appears only where a scroller needs bounds: the table's box, a code block, a markdown table, a frame thumbnail.

Overlays — popover, menu, select, combobox, dialog, toast, tooltip — are raised: the raised ground, a 1 px `rule` border and the one shadow (`shadow-overlay`, `0 12px 32px -12px` black at 70 %). The tooltip is raised like every overlay — plain text, xs — never an ink ground. The dialog's scrim is the overlay token. Flat otherwise.

**Motion.** `--ease` `cubic-bezier(0.2, 0, 0, 1)`. The fast step (`duration-fast`, 120 ms, also every transition's default) for hover and press grounds, the focus ring and a chevron's turn. The base step (`duration-base`, 180 ms) for an overlay's entry through ui-sdk's `data-starting-style` — opacity 0 → 1 and 4 px of rise, or a scale from .98 at `--transform-origin` — and its exit at the fast step through `data-ending-style`. Nothing else moves: a navigation, a refetch, a live update, a fold or an expand (instant), a tab change (the underline jumps); nothing pulses. `prefers-reduced-motion: reduce` sets both steps to 0.

### Shadow Vocabulary
- **Current mark** (`shadow-current`: `inset 2px 0 0` pencil, on the muted ground) — the operator's place in a list: the current run, the current or target row, a link's object. `TARGET_MARK` is `bg-muted shadow-current`, the one constant every current or target row reads, through `markProps`.
- **Edge mark** (`shadow-edge`: `inset 2px 0 0` ink-3) — a row changed in the last minutes, in the current mark's place; the current mark wins over it.
- **Focus row** (`shadow-focus-row`: `inset 0 0 0 2px` pencil) — a focused row of a table or a list, one constant for both: `FOCUS_ROW`, `outline-none focus-visible:shadow-focus-row`. It draws when the keys brought focus there and not on a mouse click, whose own result — an open row's frame, a page that opened — shows where the click landed.
- **Open frame** (`shadow-open-row`, `shadow-open-detail`: 1 px of the host's `--frame`) — an open row and its detail framed as one block; `OPEN_FRAME.muted` reads `rule`, `OPEN_FRAME.target` reads pencil.
- **Overflow cue** (`shadow-overflow`: `inset 0 -1px 0 0` ink-3; `shadow-overflow-end`: `inset -1px 0 0 0` ink-3) — content runs past a box's bottom edge or its end: `OverflowCue` draws it over the box while the box scrolls and hides it at the scroll's end; never a border or padding.
- **Overlay** (`shadow-overlay`) — every overlay, and nothing else.

All but the overlay's are inset, so marking a row or a box moves nothing; none takes a signal hue (`rules/ui` → Conventions 9).

## Shapes

`--radius-sm` 4 px: a thumbnail, inline code, a `Kbd` cap, the search's mark. `--radius-md` 6 px: controls and bordered boxes. `--radius-lg` 8 px: overlays and the dialog. Rows, regions and the margin take no radius, nor does the operator's square (`OwnMark`), so it never reads as a dot. The dot is round. No pills: a state is never a badge (`ui` → Status color is a dot).

## Components

Each shared part below lives in `fsloopui/src/ui/` (exported from `src/ui/index.ts`) and composes ui-sdk's component for its job; a part is hand-made only where ui-sdk has none (`rules/ui` → Components 2). Every part has a test of its states and its keyboard beside it.

### Controls — `Button`, fields, links
On ui-sdk's `button`, `input`, `toggle`, `checkbox`, styled from the tokens through their state attributes — written `data-[x]:` (`data-[pressed]:`, `data-[open]:`, `data-[highlighted]:`), because ui-sdk writes its state attributes empty and Tailwind's bare `data-x:` matches only `="true"`. Every button of the product is the one `Button` (`src/ui/button.tsx`): **ghost** (ink-2, the muted ground on hover, ink-1) is the default; **outline** (1 px hairline, ink-1) is secondary; **primary** (pencil fill, on-pencil text) only for the operator's own commit — «Сохранить заметку», a dialog's confirm. Sizes `xs` 24, `sm` 28 (the default), `md` 32 for a dialog's footer, `icon-xs` / `icon-sm` / `icon` squares of the same steps, and `none` for a caller that sizes the box by a token (a frame's thumbnail, a place's copy button that wraps with its text); 6 px radius, sm, weight 400. Its focus is `CONTROL_FOCUS` — `focus-visible:ring-2 ring-ring` —, the one focus of every control; a disabled one is dimmed to half. The table kit draws the same `Button` through `KitButton` (`src/table/controls.tsx`) — a `ToolbarButton` inside the adaptive toolbar — and its checkbox through `KitCheckbox`, pencil when checked or mixed. A fourth variant, **header**, is the data table's sort control in its header. A **field** is 28 px with a 1 px hairline and a transparent ground; focused, its border turns pencil with a 2 px pencil halo at 40 % beside it — one look, `FIELD` (`input`, `textarea`) in `src/ui/field.tsx`, which every field reads (the search, the verdict's note, the journal's jump field), never drawn by hand. A pressed toggle and a checked checkbox are pencil. A **link** is ink-1 with a 1 px ink-3 underline at a 3 px offset, ink-1 on hover (`LINK_LOOK`); never pencil.

### Link Button — `LinkButton`
A button drawn as a link: `LINK_LOOK`, underlined at rest in regular weight — a jump inside the report reader that calls `revealIn`, «показать все», a clamp's «развернуть» and «свернуть». Serves Conventions 12.

### Status Dot — `StatusDot`, `Dot`
An 8 px dot in the state's tone, then the word in regular ink; the tone comes from the shared state map entry (`fsloopui/shared/states.ts`, `liveness.ts`), never from a caller's colour. In a flat list the row's lead dot stands alone in the margin; a cell reads the compact form «state · age · cause», truncated at the end with the whole in its title; a fact reads the full form. Serves `rules/ui` → Conventions 1, 2; `ui` → Status color is a dot.

### List Row — `ListRow`
The one row of every flat list — the sidebar's runs (`RunRow`) and its foot row, the report rail and its overview, the design checks' conventions, the journal's decisions and its stage rail. It opens with the margin cell (Layout → The margin column): `w-margin border-r border-rule`, the lead `Dot` centred on the first line where the row has a state, empty where it has none. Content starts 8 px after the rule. It is sized for one, two or three lines — 32, 44 (4 + 20 + 16 + 4) or 60 px (4 + 20 + 16 + 16 + 4): L1 sm 13/20 ink-1, the row's name (project, pattern, question) at 600; L2 xs ink-2; L3 xs ink-3. Every line is one line, truncated and whole in its title; a short fact at L1's right (an age, a liveness) keeps its width and only the name truncates. A line is a string, its own title, or a node with the whole text for its title (`ListLine`: the id in mono after the project). The row is one link or one item of the `FlatList` — one Tab stop for the list —, made a link or a trigger through ui-sdk's `render` (`render={<Link to=… />}`), never an `as` prop; its inside is all `span`s, so it is valid in a link and a button. Hover → the muted ground; current → the current mark; focused → `shadow-focus-row` (`FOCUS_ROW`); changed → the edge mark. The margin cell is one part, `MarginCell` (24 px, `border-r border-rule`; `tone` puts the dot in the first line's 20 px box, else it holds a part of the row's own, the chevron of a row that opens — `ListRow`'s `mark`): every row, heading, caption and open detail takes it, and so does every list that is not a `ListRow` — a setting's row, the environment's tree, the overview's column words, `ExpandingFindings`. A row is ruled by one hairline, `ROW_RULE`, which the row draws itself — 1 px over its own foot (`after:`), so it takes no box from 4 + 20 + 16 + 4 and opening a row changes none; a focused row's frame stands in for it, an open row gives it to `OPEN_FRAME`, and no caller adds a rule of its own. Serves Conventions 8, Tables 5, `table #10`.

### Group Heading — `GroupHeading`
The one sticky heading of a list's groups: 28 px, `sticky top-0 z-10` on its region's ground (`ground`: the sheet; the shell in the sidebar; the raised ground in a dialog's scroller), with `border-b border-rule`, opening with the same margin cell as its rows; a heading of the level its place asks (h2 in the sidebar, h3 in a view). On the raised ground it also draws the rule above it (`border-t`, inside its box, so its height holds): a heading opens its group instead of reading as the foot of the row above — except right under a `ListRow`, whose own rule already stands there (the band popover's runs), so a row is never ruled twice. A label slot at xs 600 ink-2 that takes a glossary or a link; a tabular count in ink-3 at the right, in a three-digit box — «N», or «shown из total» while a search or a filter narrows the group, its noun in its title («64 прогона», «1 из 64 прогонов»), «1» over a group of one row as over any other; a group whose rows cannot be counted (a report that cannot be read) passes its noun and no count, and the box stays, empty, with no title — never a false «0»; a heading that never counts (no count, no noun — a dialog's stage, the journal rail's pass, the one group of a list whose tab and status bar say its count) keeps no room for one. An optional second fixed 20 px line for the group's shared fact — the rail's «итог: done — у 15 из 16 отчётов» — makes it 48 px in all. A list whose columns need words — the reports' overview — puts them over the heading in one sticky box on the region's ground, as a table's head over its rows: the columns' words on a 20 px line on the rows' grid, then the heading itself static, its own rule under both, 48 px in all, so a scrolled group keeps its columns' words and its heading. It exports its heights, which callers pass as `revealIn`'s `head` and as the scroller's `scroll-padding-top`. It replaces every hand-made head. Serves `rules/ui` → Run conventions «A sticky heading in a scroller», Strict 1.

### Row Expanded in Place — `ExpandRow`
A flat list's row that opens under itself, on ui-sdk `collapsible`, in two forms that say they open the same way: one chevron (`ExpandChevron`, 14 px in ink-3 in a 20 px box on the first line), in the margin, turning a quarter as the row opens. A row of lines: the `ListRow` is the trigger, the chevron a glyph in its margin (`mark`). A row of its own cells (`line`, `toggle` — a finding's severity, id, sentence and state): the chevron in its margin is a button and the trigger, the cells' own links and buttons leave the Tab order (the mouse's; the open row's «Открыть в находках» is the keyboard's), a click on the cells' own text toggles it, and it stands on the sheet or, inside an open detail, on the muted ground (`ground`), where hover steps by ink and the rows take no rule. An open row takes no fill: `OPEN_FRAME` alone says it is open. A closed row the list's search keeps for a hit only in its detail says so at its fact — «найдено поиском под строкой» (`search`) —, adding no line; open, or with a hit it shows, nothing. The detail opens under the trigger as `RunningText` at base 15/24 within the measure, the open row and its detail inside one `OPEN_FRAME` in `rule`. Click and Enter toggle it — Enter is the row's pinned action; the row's address menu opens by right-click, the ContextMenu key and Shift+F10. Several rows may be open; opening moves nothing above the clicked row. The open row shows its own lines whole and adds no title that repeats them; a row whose detail says its second line whole drops that line while open («Соглашения»: the solution). The detail repeats the margin cell, so the rule runs on through an open row; it sits on the sheet, content at 32 px. The address menu is the caller's, wrapped round the row. The conventions and the journal use it. Serves `rules/ui` → Tables 3, Layout 5, Strict 1; `ui` → Keyboard; `table #13`.

### List Caption — `ListCaption`
How a view's caption reads: one 28 px line of xs ink-3, first in the list's own scroller, repeating the margin cell so the rule runs the list's full height, its text on the content edge after the margin (32 px), there from first paint, cut at the end and whole in its title. It never wraps at a 900 px viewport — the string is shortened to fit (`ux 1`). Its text lives in the view's words file. Serves `rules/ui` → Run conventions «A view's caption», Strict 1.

### Absent Values — `Dash`, `NotFound`, `NotRecorded`
«—» in ink-3 where no value exists; «юнит u7 не найден» / «находка … не найдена» / «решение #12 не найдено» / «соглашение 99 не найдено», the id in mono, where the run names an id its folder lacks — the noun and its agreement from one map (`OBJECT_WORDS`; a journal entry is «решение», as everywhere in the journal), an object a list numbers written as that list writes it (`NUMBERED`, `numberText`: a decision «#12» everywhere — its head, its range, its «не найдено» —, a convention its bare ordinal), and the id wearing the search's mark where the view searches it (`highlight`); «не записано» with a neutral dot (and its cause) where the folder lacks the field. An address that names an object its list lacks reads one line on all five such lists, `MissingLine`: what is missing, then what the run holds in the form its kind is counted by — one builder per kind: a numbered list its range («Решение #999 не найдено: в этом прогоне решения #1–#143.», «Соглашение 99 не найдено: в этом прогоне соглашения 1–26.»), the findings their count («Находка … не найдена: в этом прогоне 723 находки.»), the reports of «Отчёты» the rail's count («Отчёт … не найден: в этом прогоне 98 отчётов.»), the units a range per prefix in the run's order («Юнит u99 не найден: в этом прогоне юниты u1–u32, f1–f10.»), a range only over numbers that follow one another — a gap splits it («юниты u1–u19, u21–u32» without u20) — and each end the id as the run writes it («u01–u03»), nothing after «не найдено» when the run holds none — the whole sentence in ink-1, what is missing as loud as what the run holds — then «Закрыть», a ghost button that keeps its box, which drops the address and puts focus on the list's Tab stop; a polite status. It is one line: the sentence truncates, whole in its title. It stands at the list's top in «Журнал» and «Соглашения», at the top of the reader's column over the overview in «Отчёты» — whose «Закрыть» puts focus on the rail's Tab stop —, and in «Находки» and «Юниты» in the table's notice slot under the toolbar, a 28 px line there from the first paint. A running agent's address is not missing once the run has recorded its launch: «Отчёты» reads the launch whose record names that agent's id and replaces the address with the launch's own, the reader kept as it was. Serves Conventions 4, 5, Strict 1, `ux 1`.

### Count — `CountLink`
The number first, its noun agreed («3 находки»), tabular. A link (`LINK_LOOK`) only above 0 and only when the list it opens shows the same number; a zero is an ink-3 «0» beside a neutral dot. Serves Conventions 7, Copy 3.

### Tabs with Counts — `CountTabs`
ui-sdk's `tabs`, content-width and left-aligned, sm, every tab at the same weight. The chosen tab is ink-1 with a 2 px pencil underline sitting on the strip's `rule` line; a tab that holds something is ink-2 (`TAB_INK`); a tab whose count is zero is ink-3 whole, its label with its «0» (`ZERO_TAB`), and, chosen, takes the chosen tab's ink. Each tab carries its count in a three-digit tabular box in ink-3 — so a count that turns from zero moves nothing, and choosing a tab shifts nothing; the underline jumps. Each ink holds 4.5:1 on the sheet in both themes (`tokens.test.ts` computes them). ←/→ move. `sticky` is the strip's one sticky form — the run's views and a report's parts both take it: 40 px on the sheet with the `rule` line under it, pinned to the top of whatever scrolls it, scrolling sideways when the tabs outgrow it; the root then draws no box. A sticky strip given `overflow` (`{label, keep, noun}` — a report's parts) never scrolls sideways: it measures its room and its tabs before the frame paints and folds what does not fit, from the right, through the toolbar's one packing module, into «Ещё N» — a 64 px box beside the list in `TAB_INK`, drawn only while a tab is folded, named whole for a screen reader («Ещё 9 частей отчёта», `moreTabsName`, the noun from `overflow.noun`, always a word of `NOUNS` in `fsloopui/shared/text.ts`), opening a menu of the folded tabs with their counts; the open tab and the `keep` tabs («Файл отчёта») never fold, and every label left in the strip is whole. Serves Layout 4, Conventions 7, Strict 1, `table #14`.

### Fact List — `FactList`
One label–value table, the first block under the identity of every object detail: the run page, an opened unit, the report reader. Named (`label`), it is a named group for a screen reader. With `margin` every row opens with the list idiom's margin cell, a fact's `tone` its dot there — the environment's status rows. Rows are 28 px; the label column is as wide as its widest label, in xs ink-3, 16 px before the values; values sm ink-1. Its **outcome rows** come first — what the object waits for and why, its result — then the facts, then the facts decided by least behind one «Подробнее» row at its end, open or closed as last left (browser storage). A **`lead` row** is the run page's: the label and its value at `title-xl`, with an sm ink-2 second line (the cause, or «коммиты отправлены · закрыт 22.11 19:41 МСК, 2 дня назад»); it is the largest text on screen (The Lead Rule). No view draws its own outcome block. The label column holds the folded labels' room invisibly, so opening «Подробнее» moves no value. A label that names a term a new user cannot read alone carries its glossary (`glossary`): the label is the dotted term, the value reads plain. The fold is one part, `FoldTrigger` — a chevron and «Подробнее» in ink-3 on ui-sdk's `collapsible` — that the last row draws and `Fold` draws for whole sections: its trigger on its own reserved 28 px line, what it opens under it, so opening moves nothing above it; its open state in `fold:<key>`. An opened unit opens on its whole title at `title-lg` (an h3), then its fact list led by the outcome rows «Ждёт юнитов» and «Причина блокировки», before «Закрывает»; a unit that closes no finding reads «Не закрывает ни одной находки» as one ink-3 line in that section's 28 px line, never a heading over nothing — and so do «Запусков агентов не было» and «Проверок юнита не было». A committed unit's «Запуски агентов» and «Проверки юнита» sit behind one `Fold`; while the unit is in work, waits or is blocked they stay open. The report reader's outcome rows are «Осталось» — a dot and a count per severity still standing, a muted «0» when none — and «Исправлено» («6 из 20 находок»), then «Оценки раздела», each series against the bar (90 % of its scale: audit 18 of 20, critique 36 of 40). Serves `ux 9`, Layout 3, `ui` → Glossary, Strict 1.

### Running Text — `RunningText`
Base 15/24 ink-1 within the 75 ch measure: paragraphs with their line breaks, bullet and numbered lists, headings, inline code (mono, on the muted ground, 4 px radius), bold; a markdown table or a code block in its own bordered box that scrolls sideways — a table that runs past its box's right edge marks that edge with `OverflowCue` (`shadow-overflow-end`), hidden once the box is scrolled to its end; ids linked only through the caller's resolver; a caller that draws a code span its own way passes `renderCode(body, code)` — «Соглашения» makes each place of an example its copy button. Punctuation right after inline code keeps to it — the code drops its right padding and the two never part at a line end. A view that searches the text passes the search's painter (`highlight`). Parsed into elements, never HTML: a tag in the text shows as text. Serves Layout 5, `table #12`.

### Clamp — `Clamp`
The run's goal: base 15/24 ink-2, two lines from a 60 rem container and one below it, cut at that many line heights. «… развернуть» — an ink-3 `LinkButton` — shows only while the clamp hides text, at the end of the last visible line, the line's words wrapping around it so nothing is drawn over a glyph. Expanded, the text sits in a 20 rem region that scrolls inside, with «свернуть», and focus moves between the two buttons. Serves Layout 6, Strict 1.

### Frames — `FrameThumb`, `FrameStrip`, `FrameViewer`
A 118 × 74 thumbnail on the muted ground in a 1 px hairline box, 4 px radius, its box fixed before the image loads, up to 16 then «ещё N кадров». The viewer is a dialog over the page titled by the file name, «3 из 8 кадров», a fixed stage (90 vw × 78 vh) on the muted ground so a screenshot reads as an object, so stepping never moves ‹ ›; ‹ ›, ←/→ and the wheel step one frame per gesture and stop at the ends; Escape returns focus to the thumbnail. Serves Layout 7, `ui` → Wheel.

### Flat List — `FlatList`, `flatItem`
Every list that is not a table: the sidebar's runs, the report rail, `ExpandingFindings`, the journal's decisions and its stage rail, the run's conventions. It is a ui-sdk primitive (`definePrimitive`, «flat-list», role group) over core's `createRovingFocus`: its items are the elements marked by `flatItem(key)`, found again as live rows come, the stop painted from the group's own; the aria-current item is the preferred stop. One Tab stop — the focused item, else the open one — then ↑/↓, Home/End; headings are not stops. An item with an address is one link as a whole, and Enter follows it. In a list whose rows expand, Enter expands or closes the row (its pinned action, `ExpandRow`), while Enter on a link or a button inside the open row is that control's own. An item that holds links, buttons or scroll boxes of its own is gated (`gate`): those take Tab only while focus is inside the item, so the list stays one stop however much its items hold; the focused item wears `shadow-focus-row`. A numbered item is named for a screen reader in one form on both lists, its number then its lead — «Решение #40: <вопрос>», «Соглашение 12: <образец>» (`itemName`). Serves Conventions 8.

### Object Address — `useReveal`, `AddressMenu`
An object a list holds by its number — a journal's decision, a run's convention — has one address form on every such list. Its number is plain text in its row, never a link: the row is one Tab stop whose click and Enter expand it, and the address is reached through the row's menu alone. The address menu — «Скопировать адрес решения» / «адрес соглашения», which copies the whole URL (`AddressMenu`) — opens by right-click, the ContextMenu key or Shift+F10 on the object. An address brings its object to the top of the list's own scroller, 8 px under its top — under a sticky heading, the heading's exported height + 8 px, passed as `useReveal`'s `gap` (the scroller carries that height as `scroll-padding-top` for the focus ↑/↓ moves alone) —, marks it with the current mark (`TARGET_MARK`, the pencil bar on the muted ground) and moves focus to it (`useReveal`, `revealIn`): only that scroller moves — never `scrollIntoView`, which scrolls every scrolling ancestor up to the page's body — and an address the user set by clicking the object itself leaves the object where it stands. «Отчёты» brings things into view the same way: the rail's open report by as little as shows it — one above the rail's view or under its group's sticky head to the head's foot — through `revealIn`'s `head`, the one rule of a reveal under a sticky heading that the table's rows take too; the rail's scroll snaps to a report's top at its head's foot (mandatory; the scroller's `scroll-padding-top` the `GroupHeading`'s height, a report under a result line adding its 20 px as `scroll-margin-top`), so no resting stop slices a report under a head; a heading of the report's outline under the parts' sticky strip (`gap`), and «Расход токенов» from the overview's lead, 8 px under the reader's top. Each of these jumps is a `LinkButton`. A list's scroller is `SCROLLER`, `relative` among its classes, so it is the containing block of everything in it and clips on x as on y: an item's whole box — the current mark, the focus frame, the hover ground — lies inside its content box. Serves Strict 1, Layout 2, Conventions 12.

### In-View Strip — `InView`, `useInView`
«на экране #40–#42» in «Журнал», «на экране 12–17» in «Соглашения»: which items of a numbered list its own scroller shows — the first and the last a line of which (20 px) shows, below the list's sticky heading — in the list's own number form (`numberRange`), in the status bar's `counts` slot. The items are the elements marked `data-<kind>`, measured before paint and on every scroll and resize. Its box is reserved from the first paint at the widest form the list can take — the whole list's highest number at both ends, three digits at least (The Tabular Rule), plus 2 ch — so nothing beside it moves. Serves `table #8`, Strict 1.

### Held-Order Strip — `HeldStrip`
One 28 px line at a live list's foot, always reserved: «2 новых прогона · 1 прогон сместился · показать», the verb naming the click — «показать», «убрать», «обновить список»; a narrow host (below 28 rem) reads the compact form without the noun. A row that left is named in the host's word (`leftKind`): «вне фильтра» where a filter or a search took it out, «пропал» — agreed, «1 прогон пропал», «3 прогона пропали» — where the list has no filter (the sidebar's runs). xs ink-3 on its region's ground, a hairline above while it holds rows — with nothing held it draws no line and keeps its box (a rule round an empty box marks no state) —, ink-1 and the muted ground on hover, a polite live region. A unit's open detail in «Юниты» holds a strip per list in that section's 28 px heading line, beside the heading and without the line. Serves Live data 1–2, Conventions 4.

### Change Marks — `markProps`, `OutOfFilter`, `useEdgeMarks`, `OPEN_FRAME`, `FOCUS_ROW`, `OwnMark` (`fsloopui/src/ui/marks.tsx`)
The current mark, the edge mark and the open frame (Elevation → Shadow Vocabulary), and «вне фильтра» in xs ink-3 on a row the filters hide but a link or a live change keeps. One constant, `TARGET_MARK` = `bg-muted shadow-current`: the current row and a link's target are one mark in pencil, and the table's `CURRENT_MARK` reads it. The edge mark is a 2 px ink-3 bar in the same place; the current mark wins over it, decided once in `markProps({ edge, target })`, which every row that can wear both spreads — no row picks between them by hand. Which rows carry the edge mark is one hook, `useEdgeMarks(version, rows, id, sign, now)`: a view passes its own sign; the first read marks nothing, and a mark ages out after the fresh write's «last minutes». `OPEN_FRAME` is one export: a 1 px inset frame in `rule` (`muted`; pencil on a link's target, `target`), the open row drawing its top and sides (`row`), its detail its sides and bottom (`detail`) — read by the data table and by `ExpandRow`. `FOCUS_ROW` is the one focused-row form of a table and a list (Shadow Vocabulary → Focus row). `OwnMark` is the operator's own square: 6 px of pencil with no radius, `aria-hidden`, after a rated finding's severity on every row of «Находки» at every width (`VerdictMark`, the verdict's words in its title and for a screen reader; it takes no room from the severity's word), and before a setting he chose. Serves Conventions 9, 12.

### Loading — `Loading`
«Загрузка…» in ink-3 with a spinner, centred in the region it fills at that region's final size, `role="status"`; a table's first load draws it in a bordered frame over the whole region. Never a skeleton. Serves Strict 2, Tables 2.

### Empty State — `EmptyState`
Three forms, each in the list's own region at its final size, owning its own spacing (no call-site padding), sm ink-2 with its action under it.
- **Nothing yet** names the stage that fills the view: «Юнитов ещё нет — они появятся на этапе «декомпозиция»» (the stage word from the shared map). A list the run never had reads «В папке прогона нет <чего>» («…нет находок», «…нет отчётов», «…нет проверки дизайна»). Which a view shows is one rule, `emptyWhen(run, step)`: a closed or init run never had it, otherwise it is still to come at the stage that fills it, and a list its stage fills once a pass never comes once the run is past that stage; the stage order is `STEPS` in `fsloopui/shared/states.ts`.
- **Filtered to none** shows the active filters and search, then one outline button whose label names what it clears: «Сбросить фильтры», or «Сбросить поиск» where only a search narrows (the sidebar) — one function in `empty-state.tsx` picks the label. Under a named «Вид» with filters of its own (`view`), the view names itself and what fills it — what it holds (`holds`), else its filters' values in their options' words (`presetFills`): where the search alone hides rows the view holds, the search is named as the cause — «Поиск «zzzzqq» скрыл 1 юнит вида «Заблокированы»», «В вид входит: заблокирован» — and «Сбросить поиск», the one verb that clears a search (the search field's ✕ says it too), clears it and keeps the view; where the view holds none, «В виде «Заблокированы» нет юнитов» with «Сбросить фильтры» (Conventions 16).
- **A page-level message** (`Message`, `src/ui/message.tsx`) — an empty root («Прогонов пока нет»), a run not found («Прогон <id> не найден», then «Его папки больше нет в <корень>. Откройте другой прогон из списка прогонов.») — takes its title at `title-xl`, its sentence at sm ink-2 under it, on the content edge within the measure.
A table's variant is the same part centred in the table's bordered box. Serves `ui` → Empty states, Conventions 13, 15, 16.

### Part Failed — `PartFailed`
Stands in the failed part's own place, content-width: a warning dot, «<Что> не прочитан: <причина>» («Отчёт critique-3.md не прочитан: …») in sm ink-1, and «Повторить» — a ghost button — only where a retry can change the result. What a reading view could not read comes from `src/ui/failure.ts`: `fileFailure`, `folderFailure` (a run folder with no `run.json`, whose empty lists are a failure and never «ещё нет»), `baseName`. A whole run that could not be read belongs to the run page's frame, with a danger dot. Serves Conventions 4, 13, 14.

### Select and Combobox — `CountSelect`, `CountCombobox`
ui-sdk's `select`: `CountSelect` at most 7 options; `CountCombobox` the same select with `multiple` and its search field in the popup (`SelectInput`), matching an option's label or id, 10 rows in view. The trigger is a 28 px field reading «Поле: значение» and nothing else, the label in ink-3 — or, in a setting's row, named by its row's word (`labelledBy`) and showing its own content (`display`), its width the caller's; a select that cannot change now (`blocked`) is dimmed to half with the default cursor and no hover or open ground, stays focusable and read-only, never opens its list, and keeps its reason in a `Hint`. On a toolbar's line a trigger joins the toolbar's one Tab stop. The list raised (Elevation), its options sm, the highlighted one on the muted ground, the chosen one's check in pencil. Each option carries its count in a right-aligned tabular slot, a zero in ink-3 — in the open list only, never in the closed trigger; the counts of every option end in one column. An option whose label carries more than the trigger should repeat gives the trigger its short form (`short`). An option may carry an ink-3 second part (`detail`) after its label and « — », in the open list only: one line, cut at 18 rem with its whole text in its title, never part of the label. An option that cannot be chosen here stays listed, disabled, its reason in its title (`disabled`). Serves `ui` → Choosing from a list, Widths; `table #11`; `ux 2`.

### Choice Toggles — `ChoiceToggles`
One of a few words to pick — the operator's verdict, a report's severity filter: ui-sdk's toggle group, buttons with `aria-pressed` — never a segmented control, whose arrow keys would choose, and so save a verdict, on every press —, 28 px outline items in regular weight, one Tab stop, ←/→ moving between them without pressing, Enter or Space pressing. The pressed item is pencil — the pencil fill with on-pencil text — because the choice is the operator's own; the style is keyed on the item's own `data-[pressed]`. A choice with a key (`keyCode`) shows its cap in that toggle's own tooltip, below the toggles — «Оценить клавишей 1» — so what stands above them stays in view; a group without keys has no tooltip. Pressing the pressed choice again is a choice of it (a verdict saves its note). Serves `ui` → Tooltip, `rules/ui` → Conventions 11, Strict 1.

### Menu — `Menu`, `copyItem`, `copyLabel`
The one menu of the product, the table's row menu and the address menu included: ui-sdk's `menu` and `trigger-menu` over one item set, raised. An optional header names what the menu acts on — one xs ink-3 line, truncated, the full text in its title — then the groups, split by a hairline; items sm, «Открыть <объект>» and «Скопировать <что>» (one builder, `copyLabel`), the highlighted one on the muted ground; a shortcut at the item's end as `Kbd`; a choice of one value is a submenu of radio items; an item that cannot run now but may later stays listed, disabled, its reason in its title. Serves `table #4`.

### Dialog — `AppDialog`
ui-sdk's `dialog`: raised, 8 px radius, the scrim in the overlay token; a title always, the body scrolling inside an 85 vh cap — a frame (`data-slot=dialog-body`) holding the scroller, whose stable gutter stands in the dialog's right padding, with the overflow cue on its bottom edge while content runs past it (`OverflowCue`), and the scroll padding its sticky headings need passed as `scrollPad` —, the footer's 32 px actions at content width on the right — the confirm the primary button —, ✕ last in the focus order; focus returns to the opener. It enters at the base step and leaves at the fast step. Serves `ui` → Dialogs, `ux 7`.

### Tooltip and Glossary — `Hint`, `GlossaryTooltip`
ui-sdk's `tooltip`, raised like every overlay, xs ink-1, plain text only: an icon-only control's name with its shortcut as `Kbd` (`Hint`, above its control unless its caller names `side="bottom"`), or a glossary on a term's dotted label (the term's underline dotted in ink-3) — at most 8 entries of at most 80 characters, «value — meaning». Serves `ui` → Tooltip, Glossary.

### Toast and Copy — `notify`, `copyText`, `AppToaster`
At the bottom right, raised: a success leaves on its own; a failure stays until closed, its cause under the title and one action beside it. Titles stop at 60 characters. `copyText` copies (a selection joined by newlines) and says «Скопировано: <что>». Serves `ui` → Toast.

### Keys — `Keys`, `useShortcut`, `FieldCap`
`Kbd` caps — xs ink-3 in a 1 px hairline box, 4 px radius — named from the physical key code («/», «Esc», «←»); the shortcut hook binds by `event.code` and stays off in a text field, with a dialog open, on a key repeat and with a modifier. A key that focuses a field is that field's in-field cap (`FieldCap`: the table's search «/», the journal's jump field «G»), hidden and unread while the field is focused or filled, its box kept. Serves Conventions 11.

### Browser Storage — `usePref`, `readPref`, `writePref`
One module, read synchronously so a persisted value is on first paint, every access guarded; it holds folds, «Подробнее», the pin and view state. Serves `ui` → Persisted preferences, Tables 4.

### Data Table — `DataTable` (`fsloopui/src/table/`, exported from `src/table/index.ts`)
One table for every list of a run, built on `@tanstack/react-table` as its column model (ui-sdk ships no table); a view passes columns, filters, «Вид» presets, the search's fields and row actions as module-level configuration. Density is set here once: header and row 32 px, cells 8 px across, the header in xs ink-3, sticky on the table with the `rule` line under it; one line per cell, truncated, the full text in the cell's title. A fixed layout: the margin cell first — 24 px, `border-r border-rule`, holding the selection checkbox (pencil when checked; `SELECT_WIDTH` is the margin's width) —, then the lead status column (dot and word, compact «state · age · cause»), then the name column, width-free, taking the slack and sized so an ordinary value reads whole, then fixed columns each wide enough for its header, its sort icon and its widest ordinary value; the table's floor is their sum, and a narrower region scrolls sideways in the table's own bordered, height-bounded box with `scrollbar-gutter: stable`. Numbers right-aligned and tabular. A variable column carries a resize handle — a permanent hairline at its edge that thickens on hover, focus and drag; ←/→ nudge 16 px, a double click resets. A sortable header is the `@/ui` `Button` in its `header` variant; its icon stands in ink-3, idle or not. A column may yield (`ColumnLayout.yields`, 1 yields first): while the columns' floor is wider than the table's region (its `clientWidth`, measured), the ranked columns the user keeps hide in rank order, never stored, and the columns menu keeps each checked with «скрыт по ширине окна». A header with a glossary shows its term as the dotted label, truncated in a box whose 4 px above and below hold the underline's offset inside the clip. Rows are ruled by a hairline. Hover and the row a menu opened on take the muted ground; a selected row the muted ground; the focused row `FOCUS_ROW`, as every list's row (Shadow Vocabulary → Focus row); a table that hands its view its current row (`onCurrentChange`: the row focus was last on, else the page's first) marks that row with `CURRENT_MARK` — the pencil bar on the muted ground — while focus is in the table's part outside its rows and text fields, so the row the verdict keys 1–4 will rate is always marked; a table whose view takes no current row («Юниты») marks none; a view that walks the rows itself takes the table's handle (`handle`, `TableHandle`: the ids the page shows, the row whose line or detail holds focus, a row's reveal by id through `revealRow`), so no view reads the table's markup; ↑/↓ move that focus inside the table's own box through `revealIn` with the header's height as its `head` — never `scrollIntoView`; the edge and current marks as above; a row the filters hide but a link or a live change keeps reads «вне фильтра» at the end of its width-free cell. A row that expands shows it: a chevron before its name turns as the detail opens, a click on it opens the detail whatever action is pinned, and the row's cursor is the pointer. A row expands in place under itself across the table's width on the muted ground, its content held to the width the table's box shows and pinned to the box's left edge (`sticky`, the box's `clientWidth`, measured before paint and on every resize), so in a table wider than its box what a detail says stands inside the box; the open row and its detail are one block inside `OPEN_FRAME` in `rule`; a link's target keeps the pencil bar on the row, and pencil frames its detail. Several stay open. A row a link names, and a row the user expands whose detail would run past the box's end, is scrolled to the top of the table's own box, under the sticky header, once its detail renders — the page around it stays put; a link's row is placed again on the final layout. While rows or a detail run past the box's bottom edge a hairline of ink-3 marks that edge (`OverflowCue`, `shadow-overflow`), hidden at the scroll's end; while the table runs past the box's right edge the same cue marks that edge (`shadow-overflow-end`). A list's one-line notice — its not-found line — has its slot under the toolbar (`notice`), 28 px reserved from the notice's first paint until the user closes it: «Закрыть» calls the kit's `close`, which releases the slot and puts focus on the table's Tab stop; when a live change brings the row the address named, the slot keeps its box and reads «Юнит u33 появился.» / «Находка … появилась.» with «Открыть» and «Закрыть». The table hands its view the ids it shows, in its held order, on every page (`onShownChange`). Below the table: the held strip's reserved line, then the status bar. First load: the framed spinner in the table's place; empty: the empty state centred in the same bordered box. The query — sort by a column's rank, filters with counts over the set without their own filter, search with identifier tokens OR-matched and free text AND-matched, paging — runs in `query.ts`, never in a view. Serves `table #1–15`, `rules/ui` → Tables 1–5, Live data 2–3.

### Adaptive Toolbar — `AdaptiveToolbar`
One 28 px line on the sheet: «Вид», the search (flexible, at most 20 rem — or its floor where that is wider), the filters, then the right cluster — a view's own pinned end (`toolbarEnd`: the toolbar facts), then, in a table whose rows expand, «Свернуть все <noun>» (`CollapseAll`), an icon-only 28 px ghost button always in its box — while no row is open the blocked action, dimmed, focusable, inert, its tooltip «Нет открытых строк — откройте строку» — then the columns menu. It measures its own box — a container, never the viewport — and the pure `pack.ts` folds ordinary items right to left into «…», then sticky ones; pinned ones never fold. The search counts at its floor (`flexFloor`): its chrome plus its placeholder whole, never under 12 rem; a floor past the 20 rem cap raises the field's cap to it. A filter's trigger hugs the value the user picked — «Поле: значение», no count. «Вид» alone keeps a box: the widest of its values, measured on invisible sizers. The toolbar is one Tab stop, «Вид» first, ←/→ through every control. «…» is a ghost icon-only button that carries a neutral dot while a folded filter holds a value; it opens a popover of full-width rows in a vertical ui-sdk `Toolbar`: a button row is walked by ↑/↓ and Home/End, a select row keeps those keys for its own list and so keeps its own Tab stop. Serves `table #14`, `ui` → Widths.

### Search with History — `SearchBox`
ui-sdk's `input` as a 28 px field: a search icon in ink-3, the field whose placeholder (ink-3) names the fields searched, the `/` cap where `/` focuses the field — none in the sidebar, where `/` stays the view's search — (hidden, its box kept, while the field is focused or filled), a clear button (its box kept when empty) and the history button; an invisible, unread copy of the placeholder (`data-flex-sizer`) gives the toolbar the field's floor; Enter or leaving the field keeps the term in the table's history of eight, ↓ opens it. A hit has one painter, `Highlight` — a `mark` on the muted ground, underlined, its corners 4 px, so nothing moves — used by a table's cells and by every view that searches running text. Serves `table #12`, `rules/ui` → Conventions 11.

### Filters, Columns Menu, Row Menu
A filter over at most six values is `CountSelect` with «все», a longer one `CountCombobox` of several values; «Вид» is a `CountSelect` of presets with «Свой набор» while the filters match none; a preset that holds several states names them as its option's ink-3 second part (`Preset.detail`, from the view's own state map), while its trigger reads the label alone. The columns menu is an icon-only trigger to a popover: a list (`role="list"`) of a checkbox row per column (the primary one «всегда виден»), drag or Alt + ↑/↓ to reorder, «Делить строки на страницы», and «Сбросить столбцы и страницы» only while something differs. The row menu is `Menu` as a context menu over the body: a header naming the row or the selection («12 находок», «28 из 30 находок»), the view's items marked single or multi — an item whose object can never exist on the rows is not listed —, then «Действие по клику» — the pin a left click and Enter run, kept in the browser. Serves `table #3`, `#4`, `#11`, `#13`.

### Status Bar — `StatusBar`
Last in every view's region, 32 px, xs ink-3, tabular, a hairline above it: the pager («‹ стр. 3 из 15 ›» and «Строк: по экрану / 50 / 100 / все» — «по экрану», the default, holds as many collapsed rows as the table's box shows) or the counts strip, then «128 из 723 находок» — only while something is filtered out: a view whose tab already counts the total (`counted`) shows no bare total, the tab says it —, then a list's selection «Выбрано 3 находки» in ink-1, in a place reserved at its widest three-digit form — only in a list that selects —, then «обновлено 5 мин назад» at the right end with the full МСК time in its title. A view passes its own `order` and never reaches into the bar's slots. The age and the totals never shrink. The counts strip (`strip`, `StripForms`) goes compact by one rule, `stripFit`, on its own room: every state when they fit whole; else the view's groups; else the leading groups that fit and «ещё N <noun>». Every entry (`StripCount`) is always its dot, its word and its count; its word is boxed at its widest form (`StripEntry.forms`), so «заблокирован 1» → «заблокированы 2» moves nothing after it. A view's own strip (`counts`: `InView`) clips in its own box. The run page's frame and the sidebar draw none. Serves `table #8`, `#10`, `ui` → Page chrome.

### View State — `useTableView`, `useRunView`
Through the one storage module: sort, columns, widths, page size, the page split, the pin and the search history per table id; filters and search per table id and run. The page and the open rows live in the URL, owned by the caller; the selection in memory. Serves `table #7`, `rules/ui` → Tables 4, Conventions 12.

### Finding Row — `FindingRow` and the cells (`fsloopui/src/finding/`, exported from `src/finding/index.ts`)
A finding reads the same on every surface. In «Находки» it is a table row in the shared idiom: the checkbox margin, «Серьёзность» (dot and word, «не записано» with a neutral dot when the critic named none; on a rated finding the operator's 6 px pencil square after the word, `VerdictMark`), «Находка» — the first sentence as written, the width-free column with a 328 px floor, taking the table's slack: at 1440 it is 387 px, at least 51 characters, so on the largest real run most first sentences (median 105 characters) are cut, whole in the cell's title and in the open row; on a row with frames a picture icon and their number after it, which keeps its width while the sentence truncates —, «ID» (the run's compact id, `FindingId`: the head the run's reports share — the pass, the stage, the lens or kind — is dropped part by part until no two reports read alike, `shortIds`; the report part truncates, `#local` keeps its width, the whole id in the title; its header's glossary says what the id is made of; 208 px, resizable), «Состояние» (the state's dot and word, then its unit: «исправляется · u3»), «Оценка» — the operator's verdict word in ink, «—» before one. «Отчёт» (the compact launch name, «прогон» for the run's own finding), «Место», «Уверенность», «Охват», «Этап» are in the columns menu, hidden by default. When the box is narrower than the columns, they yield by rank — «Оценка» first, then «Состояние» —: «Оценка» stays at 1440 and yields at 900, so the sentence leads there, and the square after the severity keeps the verdict on the row. Elsewhere — a report's findings, the findings a unit closes — the same parts make `FindingRow` inside `ExpandingFindings` (`src/finding/expanding.tsx`), a flat list in the list idiom: the ruled 24 px margin holds the row's 20 px chevron (repeated on the detail and on a missing row), then on one grid with 6 px between the severity at 60 px and the id at 68 px — their values' widths: «critical» after its dot, a local id like «design-10» —, the sentence taking the slack (480 px at the 1440 reader, 80 characters), and the state at 96 px, its unit cut first. In one report's list the id is the report's own local id, a link to the finding; where the rows come from several reports — a unit's «Закрывает» — it is the run's compact id (`FindingId`, 144 px), so two reports' «craft-3» never read alike; Enter or a click on the row's own text opens it in place into «Открыть в находках» and the finding article, read-only, several open at once; an id the run lacks reads «находка … не найдена» with no expand. In a unit's own detail a row's state leaves that unit out — «исправлена», not «исправлена · u22» (`unit`). Serves `rules/ui` → Conventions 1, 4, 8, Tables 3, 5.

### Finding Article — `FindingArticle`
What a finding's row expands into, on every surface: running text at base within the measure. A fact line in xs ink-3 split by «·», each «·» ending the fact before it inside that fact's unbreakable box — the severity in full only where no row above shows it, the critic's enums in Russian words («критик скорее уверен», «правка в общем компоненте»; the raw value and its meaning in the title), «отчёт» and the report's name in quotes as a link, left out inside the report it names (`report`), «этап» and what the report's name does not already say (`stageFact`), «место» and the place in mono with a copy button («не записано» where the line named none) — then the text as the critic wrote it: «Наблюдение», «Правка» (its `/impeccable` command as code), «Вопрос, который закрывает правка», «Правило», or one «Текст находки» where the line has no split; never a section twice. Section headings are xs 600 ink-2. From a 52 rem container a second column: «Решение прогона» (the state in full, the run's decision where it reads otherwise, each unit as «u3 «title» — закоммичен» linked to the unit, the run's why; in a row's detail, whose row shows the state, it drops the state word and says «решение: …» only where the decision reads otherwise, then the units and the why — with nothing to add, no heading), then «Ваша оценка» — the verdict control in «Находки», elsewhere the saved verdict read-only («согласен · 19:41 МСК»), nothing before one. «Кадры находки» last, as the frame strip. Serves `rules/ui` → Tables 3, Layout 5, 7, `ux 0`, `ux 2`.

### Verdict Control — `VerdictControl` (`fsloopui/src/views/findings/verdict.tsx`)
The operator's one write, one control in two orders. In the detail, under «Ваша оценка»: a reserved one-line status — the saved verdict «согласен · 19:41 МСК», or «Оценки ещё нет — выберите одну» — then the four verdicts as `ChoiceToggles`, the pressed one pencil, then the note «Заметка к оценке» (a 64 px field the user may drag taller, up to 160 px; its placeholder says it is optional) and under it a reserved 24 px status line: «Заметка не сохранена» with «Сохранить заметку» — the primary button, his commit — while its text differs from the saved one, or «… — она сохранится вместе с оценкой» before any verdict. Keys 1–4 set the verdict of the finding in focus — its row or anything in its detail; with focus elsewhere in the view, the table's current row — with its note, then move focus to the next finding with no verdict that the filters keep — on the page, else the next page's first such row, past the last page from the first — opening its detail in place of the rated one's when that was open; when the key rated the last one the filters keep, its status line keeps the saved verdict and its time and adds « · в этом списке всё оценено» on the same reserved, truncating line, until the next choice. The «Оценить…» dialog, over one finding or a selection, is note-first: the note, then the status line and the toggles; a choice saves and closes; it has no keys. Choosing a verdict is the save: optimistic, no pending state; choosing the pressed one again saves a changed note. A failed write puts the row back, keeps the note and raises the failure toast with «Повторить». Serves `rules/ui` → Conventions 6, 11, Strict 1, `ux 4`, `ux 6`.

### Sidebar — `Sidebar`, `RunRow` (`fsloopui/src/app/`)
On the shell ground, 20 rem. The head: the product line, «fsloopUI» at sm 600 (44 px), holding the lost-connection fact when the connection is lost («Нет связи с сервером fsloopUI · данные от 19:41 МСК»); under it the shared search over «Проект, id, цель» — every word must match; no `/` cap; no match is the filtered empty state with «Сбросить поиск». Then one ruled list of `RunRow`s — `ListRow`s that are each one link — in four groups under `GroupHeading`s, in this order and with no folds: «Ждут вас» (a stage-check failure or a blocked unit on an open run), «Открытые» (every other open run, newest start first; its heading carries the liveness glossary: «работает — запись за последние 5 мин», «тихо — нет записей 5–30 мин», «молчит — нет записей больше 30 мин»), «Закрытые» (newest close first) and «Без записи прогона»; a group with no runs draws nothing, and each heading's count reads «1 из 64» while searching. **An open run's row**, 60 px: L1 — the project at 600 · the id in mono ink-3 · the liveness at the right («работает», «тихо · 12 мин», «молчит · 32 д»); L2 — what waits, in ink-1 («проверка этапа не пройдена», «юнит u7 заблокирован»), else «ревью · проход 1 из 3 · 12/25 юнитов» in ink-2; L3 — the settings, «worktree · 4 прохода · по 3 юнита · opus», in ink-3, cut at the end and whole in the title. Its margin dot: the wait's amber, else the liveness tone. **A closed run's row**, 44 px: L1 — project · id · at the right the age since close («2 д», title «закрыт 22.11 19:41 МСК»); L2 — the outcome kept whole («цель достигнута · коммиты отправлены»), then « · » and the settings, cut at the end. Its margin dot: green when the goal was met, neutral otherwise. **A row without a record**, 44 px: L2 «в папке нет run.json». The open run's row wears the current mark; a run changed since the operator last opened it wears the edge mark. A row's height comes from its group, never from a live change; a new run, or a run whose group or rank changed, waits in the `HeldStrip` at the list's foot. Under it, last in the sidebar, the foot row `EnvLink`: a 32 px `ListRow` link to «Окружение агента» with a `rule` line above it, its dot and «N требуют внимания» at its right only while something there waits on the operator, the current mark while that page is open. Below 980 px the list lives in the band's popover (Layout → The shell); choosing a run closes it and puts focus on the page's h1. Serves Conventions 8, 9, Live data 1, 5, Strict 1.

### Run Page Header — `RunPage`, `Identity`, the run's facts (`fsloopui/src/app/`)
The identity line, the h1 «tga · a098a7d4» — the project at base 600, the id in mono 13 ink-3. The goal in `Clamp`. One `FactList`, its first row the `lead` row at `title-xl`: «Ждёт вас: проверка этапа не пройдена» while something waits, else «Итог: Цель не достигнута» for a closed run, else «Этап: Ревью · проход 1 из 3», its sm ink-2 second line the cause or «коммиты отправлены · закрыт 22.11 19:41 МСК, 2 дня назад»; then Этап, Активность, Юниты for an open run (nothing more for a closed one), then behind «Подробнее» the run's other facts — Настройки, Модели агентов, Критики (each one line from the run's card — «все по умолчанию», the count off default, or the amber count a launch contradicted — then « · » and the control that opens its dialog), Начат, Длительность, Запуски агентов, Токены, Проходы, Коммиты, Зеркало .spike, Рабочая копия, Сессии, Папка прогона (one line in mono cut in its middle, the run's own `\runs\<id>` whole at its end, the whole path in its title), Версия run.json. From a 60 rem header the identity and the goal (at most 75 ch) stand beside the fact list in its fixed `w-facts` column; below they stack. «Активность», «Настройки» and «Проходы» carry their glossary on the label; the waits are explained on the sidebar's «Ждут вас» heading. «Ждёт вас» holds one fixed 20 px line under its value — the first cause, cut, whole in its title — then «ещё N · показать» (or «показать» when the one cause is cut), a `LinkButton` that opens every cause whole, at most 6 lines that then scroll, with «свернуть», which returns it; so the waiting header with its tabs stays within 230 px at 1440. Then `CountTabs`, sticky, 40 px, on the `rule` line; then the view region, opening with a visually hidden h2, the view's name, so the outline runs h1 → h2 → the view's own on every view. A run that closes while its page is open turns its lead row from «Этап» to «Итог» and keeps the header at the height it had. The frame's states — first load, «Прогон <id> не найден» with «Его папки больше нет в <корень>. Откройте другой прогон из списка прогонов.» under it (a page-level message: its title at `title-xl`, its sentence under it), a read error with a danger dot and «Повторить» — stand in the view's place. Serves `ux 9`, Layout 3, Conventions 13, Strict 1, `ui` → Glossary.

### Run Settings — `SettingsDialog`, `SettingRow`, `SettingsFact` (`fsloopui/src/app/agent-settings.tsx`)
The parts «Модели агентов» and «Критики прогона» share, the run page's two settings of a running run. The fact row (`SettingsFact`) says what the settings are in one line from the run's card and ends in the control that opens the dialog; a settings file that cannot be read fails in its place (`PartFailed`). The dialog is `AppDialog` with a two-line reserved description and its reset; its groups are ruled lists of 44 px rows under sticky `GroupHeading`s on the raised ground. While the run is read, «Загрузка…» holds a box of the dialog's own height, summed by one function, `settingsHeight({ rows, acrossRows, headings, factHeadings, borders })`, from the row and heading heights; the footer's 32 px box is reserved while it is not yet known whether the run can be written (`writable` null), and the reset appears once it can and stays for the visit. A row (`SettingRow`) stands on the list row's metrics: the margin holds only the amber dot of a launch that contradicts the choice; line 1 the setting's word at 600 with its control at the right — a row-named `CountSelect` of fixed width —, line 2 the role or lens id in mono, then its status, one line cut at the end and whole in its title, ink-3 at rest, ink-2 after the operator's change, ink-1 when a launch contradicts it. Its `across` form, for a row with two controls (the craft critic's Assessments A and B), is 52 px (4 + 28 + 16 + 4): the word and both controls share line 1, and the status line runs under the whole row. A launch a status names — the one a choice applies from, the one that went against it — is one part, `LaunchSince` («с запуска u17 · 11:42 МСК»), its words from one function. The operator's own choice reads after the pencil square (`OwnMark` of `@/ui`, 6 px, square, the verdict's own); a default reads as its value alone, in both dialogs. A choice saves at once (`useSettingsSave`): optimistic, a failed write puts the saved value back and raises the failure's toast with «Повторить». A lens a gate needs stays on, its select blocked with the reason; a closed run shows the same rows read-only. Nothing moves on a change: rows keep their order and height, a trigger its width. Serves `rules/ui` → Conventions 6, Strict 1; `ui` → Toggles, Glossary.

### Environment Tree — `EnvTree` (`fsloopui/src/env/tree.tsx`)
The agent's environment as it lies on disk, on ui-sdk's `tree`: each source a root, its folders under it, a folder's entries read when it first opens. A row is 32 px and opens with the 24 px margin and its rule, a dot there only where the node has a state (a link to nothing, a folder that did not read); then 16 px per level and a chevron on a branch — no file or folder icons. Names are mono; a link reads «name ⇢ target» in ink-3, the target cut first. The open address wears the current mark; focus is the item's own row's `shadow-focus-row`; the open folders are kept as last left (`env:tree-open`). Below a 52 rem container the tree folds into a popover over the reader. Serves Layout 2, Strict 1.

### Role Map

The roles of `law/ui.md` → Roles, as fsloopUI fills them:

| role | component |
|---|---|
| primitives | ui-sdk, `@ui-sdk/react` — the one component library (`.claude/rules/ui.md` → Components 1); the product's `Button` (`src/ui/button.tsx`) over its button |
| status dot | `StatusDot` (`src/ui/status-dot.tsx`) |
| glossary tooltip | `GlossaryTooltip` (`src/ui/tooltip.tsx`) |
| blocked action | `Hint` holding the reason, on a control that stays focusable |
| confirm dialog / confirm button | — (fsloopUI has no destructive action) |
| toast | `notify`, `AppToaster` (`src/ui/toast.tsx`) |
| empty state | `EmptyState` (`src/ui/empty-state.tsx`); a table's variant — the same part centred in the table's bordered box — is `DataTable`'s; a page-level message `Message` (`src/ui/message.tsx`) |
| fact list | `FactList` (`src/ui/fact-list.tsx`), its `lead` row the run page's lead |
| page header | the run page frame (`src/app/`) |
| adaptive toolbar | `AdaptiveToolbar` (`src/table/toolbar.tsx`, packing `src/table/pack.ts`) |
| status bar | `StatusBar` (`src/table/status-bar.tsx`), on every view, with a table or without |
| data table | `DataTable` (`src/table/data-table.tsx`): query `query.ts`, columns `columns.ts` and `columns-menu.tsx`, row menu `row-menu.tsx`, search `search.tsx`, filters `filters.tsx`, view state `view-state.ts` |
| what's-new registry | — (none kept) |

## Do's and Don'ts

### Do:
- **Do** open every list and table with the 24 px margin and its `rule`; put the row's lead dot or checkbox there and nothing else.
- **Do** keep pencil for the operator's own: his place, his selection, his verdict, his commit.
- **Do** take a state's word and tone from its shared map, through `StatusDot`.
- **Do** lead each surface with one thing: the run page's lead row at `title-xl`, the wait in ink-1 after an amber dot.
- **Do** reserve every late part's box: a count's three digits, a strip's line, a thumbnail's 118 × 74.
- **Do** show «Загрузка…» with a spinner, centred, in a region already at its final size.
- **Do** keep running text at base 15/24 within its measure, and let a table inside it scroll sideways.
- **Do** set ids, paths and commands in mono, and what a critic wrote as written.

### Don't:
- **Don't** use a skeleton, anywhere; no skeleton component is imported or written.
- **Don't** make a link, a state, a count or a decoration pencil.
- **Don't** colour a state as a badge, a fill, a border or a word; never a pulse on «работает».
- **Don't** put a card or a boxed section on the sheet; the grounds' step and the hairline separate.
- **Don't** write a raw colour, radius or size in a component, or pair `font-display` with a size by hand; the theme's token or utility is the answer.
- **Don't** draw focus as a translucent halo alone; focus is pencil at full strength.
- **Don't** bold the active tab or anything that toggles: a weight change shifts its neighbours.
- **Don't** put content in a tooltip, an object in a side panel, or an event the operator did not start in a toast.
