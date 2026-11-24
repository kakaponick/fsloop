---
version: 1
slug: "fsloopui-src-views-reports-index-tsx"
primary_target: "fsloopui/src/views/reports/index.tsx"
related_targets: []
---

LENS: shape
SHAPE:
- MODE: Operate/Read — a dense working instrument in the world «Поля» (`DESIGN.md`; `surfaces/shell.md` → WORLD, VIEWS «Отчёты», run a64b4978).
- ANSWERS: `PRODUCT.md` → Surfaces «Отчёты»: what each agent launch of this run wrote, and what follows from it — findings, scores, result. What follows is read after the run's decisions: a finding still stands while it has no decision, is left open for the operator or sits in its unit unfixed; fixed or closed is done; an idea, a duplicate, a declined or dropped one is decided (`model.ts` → `STANDING`). The operator's first questions: «в каком отчёте ещё стоит critical?», «сколько из найденного ещё не исправлено?», «какие разделы ниже планки?».
- RANGES: launches per run median 34.5, p90 79, max 113 (`fsloop/00558d48`); the largest by findings `tga/a098a7d4` — 88 launches, 1054 findings, up to 28 surfaces; report files up to 59.8 kB (`p1-map-map.md` §6).
- BLOCKS:
  1. View toolbar — the adaptive toolbar: search «Найти отчёт: описание, id запуска, раздел», «Агент» select, «Линза» and «Раздел» comboboxes; below the 52 rem container the rail folds into the «Отчёт» combobox in the same line.
  2. Rail (w-66) — one `FlatList`: the overview row «Обзор: оценки и токены» (32 px), then per stage a sticky `GroupHeading` («карта · проход 1», its count; implementers' shared result on its 20 px second line), then each launch a `ListRow` of 44 px and one link: L1 the description (600) with its kind word only where it differs from the group's usual kind and the stage word; L2 its state — «осталось 3 critical · 6 major · 5 minor · исправлено 6», «работает · 12 мин», an implementer's result or duration. The margin holds the dot of the worst severity still standing (critical red, major amber, minor neutral), the amber of a missing report, or nothing. Current — `TARGET_MARK`; focus — `shadow-focus-row`; the scroll snaps to a report's top at its head's foot; the held strip under it.
  3. Reader — the identity: the title at `title-lg` with ‹ › (K / J, ui-sdk `Button`s in `Hint`s), «отчёт критика» · id · copy path, the meta line. Then the `FactList` outcome first: «Осталось» (glossary; dots and counts by severity, muted «0»), «Исправлено» («6 из 20 находок», the total a link to «Находки» when it matches), «Оценки раздела» (series, each «…, планка 18»), the rest behind «Подробнее». Then the parts strip (`CountTabs`, sticky) and the bodies as running text.
  4. Overview — `title-lg` heading; a one-line lead «Оценки против планки: аудит 18 из 20, критика 36 из 40 · Расход токенов»; a column head «Раздел · Осталось · Исправлено · Аудит · Критика»; one `FlatList` of surfaces in two `GroupHeading` groups — «Ниже планки или остались critical и major», then «Не ниже планки, critical и major не осталось» — each surface a 32 px `ListRow`, a link to its latest craft report: key in mono, then fixed tabular columns (still standing, fixed, latest audit, latest critique); ink where it asks (a count standing, a score under the bar), ink-3 otherwise; the margin dot its worst standing severity. Then «Расход токенов» by stage and by agent kind.
  5. Status bar — «<shown> из <total> запусков агента · обновлено …».
- LEADS: no report open — the overview's first group, what is under the bar or still standing; a report open — its title, then «Осталось».
- WALK: open the view → the overview; scan the rail's margin for red and amber; open a report (click, ↑/↓ Enter) → `report=` pushed; switch parts → `tab=` replaced; Back returns report, tab and scroll; an unknown id → `MissingLine` with «Закрыть»; filtered to none → `EmptyState` with «Сбросить фильтры»; a running launch → «работает · N мин» and «Отчёт появится…»; a missing file → `PartFailed`; live launches wait in the held strip.
- CHOSEN: the rail + reader of the run's launches in the margin idiom, with the overview as the reader's default place, ranked and grouped by what the run's decisions leave standing and by the bar. Why: the rail's margin answers «где читать первым» at 88+ launches (craft-2), and the overview's first viewport answers «что ещё не готово» (craft-1, craft-3), on the shared parts every view of the run uses.
ASSUMPTIONS:
- The bar is impeccable's top band, the run's goal bar — 90 % of either scale: audit 18 of 20, critique 36 of 40 (`model.ts` → `BAR`).
- A surface no stage scored, with nothing standing, sits in the second group: «не ниже планки» holds for it vacuously.
- A running launch carries no dot: its state is neutral work in progress (`rules/ui` → Conventions 2).
