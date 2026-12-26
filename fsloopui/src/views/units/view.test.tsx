// @vitest-environment jsdom
// Done-criteria 0, 1, 4 and 6: the task walk of surfaces/units.md → WALK on the 42-unit fixture run over 2 passes,
// the view's configuration at the production shape (0 / 14 / 42 units, a 964 px region), the empty states and the
// strict rules (no layout shift, no skeletons).
import "../../ui/test-setup.ts";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { UNIT_STATE_PLURAL, type UnitState } from "../../../shared/states.ts";
import { NOUNS } from "../../../shared/text.ts";
import { emptyStateText, glossaryLines, missingText, readPref, writePref } from "@/ui";
import { assertLayout, fitsRegion, FRAME, headerWidth, isSelectFilter, mergeWidths, pack, placeColumns, presetDetail, runQuery, SELECT_WIDTH, StatusBar, tableMinWidth, type FilterDef, type PackItem } from "@/table";
import { GAP, OVERFLOW_WIDTH } from "../../table/toolbar.tsx";
import { runKey as viewKey, tableKey, type RunPrefs } from "../../table/view-state.ts";
import { applyStylesheet, contentWidth, textWidth, usedBlockSize } from "../../app/layout-testing.ts";
import { runPath } from "../../app/routes.ts";
import { COLUMNS, columnsFor, STATE_GLOSSARY } from "./columns.tsx";
import { BAR_ORDER } from "./index.tsx";
import { closingIds, DEFAULT_SORT, emptyFor, filtersFor, PRESETS, SEARCH, stateDetail, statesOf, stripStates, unitRows, unitStrip, UNITS_TABLE, type UnitRow } from "./query.ts";
import { fixtureApp, keyOf, loadedRun, NOW, renderRun, renderUnits } from "./testing.tsx";
import { stateWord } from "./words.ts";

const N = 40; // the production maximum: 42 units over 2 passes
const INIT = 60; // an init run, closed with no units
const ONE = 24; // a live run of one pass, one unit at work
const KEY = keyOf(N);
// Three folders, not the shared 63: the server polls its root every 20 ms in this file's thread.
const fx = fixtureApp({ only: [N, INIT, ONE] });
afterAll(() => fx.close());
const run = loadedRun(fx, N);
const rows = unitRows(run);
const REGION = 1280 - 316 - 40; // the view's box at 1280 px: beside the 316 px sidebar, inside its 20 px gutters

/** A header's width at the platform face (Segoe UI, 12 px), by glyph class and rounded up: a wide letter 10.5 px, a
 * narrow one 4, another capital 8.5, the rest 7; then its sort control — a gap of 4 and the 14 px icon, or with a
 * glossary its 16 px button — and the cell's 16 px padding (table #10). The shared estimate (`headerWidth`, 6.6 px a
 * letter) passed «Юнит» at 64 px and «Проход» at 76 px, which p1-final-units.png shows clipped; this one fails both. */
function headerFits(label: string, { sortable, glossary }: { sortable: boolean; glossary: boolean }): number {
  let text = 0;
  for (const ch of label) text += /[ЮШЩЖМДФЫmwшщжмюы]/.test(ch) ? 10.5 : /[ijlrtfI.,:;!|]/.test(ch) ? 4 : /[A-ZА-ЯЁ]/.test(ch) ? 8.5 : 7;
  return Math.ceil(text + (sortable ? (glossary ? 20 : 18) : 0) + 16);
}
const fits = (c: (typeof COLUMNS)[number]) => headerFits(c.label, { sortable: Boolean(c.rank), glossary: Boolean(c.glossary) });

const bodyRows = () => [...document.querySelectorAll<HTMLTableRowElement>("tr[data-row-id]")];
const ids = () => bodyRows().map((r) => r.dataset.rowId as string);
const row = (id: string) => bodyRows().find((r) => r.dataset.rowId === id) as HTMLTableRowElement;
const cell = (id: string, col: string) => row(id).querySelector(`td[data-col=${col}]`) as HTMLElement;
const detail = (id: string) => document.querySelector(`tr[data-detail-for="${id}"]`) as HTMLElement;
const loaded = () => waitFor(() => expect(bodyRows()).toHaveLength(42), { timeout: 4000 });
const sortColumns = COLUMNS.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : []));

