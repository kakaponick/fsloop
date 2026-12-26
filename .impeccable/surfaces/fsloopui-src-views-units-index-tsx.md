---
version: 1
slug: "fsloopui-src-views-units-index-tsx"
primary_target: "fsloopui/src/views/units/index.tsx"
related_targets: []
---

LENS: shape
JUDGED:
- —
SHAPE:
- WORLD: «Поля» (`DESIGN.md` → Overview; run a64b4978 `surfaces/shell.md` → WORLD, VIEWS «Юниты»). The view is the world's table idiom, unchanged by the view: the 24 px ruled margin with the selection checkbox, the state column leading after it, the name column taking the slack, rows ruled by a hairline, the pencil only for the operator's own (the current row, focus, a checked box), dots for states. Mode: Operate.
- ANSWERS: `PRODUCT.md` → Surfaces «Юниты»: «Which units are committed and with what commit, which are in work and for how long, which wait and for whom, which are blocked and why, and which findings each one closes». What waits on the operator leads: a blocked unit, then a unit waiting for another one.
- WALK: (1) The tab «Юниты» or a link `?view=units&unit=<id>`. (2) First load: the framed spinner «Загрузка…», no skeleton (`rules/ui` → Tables 2). (3) The rows, in the default order: blocked, waiting, in work, not started, committed — each group in `units.md` order. Each row reads its state first: the dot and «состояние · возраст · причина», cause last. The status bar's counts strip gives the distribution. (4) Expand a row with a click, Enter or the pinned «Открыть»: the detail opens in place under it. Several rows can be open; the URL names the last one, replaced. (5) In the detail the unit's whole title leads at `title-lg` only while the row's cell cuts it (measured); otherwise the detail opens on one `FactList` opening on the outcome — «Ждёт юнитов» (each id with its state, linking to its address; the units it opened with, each state live) and «Причина блокировки» («не записано» where a blocked unit's reason is not on record) — then the facts the row does not show («Тип работы», working copy, commits beyond the row's, brief). Then «Закрывает находку» / «Закрывает находки», no number (the list is their count), each finding expanding in place into the shared article, read-only, with «Открыть в находках». Then «Запуски агентов» and «Проверки юнита»; for a committed unit those two sit behind one «Подробнее». (6) «Закрывает: 25 major+» is a plain tabular number, a zero muted — never a link: the row's click expands it into the findings it closes, and the row menu's «Открыть находки юнита» opens «Находки» filtered by the unit (f22, j68). (7) Live: a changed row keeps its place with the edge mark; new units wait in the strip; an open detail keeps its fact rows and lines, a new line waiting in its section's heading line (Live data 2–3; Strict 1). States:
  - not yet: «Юнитов ещё нет — они появятся на этапе «декомпозиция»»; never: «В этом прогоне не было юнитов»;
  - filtered to none: the active filters and search, «Сбросить фильтры»;
  - part failed: «Список юнитов не прочитан: …» in the table's place; a brief: «Бриф units/u3/brief.md не прочитан: …» in the detail;
  - unknown ids: «юнит u7 не найден», «находка <id> не найдена»; a link to an id the run lacks: the one not-found line under the toolbar;
  - an absent field: «не записано»; a title units.md left empty: «не записано» in the head.
- RANGES: units per run 0 / median 14 / p90 28 / max 51 (`fsloop/00558d48`); the real largest by findings, `tga/a098a7d4`, holds 39 units in one pass — 20 short titles (8–58 characters) and 19 fix titles (54–152). Per unit: closes up to 28, launches up to 6, checks up to 31.
- LEADS: the blocked unit and the units waiting for another one first, in amber and in its cause, then what the run carries. In a row: the state's dot and word, then the unit, then what it does.
- ACTIONS:
  - Page main actions: none (read-only; live data makes Refresh dead chrome).
  - Toolbar: «Вид» (Все · В работе · Не начаты · Заблокированы · Закоммичены), which alone slices the states, the «Проход» select only when the run has more than one pass, the search with history over «Юнит, коммит, что делает», «Свернуть все юниты» (blocked while no row is open), the columns menu. No fact counts findings here: «Находки»' own «Вид» counts the candidates (craft-2; `ux 0` rung 2, `ux 2`).
  - Row menu: «Открыть», «Открыть находки юнита» (only for a unit that closes findings), «Скопировать id», «Скопировать коммит», «Скопировать путь брифа», «Скопировать путь рабочей копии» — each only when the row has its object. Selection: multi; copies join by newlines.
- ENTRY: the run page's tab «Юниты» with its count; links from the run header, a finding's unit, the sidebar; links out to each finding's address and to «Находки» filtered.
- BLOCKS:
  - the table kit (`src/table/`): `DataTable`, the adaptive toolbar, search, filters, the columns menu, `StatusBar`;
  - columns, in markup order: «Состояние» (128 / 168, resizable, the glossary of the states a new reader cannot read alone and the age) · «Юнит» (68, mono, always visible) · «Что делает» (width-free, floor 420 — the median real title whole) · «Коммит» (88, mono 8 characters, «+N») · «Закрывает» (104, «25 major+») · «Проход» (80, only in a run of more than one pass); «Закрывает minor» (144) and «Запуски» (88) wait in the columns menu; «Состояние» is out of the set of a closed run whose units are all committed;
  - where the box is narrower than the columns with «Что делает» at its floor, the ranked columns yield through the kit's `placeColumns`: a column the user showed first («Закрывает minor» 1, «Запуски» 2), then «Проход» 3, «Коммит» 4, «Закрывает» 5; the state, the unit and the title never yield. At the 900 px frame a closed run keeps the commit and the count, an open one, whose state carries its age, gives up the commit;
  - status bar: the counts strip alone at the start, in the first form that fits whole — no entry while the rows have held one state only —; at the right end the selection's place, where «3 из 42 юнитов» stands while a search or a filter narrows the list and nothing is selected, then the data's age on an open run;
  - the detail: a `title-lg` head only while the cell cuts the title, `FactList` (outcome rows first), `ExpandingFindings`, the launches and checks lists with their header rows, `Fold` for a committed unit's provenance.
- OPTIONS: (A) the world's table idiom with rows expanding in place; (B) a board of state columns — breaks `table` #1–15 and Live data (cards move under the pointer); (C) master and detail — breaks `rules/ui` → Layout 2 and Tables 3.
- CHOSEN: (A), in the «Поля» idiom, with what waits leading.

ASSUMPTIONS:
- The table's box at each frame: the page less the view body's 15 px scrollbar gutter and the sheet's gutters (16 px below a 60rem container, 24 from it): 853 at 900, 913 at 1280, 1057 at 1440 — assumed from `DESIGN.md` → Layout.
- «Waiting» in the default order is a unit not committed whose `blockedBy` names a unit not yet committed; a unit whose state units.md left unread sorts after the ones not started, before the committed — assumed.
- Reversed (f22): the commit yields before «Закрывает»; the state says «закоммичен», and the sha stays in the row menu's «Скопировать коммит» and the detail.
- «Проход» drops out of a one-pass run, as its filter does; a second pass brings both back — assumed (craft-6).
CANDIDATES:
- `fsl.mjs` could record when each unit entered its state (`units[].since`), so the state's age comes from the run's own record.
- `fsl.mjs` could normalize `units[].kind`: 10 of 867 real units carry brief prose in it.

REVERSED (pass 3, u17 — the code and `DESIGN.md` → Adaptive Toolbar, Fact List, Status Bar rule over the text above):
- ACTIONS → Toolbar: a closed run whose units are all committed draws no «Вид» (every slice would be the whole or empty); the «Проход» filter stays.
- WALK (5): where the row does not show «Коммит» (it yielded or is hidden), the detail names the commit — «Коммит», the sha whole; the detail keeps the rows and labels it opened with until it is opened again.
- BLOCKS → status bar: on a closed run with no pager and no strip entry the bar draws nothing, whatever is searched or ticked, and the table's box takes its 32 px. A row the keys bring under the sticky header lands at the header's foot.
