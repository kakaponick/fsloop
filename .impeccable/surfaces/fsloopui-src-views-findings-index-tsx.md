---
version: 1
slug: "fsloopui-src-views-findings-index-tsx"
primary_target: "fsloopui/src/views/findings/index.tsx"
related_targets: []
---

LENS: shape
SHAPE:
- ANSWERS: «Что нашли критики этого прогона, что прогон решил по каждой находке и с чем я не согласен?» This question asks for every finding of one run from every source: 723 of 723 in `tga/a098a7d4`, where the prototype showed 555. Each finding comes with its text, the run's decision and the user's own verdict. Sources: Reading 1 («the findings of a run with search and filters»), the user's words «в удобном виде читать все находки критиков прогона», and `rules/ui` → Conventions 6 for the verdict. The surface's `PRODUCT.md` Surfaces row is written from this line.
- WALK:
  1. **Enter.** The user opens the «Находки» tab (`?view=findings`). The first load is a framed spinner in the table's place with «Загрузка…» (`rules/ui` → Tables 2).
  2. **Nothing to show.** If the run has no findings yet, the empty state names the stage that fills it: «Критики ещё не писали отчётов — находки появятся на этапе «<next stage that launches a critic>»» (Conventions 15).
  3. **Read the list.** The typical state is the full table, sorted by severity rank. The user reads the rows, narrows them with «Вид», the search (`/` focuses it) or a filter, and gets either the narrowed rows or the filtered-to-none empty state. That state names the active filters and offers «Сбросить фильтры» (`ui` → Empty states).
  4. **Expand a finding.** A click or Enter expands the row in place (Tables 3); the open row and its detail read as one block inside the 1 px `OPEN_FRAME` in `--rule` (pencil on a link's target); the detail is running text at base 15/24 within the measure, with «Решение прогона» and «Ваша оценка» in a second column from 52 rem. Several rows may be open at once, and open rows survive refreshes (Live data 3).
  5. **Look at a frame.** A thumbnail opens the frame viewer: ‹ ›, ←/→ and the wheel step through it; Escape returns focus to the thumbnail (Layout 7).
  6. **Set a verdict.** The user sets it in the detail, or through «Оценить…» in the row menu, where it applies to one row or to a selection with one note. It shows at once («Ваша оценка: согласен · 19:41 МСК»). Keys 1–4 set the verdict of the finding in focus (its row or its detail; with focus elsewhere in the view — the toolbar, the status bar — the table's current row, which wears the current mark there: the muted ground and the 2 px pencil bar, `TARGET_MARK`, craft-3) and move focus to the next finding with no verdict that the filters keep: on the page, else the page turns and focus lands on the next page's first such row (past the last page, from the first); its detail opens in place of the rated one's when that was open. When none is left, the keys stop on the rated finding, its detail opens and its verdict line reads the saved value and its time, then « · в этом списке всё оценено» («согласен · 19:41 МСК · в этом списке всё оценено», improve-14, craft-4). Each key's cap shows in its own toggle's tooltip («Оценить клавишей 1»), and the dialog has no keys. If the write fails, the row reverts, the note text stays in its field, and a toast «Оценка не сохранилась: <причина>» with «Повторить» stays until closed (Conventions 6).
  7. **Live update.** A changed row updates in place with an edge mark (Conventions 9). New findings, and rows a live change moves, gather in one strip at the table's end: «12 новых находок · показать». A row that left the filter stays where it was, marked «вне фильтра», and the strip says «убрать» or «обновить список» (Live data 2).
  8. **Link to a finding.** `?finding=<id>` opens the run, goes to that finding's page, expands, scrolls the table's own box to the row and marks it; once «по экрану» measures the box, the page re-forms around that row, never around its first row, and the row is placed under the header again. If the filters hide it, it shows anyway, marked «вне фильтра». An id the run does not hold reads the one not-found line of every list, in the table's notice slot under its toolbar: «Находка <id> не найдена: в этом прогоне 723 находки.» and «Закрыть», which drops `finding=` and puts focus on the table (Conventions 5 and 12; improve-13, design-17).
  9. **Shell states.** The lost-connection strip and the read errors belong to the shell and the run frame (u3: Live data 5, Conventions 13). This view adds no copy of them.
- RANGES:
  - **Empty:** 0 findings, in init runs and in a run before its first critic.
  - **Typical:** 130 findings per run (the median). The text (rule + action) has a median of about 230 characters.
  - **Volume:** 723 findings in `tga/a098a7d4`:
    - 32 source reports, including 2 implementer launches (`open-N` lines);
    - 2 critical, 205 major, 513 minor, and 3 with no severity;
    - 193 parsed `loose` (27%), which hold only `raw` and no rule, action or location;
    - status: 506 candidate, 163 in-progress, 54 fixed.
  - **Other limits:** text up to 1920 characters. Across all runs, 13 status words (`statusOf`). Units per run 0/14/42. Frames per run 0/8/289, with up to 8 linked to one finding.
  - **The real shape (24.11.2026, run a64b4978 u5):** 70 runs on this machine, 11 893 findings; the largest run `tga/a098a7d4` holds 1054, the median run 126, p90 368. A first sentence is 105 characters in the median (p10 53, p90 174, max 220). The run's own id (`<report>#<local>`) is 32 characters in the median, p90 38–46; a local id alone repeats across reports (55 repeats in the largest run), and any truncated id collides (5 % even at 24 characters kept), so only the whole id tells two findings apart. No verdict has been written on any real run yet.
  - **Pagination:** 50 rows a page by default, so the volume run is 15 pages (`table #1`). The whole run's data reaches the client and is filtered there (`rules/ui` → Tables 1).
  - **Width budget in the «Поля» shell** (20 rem sidebar from 980 px, the page's 15 px scrollbar, the view's 24 px gutters from a 60 rem view and 16 px below; the table's frame 18 and its 24 px margin):
    - fixed columns: «Серьёзность» 112 (its header with the sort icon), «ID» 240 (resizable 160–480; the median id whole, a longer report name truncated, `#local` whole), «Состояние» 156 (it clears «исправляется · f10»), «Оценка» 148 (it clears «не та серьёзность» after the 6 px pencil square);
    - «Находка» is the width-free column with a floor of 400 px (`SENTENCE_MIN`): above it the metadata yields by the table's box (design-9) — a column the user showed first, then «Оценка», then «Состояние»;
    - at 1440 the sentence gets 491 px of text, 68–80 characters of every sentence it cuts, 73 in the run's median (it was 45); «Оценка» yields. At 900 it gets 435 px, about 65 characters; «Состояние» yields too. From about 1550 px every default column shows.
    - The brief's «≥ 80 characters at 1440» is out of reach beside a run-unique id: severity, state and verdict take 416 px of the 1015 the columns have, so 80 characters (≈ 568 px) leave the id 31 px. The whole id is the identity the run's documents quote; the verdict is the column that yields first, because no real run has one yet and its «Вид» presets slice by it.
    - «Отчёт», «Место», «Уверенность», «Охват», «Этап» are off by default, in the columns menu; the report's name is the id's first part (`ux 2`).
- LEADS:
  - Before any filter, the user first reads the critical and major rows that still need someone, in this sort order:
    1. severity rank, descending;
    2. state rank: blocked / not resolved / repeated, then queued / in progress, then undecided, candidate, fixed / closed;
    3. report order.
  - Each row reads, in the world «Поля» (`surfaces/shell.md` → VIEWS «Находки»): the checkbox margin · severity dot + word · the finding's first sentence, which leads · the run's own id · its state · the user's verdict, its word after a 6 px pencil square.
  - In the first viewport the «Вид» select names the slice and its count («Все · 723»). Sources: `ux 0`, `ux 9` (the product leads), `rules/ui` → Conventions 2 (severity is the one toned category) and Conventions 16.
- ACTIONS:
  - **Toolbar:** no main action. The view's object is a read-only list, and its one write is per finding (`table` → Contract vs. chrome: no dead chrome; no Refresh, because the data is live).
  - **Toolbar controls, in this order (`table #14`):**
    1. «Вид» select with counts (Conventions 16): Все · Без оценки · С возражением (every verdict but «согласен») · В исправление · Кандидаты · Закоммичены;
    2. search with history, pinned. Identifier tokens (id, location, unit ids, report) are OR-matched; free-text tokens (rule, action, why, raw) are AND-matched. Placeholder «Текст, файл, id, юнит» (`table #12`);
    3. filters, each with counts over the unfiltered set (`table #11`): «Серьёзность» select · «Состояние» select · «Отчёт» combobox (up to 32 reports) · «Юнит» combobox (up to 42) · «Оценка» select (its first option «с возражением», explained in the header's glossary) · «Охват» select · «Правка» select (the `/impeccable` verb; keeps map row 33). The last two collapse first into `…`;
    4. «Свернуть все находки» — an icon-only 28 px button in the right cluster, always shown in its box; while no row is open it is the blocked action — dimmed, focusable, inert, its tooltip the reason «Нет открытых строк — откройте строку»; a click closes every open detail;
    5. the columns menu (`table #3`).
  - **Row context menu (`table #4`):**
    - «Открыть» (expand/collapse; the default pin, Tables 3);
    - «Оценить…» — single and multi; a dialog with the four verdicts and one note; on a selection its title is «Оценка для 12 находок» (Conventions 6, `ux 6`);
    - «Скопировать ссылку» — single;
    - «Скопировать id» — multi, joined by newlines;
    - «Скопировать путь»;
    - «Открыть отчёт» — single; goes to `?view=reports&report=…`;
    - «Открыть юнит uN» — single, one item per unit.
  - **Destructive actions:** none (`rules/ui` → Scope).
- ENTRY:
  - **Tab:** the «Находки» tab of the run's tab strip, with its count (Layout 4, owned by u3). Assumed to be the default view when `?view=` is absent.
  - **Counts that link here, when above 0** (Conventions 7):
    - in the run header: critical, major, minor, «в исправление», «кандидатов», «закоммичено»;
    - a run card's counts;
    - a report's count on the «Отчёты» rail (u6);
    - a unit row's finding count in «Юниты» (u5).
  - **Links to one finding** (`?finding=<id>`, Conventions 12): from a report article (u6), a unit's expanded findings (u5) and a journal ref (u6).
- BLOCKS:
  - **Shared, from u2 (the role map):**
    - the data table (`table #1–15`, filtering on the client per Tables 1);
    - the adaptive toolbar;
    - search with history;
    - select and combobox with a count slot;
    - the columns menu and the row context menu;
    - the status dot and the glossary tooltip;
    - the dialog;
    - the table's empty state;
    - the status bar: pagination, «{shown} из {total}» and the data age (`table #8`);
    - the toast;
    - the «—» and «не найден» parts;
    - the plural and time functions;
    - `Kbd`;
    - the state maps for severity, finding status, decision and verdict (Conventions 1).
  - **Shared, but not yet owned by any unit** (each also serves u3, u5 or u6, so none may be built in u4 alone, `ui` → Existing component first):
    - the running-text renderer (Layout 5; the prototype's `md`, map row 65);
    - the frame viewer and thumbnails (Layout 7; also used in «Отчёты»);
    - the held-order strip «N новых · показать / убрать / обновить список» (Live data 1–2; also used in the sidebar).
  - **New in u4:**
    - **`FindingRow` cells:**
      - «Серьёзность»: dot + word, with a glossary;
      - «Находка»: the first sentence as written, width-free and leading; for a loose finding, its `raw`; on a row with frames, a picture icon and their number after the sentence («2 кадра» in its title);
      - «ID»: the run's own id in mono (`FindingId`), report and local id together, primary; its header's glossary says what the id is made of («отчёт#номер», «p1-map-…»); sorting by it reads the run's reports in order (the stage's rank, then the run's order);
      - «Отчёт» (hidden by default): compact launch name such as «craft · notifications» or «u2 · реализация»;
      - «Состояние»: the compact form from Conventions 1, e.g. «в работе · u3» or «кандидат»; with a glossary of at most 8 entries for the values that leave a question;
      - «Оценка»: the verdict's word after a 6 px pencil square, or «—»;
      - hidden by default: «Отчёт», «Место», «Уверенность», «Охват» (each with a glossary), «Этап».
    - **`FindingDetail`:**
      - a fact line: severity · уверенность · охват · отчёт as a link · этап и проход (in quotes when it holds «·», p1 craft-6) · место with a copy button;
      - then running-text sections: «Наблюдение», «Правка» (with its command), «Вопрос, который закрывает», «Правило»;
      - «Решение прогона»: the full status form, each unit as «u3 «title» — закоммичен» linked to `?view=units&unit=u3`, then the why under its label «Обоснование решения», as running text (p1 craft-7);
      - «Оценка», using `VerdictControl`;
      - «Кадры находки», in the text column's flow right under the text, while the decision and the verdict span both rows beside them (p1 craft-8).
    - **`VerdictControl`:** four options and a note, with the saved line. One component, used by both the detail (the choices first, keys 1–4) and the dialog (the note first, no keys).
- OPTIONS:
  - **A. One flat findings table** under the full table contract, rows expanding in place. It serves `table #1–15`, `rules/ui` → Tables 1/3/5, Conventions 16 and `ux 6`. It strains one prototype function: map row 35, the group header by surface with its scores. That function moves to the «Отчёт» column and filter plus the «Открыть отчёт» item; the scores live on the «Отчёты» rail (`ux 2`).
  - **B. The same table grouped by report,** with group header rows showing count and scores (the prototype's «Лента»). It serves reading by critic. It strains `table #2`, because sorting crosses groups; `#1`, because pages split groups; `#5`, because a group row is not selectable; and `ux 2`, because the scores repeat «Отчёты».
  - **C. Master–detail,** with the list on the left and a finding reader in a side panel. It suits long texts, but it breaks `rules/ui` → Layout 2 («no side panel holds an object») and Tables 3 (rows expand in place).
- CHOSEN: **A.** It is the only structure the project's rules allow without an override. Its sort, filters, «Вид» and selection work across all 723 rows of every source. The one function it drops (grouping by surface, with scores) has a home one step away: the «Отчёт» filter, column and menu item, and the scores on the «Отчёты» rail. Option B can come back later as a sort by «Отчёт» without group rows.

JUDGED:
- —

ASSUMPTIONS:
- impeccable `context`: NO_PRODUCT_MD / PRODUCT_INIT_REQUIRED, "finish init for PRODUCT.md" — init was not run; the product context is the user's words plus `.claude/rules/ui.md`, and u2 writes PRODUCT.md — journal j11
- new-work §1, "Which visual authority applies?" — the established world is the prototype's tokens and components (map table 7), kept and written down; this is not a new direction — Reading 2
- new-work §3, concept-seed and the decision page — not run: the decision page is disabled (IMPECCABLE_QUESTION_DISABLED) and the launch is unattended. Structures were judged by rule into OPTIONS — `fsloop/ui.md` → Unattended
- Shape round 1, "What is the surface for, and who reaches it?" — the single local user (the fsloop operator), during or after a run, reading every finding and judging some — the user's words; `rules/ui` → Scope
- Shape round 2, "What content and ranges?" — `run.json` → `findings[]` as `fsl.mjs` builds it, at the counts in RANGES — map tables 4–5 and a measured `tga/a098a7d4`
- "How are rule, observation, fix and question separated?" — u1's server splits `rule` and `action` once (Conventions 3). Where the split fails, the detail shows the text unsplit under one «Текст находки» heading and never repeats a section (parse gap 3.2). A loose finding shows `raw` alone. A missing severity or location reads «не записано» with a neutral dot and sorts last (Conventions 4) — assumed
- "How are a finding's frames found?" — `run.json` has no per-finding frame field, so u1 matches frame names cited in the text across every pass (not just `p1-`), at most 8, and serves the list with the finding — assumed (parse gap 3.12)
- "Does a verdict survive a refresh before `fsl.mjs build` runs?" — yes: u1's server reads the latest `human.jsonl` line per finding on every read, so the saved verdict does not wait for the orchestrator. It is written as `{finding, verdict, note, at}`, the shape `fsl.mjs:817` accepts — assumed (map 8: the write contract has 0 samples)
- "Can a verdict be set on a closed run?" — yes: `human.jsonl` is read on the next build whatever the state — assumed
- "Can a verdict be cleared?" — no: `fsl.mjs`'s list has no empty value, and a later verdict replaces an earlier one (Conventions 6) — assumed
- "Does a rated row move while «Без оценки» is the active view?" — the verdict shows at once (Live data 3). A row the verdict takes out of the filter stays in place, marked «вне фильтра», until the strip is clicked, so the open detail never jumps away (`ui` → Live data: rows never move under the focus) — assumed reading of Live data 3
- "How does a count elsewhere link to a filtered list when filters are not in the URL?" — the link writes the findings view's persisted filters (`table #7`) and navigates to `?view=findings`, which resolves Conventions 7 against Conventions 12. The resulting filter reads «Свой набор», or the matching «Вид» — assumed
- "What does the column holding the source of an `open-N` or `-own#` finding say?" — the header is «Отчёт» (not «Критик», which would not cover implementer and orchestrator lines, `ux 1`). Cells: «craft · notifications», «u2 · реализация», «прогон»; «не записано» when `launch` is absent (1 row in `a098a7d4`) — assumed
- "What is the default page size?" — 50, not Fill: expanded details break Fill's row-height measurement — assumed
- "Which surface-scoped prototype functions are not this view's?" — map row 46 (frames in a report header) belongs to «Отчёты» (u6). Map row 59 (filters in the hash) is replaced by view state plus `finding=` and the page in the URL (Conventions 12) — the prompt's scope; `rules/ui` → Conventions 12
- "Who builds the data table, the running-text renderer, the frame viewer and the held-order strip?" — u2, as shared components, because u4, u5 and u6 run in parallel and each needs them. Otherwise two units build them twice — assumed (journal j10 makes u2 the design system); the design check should confirm it

CANDIDATES:
- (Built in pass 2: «Свернуть все находки» in the toolbar's right cluster.)
- (Built in pass 2 as a sort, not a preset: sorting by «Отчёт» brings back the prototype's reading order without group rows — Conventions 16 leaves the sort alone when a «Вид» is chosen.)
- Withdrawing a verdict («снять оценку»), which would need a new verdict value in `fsl.mjs`'s `HUMAN_VERDICTS`
- (Built in pass 2: a per-row count of frames in the «Находка» cell.)

REVERSED (pass 2, f21, j49/j51 — the code and `DESIGN.md` → Finding Row, Finding Article, Verdict Control rule over the text above):
- Default columns: the margin, «Серьёзность» 120 (dot, word, the operator's 6 px square after it — the row's only verdict by default), «Находка» (floor 328; 523 px at 1440, ≥ 73 characters of a cut sentence; 319 px at 900), «ID» 200 (25 mono characters whole; the report part in ink-3, «#local» in ink-2; its glossary one entry for the shown form), «Состояние» 156. «Оценка» (136) waits in the columns menu with «Отчёт», «Место», «Уверенность», «Охват» (204, the filter's words), «Этап». A column the user showed yields first, then «Оценка», then «Состояние».
- «ID» sorts by the id itself — pass and stage in the run's order, then the report, then the finding's number — no longer by the stage's rank and the run's order.
- Filters in order Серьёзность, Состояние, Юнит, Охват, Правка, Отчёт, Оценка; «Отчёт» and «Оценка» fold first. A run with unrated findings opens on «Вид: Без оценки» until the user picks a view.
- «Решение прогона» says «решение: …» only where the state does not follow from the decision; the run's why reads «почему» beside its first line; «Кадры находки» follow the text in the text column, the side column holds only the decision and the verdict.
- Before a verdict the status line is empty, its box kept (no «Оценки ещё нет» prompt); a key's rating is announced «<id>: <verdict>».

REVERSED (pass 3, u17, u23 — the code and `DESIGN.md` → Finding Row, Data Table, Adaptive Toolbar, Status Bar, View State, Verdict Control rule over the text above and the pass 2 block):
- «ID» 96 px (min 88): «…#craft-1» — the local part whole after one glyph of the report part's ellipsis, the whole id in the title; its glossary «…#craft-1 — id находки в её отчёте; отчёт и весь id — в подсказке ячейки». «Находка» is 627 px at 1440 (at least 88 characters of a cut sentence) and 423 px at 900 (at least 57), the critic's inline code in mono, the title plain text. «Охват» is «Охват правки», a column only.
- Filters in order Серьёзность, Состояние, Оценка, Отчёт, Юнит — «Юнит» and «Отчёт» fold first; «Охват» and «Правка» are no filters, and a stored value of either is dropped on read. «…» carries its dot only while a folded filter holds a value the chosen «Вид» does not name.
- The opening view is «Вид: Без оценки» only while some of the run's findings are rated and some are not; otherwise «Все».
- The header's box is «Выбрать все <N> находок по фильтрам»: every row the filters keep, on every page.
- Verdict: in the detail the note and its status line show once a verdict is chosen (or while a failed write's note waits) — before it, the empty reserved line and the four toggles. Pressing the pressed verdict clears it, in the detail and in «Оценить…» (on every finding that shares it; the dialog closes); a clear keeps no note; keys 1–4 never clear.
- Status bar: the pager's steps are 28 px; on a closed run with every slot empty the bar draws nothing.
- «показать» on the held strip reveals the first row it placed, on its page, under the sticky header, focused; a glossary header's term is named «Сортировать: <label>».