describe("u17: what the row does not say, the detail says; a closed run whose units hold one state asks nothing", () => {
  test("p2-assess-craft-units#craft-1: with «Коммит» out of the row (hidden in the columns menu, as it yields at 900), the opened unit names its commit", async () => {
    const done = run.units.find((u) => u.state === "committed" && u.sha && u.commits.every((c) => c === u.sha)) as (typeof run.units)[number];
    writePref(tableKey(UNITS_TABLE), { columns: { order: COLUMNS.map((c) => c.id), hidden: ["sha"] } });
    renderUnits(fx, KEY, runPath(KEY, { view: "units", unit: done.id }));
    await loaded();
    await waitFor(() => expect(detail(done.id)).toBeTruthy());
    const dt = [...detail(done.id).querySelectorAll("[data-slot=fact-list] dt")].find((d) => d.textContent === "Коммит");
    expect(dt?.nextElementSibling).toHaveTextContent(done.sha as string);
  });

  test("distill (ux 2, ux 0 rung 2): a closed run whose units all hold one state draws no «Вид» and no «Состояние» — every slice is the whole or empty — and no status bar (craft-2)", async () => {
    const one = { ...run, closed: true, units: run.units.map((u) => ({ ...u, state: "committed" as const })) };
    renderRun(fx, one, runPath(KEY, { view: "units" }));
    await loaded();
    expect(screen.queryByRole("combobox", { name: "Вид" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /^Состояние/ })).toBeNull();
    // the pass still slices the run
    expect(screen.getByRole("combobox", { name: /^Проход/ })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=status-bar]")).toBeNull();
  });

  test("p3-review-critic-code#code-2 (Strict 1): a search on that run inserts no bar — the table's box keeps its 32 px", async () => {
    const user = userEvent.setup({ delay: null });
    const one = { ...run, closed: true, units: run.units.map((u) => ({ ...u, state: "committed" as const })) };
    renderRun(fx, one, runPath(KEY, { view: "units" }));
    await loaded();
    await user.type(screen.getByPlaceholderText(SEARCH.placeholder), "u1");
    await waitFor(() => expect(bodyRows().length).toBeLessThan(42));
    expect(document.querySelector("[data-slot=status-bar]")).toBeNull();
  });

  test("p4-review-critic-craft-3#craft-19 (ux 0): a closed run whose units all share another state says it on every row, with «Вид» — only «закоммичен» goes without saying", async () => {
    renderRun(fx, { ...run, closed: true, units: run.units.map((u) => ({ ...u, state: "blocked" as const })) }, runPath(KEY, { view: "units" }));
    await loaded();
    expect(screen.getByRole("columnheader", { name: /Состояние/ })).toBeInTheDocument();
    for (const id of ids()) expect(cell(id, "state"), id).toHaveTextContent(/^заблокирован/);
    expect(screen.getByRole("combobox", { name: "Вид" })).toBeInTheDocument();
  });

  test("distill: a closed run with units in more than one state keeps «Вид» and the column «Состояние»", async () => {
    renderRun(fx, { ...run, closed: true }, runPath(KEY, { view: "units" }));
    await loaded();
    expect(screen.getByRole("combobox", { name: "Вид" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Состояние/ })).toBeInTheDocument();
  });

  const committed = run.units.map((u) => ({ ...u, state: "committed" as const, sha: u.sha ?? "c0ffee99" }));
  const headers = () => screen.getAllByRole("columnheader").map((h) => h.textContent).filter(Boolean);

  test("p3-assess-craft-units#craft-1: that run opens without the column «Состояние» — it would read «закоммичен» on every row — in units.md's order, and offers it in no columns menu", async () => {
    const user = userEvent.setup({ delay: null });
    renderRun(fx, { ...run, closed: true, units: committed }, runPath(KEY, { view: "units" }));
    await loaded();
    expect(headers()).toEqual(["Юнит", "Что делает", "Коммит", "Закрывает", "Проход"]);
    expect(ids()).toEqual(run.units.map((u) => u.id));
    // out of the set, never hidden: a change of columns here stores nothing about «Состояние» for the other runs' table
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    await user.click(await screen.findByRole("checkbox", { name: "Проход" }));
    expect(readPref<{ columns: { hidden: string[] } } | null>(tableKey(UNITS_TABLE), null)?.columns.hidden).not.toContain("state");
  });

  test("p4-decompose-design-check#design-11 (Strict 1): an open run draws «Состояние» from the first paint, and neither it nor «Вид» goes when the run closes under the operator", async () => {
    const open = { ...run, closed: false, units: committed };
    const view = renderRun(fx, open, runPath(KEY, { view: "units" }));
    await loaded();
    const before = headers();
    expect(before[0]).toBe("Состояние");
    view.rerun({ ...open, version: 2, closed: true });
    expect(headers()).toEqual(before);
    expect(screen.getByRole("combobox", { name: "Вид" })).toBeInTheDocument();
  });

  test("p3-assess-critic-improve#improve-5, design-3: «Вид» alone slices by state — it keeps its name beside «Проход: 2» —, and what the filters leave empty names only them", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(viewKey(UNITS_TABLE, KEY), { filters: { state: ["blocked"], pass: ["1"] }, search: "" });
    renderRun(fx, run, runPath(KEY, { view: "units" }));
    expect(screen.queryByRole("combobox", { name: /^Состояние/ })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Заблокированы$/);
    expect(screen.getByText("Фильтры: Вид: Заблокированы · Проход: 1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();
  });

  test("p3-assess-craft-units#craft-6: «Коммит» does not sort — its hex digits order nothing", () => {
    expect(COLUMNS.find((c) => c.id === "sha")?.rank).toBeUndefined();
  });
});

describe("the view's configuration at the production shape", () => {
  test("craft-5: every header clears its width at the platform face — «Юнит» and «Проход» no longer clipped", () => {
    expect(headerFits("Юнит", { sortable: true, glossary: false })).toBe(66);
    expect(headerFits("Проход", { sortable: true, glossary: true })).toBe(80);
    // the widths of p1-final-units.png, where both read «Юн…» and «Прох…», fail the measure
    expect(headerFits("Юнит", { sortable: true, glossary: false })).toBeGreaterThan(64);
    expect(headerFits("Проход", { sortable: true, glossary: true })).toBeGreaterThan(76);
    // craft-3: each width tightened to its header — «Юнит» and «Закрывает» to their measure; «Коммит», which does not
    // sort, to its eight mono characters
    expect(COLUMNS.map((c) => [c.id, c.width ?? null, c.width === undefined ? null : fits(c)])).toEqual([
      ["state", 168, 101],
      ["id", 68, 66],
      ["title", null, null],
      ["sha", 88, 67],
      ["major", 104, 104],
      ["minor", 144, 142],
      ["launches", 88, 87],
      ["pass", 80, 80],
    ]);
    for (const c of COLUMNS) if (c.width !== undefined) expect(fits(c), c.id).toBeLessThanOrEqual(c.width);
    // the 24 px margin column (design-15), the default columns with «Что делает» at its 420 px floor, and the frame
    const shown = COLUMNS.filter((c) => !c.hidden);
    expect(tableMinWidth(shown, mergeWidths(COLUMNS, null)) + FRAME).toBe(SELECT_WIDTH + 508 + 420 + FRAME);
    for (const box of [REGION, 1440 - 320 - 15 - 48]) {
      const placed = placeColumns(COLUMNS, null, { box, widths: mergeWidths(COLUMNS, null) });
      expect(fitsRegion(placed.filter((p) => p.visible).map((p) => p.column), mergeWidths(COLUMNS, null), box), String(box)).toBe(true);
    }
  });

  describe("craft-3 (table #10): at the 900 frame, with the 39 real titles of tga/a098a7d4, the typical title is whole and only outliers truncate", () => {
    // The real largest run by findings (reports/p1-map-map.md §6): one pass, 39 units, titles as units.md wrote them.
    const TGA_TITLES = [
      "shell, worker status, sign-in and no-access, section names",
      "shared table, controls and shot data",
      "«Уведомления» and the notices that fill it",
      "«Настройки → Пользователи» and «Роли»",
      "«Настройки → Расписания» and «Журнал»",
      "«Настройки → Общие» and «Хранение»",
      "«Настройки → Агентные серверы» and «t3 code»",
      "«Настройки → Трафик Telegram»",
      "«Кампании» and a campaign's card",
      "«Аккаунты», «Все группы», «Все боты»",
      "«Загрузка аккаунтов» and «Вступление в группы» dialogs",
      "«Прокси»",
      "«Боты → Карточки» and «Оформление»",
      "«Боты → Здоровье ботов»",
      "«Работа → Изменение чатов» and «Передача ботов»",
      "«Работа → Прогрев» and «Прогрев → гео»",
      "«Работа → Старты ботов»",
      "«Чаты → Создание чатов» and «Инкубатор»",
      "«Чаты → Вывод в поиск» and its card",
      "«Чаты SEO», card, «Анализы», analysis",
      "f1 — one sticky failure toast: `failToast`, no patched `toast.error`",
      "f2 — Russian place names and plain words wherever the operator reads them",
      "f3 — one home for repeated plural forms and for the campaign section list",
      "f4 — shell palette and strip step, sign-in refusals, notification text",
      "f5 — settings number ranges and defaults, «Пользователи» table",
      "f6 — agent-server check results, journal message width, schedule link only on job errors",
      "f7 — one pass-progress text and one pass-fact renderer for every section",
      "f8 — page chrome once: one «Списки ▾» menu, sticky «Вид», a stable facts row, one tiles band",
      "f9 — one map of command-state words, status counts that always agree, silence reasons in the strip's words",
      "f10 — «Аккаунты»: widths at 1280, the join result's next step, one rule per read",
      "f11 — «Прокси»: the batch outcome kept on the server, a true end, «Показать» to the rows left without one",
      "f12 — «Боты»: «Карточки» toolbar at 1280, worst-first health counts, readable manager causes, one binding cell, a state read that survives the queue",
      "f13 — «Изменение чатов» and «Передача ботов»: transfer terms in one window, readable changes, a quieter toolbar, one queue rule",
      "f14 — «Прогрев», «Старты ботов» and the campaign card: fix links, the old name on the title, one fact to a row",
      "f15 — «Чаты SEO» and «Анализы»: a band that fits, columns that take the slack, causes in words",
      "f16 — «Создание чатов», «Инкубатор», «Вывод в поиск»: toolbars and columns that fit, causes that lead to their fix, a state read that survives the queue",
      "f17 — integrate fix: one pass text for join and upload, one send loop, a fast source scan, a band that folds short",
      "f18 — integrate fix: a facts row that claims only what it knows, and the page craft the verdict left open",
      "f19 — integrate fix: an upload end that says what was added and stays when nothing was, and the thin tests and seams",
    ];
    // The table's box: the page less the view body's stable scrollbar gutter (15) and the sheet's gutters — 16 px a
    // side below a 60rem container, 24 from it (DESIGN.md → Layout). The 900 frame has no sidebar (the band).
    const BOX = { "900": 900 - 15 - 2 * 16, "1280": 1280 - 320 - 15 - 2 * 16, "1440": 1440 - 320 - 15 - 2 * 24 };
    /** The title's text room in its cell: 8 px of padding a side, the 16 px expand mark and its 6 px gap. */
    const CELL_CHROME = 16 + 16 + 6;
    // the real run is closed: every unit committed, its state a bare word
    const onePass = { closed: true, units: TGA_TITLES.map((title, i) => ({ ...run.units[0], id: `u${i + 1}`, pass: 1, title })) };
    function at(box: number, target: Pick<typeof run, "units" | "closed">) {
      const cols = columnsFor(target);
      const widths = mergeWidths(cols, null);
      const placed = placeColumns(cols, null, { box, widths });
      const shown = placed.filter((p) => p.visible).map((p) => p.column);
      const title = box - FRAME - SELECT_WIDTH - shown.reduce((s, c) => s + (c.width === undefined ? 0 : widths[c.id]), 0);
      return { shown: shown.map((c) => c.id), yielded: placed
          .filter((p) => p.yielded)
          .sort((a, b) => (a.column.yields ?? 0) - (b.column.yields ?? 0))
          .map((p) => p.column.id), room: title - CELL_CHROME, fits: fitsRegion(shown, widths, box) };
    }

    test("p3-assess-craft-units#craft-1, #craft-2, #craft-3, design-9: at 900 a closed run keeps «Коммит» and «Закрывает» whole beside the title — with «Состояние» too where its units hold several — and more than half the titles read whole", () => {
      const v = at(BOX["900"], onePass);
      expect(v.yielded).toEqual([]);
      expect(v.shown).toEqual(["id", "title", "sha", "major"]);
      expect(v.fits).toBe(true);
      const several = at(BOX["900"], { ...onePass, units: onePass.units.map((u, i) => (i === 3 ? { ...u, state: "blocked" as const } : u)) });
      expect(several.yielded).toEqual([]);
      expect(several.shown).toEqual(["state", "id", "title", "sha", "major"]);
      expect(several.fits).toBe(true);
      const closes = COLUMNS.find((c) => c.id === "major") as (typeof COLUMNS)[number];
      expect(closes.label).toBe("Закрывает");
      expect(fits(closes)).toBeLessThanOrEqual(closes.width ?? 0);
      // the widest cell of the real run (u1 closes 25) and three digits beside the word
      expect(textWidth("888 major+") + 16).toBeLessThanOrEqual(closes.width ?? 0);
      // an open run's state keeps its age: the commit yields, and the opened unit names it
      const open = at(BOX["900"], { ...onePass, closed: false });
      expect(open.yielded).toEqual(["sha"]);
      expect(open.shown).toEqual(["state", "id", "title", "major"]);
      expect(open.fits).toBe(true);
      const whole = TGA_TITLES.filter((t) => textWidth(t) <= v.room);
      // the median title reads whole; the ones cut are the long fix titles, each longer than every whole one
      expect(whole.length).toBeGreaterThanOrEqual(20);
      expect(whole).toContain("«Загрузка аккаунтов» and «Вступление в группы» dialogs");
      const cut = TGA_TITLES.filter((t) => !whole.includes(t));
      expect(cut.every((t) => t.startsWith("f"))).toBe(true);
    });

    test("1440 and 1280: a one-pass run draws no «Проход» — it would hold «1» on every row — and the typical title reads whole there too", () => {
      expect(columnsFor(onePass).map((c) => c.id)).not.toContain("pass");
      expect(columnsFor(run).map((c) => c.id)).toContain("pass");
      for (const box of [BOX["1280"], BOX["1440"]]) {
        const v = at(box, onePass);
        expect(v.fits, String(box)).toBe(true);
        expect(TGA_TITLES.filter((t) => textWidth(t) <= v.room).length, String(box)).toBeGreaterThanOrEqual(20);
      }
      // at 1440 the one-pass run keeps every column it has
      expect(at(BOX["1440"], onePass).yielded).toEqual([]);
      // a run of two passes keeps every column at 1440 and gives up «Проход» first at 1280 — never what a unit closes
      expect(run.closed).not.toBe(true);
      expect(at(BOX["1440"], run).yielded).toEqual([]);
      expect(at(BOX["1280"], run).yielded).toEqual(["pass"]);
    });

    test("craft-1 (table #10): «Состояние» is as wide as its header and its ordinary value — a bare state word on a closed run, a state with its age on an open one; a longer cause truncates", () => {
      // units of several states: a closed run of one state draws no «Состояние» (p3-assess-craft-units#craft-1)
      const several = { ...onePass, units: onePass.units.map((u, i) => (i === 0 ? { ...u, state: "blocked" as const } : u)) };
      const width = (closed: boolean) => columnsFor({ ...several, closed }).find((c) => c.id === "state")?.width as number;
      // the dot, its gap and the cell's padding
      const CHROME = 8 + 6 + 16;
      expect(width(true)).toBe(128);
      expect(width(false)).toBe(168);
      expect(headerFits("Состояние", { sortable: true, glossary: true })).toBeLessThanOrEqual(width(true));
      for (const word of ["закоммичен", "заблокирован", "готов к работе", "не записано"]) expect(textWidth(word) + CHROME, word).toBeLessThanOrEqual(width(true));
      // no blank column beside the ordinary «закоммичен» (p1-assess-units-narrow.png: 192 px for about 100)
      expect(width(true) - (textWidth("закоммичен") + CHROME)).toBeLessThan(24);
      for (const value of ["пишется · 12 мин", "проверяется · 3 мин", "вливается · 12 мин"]) expect(textWidth(value) + CHROME, value).toBeLessThanOrEqual(width(false));
      expect(columnsFor({ ...several, closed: true }).find((c) => c.id === "state")).toMatchObject({ resizable: true });
    });
  });

  test("the columns of BLOCKS; glossaries are bounded", () => {
    expect(() => assertLayout(COLUMNS)).not.toThrow();
    // the world's table idiom: the state leads after the margin, then the unit and what it does
    expect(COLUMNS.map((c) => c.label)).toEqual(["Состояние", "Юнит", "Что делает", "Коммит", "Закрывает", "Закрывает minor", "Запуски", "Проход"]);
    // design-9: the minor ones wait in the columns menu; so do «Запуски» — «1» on 35 of the real run's 39 rows (distill)
    expect(COLUMNS.filter((c) => c.hidden).map((c) => c.id)).toEqual(["minor", "launches"]);
    expect(COLUMNS.filter((c) => c.width === undefined).map((c) => c.id)).toEqual(["title"]);
    expect(COLUMNS.filter((c) => c.numeric).map((c) => c.id)).toEqual(["major", "minor", "launches", "pass"]);
    // a column the user showed yields first, then «Проход», the commit and what a unit closes; the state, the unit and the
    // title never do
    expect([...COLUMNS].filter((c) => c.yields !== undefined).sort((a, b) => (a.yields ?? 0) - (b.yields ?? 0)).map((c) => c.id)).toEqual(["minor", "launches", "pass", "sha", "major"]);
    expect(glossaryLines(COLUMNS.find((c) => c.id === "major")?.glossary ?? [])).toEqual(["major+ — major и выше: находки critical и major"]);
    for (const c of COLUMNS) if (c.width !== undefined) expect(headerWidth(c.label, { sortable: Boolean(c.rank) }), c.id).toBeLessThanOrEqual(c.width);
    for (const c of COLUMNS) if (c.glossary) expect(() => glossaryLines(c.glossary ?? []), c.id).not.toThrow();
    expect(glossaryLines(STATE_GLOSSARY)).toEqual([
      "черновик — Бриф юнита написан, юнит ещё не готов к работе.",
      "готов к работе — Бриф юнита принят, исполнитель ещё не запущен.",
      "проверяется — Прогон проверяет код юнита: типы, линт, тесты.",
      "отладка — Проверка юнита упала, прогон ищет причину.",
      "вливается — Код юнита коммитится в ветку прогона.",
      "заблокирован — Юнит остановлен: прогон ждёт решения или другого юнита.",
      "· 12 мин — сколько прошло с запуска исполнителя или с последней проверки",
    ]);
  });

  test("improve-5: «Состояние» is the presets' alone; «Проход» a select only when the run has more than one pass", () => {
    const filters = filtersFor(run);
    expect(filters.map((f) => [f.label, f.byPreset ?? false])).toEqual([
      ["Состояние", true],
      ["Проход", false],
    ]);
    expect(isSelectFilter(filters[1] as FilterDef<unknown>)).toBe(true);
    expect(filters[1].options.map((o) => o.label)).toEqual(["1", "2"]);
    expect(filtersFor(loadedRun(fx, ONE)).map((f) => f.label)).toEqual(["Состояние"]);
    const q = runQuery({ rows, rowId: (u) => u.id, columns: [], filters, search: SEARCH, state: { sort: null, filters: {}, search: "" } });
    expect(q.counts.state).toMatchObject({ "": 42, committed: 30, blocked: 1, ready: 5, drafted: 4, implement: 1, verify: 1 });
    expect(q.counts.pass).toMatchObject({ "": 42, "1": 21, "2": 21 });
  });

  test("design-16: the default order — blocked and waiting units first, then those in work, then the ones not started, committed last; ties in units.md's order", () => {
    const sorted = (units: readonly UnitRow[]) => runQuery({ rows: units, rowId: (u) => u.id, columns: sortColumns, filters: [], search: null, state: { sort: DEFAULT_SORT, filters: {}, search: "" } }).rows;
    // what waits on someone, what the run carries, what has not begun, what is done (surfaces/shell.md → VIEWS «Юниты»)
    const group = (u: UnitRow) => (u.state === "blocked" ? "blocked" : u.state !== "committed" && u.waits.length > 0 ? "waits" : ["implement", "verify", "debug", "land"].includes(u.state) ? "work" : u.state === "committed" ? "committed" : "unstarted");
    const runs = (units: readonly UnitRow[]) => units.map(group).filter((g, i, all) => g !== all[i - 1]);
    // pass 2 of the fixture holds all three: the blocked u23, u24 waiting for it, two units in work, committed ones
    const pass2 = rows.filter((u) => u.pass === 2);
    expect(new Set(pass2.map(group))).toEqual(new Set(["blocked", "waits", "work", "unstarted", "committed"]));
    expect(runs(sorted(pass2))).toEqual(["blocked", "waits", "work", "unstarted", "committed"]);
    expect(sorted(pass2).slice(0, 2).map((u) => u.id)).toEqual(["u23", "u24"]);
    // the whole run: the same order across both passes, each group in units.md's order
    const all = sorted(rows);
    expect(runs(all)).toEqual(["blocked", "waits", "work", "unstarted", "committed"]);
    for (const g of ["work", "unstarted", "committed"]) {
      const ids = all.filter((u) => group(u) === g).map((u) => u.id);
      expect(ids, g).toEqual(rows.filter((u) => group(u) === g).map((u) => u.id));
    }
  });

  test("search: ids and shas OR-matched, the title as free text — what the placeholder names, and nothing it does not", () => {
    const q = (search: string) => runQuery({ rows, rowId: (u) => u.id, columns: [], filters: [], search: SEARCH, state: { sort: null, filters: {}, search } }).rows.map((u) => u.id);
    expect(q("c0ffee05")).toEqual(["u5"]);
    expect(q("c0ffee05 f1f1f103")).toEqual(["u5", "f3"]);
    expect(q("fixes")).toEqual(Array.from({ length: 10 }, (_, k) => `f${k + 1}`));
    // a finding's id is searched in «Находки», where its row names its units; here it would match a row with no hit
    const closed = run.units.find((u) => u.id === "u1")?.closes[0] as string;
    expect(q(closed)).toEqual([]);
  });

  test("craft-6, craft-10: the placeholder names the fields searched by the columns' own words and fits the search at 1280 and 1440", () => {
    expect(SEARCH.placeholder).toBe("Юнит, коммит, что делает");
    // each field by its column's header (ux 1: one concept, one word — «Что делает», never «название»)
    expect(SEARCH.placeholder.split(", ")).toEqual(["Юнит", "коммит", "что делает"]);
    expect(SEARCH.placeholder.split(", ").map((w) => COLUMNS.find((c) => c.label.toLowerCase() === w.toLowerCase())?.id)).toEqual(["id", "sha", "title"]);
    // p1-verdict-units-1280.png: 21 characters («Юнит, коммит, находка») took 140 px of a 148 px text room, 6.7 px each. With
    // «Вид» in the toolbar the search's text room is about 168 px at 1440 (a 271 px field less its 103 px of icon,
    // «/», clear and history) and about 209 px at 1280 (both filters folded into «…»): 25 characters at most
    expect(SEARCH.placeholder.length).toBeLessThanOrEqual(25);
  });

  // p2-fix-f13-implement#open-1 (table #12: the placeholder names the fields searched, whole). The toolbar's real
  // packing over the view's real items, laid out at estimates of their boxes at the body face (13 px): «Вид» at its
  // widest «Вид: Заблокированы» 179, «Проход: все» 122, «Свернуть все юниты» 28 at the toolbar's
  // end (craft-2), the columns menu 28. The search's chrome — its icon, the «/» cap, the clear and history buttons — is 91 px around a field whose
  // own padding is 12; the placeholder, 25 characters at the 6.7 px p1-verdict-units-1280.png measured, needs 168 px of text.
  describe("p2-fix-f13-implement#open-1: the search shows its placeholder whole, the toolbar's other items folding first", () => {
    const WIDTHS: Record<string, number> = { preset: 179, search: 192, "filter-pass": 122, facts: 28, columns: 28 };
    const CHROME = 91;
    const PADDING = 12;
    const TEXT = 168;
    const GAP = 8;
    const MORE = 28;
    for (const [label, width] of [
      ["1280", REGION],
      ["1440", 1440 - 316 - 40],
    ] as const)
      for (const [passes, n] of [
        ["one-pass", ONE],
        ["two-pass", N],
      ] as const)
        test(`${label} px, a ${passes} run: the room the packing leaves the search holds its chrome and the whole placeholder`, () => {
          const callbacks: (() => void)[] = [];
          vi.stubGlobal(
            "ResizeObserver",
            class {
              constructor(cb: () => void) {
                callbacks.push(cb);
              }
              observe() {}
              disconnect() {}
            },
          );
          const spy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
            const w =
              this.getAttribute("role") === "toolbar"
                ? width
                : this.hasAttribute("data-flex-field")
                  ? WIDTHS.search - CHROME
                  : this.hasAttribute("data-flex-sizer")
                    ? TEXT + PADDING
                    : (WIDTHS[this.dataset.toolbarItem ?? ""] ?? 0);
            return { width: w, height: 28, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 28, toJSON: () => ({}) } as DOMRect;
          });
          try {
            const target = loadedRun(fx, n);
            const { container } = renderRun(fx, target, runPath(target.key, { view: "units" }));
            act(() => callbacks.forEach((cb) => cb()));
            const shown = [...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem as string);
            expect(shown).toContain("search");
            const folded = container.querySelector("[data-slot=toolbar-overflow]") !== null;
            const others = shown.filter((id) => id !== "search");
            const count = shown.length + (folded ? 1 : 0);
            const room = width - others.reduce((s, id) => s + WIDTHS[id], 0) - (folded ? MORE : 0) - GAP * (count - 1);
            expect(room - CHROME - PADDING).toBeGreaterThanOrEqual(TEXT);
          } finally {
            spy.mockRestore();
            vi.unstubAllGlobals();
          }
        });
  });

  test("craft-2: with the findings' facts gone, every control stays in the toolbar at 1280 and at the 900 frame — nothing folds into «…»", async () => {
    // The boxes p3-final-units-plain.png measures: «Вид» 166, «Состояние: все» 124, the columns menu 28. «Проход: все»
    // is «Состояние: все»'s box less the two words' difference; the search counts at its floor — its 107 px of chrome
    // (icon, «/», clear, history), the field's 12 px of padding and the placeholder at the body face's 13 px; the
    // toolbar's end is «Свернуть все юниты» alone, as the product's stylesheet draws it. Every text by the platform
    // face's measure (layout-testing → textWidth), which errs wide.
    renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    await applyStylesheet();
    const end = document.querySelector("[data-toolbar-item=facts]") as HTMLElement;
    const items: PackItem[] = [
      { id: "preset", kind: "sticky", width: 166 },
      { id: "search", kind: "pinned", width: 107 + 12 + textWidth(SEARCH.placeholder) },
      { id: "filter-pass", kind: "ordinary", width: 124 - (textWidth("Состояние: все") - textWidth("Проход: все")) },
      { id: "facts", kind: "pinned", width: contentWidth(end.querySelector("[data-slot=collapse-all]") as HTMLElement) },
      { id: "columns", kind: "pinned", width: 28 },
    ];
    expect(items[3].width).toBe(28);
    for (const box of [REGION, 900 - 2 * 16]) expect(pack(items, box, { gap: GAP, overflow: OVERFLOW_WIDTH }), String(box)).toEqual([]);
  });

  test("improve-4 (1): «Вид» names the states of each slice that holds several, from its own definition — every string against a literal", () => {
    expect(PRESETS.map((p) => [p.label, presetDetail(p) ?? null])).toEqual([
      ["Все", null],
      ["В работе", "пишется, проверяется, отладка, вливается"],
      ["Не начаты", "черновик, готов к работе"],
      ["Заблокированы", null],
      ["Закоммичены", null],
    ]);
  });

  test("p1-review cand-1: «Вид» presets — Все · В работе · Не начаты · Заблокированы · Закоммичены — over the states, counted on the 42 units", () => {
    expect(PRESETS.map((p) => p.label)).toEqual(["Все", "В работе", "Не начаты", "Заблокированы", "Закоммичены"]);
    expect(Object.fromEntries(PRESETS.map((p) => [p.id, p.filters]))).toEqual({
      all: {},
      work: { state: ["implement", "verify", "debug", "land"] },
      unstarted: { state: ["drafted", "ready"] },
      blocked: { state: ["blocked"] },
      committed: { state: ["committed"] },
    });
    const q = runQuery({ rows, rowId: (u) => u.id, columns: [], filters: filtersFor(run), search: SEARCH, state: { sort: null, filters: {}, search: "" }, presets: PRESETS });
    // the fixture: 1 implement and 1 verify; 4 drafted and 5 ready; 1 blocked; 30 committed
    expect(Object.fromEntries(PRESETS.map((p) => [p.label, q.presetCounts[p.id]]))).toEqual({ Все: 42, "В работе": 2, "Не начаты": 9, Заблокированы: 1, Закоммичены: 30 });
    // every state but «не записано» falls in one named slice: the slices add up to the whole
    expect(PRESETS.slice(1).flatMap((p) => p.filters.state ?? []).sort()).toEqual(["blocked", "committed", "debug", "drafted", "implement", "land", "ready", "verify"]);
  });

  test("verdict cand-1: one set of findings per unit — the counts, the menu and «Закрывает N» read the findings that name the unit", () => {
    // u22's brief closes none, but the run's decision names it on a finding: its row counted it, its detail did not
    const u22 = run.units.find((u) => u.id === "u22") as (typeof run.units)[number];
    expect(u22.closes).toEqual([]);
    const naming = run.findings.filter((f) => f.units.includes("u22")).map((f) => f.id);
    expect(naming.length).toBeGreaterThan(0);
    expect(closingIds(run, u22)).toEqual(naming);
    const row22 = rows.find((u) => u.id === "u22") as UnitRow;
    expect(row22.majorUp + row22.minor).toBe(naming.length);
    // every unit: the brief's own ids first, then the decision's; an id the run does not hold stays, to read «не найдена»
    for (const u of run.units) {
      const ids = closingIds(run, u);
      expect(new Set(ids).size, u.id).toBe(ids.length);
      expect(ids.slice(0, u.closes.length), u.id).toEqual(u.closes);
      expect(ids.filter((id) => run.findings.some((f) => f.id === id)).sort(), u.id).toEqual(run.findings.filter((f) => f.units.includes(u.id)).map((f) => f.id).sort());
    }
    expect(closingIds({ findings: [] }, { id: "u1", closes: ["p1-review-critic-code#code-999"] })).toEqual(["p1-review-critic-code#code-999"]);
  });

  test("the state cell: «state · age · cause», the cause last; no age without the model's `since`", () => {
    const at = (id: string) => rows.find((u) => u.id === id) as UnitRow;
    expect(stateDetail(at("u23"), NOW)).toEqual(["waits for the user — the empty state's wording (j140)"]);
    expect(stateDetail(at("u24"), NOW)).toEqual(["ждёт u23"]);
    expect(stateDetail({ ...at("u30"), since: new Date(NOW - 12 * 60_000).toISOString() }, NOW)).toEqual(["12 мин"]);
    expect(stateDetail({ ...at("u1"), since: new Date(NOW - 12 * 60_000).toISOString() }, NOW)).toEqual([]);
    expect(stateDetail({ ...at("u27"), state: "unknown", stateText: "paused by hand" }, NOW)).toEqual(["paused by hand"]);
  });

  test("the empty states and a missing unit: words built by code, against literals", () => {
    expect(emptyFor({ closed: true, mode: "worktree" })).toEqual({ form: "never" });
    expect(emptyFor({ closed: false, mode: "init" })).toEqual({ form: "never" });
    expect(emptyFor({ closed: false, mode: "worktree" })).toEqual({ form: "not-yet", step: "decompose" });
    expect(emptyStateText({ form: "not-yet", step: "decompose", noun: ["юнит", "юнита", "юнитов"] }).title).toBe("Юнитов ещё нет — они появятся на этапе «декомпозиция»");
    expect(emptyStateText({ form: "never", noun: ["юнит", "юнита", "юнитов"] }).title).toBe("В папке прогона нет юнитов");
    // improve-13: the shared not-found line, with the run's units as a range per prefix (the 42-unit run)
    expect(missingText({ kind: "unit", ids: run.units.map((u) => u.id) }, "u99")).toBe("Юнит u99 не найден: в этом прогоне юниты u1–u32, f1–f10.");
    expect(missingText({ kind: "unit", ids: run.units.map((u) => u.id) }, "u99").split(" ")).toHaveLength(10);
  });
});

describe("the task walk over u1's handler (surfaces/units.md → WALK)", () => {
  test("1–3: «Загрузка…» in the table's frame first; then all 42 rows unpaged, the columns, the counts strip, the toolbar", async () => {
    const { container } = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    const status = screen.getAllByRole("status").find((s) => s.textContent === "Загрузка…") as HTMLElement;
    expect(status).toHaveClass("size-full", "rounded-md", "border");
    expect(container.querySelector(".animate-pulse, [data-slot=skeleton]")).toBeNull();
    await loaded();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent).filter(Boolean)).toEqual(["Состояние", "Юнит", "Что делает", "Коммит", "Закрывает", "Проход"]);
    // design-16: what waits leads — the blocked unit, then the one waiting for it; the committed close the list
    expect(ids().slice(0, 2)).toEqual(["u23", "u24"]);
    expect(rows.find((u) => u.id === ids().at(-1))?.state).toBe("committed");
    expect(screen.queryByRole("navigation", { name: "Страницы" })).toBeNull();
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    expect(bar).toHaveClass("h-8");
    // nothing filtered: the total is the tab's count, not said again (ux 2)
    expect(bar.querySelector("[data-slot=shown]")).toBeNull();
    const strip = bar.querySelector("[data-slot=counts-strip]") as HTMLElement;
    expect([...strip.querySelectorAll("[data-slot=state-count]")].map((s) => s.textContent)).toEqual(["заблокирован1", "проверяется1", "пишется1", "готовы к работе5", "черновики4", "закоммичены30"]);
    expect(strip.querySelector("[data-slot=state-count] [data-tone]")).toHaveAttribute("data-tone", "warning");
    for (const n of strip.querySelectorAll("[data-slot=state-count] > span:last-child")) expect(n).toHaveClass("min-w-count", "tabular-nums");
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["preset", "search", "filter-pass", "facts", "columns"]);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveAttribute("placeholder", "Юнит, коммит, что делает");

    // a row: id · pass · state · title · commit · counts
    expect(cell("u23", "state")).toHaveTextContent("заблокирован · waits for the user — the empty state's wording (j140)");
    expect(cell("u23", "state").querySelector("[data-tone]")).toHaveAttribute("data-tone", "warning");
    expect(cell("u31", "state").querySelector("[data-tone]")).toHaveAttribute("data-tone", "neutral");
    expect(cell("u24", "state")).toHaveTextContent("готов к работе · ждёт u23");
    expect(cell("u1", "sha")).toHaveTextContent("c0ffee01");
    expect(cell("u27", "sha")).toHaveTextContent("—");
    expect(cell("u17", "pass")).toHaveTextContent("2");
  });

  test("craft-2 (ux 0 rung 2, ux 2): no toolbar fact counts findings on «Юниты» — the toolbar's end holds «Свернуть все юниты» alone; «Находки»' own «Вид» counts the candidates", async () => {
    const { container } = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    expect(container.querySelector("[data-slot=toolbar-facts], [data-slot=toolbar-fact]")).toBeNull();
    const end = container.querySelector("[data-toolbar-item=facts]") as HTMLElement;
    expect(within(end).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Свернуть все юниты"]);
    expect(end).not.toHaveTextContent(/кандидат|без решения|наход/);
  });

  test("cand-2, cand-3: a unit's findings counts are plain numbers under their headers — no column of underlined links; a click on one is the row's own and opens its «Закрывает»", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderRun(fx, run, runPath(KEY, { view: "units" }));
    const unit = rows.find((u) => u.majorUp > 0 && u.minor > 0) as UnitRow;
    expect(run.findings.filter((f) => f.units.includes(unit.id) && (f.severity === "critical" || f.severity === "major"))).toHaveLength(unit.majorUp);
    expect(cell(unit.id, "major")).toHaveTextContent(new RegExp(`^${unit.majorUp} major\\+$`));
    expect(cell(unit.id, "major").querySelector("[title]")).toHaveAttribute("title", expect.stringMatching(new RegExp(`^${unit.majorUp} наход(ка|ки|ок) critical и major$`)));
    // no count in the table is a link: nothing in the columns is underlined, nothing there needs a name of its own
    const body = document.querySelector("tbody") as HTMLElement;
    expect(within(body).queryAllByRole("link")).toEqual([]);
    expect(body.querySelector("[data-slot=count-link]")).toBeNull();
    await user.click(cell(unit.id, "major"));
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("units");
    expect(detail(unit.id)).toBeTruthy();
    expect(within(detail(unit.id)).getByRole("heading", { name: /^Закрывает/ })).toBeInTheDocument();
    // «Находки» filtered by the unit stays one step away: the row menu's «Открыть находки юнита»
    fireEvent.contextMenu(row(unit.id));
    const menu = await screen.findByRole("menu");
    await user.click(within(menu).getByRole("menuitem", { name: "Открыть находки юнита" }));
    expect(view.probe.location?.search).toBe("?view=findings");
    expect(readPref<RunPrefs | null>(viewKey("findings", KEY), null)?.filters).toEqual({ unit: [unit.id] });
  });

  test("craft-4, map craft-10 (ux 2, table #10): an opened unit heads with its whole title only while its row's cell cuts it — measured, never estimated", async () => {
    const user = userEvent.setup({ delay: null });
    // jsdom lays nothing out: every cell holds its title whole
    const first = renderRun(fx, run, runPath(KEY, { view: "units" }));
    await user.click(cell("u1", "title"));
    expect(detail("u1")).toBeTruthy();
    expect(detail("u1").querySelector("[data-slot=unit-title]")).toBeNull();
    expect(within(detail("u1")).getByRole("group", { name: "Юнит u1: факты" })).toBeInTheDocument();
    // with no title head the sections head at h3, so the page's outline skips no level
    for (const h of within(detail("u1")).queryAllByRole("heading")) expect(h.tagName).toBe("H3");
    // code-2 cand-10: no negative margin pulls the facts up under the head
    expect(detail("u1").innerHTML).not.toMatch(/[\s"]-m[tbxy]?-/);
    first.unmount();
    // every cell cuts its title (its content runs past its box): the head brings the whole title back
    const cut = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(4000);
    try {
      renderRun(fx, run, runPath(KEY, { view: "units", unit: "u1" }));
      const head = detail("u1").querySelector("[data-slot=unit-title]") as HTMLElement;
      expect(head.tagName).toBe("H3");
      expect(head.textContent).toBe(run.units.find((u) => u.id === "u1")?.title);
    } finally {
      cut.mockRestore();
    }
  });

  test("3: search narrows the rows; filtered to none names the search and offers «Сбросить фильтры»", async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    await user.click(search);
    await user.paste("c0ffee05");
    await waitFor(() => expect(ids()).toEqual(["u5"]));
    expect(container.querySelector("[data-slot=status-bar]")).toHaveTextContent("1 из 42 юнитов");
    await user.clear(search);
    await user.paste("ни-одного-юнита");
    expect(await screen.findByText("Нет юнитов, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Поиск: «ни-одного-юнита»")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();
  });

  test("improve-4 (2), craft-6: «Вид: Заблокированы» and a search that matches nothing — the search named as the cause, with the unit it hid and what fills the view; «Сбросить поиск» brings it back", async () => {
    const user = userEvent.setup();
    renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    screen.getByRole("combobox", { name: "Вид" }).focus();
    await user.keyboard("{Enter}");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(ids()).toEqual(["u23"]));
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("ни-одного-юнита");
    expect(await screen.findByText("Поиск «ни-одного-юнита» скрыл 1 юнит вида «Заблокированы»")).toBeInTheDocument();
    expect(screen.getByText("В вид входит: заблокирован")).toBeInTheDocument();
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    await waitFor(() => expect(ids()).toEqual(["u23"]));
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Заблокированы/);
  });

  test("improve-4 (3), design-11: «Свернуть все юниты» — the kit's part, blocked with the same reason while no row is open; it closes every open unit", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    const item = view.container.querySelector("[data-toolbar-item=facts]") as HTMLElement;
    const button = within(item).getByRole("button", { name: "Свернуть все юниты" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    // ui-sdk opens a tooltip on keyboard focus only: a key pressed first makes the focus a keyboard one
    await user.tab();
    act(() => button.focus());
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Нет открытых строк — откройте строку$/);
    act(() => button.blur());
    await user.click(cell("u23", "title"));
    await user.click(cell("u24", "title"));
    expect(button).not.toHaveAttribute("aria-disabled");
    await user.click(button);
    expect(document.querySelectorAll("tr[data-detail-for]")).toHaveLength(0);
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("unit")).toBeNull());
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  test("p1-review cand-1: «Вид» stands first in the toolbar; choosing «Заблокированы» sets the state filter and leaves the blocked unit", async () => {
    const user = userEvent.setup();
    renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    const preset = screen.getByRole("combobox", { name: "Вид" });
    expect(preset).toHaveTextContent(/^Вид:Все$/);
    preset.focus();
    await user.keyboard("{Enter}");
    // each preset with its count over the units, in the open list only; a slice of several states names them (improve-4)
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Все42", "В работе— пишется, проверяется, отладка, вливается2", "Не начаты— черновик, готов к работе9", "Заблокированы1", "Закоммичены30"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Заблокированы$/));
    expect(ids()).toEqual(["u23"]);
    expect(readPref<RunPrefs | null>(viewKey("units", KEY), null)?.filters).toEqual({ state: ["blocked"] });
  });

  test("craft-3, p2 craft-2: the counts strip is the table kit's `StripCount` — each entry keeps its word on screen, its full statement in its title", async () => {
    const { container } = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    const entries = [...container.querySelectorAll<HTMLElement>("[data-slot=counts-strip] [data-slot=state-count]")];
    expect(entries.map((e) => e.getAttribute("title"))).toEqual(["заблокирован 1", "проверяется 1", "пишется 1", "готовы к работе 5", "черновики 4", "закоммичены 30"]);
    for (const e of entries) {
      expect(e.querySelector("[data-slot=strip-label]")?.className).toBe("");
      expect(e.querySelector("[data-slot=strip-count]")).toHaveClass("min-w-count", "tabular-nums");
      expect(e).toHaveClass("shrink-0");
    }
  });

  test("4: rows expand in place, several at once; the URL names the last one, replaced", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    await user.click(cell("u23", "title"));
    await user.click(cell("u24", "title"));
    expect(detail("u23")).toBeTruthy();
    expect(detail("u24")).toBeTruthy();
    expect(row("u24")).toHaveAttribute("aria-expanded", "true");
    expect(new URLSearchParams(view.probe.location?.search).get("unit")).toBe("u24");
    // u24 waits for u23: its id links to u23's address, with u23's state
    const waits = within(detail("u24")).getByRole("link", { name: "u23" });
    expect(waits).toHaveAttribute("href", runPath(KEY, { view: "units", unit: "u23" }));
    expect(waits.closest("li")).toHaveTextContent("u23заблокирован");
    // a finding it closes links to its own address in «Находки»
    const u23 = run.units.find((u) => u.id === "u23");
    const first = run.findings.find((f) => f.id === u23?.closes[0]);
    if (first) expect(within(detail("u23")).getAllByRole("link", { name: first.local })[0]).toHaveAttribute("href", runPath(KEY, { view: "findings", finding: first.id }));
  });

  test("4: the row menu of ACTIONS — an item whose object the row lacks is not listed, none disabled; a selection copies its ids joined by newlines", async () => {
    const user = userEvent.setup({ delay: null });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
    await loaded();
    const u1 = rows.find((u) => u.id === "u1") as UnitRow;
    expect([u1.sha !== null, u1.brief !== null, u1.tree]).toEqual([true, true, null]);
    fireEvent.contextMenu(row("u1"));
    let menu = await screen.findByRole("menu");
    expect(within(menu).getByText("u1 — part 1")).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["ОткрытьEnter", "Открыть находки юнита", "Скопировать id", "Скопировать коммит", "Скопировать путь брифа", "Действие по клику"]);
    expect(menu.querySelector("[data-disabled]")).toBeNull();
    await user.keyboard("{Escape}");

    // a unit with no commit and no findings: neither «Скопировать коммит» nor «Открыть находки юнита»
    const bare = rows.find((u) => !u.sha && !run.findings.some((f) => f.units.includes(u.id))) as UnitRow;
    expect(bare).toBeTruthy();
    fireEvent.contextMenu(row(bare.id));
    menu = await screen.findByRole("menu");
    const items = within(menu).getAllByRole("menuitem").map((i) => i.textContent);
    expect(items).not.toContain("Скопировать коммит");
    expect(items).not.toContain("Открыть находки юнита");
    expect(menu.querySelector("[data-disabled]")).toBeNull();
    await user.keyboard("{Escape}");

    await user.click(within(row("u17")).getByRole("checkbox"));
    await user.click(within(row("u18")).getByRole("checkbox"));
    fireEvent.contextMenu(row("u18"));
    menu = await screen.findByRole("menu");
    expect(within(menu).getByText("2 юнита")).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Скопировать id", "Скопировать коммит", "Скопировать путь брифа", "Действие по клику"]);
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать id" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("u17\nu18"));
  });

  test("p4-review-critic-craft-3#craft-24 (ux 1): the menu copies the path of the unit's working copy and says so — «Скопировано: путь рабочей копии»", async () => {
    const user = userEvent.setup({ delay: null });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderRun(fx, { ...run, units: run.units.map((u) => (u.id === "u23" ? { ...u, tree: "C:/dev/wt/u23" } : u)) }, runPath(KEY, { view: "units" }));
    await loaded();
    fireEvent.contextMenu(row("u23"));
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Скопировать путь рабочей копии" }));
    expect(writeText).toHaveBeenCalledWith("C:/dev/wt/u23");
    expect(await screen.findByText("Скопировано: путь рабочей копии")).toBeInTheDocument();
  });

  test("5: a link to a unit opens and marks it; an id the run does not hold is named", async () => {
    renderUnits(fx, KEY, runPath(KEY, { view: "units", unit: "f3" }));
    await loaded();
    expect(row("f3")).toHaveAttribute("data-target");
    expect(row("f3")).toHaveAttribute("aria-expanded", "true");
    expect(detail("f3")).toBeTruthy();
  });

  test("5, improve-13: «Юнит u99 не найден» reads the shared not-found line under the toolbar, in its reserved line; «Закрыть» drops `unit=`", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderUnits(fx, KEY, runPath(KEY, { view: "units", unit: "u99" }));
    await loaded();
    const line = document.querySelector("[data-slot=unit-missing]") as HTMLElement;
    expect(line).toHaveTextContent(/^Юнит u99 не найден: в этом прогоне юниты u1–u32, f1–f10\.\s*Закрыть$/);
    // the table kit's notice slot (design-17), there from the first paint at its reserved 28 px (Strict 1)
    const notice = line.closest("[data-slot=table-notice]") as HTMLElement;
    expect(notice.previousElementSibling).toHaveAttribute("data-slot", "adaptive-toolbar");
    await applyStylesheet();
    expect(usedBlockSize(notice)).toBe(28);
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("unit")).toBeNull());
    expect(document.querySelector("[data-slot=unit-missing]")).toBeNull();
    expect(document.activeElement).toBe(bodyRows()[0]);
    view.unmount();
  });
});

describe("the empty states and the production shape (done-criteria 4, 6)", () => {
  test("a closed init run never had units", async () => {
    renderUnits(fx, keyOf(INIT), runPath(keyOf(INIT), { view: "units" }));
    expect(await screen.findByText("В папке прогона нет юнитов")).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(0);
  });

  test("an open run before decompose: the stage that brings units", () => {
    const one = loadedRun(fx, ONE);
    expect(one.closed).toBe(false);
    renderRun(fx, { ...one, units: [] }, runPath(one.key, { view: "units" }));
    expect(screen.getByText("Юнитов ещё нет — они появятся на этапе «декомпозиция»")).toBeInTheDocument();
  });

  test("14 units — the median run — in one pass: no «Проход» filter, every row, the strip", () => {
    const fourteen = { ...run, units: run.units.filter((u) => u.pass === 1).slice(0, 14) };
    const { container } = renderRun(fx, fourteen, runPath(KEY, { view: "units" }));
    expect(bodyRows()).toHaveLength(14);
    // craft-6: no «Проход» column holding «1» on every row
    expect(screen.queryByRole("columnheader", { name: /Проход/ })).toBeNull();
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["preset", "search", "facts", "columns"]);
    expect(container.querySelector("[data-slot=status-bar] [data-slot=shown]")).toBeNull();
  });

  test("units.md that cannot be read fails in the table's place: «Список юнитов не прочитан: …»", () => {
    renderRun(fx, { ...run, errors: [...run.errors, { file: "units.md", cause: "нет доступа" }] }, runPath(KEY, { view: "units" }));
    expect(screen.getByText("Список юнитов не прочитан: нет доступа")).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(0);
  });

  test("craft-11: «N юнитов» leads the status bar and the strip follows it; a state a live change brings appends at the end, one it empties keeps its slot", () => {
    const view = renderRun(fx, run, runPath(KEY, { view: "units" }));
    const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
    const strip = () => [...bar().querySelectorAll("[data-slot=state-count]")].map((s) => s.textContent);
    // the order is the view's, passed to the status bar as its prop (craft-3): the strip, then what the filters keep, the
    // selection and the age packed at the right end, so the strip's width moves none of them (p4 craft-17)
    expect(BAR_ORDER).toEqual({ start: ["paging"], end: ["shown", "selected", "age"] });
    // nothing filtered: the total is the tab's count, so the strip leads (ux 2)
    expect([...bar().children].map((c) => (c as HTMLElement).dataset.slot)).toEqual(["counts-strip", "selected"]);
    expect(bar().querySelector("[data-slot=selected]")).toHaveClass("ml-auto");
    expect(strip()).toEqual(["заблокирован1", "проверяется1", "пишется1", "готовы к работе5", "черновики4", "закоммичены30"]);

    // a live read: the blocked unit is committed, a ready one goes to «отладка» — a state the strip has not shown
    const next = { ...run, version: 2, units: run.units.map((u) => (u.id === "u23" ? { ...u, state: "committed" as const } : u.id === "u24" ? { ...u, state: "debug" as const } : u)) };
    view.rerun(next);
    expect(strip()).toEqual(["заблокированы0", "проверяется1", "пишется1", "готовы к работе4", "черновики4", "закоммичен31", "отладка1"]);
    // an emptied state keeps its slot with a muted 0 and a neutral dot
    const blocked = bar().querySelector("[data-slot=state-count]") as HTMLElement;
    expect(blocked.querySelector("[data-tone]")).toHaveAttribute("data-tone", "neutral");
    for (const n of bar().querySelectorAll("[data-slot=state-count] > span:last-child")) expect(n).toHaveClass("min-w-count", "tabular-nums");
  });

  test("craft-3 (ux 2): a run whose units all hold one state shows no strip entry — the tab's count and every row's state say it; a second state brings the strip", () => {
    const committed = Array.from({ length: 39 }, () => ({ state: "committed" as const }));
    expect(unitStrip(["committed"], committed)).toEqual({ entries: [], groups: [] });
    expect(unitStrip(["blocked", "committed"], [{ state: "blocked" }, ...committed]).entries.map((e) => `${e.label} ${e.count}`)).toEqual(["заблокирован 1", "закоммичены 39"]);
  });

  test("craft-8 (Conventions 1, Copy 2): the units' plural state words stand beside UNIT_STATE in shared/states.ts, and the view reads them there", () => {
    expect(UNIT_STATE_PLURAL).toEqual({
      drafted: "черновики",
      ready: "готовы к работе",
      implement: "пишутся",
      verify: "проверяются",
      debug: "отладка",
      land: "вливаются",
      committed: "закоммичены",
      blocked: "заблокированы",
      unknown: "не записано",
    });
    const words = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "words.ts"), "utf8").replace(/\r\n/g, "\n");
    expect(words).not.toMatch(/закоммичены|заблокированы|пишутся|проверяются|вливаются|черновики/);
  });

  test("craft-11: the strip's entries, pure — the first read's states by rank, then each new one appended", () => {
    const seen = statesOf(run.units);
    expect(seen).toEqual(["blocked", "verify", "implement", "ready", "drafted", "committed"]);
    expect(stripStates(seen, run.units)).toBe(seen);
    expect(stripStates(seen, [{ state: "land" }, { state: "debug" }])).toEqual([...seen, "land", "debug"]);
    expect(stripStates(["committed"], [{ state: "blocked" }])).toEqual(["committed", "blocked"]);
  });

  test("craft-6 (Copy 3): each strip entry's word agrees with its count — 1, 2, 5 and 21 of one state, its group and their titles alike", () => {
    const of = (n: number, ...states: UnitState[]) => states.flatMap((state) => Array.from({ length: n }, () => ({ state })));
    const ALL: UnitState[] = ["blocked", "land", "verify", "debug", "implement", "ready", "drafted", "committed", "unknown"];
    const words = (n: number) => unitStrip(ALL, of(n, ...ALL)).entries.map((e) => `${e.label} ${e.count}`);
    expect(words(1)).toEqual(["заблокирован 1", "вливается 1", "проверяется 1", "отладка 1", "пишется 1", "готов к работе 1", "черновик 1", "закоммичен 1", "не записано 1"]);
    expect(words(2)).toEqual(["заблокированы 2", "вливаются 2", "проверяются 2", "отладка 2", "пишутся 2", "готовы к работе 2", "черновики 2", "закоммичены 2", "не записано 2"]);
    expect(words(5)).toEqual(["заблокированы 5", "вливаются 5", "проверяются 5", "отладка 5", "пишутся 5", "готовы к работе 5", "черновики 5", "закоммичены 5", "не записано 5"]);
    expect(words(21)).toEqual(["заблокирован 21", "вливается 21", "проверяется 21", "отладка 21", "пишется 21", "готов к работе 21", "черновик 21", "закоммичен 21", "не записано 21"]);
    // the real run of p1-final-units.png: 39 committed read «закоммичены 39», never «закоммичен 39»
    expect(stateWord("committed", 39)).toBe("закоммичены");
    expect("готовы к работе 2".split(" ")).toHaveLength(4);
    // a group agrees with its own count, its title with each state's
    const groups = (n: number) => unitStrip(["blocked", "ready", "committed"], of(n, "blocked", "ready", "committed")).groups?.map((g) => [`${g.label} ${g.count}`, g.title]);
    expect(groups(1)).toEqual([
      ["заблокирован 1", "заблокирован 1"],
      ["не начат 1", "готов к работе 1"],
      ["закоммичен 1", "закоммичен 1"],
    ]);
    expect(groups(2)).toEqual([
      ["заблокированы 2", "заблокированы 2"],
      ["не начаты 2", "готовы к работе 2"],
      ["закоммичены 2", "закоммичены 2"],
    ]);
    expect(groups(5)?.map(([w]) => w)).toEqual(["заблокированы 5", "не начаты 5", "закоммичены 5"]);
    expect(groups(21)?.map(([w]) => w)).toEqual(["заблокирован 21", "не начат 21", "закоммичен 21"]);
  });

  describe("p2-verdict craft-1, craft-2: the counts strip goes compact by its own room — every count whole, every entry worded", () => {
    // The units bar as p2-verdict-units.png (1440: x 336–1405, 1069 px) and p2-verdict-units-1280.png (1280: x 336–1245,
    // 909 px) measure it, and its neighbours there: «42 юнита», the selection's reserve, «обновлено меньше минуты назад».
    const SHOWN = 51;
    const SELECTED = 115;
    const AGE = 187;
    /** A strip word at 12 px: the six state words as p2-verdict-units.png measures them; any other by that frame's
     * letters — 6.8 px a letter, 3.5 a space. */
    const FRAME_WORDS: Record<string, number> = { заблокирован: 79, проверяется: 71, пишется: 48, "готов к работе": 82, черновик: 55, закоммичен: 68 };
    const word = (w: string) => FRAME_WORDS[w] ?? Math.ceil([...w].reduce((s, ch) => s + (ch === " " ? 3.5 : 6.8), 0));
    /** An entry: the 7 px dot, 6, its word, 6, the three-digit count box (21 px). */
    const entry = (w: string) => 7 + 6 + word(w) + 6 + 21;
    const rect = (w: number) => ({ width: w, height: 32, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 32, toJSON: () => ({}) }) as DOMRect;

    function bar(width: number) {
      const callbacks: (() => void)[] = [];
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(cb: () => void) {
            callbacks.push(cb);
          }
          observe() {}
          disconnect() {}
        },
      );
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const d = this.dataset;
        if (d.slot === "status-bar") return rect(width);
        if (d.slot === "shown") return rect(SHOWN);
        if (d.slot === "selected") return rect(SELECTED);
        if (d.slot === "age") return rect(AGE);
        if (d.stripSizer === "more") return rect(word(d.label ?? ""));
        if (d.stripSizer) return rect(entry(d.label ?? ""));
        return rect(0);
      });
      const view = render(
        <StatusBar noun={NOUNS.unit} shown={42} total={42} strip={unitStrip(statesOf(run.units), run.units)} selected={{ count: 0, noun: { forms: NOUNS.unit, gender: "m" } }} updatedAt={new Date(NOW - 20_000).toISOString()} now={NOW} order={BAR_ORDER} />,
      );
      act(() => callbacks.forEach((cb) => cb()));
      const strip = view.container.querySelector("[data-slot=counts-strip]") as HTMLElement;
      const shown = [...strip.querySelectorAll<HTMLElement>(":scope > [data-slot=state-count]")];
      const more = strip.querySelector<HTMLElement>(":scope > [data-slot=strip-more]");
      const room = width - SHOWN - SELECTED - AGE - 3 * 16;
      const used = shown.reduce((s, e) => s + entry(e.querySelector("[data-slot=strip-label]")?.textContent ?? ""), 0) + (more ? word("ещё 888 юнитов") : 0) + 12 * (shown.length + (more ? 1 : 0) - 1);
      return { strip, texts: shown.map((e) => e.textContent), titles: shown.map((e) => e.title), more, room, used };
    }
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    test("1069 px (1440): the six states do not fit beside the reserve and the age, so the strip reads the «Вид» groups — every count whole, every entry with its word", () => {
      const at = bar(1069);
      // the full form the frame clipped: six entries, 703 px against 668 of room
      expect(["заблокирован", "проверяется", "пишется", "готовы к работе", "черновики", "закоммичены"].reduce((s, w) => s + entry(w), 0) + 5 * 12).toBeGreaterThan(at.room);
      expect(at.texts).toEqual(["заблокирован1", "в работе2", "не начаты9", "закоммичены30"]);
      expect(at.more).toBeNull();
      expect(at.used).toBeLessThanOrEqual(at.room);
      // a group's title names the states it holds
      expect(at.titles).toEqual(["заблокирован 1", "проверяется 1, пишется 1", "готовы к работе 5, черновики 4", "закоммичены 30"]);
    });

    test("909 px (1280): the same groups, each with its word — never a bare dot and number", () => {
      const at = bar(909);
      expect(at.texts).toEqual(["заблокирован1", "в работе2", "не начаты9", "закоммичены30"]);
      for (const t of at.texts) expect(t).toMatch(/^\D+\d+$/);
      expect(at.used).toBeLessThanOrEqual(at.room);
    });

    test("860 px (the 900 px band): the groups that fit, then «ещё N юнитов» for the rest — worded, its states in its title", () => {
      const at = bar(860);
      expect(at.texts).toEqual(["заблокирован1", "в работе2", "не начаты9"]);
      expect(at.more).toHaveTextContent(/^ещё 30 юнитов$/);
      expect(at.more).toHaveAttribute("title", "закоммичены 30");
      expect(at.used).toBeLessThanOrEqual(at.room);
      // Strict 1: the fold is fitted at its widest three-digit form, so a count that grows never pushes past the room;
      // the sizers are out of the flow, unseen and unread
      const sizers = at.strip.querySelector("[data-slot=strip-sizers]") as HTMLElement;
      expect(sizers).toHaveAttribute("aria-hidden", "true");
      expect(sizers).toHaveClass("invisible", "absolute");
      expect(sizers.textContent).toBe("");
      expect(sizers.querySelector("[data-strip-sizer=more]")).toHaveAttribute("data-label", "ещё 888 юнитов");
    });

    test("1600 px: the room holds every state — the full form, each state's word and count", () => {
      const at = bar(1600);
      expect(at.texts).toEqual(["заблокирован1", "проверяется1", "пишется1", "готовы к работе5", "черновики4", "закоммичены30"]);
    });

    // the table's box at each frame (BOX above): the page less its scrollbar gutter and the sheet's gutters
    for (const [frame, width] of [
      ["1440", 1440 - 320 - 15 - 2 * 24],
      ["900", 900 - 15 - 2 * 16],
    ] as const)
      test(`p4-review-critic-craft-3#craft-17 (Strict 1): at ${frame} a search and a filter leave the counts strip as it stood — «N из 42 юнитов» stands in the selection's place`, async () => {
        const callbacks: (() => void)[] = [];
        vi.stubGlobal(
          "ResizeObserver",
          class {
            constructor(cb: () => void) {
              callbacks.push(cb);
            }
            observe() {}
            disconnect() {}
          },
        );
        const slotWidth = (el: HTMLElement): number => {
          const d = el.dataset;
          if (d.slot === "status-bar") return width;
          // the selection's reserve, wider where what stands in it is
          if (d.slot === "selected") return Math.max(SELECTED, word(el.textContent ?? ""));
          if (d.slot === "age") return AGE;
          if (d.stripSizer === "more") return word(d.label ?? "");
          // an entry's room is its widest form's
          if (d.stripSizer) return Math.max(...[...el.querySelectorAll<HTMLElement>(".inline-grid > [data-text]")].map((s) => entry(s.dataset.text ?? "")));
          return 0;
        };
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
          return rect(slotWidth(this));
        });
        const user = userEvent.setup({ delay: null });
        renderUnits(fx, KEY, runPath(KEY, { view: "units" }));
        await loaded();
        const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
        const strip = () => {
          act(() => callbacks.forEach((cb) => cb()));
          const slots = [...bar().children] as HTMLElement[];
          const at = slots.findIndex((s) => s.dataset.slot === "counts-strip");
          return {
            x: slots.slice(0, at).reduce((x, s) => x + slotWidth(s) + 16, 0),
            // each entry by the forms its box is sized by: its word alone changes with its count
            boxes: [...slots[at].querySelectorAll<HTMLElement>(":scope > [data-slot=state-count]")].map((e) => [...e.querySelectorAll<HTMLElement>("[data-slot=strip-form]")].map((s) => s.dataset.text).join("|")),
            folded: slots[at].querySelector(":scope > [data-slot=strip-more]") !== null,
            slots: slots.map((s) => s.dataset.slot),
          };
        };
        const place = () => bar().querySelector("[data-slot=selected]") as HTMLElement;
        const rest = strip();
        // the four groups of the run's six states, whole — nothing behind «ещё N юнитов»
        expect(rest).toMatchObject({ x: 0, folded: false, slots: ["counts-strip", "selected", "age"] });
        expect(rest.boxes).toHaveLength(4);
        expect(place()).toHaveClass("ml-auto");
        expect(place()).toHaveTextContent(/^$/);
        const stands = (shown: string) => {
          // the same groups in the same boxes, none folded, and the same slots beside them
          expect(strip()).toEqual(rest);
          expect(within(place()).getByText(shown)).toHaveAttribute("data-slot", "shown");
        };
        await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
        await user.paste("c0ffee05");
        await waitFor(() => expect(ids()).toEqual(["u5"]));
        stands("1 из 42 юнитов");
        await user.clear(screen.getByRole("combobox", { name: /^Поиск/ }));
        await loaded();
        act(() => screen.getByRole("combobox", { name: "Вид" }).focus());
        await user.keyboard("{Enter}");
        await screen.findAllByRole("option");
        await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
        await waitFor(() => expect(ids()).toEqual(["u23"]));
        stands("1 из 42 юнитов");
      });
  });

  test("the held strip's line is reserved before anything waits in it (Strict 1)", () => {
    renderRun(fx, run, runPath(KEY, { view: "units" }));
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toBeInTheDocument();
    expect(strip).toBeEmptyDOMElement();
  });
});
