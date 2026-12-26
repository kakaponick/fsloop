// @vitest-environment jsdom
// Done-criteria 0, 2 and 5: the task walk of surfaces/findings.md → WALK 1–8 on the 723-finding fixture run, the
// view's configuration at the production shape, and the strict rules (no layout shift, no skeletons).
import "../../ui/test-setup.ts";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import type { Finding } from "../../../shared/model.ts";
import { FINDING_STATUS, SEVERITY, VERDICT, type Verdict } from "../../../shared/states.ts";
import { readRun } from "../../../server/run.ts";
import { emptyStateText, glossaryLines, missingText, UiProvider, writePref } from "@/ui";
import { runKey as viewKey, tableKey } from "@/table/view-state.ts";
import { ANY_LABEL, assertLayout, CUSTOM_LABEL, fitsRegion, FRAME, headerWidth, isSelectFilter, mergeWidths, pack, placeColumns, PRESET_LABEL, presetDetail, runQuery, SELECT_WIDTH, toggleColumn, type FilterDef, type PackItem } from "@/table";
import { FLEX_FLOOR, GAP, OVERFLOW_WIDTH } from "@/table/toolbar.tsx";
import { CAUSE, CONFIDENCE, countFindings, enumFact, FACT, FindingArticle, openFindings, reportWord, SECTION, stateText, textSections } from "@/finding";
import { ShortIds, shortIds } from "@/finding/cells.tsx";
import { DISPUTING, FACETS, FINDINGS_TABLE, OBJECTED } from "@/finding/facets.ts";
import { applyStylesheet, SCROLLBAR, textWidth as measure, usedBlockSize } from "../../app/layout-testing.ts";
import { renderShell } from "../../app/testing.tsx";
import { runPath } from "../../app/routes.ts";
import { COLUMNS } from "./columns.tsx";
import { emptyFor, nextCriticStep, openingFilters } from "./index.tsx";
import * as marks from "./marks.ts";
import { DEFAULT_SORT, filtersFor, PRESETS, reportOptions, SEARCH, searchFor, severityRank } from "./query.ts";
import type { LoadedRun } from "../index.ts";
import { findingsApp, keyOf, NOW, renderFindings, renderFindingsRun } from "./testing.tsx";

const N = 40; // the production maximum: 723 findings
const INIT = 60; // an init run, closed with no findings
const KEY = keyOf(N);
const app = findingsApp([N, INIT]);
afterAll(() => app.close());
const run = { ...readRun(app.fx.dirOf(N)), key: KEY };

const bodyRows = () => [...document.querySelectorAll<HTMLTableRowElement>("tr[data-row-id]")];
const row = (id: string) => bodyRows().find((r) => r.dataset.rowId === id) as HTMLTableRowElement;
const detail = (id: string) => [...document.querySelectorAll<HTMLElement>("tr[data-detail-for]")].find((r) => r.dataset.detailFor === id) as HTMLElement;
const loaded = () => waitFor(() => expect(bodyRows()).toHaveLength(50), { timeout: 4000 });
/** The view's box in the «Поля» shell: beside the 20 rem sidebar, less the page's stable scrollbar and the view's
 * 24 px gutters — at 1280 px and at the frames' 1440. */
const REGION = 1280 - 320 - SCROLLBAR - 2 * 24;
const REGION_1440 = 1440 - 320 - SCROLLBAR - 2 * 24;
/** The columns a box of `box` px shows by default, the ranked ones yielded to it (design-9), and whether they fit. */
const fits = (box: number) => {
  const widths = mergeWidths(COLUMNS, null);
  const shown = placeColumns(COLUMNS, null, { box, widths }).filter((p) => p.visible).map((p) => p.column);
  return fitsRegion(shown, widths, box);
};

/** A value's width at the body face (Segoe UI, 13 px), by glyph class and rounded up (app/layout-testing.ts).
 * p1-verdict-findings.png calibrates it: its 160 px «Отчёт» cut «code · проход 1 · приёмка» to
 * «code · проход 1 · прие…», which this measure puts past the cell's 144 px of text — it errs wide, never narrow. */
const textWidth = (text: string) => measure(text);
/** A cell's 8 px on each side; a state's 7 px dot and the 6 px before its word. */
const CELL_PAD = 16;
const DOT = 7 + 6;
const widthOf = (id: string) => COLUMNS.find((c) => c.id === id)?.width ?? 0;
const widest = (values: Iterable<string>) => Math.max(...[...values].map(textWidth));
/** The critic's four reaches of a fix (fsloop's finding line). */
const CAUSES = ["local", "component", "token", "conceptual"] as const;

describe("the view's configuration at the production shape", () => {
  test("p2-assess-craft-findings#craft-4: the sentence cell draws the critic's inline code in mono, through the search's highlight, with or without a frame count; the cell's title is the plain text", () => {
    // the frame's own sentence (reports/p2-assess-craft-findings.md)
    const summary = "Two constants read the same: `READ_LABEL = TITLE` beside `AppSidebar`";
    const plain = "Two constants read the same: READ_LABEL = TITLE beside AppSidebar";
    const column = COLUMNS.find((c) => c.id === "summary") as (typeof COLUMNS)[number];
    const hl = (text: string | null | undefined) => (text ? <mark>{text}</mark> : null);
    for (const frames of [[], ["shots/p2-assess-findings.png"]]) {
      const f = { ...run.findings[0], summary, frames } as Finding;
      const { container, unmount } = render(<MemoryRouter>{column.cell(f, { tokens: [], hl })}</MemoryRouter>);
      expect([...container.querySelectorAll("code")].map((c) => [c.textContent, c.className])).toEqual([
        ["READ_LABEL = TITLE", "font-mono text-xs"],
        ["AppSidebar", "font-mono text-xs"],
      ]);
      expect([...container.querySelectorAll("code > mark")].map((m) => m.textContent)).toEqual(["READ_LABEL = TITLE", "AppSidebar"]);
      expect(container.textContent).not.toContain("`");
      expect(column.text?.(f)).toBe(plain);
      unmount();
    }
  });

  test("craft-2, cand-2 (verdict), craft-10: «Отчёт» and «Состояние» clear the widest value of the maximum run, whole at 1280 and 1440", () => {
    expect(textWidth("code · проход 1 · прие…")).toBeGreaterThan(160 - CELL_PAD);
    // the values the frames show cut no longer meet their old widths
    expect(textWidth("code · проход 1 · приёмка") + CELL_PAD).toBeGreaterThan(160);
    expect(textWidth("исправляется · f10") + DOT + CELL_PAD).toBeGreaterThan(136);
    // «Отчёт»: the widest launch name of the 723-finding run, and the verdict's own example
    const names = new Set(run.findings.map(reportWord));
    expect(names).toContain("runtime · проход 1 · приёмка");
    expect(widest(names)).toBe(textWidth("runtime · проход 1 · приёмка"));
    expect(widest(names)).toBe(184);
    expect(widest(names) + CELL_PAD).toBeLessThanOrEqual(widthOf("report"));
    expect(textWidth("craft · проход 2 · приёмка") + CELL_PAD).toBeLessThanOrEqual(widthOf("report"));
    // «Состояние»: the widest state with its unit, after its dot
    const states = new Set(run.findings.map(stateText));
    expect(widest(states)).toBe(textWidth("исправляется · f10"));
    expect(widest(states) + DOT + CELL_PAD).toBeLessThanOrEqual(widthOf("state"));
    expect([widthOf("report"), widthOf("state")]).toEqual([200, 156]);
    // craft-10: the cell names a launch as the «Отчёт» filter does, the pass and stage that tell launches apart kept
    const labels = new Map(reportOptions(run).map((o) => [o.value, o.label]));
    for (const f of run.findings) if (f.launch) expect(reportWord(f), f.id).toBe(labels.get(f.launch));
    // the columns a box shows fit it — the ranked ones yield rather than push the table past its box (design-9)
    expect(fits(REGION)).toBe(true);
    expect(fits(REGION_1440)).toBe(true);
  });

  test("p3-assess-craft-findings#craft-1 (reverses design-6 of pass 3): each fixed column at its widest ordinary value — «ID» at the 26 mono characters its forms are cut to", () => {
    // the compact id in mono at 12 px, 7.2 px a glyph (0.6 em)
    expect(widthOf("id")).toBe(204);
    expect(Math.ceil(26 * 7.2) + CELL_PAD).toBe(widthOf("id"));
    expect(headerWidth("ID", { sortable: true })).toBeLessThanOrEqual(widthOf("id"));
    // «Серьёзность»: its widest value, «не записано» after its dot, and on a rated finding the operator's 6 px square 6 px
    // after it — whole, never cut (cand-4); the header is the narrower
    expect(textWidth("не записано") + DOT + 6 + 6 + CELL_PAD).toBe(120);
    expect(widthOf("severity")).toBe(120);
    expect(headerWidth("Серьёзность", { sortable: true })).toBeLessThanOrEqual(widthOf("severity"));
    // the sentence's room at 1440 beside the 20 rem sidebar: the region less the frame, the margin and the three fixed
    // columns that show there — «Оценка» in the columns menu
    const fixed = ["severity", "id", "state"].reduce((s, id) => s + widthOf(id), 0);
    expect(REGION_1440 - FRAME - SELECT_WIDTH - fixed - CELL_PAD).toBe(519);
  });

  test("cand-4 (verdict-3): a rated finding with no severity keeps «не записано» and the square whole in its cell", () => {
    const severity = COLUMNS.find((c) => c.id === "severity") as (typeof COLUMNS)[number];
    const ctx = { tokens: [], hl: (t: string | null | undefined) => t };
    const base = run.findings.find((f) => !f.severity) as Finding;
    const { container } = render(<UiProvider>{severity.cell({ ...base, verdict: { verdict: "agree", note: null, at: null } }, ctx)}</UiProvider>);
    expect(container).toHaveTextContent(/^не записаноВаша оценка: согласен$/);
    // the cell's content: the dot, the word, the 6 px gap and the square
    expect(container.firstElementChild).toHaveClass("gap-1.5");
    expect(textWidth("не записано") + DOT + 6 + 6).toBeLessThanOrEqual(widthOf("severity") - CELL_PAD);
  });

  test("cand-8: a sort by «ID» reads the ids — pass and stage in the run's order, then the report, then the finding's number — and the other way round whole", () => {
    const columns = COLUMNS.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : []));
    const by = (desc: boolean) => runQuery({ rows: run.findings, rowId: (f) => f.id, columns, filters: [], search: null, state: { sort: { id: "id", desc }, filters: {}, search: "" } }).rows.map((f) => f.id);
    const asc = by(false);
    // a report's findings by their number: craft-2 before craft-10
    const shell = asc.filter((id) => id.startsWith("p1-map-craft-accounts#craft-"));
    expect(shell.length).toBeGreaterThan(10);
    expect(shell.slice(0, 3)).toEqual(["p1-map-craft-accounts#craft-1", "p1-map-craft-accounts#craft-2", "p1-map-craft-accounts#craft-3"]);
    expect(shell.indexOf("p1-map-craft-accounts#craft-2")).toBeLessThan(shell.indexOf("p1-map-craft-accounts#craft-10"));
    // the stage's place in the pass before the report's name: a map report before a review's
    expect(asc.indexOf("p1-map-craft-accounts#craft-1")).toBeLessThan(asc.findIndex((id) => id.startsWith("p1-review-")));
    // descending is the same order reversed, the findings of one stage included
    const desc = by(true);
    const ranked = asc.filter((id) => desc.includes(id));
    expect(desc.slice(0, ranked.length)).toEqual([...ranked].reverse());
  });

  test("gap 6 (f12; table #10), f5 craft-1: «Оценка» clears its widest value, «не та серьёзность» — its word alone, the square stands beside the severity; the table still fits at 1280 and 1440", () => {
    // the 128 px it had cut it: 120 px of text in a cell's 112
    expect(textWidth("не та серьёзность")).toBe(120);
    expect(textWidth("не та серьёзность") + CELL_PAD).toBeGreaterThan(128);
    const verdicts = Object.values(VERDICT).map((v) => v.compact);
    expect(widest(verdicts)).toBe(textWidth("не та серьёзность"));
    expect(widest(verdicts) + CELL_PAD).toBeLessThanOrEqual(widthOf("verdict"));
    expect(widthOf("verdict")).toBe(136);
    expect(fits(REGION)).toBe(true);
    expect(fits(REGION_1440)).toBe(true);
  });

  test("f5 craft-1: a rated finding's severity cell carries the operator's square, its verdict in the title and for a screen reader; «Оценка» reads the word alone", () => {
    const severity = COLUMNS.find((c) => c.id === "severity") as (typeof COLUMNS)[number];
    const verdict = COLUMNS.find((c) => c.id === "verdict") as (typeof COLUMNS)[number];
    const ctx = { tokens: [], hl: (t: string | null | undefined) => t };
    const base = run.findings.find((f) => f.severity === "major") as Finding;
    const rated: Finding = { ...base, verdict: { verdict: "wrong-severity", note: null, at: null } };
    const cell = (c: (typeof COLUMNS)[number], f: Finding) => render(<UiProvider>{c.cell(f, ctx)}</UiProvider>).container;
    const mark = cell(severity, rated).querySelector("[data-slot=verdict-mark]") as HTMLElement;
    expect(mark).toHaveAttribute("title", "Ваша оценка: не та серьёзность");
    expect(mark).toHaveTextContent(/^Ваша оценка: не та серьёзность$/);
    expect(mark.querySelector("[data-slot=own-mark]")).not.toBeNull();
    // after the severity's word, never before its dot: nothing moves when the square appears (Strict 1)
    expect(mark.previousElementSibling).toHaveAttribute("data-slot", "status-dot");
    expect(cell(severity, { ...base, verdict: null }).querySelector("[data-slot=verdict-mark]")).toBeNull();
    // the square stands once on the row: «Оценка» holds the word
    const word = cell(verdict, rated);
    expect(word).toHaveTextContent(/^не та серьёзность$/);
    expect(word.querySelector("[data-slot=own-mark]")).toBeNull();
    // the severity header names the square (ux 0)
    expect(glossaryLines(severity.glossary ?? []).at(-1)).toBe("синий квадрат — вы оценили эту находку");
  });

  test("p2-assess-craft-findings#craft-2: the column's one label, «Охват правки», which its header and the columns menu both read — no ownerless «Охват»", () => {
    const column = COLUMNS.find((c) => c.id === "cause") as (typeof COLUMNS)[number];
    expect(column.label).toBe("Охват правки");
    expect(headerWidth(column.label, { sortable: true }) + 16).toBeLessThanOrEqual(widthOf("cause"));
  });

  test("cand-1 (verdict-3): the «Охват правки» column, shown, reads the words of the finding's detail, the raw value in the title; its width clears the widest", () => {
    const column = COLUMNS.find((c) => c.id === "cause") as (typeof COLUMNS)[number];
    const ctx = { tokens: [], hl: (t: string | null | undefined) => t };
    const base = run.findings[0];
    const cell = render(<UiProvider>{column.cell({ ...base, cause: "component" }, ctx)}</UiProvider>).container;
    expect(cell).toHaveTextContent(/^правка в общем компоненте$/);
    expect(cell.firstElementChild).toHaveAttribute("title", "охват правки: component — правка в общем компоненте: меняются все его экраны");
    expect(column.text?.({ ...base, cause: "component" })).toBe("правка в общем компоненте");
    expect(widest(CAUSES.map((c) => CAUSE[c].fact))).toBe(textWidth("правка в общем компоненте"));
    expect(widest(CAUSES.map((c) => CAUSE[c].fact)) + CELL_PAD).toBeLessThanOrEqual(widthOf("cause"));
  });

  test("p2-assess-critic-improve#improve-1, design-7: «Охват» and «Правка» leave the toolbar — no count link sets them — and their columns stay in the columns menu, hidden", () => {
    expect(filtersFor(run).map((f) => f.id)).not.toEqual(expect.arrayContaining(["cause"]));
    expect(filtersFor(run).map((f) => f.id)).not.toEqual(expect.arrayContaining(["command"]));
    const cause = COLUMNS.find((c) => c.id === "cause");
    expect(cause?.hidden).toBe(true);
    // the words the detail's fact line reads, never the critic's raw value (f5 craft-3)
    expect(CAUSES.map((c) => CAUSE[c].fact)).toEqual(["правка в одном месте", "правка в общем компоненте", "правка в токене темы", "правка в замысле экрана"]);
  });

  test("p3-assess-critic-improve#improve-2: «Оценка» is «Вид»'s alone, no control of the toolbar; at 1440 every filter with a control stands on the line; at 900 «Серьёзность» and «Состояние» stay", () => {
    expect(filtersFor(run).filter((f) => f.byPreset).map((f) => f.label)).toEqual(["Оценка"]);
    // a filter's trigger hugs «Поле: все» in the select's chrome: its border, 10 px before, 8 after, 6 between, the chevron
    const trigger = (field: string, value: string) => 2 + 10 + 8 + 6 + 6 + 16 + textWidth(`${field}:`) + textWidth(value);
    const items: PackItem[] = [
      { id: "preset", kind: "sticky", width: Math.max(...[...PRESETS.map((p) => p.label), CUSTOM_LABEL].map((v) => trigger(PRESET_LABEL, v))) },
      { id: "search", kind: "pinned", width: FLEX_FLOOR },
      ...filtersFor(run).filter((f) => !f.byPreset).map((f): PackItem => ({ id: `filter-${f.id}`, kind: "ordinary", width: trigger(f.label, ANY_LABEL) })),
      { id: "facts", kind: "pinned", width: 28 },
      { id: "columns", kind: "pinned", width: 28 },
    ];
    const folded = (box: number) => pack(items, box, { gap: GAP, overflow: OVERFLOW_WIDTH });
    expect(folded(REGION_1440)).toEqual([]);
    const narrow = folded(900 - SCROLLBAR - 2 * 16);
    expect(narrow).not.toContain("filter-severity");
    expect(narrow).not.toContain("filter-state");
  });

  test("improve-4 (1): «Вид» names what a slice of several values holds, from its own definition — every string against a literal", () => {
    expect(PRESETS.map((p) => [p.label, presetDetail(p) ?? null])).toEqual([
      ["Все", null],
      ["Без оценки", null],
      ["С возражением", "не согласен, не та серьёзность, ложная находка"],
      ["В исправление", "ждёт юнита, исправляется, заблокирована, не исправлена, повторилась"],
      ["Кандидаты", null],
      ["Закоммичены", "исправлена, закрыта"],
    ]);
  });

  test("p3-review-critic-code#code-7: «С возражением» — one disputing set, which the filter's facet and the view's second part both read", () => {
    expect(DISPUTING).toEqual(["disagree", "wrong-severity", "false-positive"]);
    for (const v of Object.keys(VERDICT) as Verdict[]) expect(FACETS.verdict({ verdict: { verdict: v, note: null, at: null } } as Finding).includes(OBJECTED), v).toBe(DISPUTING.includes(v));
    expect(FACETS.verdict({ verdict: null } as Finding)).toEqual(["none"]);
    const objected = PRESETS.find((p) => p.id === "objected");
    expect(objected && presetDetail(objected)).toBe("не согласен, не та серьёзность, ложная находка");
  });

  test("cand-7: «С возражением» — the three verdicts that dispute a finding, one «Вид» and one «Оценка» option", () => {
    expect(PRESETS.map((p) => p.label)).toEqual(["Все", "Без оценки", "С возражением", "В исправление", "Кандидаты", "Закоммичены"]);
    // «Вид» stays a select: six presets and «Свой набор»
    expect(PRESETS.length + 1).toBeLessThanOrEqual(7);
    const verdict = filtersFor(run).find((f) => f.id === "verdict") as FilterDef<Finding>;
    expect(verdict.options.map((o) => o.label)).toEqual(["с возражением", "согласен", "не согласен", "не та серьёзность", "ложная находка", "без оценки"]);
    expect(isSelectFilter(verdict as FilterDef<unknown>)).toBe(true);
    // which verdicts it takes, in the «Оценка» header's glossary, last
    const lines = glossaryLines(COLUMNS.find((c) => c.id === "verdict")?.glossary ?? []);
    expect(lines.at(-1)).toBe("с возражением — оценка «не согласен», «не та серьёзность» или «ложная находка»");
    expect(lines.at(-1)?.split(" ")).toHaveLength(12);
    const rated = (id: string, v: Verdict | null): Finding => ({ ...run.findings[0], id, verdict: v ? { verdict: v, note: null, at: null } : null });
    const rows = [rated("a", "agree"), rated("b", "disagree"), rated("c", "wrong-severity"), rated("d", "false-positive"), rated("e", null)];
    const q = runQuery({ rows, rowId: (f) => f.id, columns: [], filters: filtersFor(run), search: SEARCH, state: { sort: null, filters: {}, search: "" }, presets: PRESETS });
    const objected = PRESETS.find((p) => p.label === "С возражением");
    expect(objected?.filters).toEqual({ verdict: [OBJECTED] });
    expect(q.presetCounts[objected?.id ?? ""]).toBe(3);
    expect(q.counts.verdict[OBJECTED]).toBe(3);
    expect(countFindings(rows, { verdict: [OBJECTED] })).toBe(3);
    const shown = runQuery({ rows, rowId: (f) => f.id, columns: [], filters: filtersFor(run), search: SEARCH, state: { sort: null, filters: { verdict: [OBJECTED] }, search: "" } });
    expect(shown.rows.map((f) => f.id)).toEqual(["b", "c", "d"]);
  });

  test("cand-2 (shape): a sort by «Отчёт» reads the run's reports in their order, each report's findings together, as the report lists them", () => {
    const columns = COLUMNS.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : []));
    const sorted = runQuery({ rows: run.findings, rowId: (f) => f.id, columns, filters: [], search: null, state: { sort: { id: "report", desc: false }, filters: {}, search: "" } }).rows;
    const index = new Map(run.findings.map((f, i) => [f.id, i]));
    const launchAt = new Map(run.launches.map((l, i) => [l.id, i]));
    const groups: { key: string; at: number[] }[] = [];
    for (const f of sorted) {
      const key = f.launch ?? f.source;
      if (groups.at(-1)?.key !== key) groups.push({ key, at: [] });
      groups.at(-1)?.at.push(index.get(f.id) ?? -1);
    }
    // each report once, together
    expect(new Set(groups.map((g) => g.key)).size).toBe(groups.length);
    // the critics' reports in the run's order of launches
    const launches = groups.map((g) => launchAt.get(g.key)).filter((i): i is number => i !== undefined);
    expect(launches.length).toBeGreaterThan(20);
    expect(launches).toEqual([...launches].sort((a, b) => a - b));
    // a report's findings in its own order
    for (const g of groups) expect(g.at, g.key).toEqual([...g.at].sort((a, b) => a - b));
  });

  test("cand-4 (shape): a row with frames counts them in its «Находка» cell, so they show before the row expands", () => {
    const summary = COLUMNS.find((c) => c.id === "summary");
    const ctx = { tokens: [], hl: (t: string | null | undefined) => t };
    const framed = run.findings.find((f) => f.frames.length === 2) as Finding;
    const bare = run.findings.find((f) => f.frames.length === 0) as Finding;
    const { container, unmount } = render(<UiProvider>{summary?.cell(framed, ctx)}</UiProvider>);
    const count = container.querySelector("[data-slot=frame-count]") as HTMLElement;
    expect(count).toHaveAttribute("title", "2 кадра");
    expect(count).toHaveTextContent(/^2 кадра2$/);
    expect(count).toHaveClass("shrink-0", "tabular-nums");
    // the sentence truncates against it; the count keeps its width (rules/ui → Tables 5)
    expect(container.querySelector("[data-slot=frame-count]")?.previousElementSibling).toHaveClass("min-w-0", "truncate");
    unmount();
    const plain = render(<UiProvider>{summary?.cell(bare, ctx)}</UiProvider>);
    expect(plain.container.querySelector("[data-slot=frame-count]")).toBeNull();
    expect(plain.container).toHaveTextContent(bare.summary);
  });

  test("cand-3: the view's mark hook is named for its rows, not after the shared hook it wraps", () => {
    expect(Object.keys(marks).sort()).toEqual(["changeSign", "useFindingMarks"]);
  });

  test("the columns fit the view at 1280 px; every header clears its width; six start hidden — «Отчёт», the id's first part, and «Оценка», the square's word (ux 2)", () => {
    expect(() => assertLayout(COLUMNS)).not.toThrow();
    const visible = COLUMNS.filter((c) => !c.hidden);
    expect(visible.map((c) => c.label)).toEqual(["Серьёзность", "Находка", "ID", "Состояние"]);
    expect(COLUMNS.filter((c) => c.hidden).map((c) => c.label)).toEqual(["Отчёт", "Оценка", "Место", "Уверенность", "Охват правки", "Этап"]);
    expect(fits(REGION)).toBe(true);
    // from 1920 every default column shows whole, none yielded
    expect(fitsRegion(visible, mergeWidths(COLUMNS, null), 1920 - 320 - SCROLLBAR - 2 * 24)).toBe(true);
    for (const c of COLUMNS) if (c.width !== undefined) expect(headerWidth(c.label, { sortable: Boolean(c.rank) }), c.id).toBeLessThanOrEqual(c.width);
    for (const c of COLUMNS) if (c.glossary) expect(() => glossaryLines(c.glossary ?? []), c.id).not.toThrow();
  });

  test("improve-1: the filters in the order of the surface's question — what was found, what the run decided, which I dispute, then where from; counts over the model", () => {
    const filters = filtersFor(run);
    expect(filters.map((f) => f.label)).toEqual(["Серьёзность", "Состояние", "Оценка", "Отчёт", "Юнит"]);
    const kinds = filters.map((f) => (isSelectFilter(f as FilterDef<unknown>) ? "select" : "combobox"));
    expect(kinds).toEqual(["select", "combobox", "select", "combobox", "combobox"]);
    expect(filters[0].options.map((o) => o.label)).toEqual(["major и выше", "critical", "major", "minor", "не записано"]);
    const q = runQuery({ rows: run.findings, rowId: (f) => f.id, columns: [], filters, search: SEARCH, state: { sort: null, filters: {}, search: "" }, presets: PRESETS });
    expect(q.total).toBe(723);
    const by = (k: (f: Finding) => boolean) => run.findings.filter(k).length;
    expect(q.counts.severity["major+"]).toBe(by((f) => f.severity === "critical" || f.severity === "major"));
    expect(q.counts.severity.none).toBe(by((f) => !f.severity));
    expect(q.counts.state.candidate).toBe(by((f) => f.effectiveStatus === "candidate"));
    // every source of the run: critics, candidates, implementers' open lines, the run's own
    expect(new Set(run.findings.map((f) => f.source))).toEqual(new Set(["critic", "candidate", "open", "own"]));
    expect(Object.fromEntries(PRESETS.map((p) => [p.label, q.presetCounts[p.id]]))).toEqual({
      Все: 723,
      "Без оценки": by((f) => !f.verdict),
      "С возражением": by((f) => Boolean(f.verdict) && f.verdict?.verdict !== "agree"),
      "В исправление": by((f) => ["queued", "in-progress", "blocked", "unresolved", "repeated"].includes(f.effectiveStatus)),
      Кандидаты: by((f) => f.effectiveStatus === "candidate"),
      Закоммичены: by((f) => f.effectiveStatus === "fixed" || f.effectiveStatus === "closed"),
    });
    // a count elsewhere that links here counts what the view will show
    expect(countFindings(run.findings, { severity: ["critical"], state: ["fixed"] })).toBe(by((f) => f.severity === "critical" && f.effectiveStatus === "fixed"));
  });

  test("the default order: severity rank, then the state's rank, then the report order", () => {
    const sorted = runQuery({ rows: run.findings, rowId: (f) => f.id, columns: COLUMNS.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : [])), filters: [], search: null, state: { sort: DEFAULT_SORT, filters: {}, search: "" } }).rows;
    const index = new Map(run.findings.map((f, i) => [f.id, i]));
    for (let i = 1; i < sorted.length; i++) {
      const [a, b] = [sorted[i - 1], sorted[i]];
      const ka = [SEVERITY[a.severity ?? "none"].rank, FINDING_STATUS[a.effectiveStatus].rank, index.get(a.id) ?? 0];
      const kb = [SEVERITY[b.severity ?? "none"].rank, FINDING_STATUS[b.effectiveStatus].rank, index.get(b.id) ?? 0];
      expect(ka[0] < kb[0] || (ka[0] === kb[0] && (ka[1] < kb[1] || (ka[1] === kb[1] && ka[2] < kb[2]))), `${a.id} before ${b.id}`).toBe(true);
    }
    expect(sorted[0].severity).toBe("critical");
    expect(sorted.at(-1)?.severity).toBeNull();
    expect(severityRank({ severity: "critical", effectiveStatus: "blocked" })).toBeLessThan(severityRank({ severity: "major", effectiveStatus: "undecided" }));
  });

  test("the empty states: a closed or init run never had findings; an open one names the stage that brings them", () => {
    expect(emptyFor({ closed: true, mode: "worktree", now: null })).toEqual({ form: "never" });
    expect(emptyFor({ closed: false, mode: "init", now: null })).toEqual({ form: "never" });
    expect(nextCriticStep("p1-spike")).toBe("decompose");
    expect(nextCriticStep("p2-units")).toBe("review");
    expect(nextCriticStep(null)).toBe("map");
    const open = emptyFor({ closed: false, mode: "worktree", now: { stage: "p1-map", step: null, since: null, running: 1, redGate: null } });
    if (open.form !== "not-yet") throw new Error("not-yet expected");
    expect(emptyStateText({ ...open, noun: ["находка", "находки", "находок"] }).title).toBe("Критики ещё не писали отчётов — находки появятся на этапе «карта»");
    expect(emptyStateText({ form: "never", noun: ["находка", "находки", "находок"] }).title).toBe("В папке прогона нет находок");
  });
});

describe("p1-map-craft-findings#craft-1: the sentence leads — its room at 1440 and at 900, the metadata yielding by the table's box", () => {
  // The largest real run's first page in the default order (tga/a098a7d4, 1054 findings, read 24.11.2026): fifteen
  // first sentences as the critics wrote them, with their frames.
  const PAGE: readonly [string, number][] = [
    ["The «Аккаунт» column shows only the TGA-internal UUID (`5b075000-…`).", 0],
    ["The page reads only `data` from `creatorStateQuery` and never `isError`.", 0],
    ["The real producer writes «Аккаунт <uuid> требует проверки вручную: …» through `accountLabel` (src/shared/account-label.ts:2) with `link: null`.", 0],
    ["Rules: table #10, ux 2 (a clipped ordinary value is a lost fact), ux 1 (a notification row is compact).", 2],
    ["The count of 136 unread appears nowhere on the page.", 0],
    ["`READ_LABEL = TITLE`, so the read filter reads «Уведомления: все / непрочитанные» right after the h1 «Уведомления» (frames 1440/1280).", 0],
    ["The text is `${HOSTER_KEY_REFUSED}\\n${detail}`, where detail is «Хостер не принял ключ: HTTP <status>[: <server error>]» (src/worker/bots/hoster.ts:59-65).", 0],
    ["`NOTIFICATION_OBJECT_KINDS` is empty, so the pinned item always reads a bare «Открыть», and nothing on the row tells a row that opens «Прокси» or «Расписания» from one that only marks itself read.", 0],
    ["Under «Вид» the kind «Кампания» also covers non-campaign notices: Incubator «созрело N чатов» (src/server/chats/farm/notices.ts:23), Chat Launcher stages (src/server/chats/launches/notices.ts:63), bots and Chat Creator.", 0],
    ["`DataTableRegion` never passes `error` to `DataRegion`, and `useServerTable` exposes none.", 0],
    ["At 1280 the status bar is exactly 64rem, so `@container (max-width: 64rem)` hides «Строк на странице» and the first/last buttons even though the strip has ample room (p1-baseline-notifications-1280-*).", 2],
    ["The empty state is nine sentences, about 90 words, centred and muted over 12 lines (p1-baseline-notifications-empty-*).", 4],
    ["On the zero-rights page the first thing a new user sees is the red status-strip fact «Фоновый сервис не запущен · Написать администратору» (status-strip.tsx:46-58).", 0],
    ["With zero rights `AppSidebar` gets `items=[]`.", 0],
    ["«Не удалось начать вход · Причина: сбой на сервере.» offers only «Попробовать снова».", 0],
  ];
  // The table's box in the «Поля» shell (surfaces/shell.md → WORLD density, BLOCKS): beside the 20 rem sidebar from 980 px
  // and under the 40 px band below it, less the page's stable scrollbar and the view's gutters — 24 px from a 60 rem
  // view, 16 px below.
  const BOX_1440 = 1440 - 320 - SCROLLBAR - 2 * 24;
  const BOX_900 = 900 - SCROLLBAR - 2 * 16;
  const BOX_1920 = 1920 - 320 - SCROLLBAR - 2 * 24;
  /** The frames' count after a sentence: its 8 px gap, the 14 px picture, 4 px and a digit. */
  const FRAMES = 8 + 14 + 4 + 8;
  const ELLIPSIS = 11;
  const layout = (box: number) => {
    const placed = placeColumns(COLUMNS, null, { box, widths: mergeWidths(COLUMNS, null) });
    const shown = placed.filter((p) => p.visible).map((p) => p.column);
    const fixed = shown.reduce((s, c) => s + (c.width ?? 0), 0);
    return { shown: shown.map((c) => c.id), yielded: placed.filter((p) => p.yielded).map((p) => p.column.id), text: box - FRAME - SELECT_WIDTH - fixed - CELL_PAD };
  };
  /** The characters of `text` a cell of `px` shows: the whole, or what stands before the ellipsis. */
  const shownChars = (text: string, px: number): number => {
    if (textWidth(text) <= px) return text.length;
    let n = 0;
    while (textWidth(text.slice(0, n + 1)) + ELLIPSIS <= px) n++;
    return n;
  };
  /** The characters each cut sentence of the page shows, fewest first. */
  const cutShown = (px: number) =>
    PAGE.filter(([text, frames]) => textWidth(text) > px - (frames ? FRAMES : 0))
      .map(([text, frames]) => shownChars(text, px - (frames ? FRAMES : 0)))
      .sort((a, b) => a - b);
  const leastShown = (px: number) => cutShown(px)[0];

  // craft-1, verdict-3 craft-2, code-55: «Оценка» is in the columns menu — the square beside the severity is the verdict on
  // the row at every width, its word in the square's title and the opened row's «Ваша оценка» (ux 2). The sentence's
  // share is settled (u5, j40): at least 68 characters at 1440 and 65 at 900; p3-assess-craft-findings#craft-1 takes the
  // whole id's width out of what else stands on the row.
  test("at 1440 the sentence keeps its share — at least 68 characters of every sentence it cuts — beside the whole id, the run's decision and the square", () => {
    const at = layout(BOX_1440);
    expect(at.shown).toEqual(["severity", "summary", "id", "state"]);
    expect(at.yielded).toEqual([]);
    expect(at.text).toBe(519);
    expect(leastShown(at.text)).toBeGreaterThanOrEqual(68);
    // the sentences that fit read whole: every one up to 71 characters
    for (const [text] of PAGE) if (text.length <= 71) expect(shownChars(text, at.text), text).toBe(text.length);
  });

  test("p4-review-critic-craft-3#craft-2: at 900 the row still says what the run decided — «ID» yields, «Состояние» and the square stay —, and the sentence keeps 48 px more than the id left it; the table fits its box", () => {
    const at = layout(BOX_900);
    expect(at.shown).toEqual(["severity", "summary", "state"]);
    expect(at.yielded).toEqual(["id"]);
    // the 471 px it kept beside the id, and the width the id took over the state's
    expect(at.text).toBe(471 + 204 - 156);
    expect(leastShown(at.text)).toBeGreaterThanOrEqual(68);
    // the sentence is the row's name: always there, whatever the menu hides
    expect(COLUMNS.filter((c) => c.primary).map((c) => c.id)).toEqual(["summary"]);
    // «Состояние» is the last to go, just after «ID»
    expect([...COLUMNS].filter((c) => c.yields).sort((a, b) => (a.yields ?? 0) - (b.yields ?? 0)).slice(-2).map((c) => c.id)).toEqual(["id", "state"]);
    expect(at.text + CELL_PAD).toBeGreaterThanOrEqual(COLUMNS.find((c) => c.id === "summary")?.min ?? 0);
    // the severity never yields, so the square it carries is on every row at every width
    expect(COLUMNS.find((c) => c.id === "severity")?.yields).toBeUndefined();
  });

  test("at 1920 every default column shows, the sentence wider still; a column the user shows yields before the defaults", () => {
    const at = layout(BOX_1920);
    expect(at.shown).toEqual(["severity", "summary", "id", "state"]);
    expect(at.yielded).toEqual([]);
    expect(at.text).toBeGreaterThan(layout(BOX_1440).text);
    // «Отчёт» shown by the user: at 1440 it stands beside the defaults; at 900 it yields first
    const show = (box: number) => placeColumns(COLUMNS, toggleColumn(COLUMNS, null, "report", true), { box, widths: mergeWidths(COLUMNS, null) });
    expect(show(BOX_1440).filter((p) => p.yielded)).toEqual([]);
    expect(show(BOX_900).filter((p) => p.yielded).map((p) => p.column.id).sort()).toEqual(["id", "report"]);
  });
});

describe("p1-map-craft-findings#craft-2, f5 craft-2: the primary «ID» tells reports apart — «это одна находка или разные?»", () => {
  const ID = COLUMNS.find((c) => c.id === "id") as (typeof COLUMNS)[number];
  const cell = (f: Finding, forms: ReadonlyMap<string, string> | null = null) =>
    render(<ShortIds value={forms}>{ID.cell(f, { tokens: [], hl: (t) => t })}</ShortIds>).container.firstElementChild as HTMLElement;
  /** The reports of the largest real run, tga/a098a7d4 (1054 findings, read 24.11.2026), in its order. */
  const TGA = [
    "p1-map-craft-notifications", "p1-map-craft-sign-in", "p1-map-craft-shell", "p1-map-craft-settings-roles", "p1-map-craft-settings-retention",
    "p1-map-craft-settings-general", "p1-map-craft-settings-users", "p1-map-craft-settings-journal", "p1-map-craft-settings-schedules",
    "p1-map-craft-settings-agent-servers", "p1-map-craft-t3code", "p1-map-craft-settings-traffic", "p1-map-craft-campaigns",
    "p1-map-craft-accounts-dialogs", "p1-map-craft-accounts", "p1-map-craft-actions-chats", "p1-map-craft-proxies", "p1-map-craft-bots-manager",
    "p1-map-craft-bots-health", "p1-map-craft-bots-cards", "p1-map-craft-actions-bots", "p1-map-craft-warmup", "p1-map-craft-chats-creator",
    "p1-map-craft-bot-starter", "p1-map-craft-chats-farm", "p1-map-craft-seo-analyses", "p1-map-craft-seo", "p1-map-craft-chats-launcher",
    "p1-decompose-design-check", "p1-units-u2-implement", "p1-units-u3-implement", "p1-units-u18-implement", "p1-units-u11-implement",
    "p1-units-u13-implement", "p1-units-u12-implement", "p1-units-u16-implement", "p1-units-u17-implement", "p1-units-u5-implement",
    "p1-units-u8-implement", "p1-units-u7-implement", "p1-review-critic-runtime", "p1-review-critic-code", "p1-review-critic-craft",
    "p1-fix-f8-implement", "p1-fix-f9-implement", "p1-fix-f14-implement", "p1-verdict-verdict-code", "p1-verdict-verdict-craft",
    "p1-verdict-f18-implement", "p1-verdict-verdict-craft-integrate", "p1-verdict-verdict-code-integrate", "p1-verdict-verdict-f19",
    "p1-verdict-verdict-craft-integrate-c1", "p1-verdict-verdict-code-integrate-c1", "p1-verdict-verdict-f19-c1", "p1-map-own",
  ];
  const tga = shortIds(TGA.map((r) => `${r}#craft-1`));

  test("the compact id cuts the head the reports share — pass, stage, the critic's lens — and keeps what tells them apart", () => {
    expect(tga.get("p1-map-craft-settings-roles#craft-1")).toBe("settings-roles#craft-1");
    expect(tga.get("p1-map-craft-settings-retention#craft-1")).toBe("settings-retention#craft-1");
    expect(tga.get("p1-map-craft-shell#craft-1")).toBe("shell#craft-1");
    // «code» alone would read like the fix check's «verdict-code»: both keep the part before it
    expect(tga.get("p1-review-critic-code#craft-1")).toBe("critic-code#craft-1");
    expect(tga.get("p1-verdict-verdict-code#craft-1")).toBe("verdict-code#craft-1");
    expect(tga.get("p1-review-critic-runtime#craft-1")).toBe("runtime#craft-1");
    // «implement» alone would read like every other unit's: the unit stays
    expect(tga.get("p1-units-u2-implement#craft-1")).toBe("u2-implement#craft-1");
    expect(tga.get("p1-fix-f14-implement#craft-1")).toBe("f14-implement#craft-1");
    // every report of the run reads differently
    expect(new Set(tga.values()).size).toBe(TGA.length);
    // the same report in two passes keeps its pass and stage: nothing else tells them apart; the lens «#code-3» says is not
    // said twice (ux 2)
    const passes = shortIds(["p1-review-critic-code#code-3", "p2-review-critic-code#code-3", "p1-map-craft-shell#craft-1"]);
    expect([...passes.values()]).toEqual(["p1-review#code-3", "p2-review#code-3", "shell#craft-1"]);
    // an id outside the run's naming is kept whole
    expect(shortIds(["critique-3#craft-2", "loose"]).get("critique-3#craft-2")).toBe("critique-3#craft-2");
  });

  test("p3-assess-craft-findings#craft-1: reports of several passes and stages read apart by the fewest words that tell them", () => {
    // the reports of fsloop/a64b4978, four passes (read 26.12.2026)
    const ids = [
      "p1-assess-craft-findings#craft-1", "p2-assess-craft-findings#craft-1", "p1-map-craft-findings#craft-1", "p1-decompose-design-check#design-5", "p2-decompose-design-check#design-5",
      "p1-review-critic-craft#craft-3", "p1-review-critic-craft#cand-1", "p1-review-critic-code#cand-1", "p2-review-critic-craft#craft-3", "p2-review-critic-craft#cand-1", "p2-review-critic-code#cand-1",
      "p1-units-u2-implement#open-1", "p1-units-u3-implement#open-1", "integrate-critic-craft-verdict-2#craft-1",
    ];
    expect([...shortIds(ids).values()]).toEqual([
      "p1-assess-findings#craft-1", "p2-findings#craft-1", "p1-map-findings#craft-1", "p1-check#design-5", "p2-check#design-5",
      "p1-review#craft-3", "p1-craft#cand-1", "p1-code#cand-1", "p2-review#craft-3", "p2-craft#cand-1", "p2-code#cand-1",
      "u2-implement#open-1", "u3-implement#open-1", "craft-verdict-2#craft-1",
    ]);
  });

  test("p3-assess-craft-findings#craft-1: at 1440 and at 900 every id of the largest runs — the fixture's 723 findings, tga/a098a7d4's reports at their widest number — reads whole in its cell, and no two alike", () => {
    // each report of the real run at the widest local id it holds, per lens (tga/a098a7d4, 1054 findings, read 26.12.2026)
    const widestLocal: Record<string, number> = {
      notifications: 16, "sign-in": 14, shell: 25, "settings-roles": 13, "settings-retention": 13, "settings-general": 20, "settings-users": 14, "settings-journal": 16, "settings-schedules": 19,
      "settings-agent-servers": 16, t3code: 10, "settings-traffic": 14, campaigns: 19, "accounts-dialogs": 29, accounts: 30, "actions-chats": 20, proxies: 15, "bots-manager": 19, "bots-health": 22,
      "bots-cards": 20, "actions-bots": 15, warmup: 28, "chats-creator": 15, "bot-starter": 22, "chats-farm": 21, "seo-analyses": 22, seo: 24, "chats-launcher": 28,
    };
    const real = [
      ...Object.entries(widestLocal).flatMap(([r, n]) => [`p1-map-craft-${r}#craft-${n}`, `p1-map-craft-${r}#cand-9`]),
      "p1-decompose-design-check#design-16", "p1-review-critic-runtime#runtime-7", "p1-review-critic-code#code-66", "p1-review-critic-craft#craft-114", "p1-verdict-verdict-code#code-69", "p1-verdict-verdict-craft#craft-121",
      "p1-verdict-verdict-craft-integrate#craft-124", "p1-verdict-verdict-code-integrate#code-76", "p1-verdict-verdict-craft-integrate-c1#craft-124", "p1-verdict-verdict-code-integrate-c1#code-76",
      "p1-verdict-verdict-f19#code-78", "p1-verdict-verdict-f19-c1#code-78", ...TGA.filter((r) => r.endsWith("-implement")).map((r) => `${r}#open-3`),
    ];
    const room = widthOf("id") - CELL_PAD;
    for (const ids of [run.findings.map((f) => f.id), real]) {
      const forms = shortIds(ids);
      expect([...forms.values()].filter((v) => Math.ceil(v.length * 7.2) > room)).toEqual([]);
      expect(new Set(forms.values()).size).toBe(ids.length);
    }
    // the one report whose name passes the cell loses its first word, its rows still its own
    expect(shortIds(real).get("p1-map-craft-settings-agent-servers#craft-16")).toBe("agent-servers#craft-16");
  });

  test("an id typed as its row shows it is found: the search reads the compact form too", () => {
    const forms = shortIds(run.findings.map((f) => f.id));
    const id = "p2-review-critic-code#code-3";
    expect(forms.get(id)).toBe("p2-review#code-3");
    expect(searchFor(forms).identifiers(run.findings.find((f) => f.id === id) as Finding)).toContain("p2-review#code-3");
  });

  test("verdict-3 cand-3: a form the operator has seen holds while the run is live — a report added later with a name like it takes the longer form itself", () => {
    const first = shortIds(["p1-review-critic-code#code-3", "p1-map-craft-shell#craft-1"]);
    expect([...first.values()]).toEqual(["code#code-3", "shell#craft-1"]);
    const ids = [...first.keys(), "p2-review-critic-code#code-3", "p1-verdict-verdict-code#code-1"];
    const later = shortIds(ids, first);
    expect(later.get("p1-review-critic-code#code-3")).toBe("code#code-3");
    expect(later.get("p1-map-craft-shell#craft-1")).toBe("shell#craft-1");
    expect(later.get("p2-review-critic-code#code-3")).toBe("critic-code#code-3");
    expect(later.get("p1-verdict-verdict-code#code-1")).toBe("verdict-code#code-1");
    expect(new Set(later.values()).size).toBe(ids.length);
    // with nothing seen, the same set reads its own shortest forms — the first report's form would have changed
    expect(shortIds(ids).get("p1-review-critic-code#code-3")).toBe("p1-review#code-3");
  });

  test("in the view's cells: the compact form shown, the report's part truncating before «#local», the whole id the title, the search and the copy", () => {
    const a = run.findings.find((f) => f.local === "craft-1" && f.launch) as Finding;
    const b = run.findings.find((f) => f.local === "craft-1" && f.launch && f.launch !== a.launch) as Finding;
    expect(b).toBeDefined();
    const forms = shortIds(run.findings.map((f) => f.id));
    expect(cell(a, forms)).toHaveTextContent(new RegExp(`^${forms.get(a.id)}$`));
    expect(cell(a, forms).textContent).not.toBe(cell(b, forms).textContent);
    expect(forms.get("p1-map-craft-accounts#craft-1")).toBe("accounts#craft-1");
    const el = cell(run.findings.find((f) => f.id === "p1-map-craft-accounts#craft-1") as Finding, forms);
    expect(el).toHaveAttribute("title", "p1-map-craft-accounts#craft-1");
    expect(el).toHaveClass("font-mono", "text-xs", "flex", "min-w-0");
    const [report, local] = [...el.children] as HTMLElement[];
    expect(report).toHaveTextContent(/^accounts$/);
    expect(report).toHaveClass("min-w-0", "truncate");
    expect(local).toHaveTextContent(/^#craft-1$/);
    expect(local).toHaveClass("shrink-0");
    // assess craft-5: the id never outweighs the sentence — the report part, repeated down the page, in ink-3; «#local»,
    // what tells the row apart, in ink-2
    expect(report).toHaveClass("text-muted-foreground");
    expect(local).toHaveClass("text-ink-2");
    expect(el).not.toHaveClass("text-foreground");
    // verdict-3 craft-7: the header's glossary names the forms the cells show
    expect(glossaryLines(ID.glossary ?? [])).toEqual(["shell#craft-3 — отчёт, где записана находка, и её номер в этом отчёте", "p2-shell#craft-3 — то же, отчёт из второго прохода прогона"]);
    // what the column gives the title, the search and the copy is the run's own id: unique in the run
    expect(new Set(run.findings.map((f) => ID.text?.(f))).size).toBe(run.findings.length);
    for (const f of run.findings.slice(0, 50)) expect(ID.text?.(f)).toBe(f.id);
    // outside a view that names its run's forms, the cell reads the whole id
    expect(cell(a)).toHaveTextContent(new RegExp(`^${a.id}$`));
  });
});

describe("the task walk over u1's handler (surfaces/findings.md → WALK)", () => {
  test("1: before the run is read, «Загрузка…» with a spinner holds the view's place", async () => {
    renderShell(app.fx.transport, { path: runPath(KEY) });
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Загрузка…")).toBe(true);
    await waitFor(() => expect(bodyRows()).toHaveLength(50), { timeout: 4000 });
  });

  test("3, craft-26: every finding of every source, 15 pages of 50, the default sort, «Вид» with its count, the toolbar's order, search, filtered to none", async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    // nothing filtered: the total is the tab's count, not said again (ux 2)
    expect(bar.querySelector("[data-slot=shown]")).toBeNull();
    expect(within(bar).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 1 из 15");
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent).filter(Boolean)).toEqual(["Серьёзность", "Находка", "ID", "Состояние"]);
    // f5 craft-2: the «ID» cells read the run's ids without the head the reports share, the whole id in the title
    const top = bodyRows()[0];
    const forms = shortIds(run.findings.map((f) => f.id));
    expect(top.querySelector("td[data-col=id]")?.textContent).toBe(forms.get(top.dataset.rowId ?? ""));
    expect(top.querySelector("td[data-col=id] [title]")).toHaveAttribute("title", top.dataset.rowId);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual([
      "preset",
      "search",
      "filter-severity",
      "filter-state",
      "filter-report",
      "filter-unit",
      "facts",
      "columns",
    ]);
    expect(within(bodyRows()[0]).getByText("critical")).toBeInTheDocument();
    // a row: severity · first sentence · the run's id, its report first · state
    const first = run.findings.find((f) => f.id === bodyRows()[0].dataset.rowId) as Finding;
    expect(bodyRows()[0].querySelector("td[data-col=summary]")).toHaveTextContent(first.summary);
    expect(bodyRows()[0].querySelector("td[data-col=id]")).toHaveTextContent(forms.get(`${first.launch}#${first.local}`) ?? "");
    expect(bodyRows()[0].querySelector("td[data-col=report]")).toBeNull();

    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    expect(search).toHaveAttribute("placeholder", "Текст, файл, id, юнит");
    await user.click(search);
    await user.paste("p1-review-critic-parity");
    await waitFor(() => expect(bodyRows()).toHaveLength(10));
    expect(bar).toHaveTextContent("10 из 723 находок");
    // the term replaced whole, as a select-all and a paste do: no page of 50 rendered between the two searches
    await user.tripleClick(search);
    await user.paste("ни-одной-такой-находки");
    expect(await screen.findByText("Нет находок, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Поиск: «ни-одной-такой-находки»")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();
  });

  test("map cand-2, p2-assess-critic-improve#improve-11: a run with rated and unrated findings opens on «Без оценки»; a run none of whose findings is rated — «Без оценки» would be the whole — and one with every finding rated, on «Все»; a view the user chose is kept", async () => {
    // the fixture run holds one verdict, as an operator who has rated one finding
    expect(run.findings.filter((f) => f.verdict)).toHaveLength(1);
    expect(openingFilters(run.findings)).toEqual({ verdict: ["none"] });
    expect(PRESETS.find((p) => p.id === "unrated")?.filters).toEqual(openingFilters(run.findings));
    expect(openingFilters(run.findings.map((f) => ({ ...f, verdict: { verdict: "agree" as const, note: null, at: null } })))).toBeNull();
    // tga/a098a7d4: 1054 findings, none rated — «Без оценки» showed 1054 of 1054 and marked the toolbar as filtered
    expect(openingFilters(run.findings.map((f) => ({ ...f, verdict: null })))).toBeNull();
    const path = runPath(KEY, { view: "findings" });
    const first = renderFindings(app, KEY, path, { slice: "default" });
    await loaded();
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Без оценки$/);
    first.unmount();
    // the user's own choice is his view from then on
    writePref(viewKey(FINDINGS_TABLE, KEY), { filters: {}, search: "" });
    renderFindings(app, KEY, path, { slice: "default" });
    await loaded();
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
  });

  test("4–6: rows expand in place, several at once; the detail's sections; the decision's units; frames; the row menu", async () => {
    const user = userEvent.setup({ delay: null });
    // a page of 10: the walk needs two rows, and every expand, menu and selection re-renders the page (p1 code-1)
    writePref(tableKey(FINDINGS_TABLE), { pageSize: 10 });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await waitFor(() => expect(bodyRows()).toHaveLength(10), { timeout: 4000 });
    const [a, b] = [bodyRows()[0].dataset.rowId as string, bodyRows()[1].dataset.rowId as string];
    await user.click(row(a).querySelector("td[data-col=summary]") as HTMLElement);
    await user.click(row(b).querySelector("td[data-col=summary]") as HTMLElement);
    expect(detail(a)).toBeTruthy();
    expect(detail(b)).toBeTruthy();
    expect(row(a)).toHaveAttribute("aria-expanded", "true");
    const f = run.findings.find((x) => x.id === a) as Finding;
    const headings = within(detail(a))
      .getAllByRole("heading")
      .map((h) => h.textContent);
    expect(new Set(headings).size).toBe(headings.length);
    expect(headings).toContain(SECTION.decision);
    // craft-20: the verdict block has its own heading; the fact line leaves out the severity its row shows
    expect(headings).toContain(SECTION.verdict);
    const facts = detail(a).querySelector("[data-slot=finding-facts]") as HTMLElement;
    expect(facts.querySelector("[data-slot=status-dot]")).toBeNull();
    expect(facts).not.toHaveTextContent(new RegExp(`^${f.severity}`));
    for (const unit of f.units) expect(within(detail(a)).getByRole("link", { name: new RegExp(`^${unit}`) })).toHaveAttribute("href", runPath(KEY, { view: "units", unit }));

    // the row menu: one row, then a selection of two; an item whose object the rows lack is not listed
    fireEvent.contextMenu(row(a));
    let menu = await screen.findByRole("menu");
    const unit = f.unit ?? f.units[0];
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "СвернутьEnter",
      "Оценить…",
      "Скопировать ссылку",
      "Скопировать id",
      ...(f.location ? ["Скопировать место"] : []),
      ...(f.launch ? ["Открыть отчёт"] : []),
      ...(unit ? [`Открыть юнит ${unit}`] : []),
      "Действие по клику",
    ]);
    await user.keyboard("{Escape}");
    await user.click(within(row(a)).getByRole("checkbox"));
    await user.click(within(row(b)).getByRole("checkbox"));
    fireEvent.contextMenu(row(b));
    menu = await screen.findByRole("menu");
    expect(within(menu).getByText("2 находки")).toBeInTheDocument();
    const fb = run.findings.find((x) => x.id === b) as Finding;
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Оценить…", "Скопировать id", ...(f.location || fb.location ? ["Скопировать место"] : []), "Действие по клику"]);
    await user.keyboard("{Escape}");
  });

  test("the row menu of a finding the run wrote itself: no report, so «Открыть отчёт» is not listed — nothing is shown disabled", async () => {
    const own = run.findings.find((f) => !f.launch && f.source === "own") as Finding;
    expect(own).toBeTruthy();
    renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: own.id }));
    await waitFor(() => expect(row(own.id)).toBeTruthy(), { timeout: 4000 });
    fireEvent.contextMenu(row(own.id));
    const menu = await screen.findByRole("menu");
    const items = within(menu).getAllByRole("menuitem").map((i) => i.textContent);
    const unit = own.unit ?? own.units[0];
    expect(items).toEqual(["СвернутьEnter", "Оценить…", "Скопировать ссылку", "Скопировать id", ...(own.location ? ["Скопировать место"] : []), ...(unit ? [`Открыть юнит ${unit}`] : []), "Действие по клику"]);
    expect(items).not.toContain("Открыть отчёт");
    expect(within(menu).queryAllByRole("menuitem").filter((i) => i.getAttribute("aria-disabled") === "true")).toHaveLength(0);
  });

  test("5: a finding's frames open in the viewer, named by the file; Escape returns to the thumbnail", async () => {
    const user = userEvent.setup({ delay: null });
    const framed = run.findings.find((f) => f.frames.length === 2) as Finding;
    renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: framed.id }));
    await waitFor(() => expect(detail(framed.id)).toBeTruthy(), { timeout: 4000 });
    const thumbs = within(detail(framed.id)).getAllByRole("button", { name: /^Открыть кадр / });
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0]).toHaveClass("h-thumb-h", "w-thumb-w");
    await user.click(thumbs[0]);
    const viewer = await screen.findByRole("dialog", { name: framed.frames[0] });
    expect(viewer).toHaveTextContent("1 из 2 кадров");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(thumbs[0]).toHaveFocus());
  });

  test("8: a link opens the finding's page, expands, marks it; filtered out it shows «вне фильтра»; an unknown id is named", async () => {
    const all = runQuery({ rows: run.findings, rowId: (f) => f.id, columns: COLUMNS.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : [])), filters: [], search: null, state: { sort: DEFAULT_SORT, filters: {}, search: "" } }).rows;
    const far = all[8 * 50 + 3];
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: far.id }));
    await loaded();
    await waitFor(() => expect(row(far.id)).toBeTruthy());
    expect(row(far.id)).toHaveAttribute("data-target");
    expect(row(far.id)).toHaveAttribute("aria-expanded", "true");
    expect(detail(far.id)).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 9 из 15");
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("page")).toBe("9"));
    expect(new URLSearchParams(view.probe.location?.search).get("finding")).toBe(far.id);
    view.unmount();

    // the critical slice, written as a count elsewhere would; a minor finding linked into it
    openFindings(KEY, { severity: ["critical"] });
    const minor = run.findings.find((f) => f.severity === "minor") as Finding;
    renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: minor.id }));
    await waitFor(() => expect(row(minor.id)).toBeTruthy(), { timeout: 4000 });
    expect(within(row(minor.id)).getByText("вне фильтра")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent("Вид:Свой набор");
  });

  test("8, improve-13: an id the run does not hold reads the shared not-found line under the toolbar, in its reserved line, with the run's count; «Закрыть» drops `finding=`", async () => {
    const user = userEvent.setup({ delay: null });
    const id = "x#none-1";
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: id }));
    await loaded();
    const line = document.querySelector("[data-slot=finding-missing]") as HTMLElement;
    expect(line).toHaveTextContent(/^Находка x#none-1 не найдена: в этом прогоне 723 находки\.\s*Закрыть$/);
    expect(missingText({ kind: "finding", count: run.findings.length }, id).split(" ")).toHaveLength(9);
    // the table kit's notice slot, under the toolbar as «Журнал» and «Соглашения» put theirs at the list's top
    // (design-17), there from the first paint at its reserved 28 px (Strict 1)
    const notice = line.closest("[data-slot=table-notice]") as HTMLElement;
    expect(notice.previousElementSibling).toHaveAttribute("data-slot", "adaptive-toolbar");
    await applyStylesheet();
    expect(usedBlockSize(notice)).toBe(28);
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("finding")).toBeNull());
    expect(document.querySelector("[data-slot=finding-missing]")).toBeNull();
    // the button goes with the line: focus lands on the table's Tab stop
    expect(document.activeElement).toBe(bodyRows()[0]);
    view.unmount();
  });

  test("2: a run with no findings that is over says so, with no table", async () => {
    renderFindings(app, keyOf(INIT), runPath(keyOf(INIT), { view: "findings" }));
    expect(await screen.findByText("В папке прогона нет находок")).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(0);
  });
});

describe("what the row says whole the opened row does not repeat, at the shell's boxes (p3-assess-craft-findings#craft-5, design-10)", () => {
  afterEach(() => vi.restoreAllMocks());
  const base = run.findings.find((f) => f.rule && f.fix && !f.frames.length && f.severity) as Finding;
  const LINE = "The status bar keeps «обновлено 5 мин назад» after the connection is lost.";
  /** jsdom lays nothing out: the table's box at `viewport`, and each sentence's cell at the room the columns leave it —
   * the cell less its padding, the row's chevron (20 px) and its gap —, its text at the platform face's width. */
  function shape(viewport: 1440 | 900 | 800) {
    const box = viewport === 1440 ? REGION_1440 : viewport - SCROLLBAR - 2 * 16;
    const widths = mergeWidths(COLUMNS, null);
    const fixed = placeColumns(COLUMNS, null, { box, widths }).filter((p) => p.visible).reduce((s, p) => s + (p.column.width ?? 0), 0);
    const room = box - FRAME - SELECT_WIDTH - fixed - CELL_PAD - 26;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-region" ? box : this.dataset.slot === "cut-cell" ? room : 0;
    });
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "cut-cell" ? Math.max(room, textWidth(this.textContent ?? "")) : 0;
    });
    return room;
  }
  const open = (f: Finding) => renderFindingsRun(app, { ...run, project: "admin", version: 1, findings: [f] } as LoadedRun, runPath(KEY, { view: "findings", finding: f.id }));
  const headings = (f: Finding) => within(detail(f.id)).getAllByRole("heading").map((h) => h.textContent);

  test("a sentence the cell shows whole at 1440 — and at 900, where the id gives it its width (p4 craft-2) — and cuts at 800: «Наблюдение» goes at 1440 and reads whole at 800", () => {
    const f: Finding = { ...base, summary: LINE, observation: LINE };
    expect(textWidth(LINE)).toBeLessThanOrEqual(shape(900));
    vi.restoreAllMocks();
    expect(textWidth(LINE)).toBeLessThanOrEqual(shape(1440));
    const wide = open(f);
    expect(headings(f)).not.toContain(SECTION.observation);
    expect(headings(f)).toContain(SECTION.fix);
    wide.unmount();
    vi.restoreAllMocks();
    expect(textWidth(LINE)).toBeGreaterThan(shape(800));
    open(f);
    expect(headings(f)).toContain(SECTION.observation);
    expect(within(detail(f.id)).getByRole("heading", { name: SECTION.observation }).closest("section")).toHaveTextContent(LINE);
  });

  test("an observation that says more than the row's sentence stays, however wide the cell", () => {
    shape(1440);
    const f: Finding = { ...base, summary: LINE, observation: `${LINE} The age counts from the last write.` };
    open(f);
    expect(headings(f)).toContain(SECTION.observation);
  });

  test("p4-review-critic-craft-3#craft-2: at 900 the row says the state and the opened row names the id whole; at 1440 the row holds both", () => {
    const f: Finding = { ...base, effectiveStatus: "candidate", decision: "candidate", units: [], unit: null, why: null, duplicateOf: null, repeatedBy: null };
    const facts = () => detail(f.id).querySelector("[data-slot=finding-facts]");
    shape(1440);
    const wide = open(f);
    expect(row(f.id).querySelector("td[data-col=id]")).not.toBeNull();
    expect(facts()).not.toHaveTextContent(f.id);
    wide.unmount();
    vi.restoreAllMocks();
    shape(900);
    open(f);
    expect(row(f.id).querySelector("td[data-col=id]")).toBeNull();
    expect(row(f.id).querySelector("td[data-col=state]")).toHaveTextContent("кандидат");
    expect(facts()).toHaveTextContent(new RegExp(`^id ${f.id}`));
    expect(headings(f)).not.toContain(SECTION.decision);
  });

  test("p4-review-critic-craft-3#craft-4: on a closed run a finding the operator rates in «Без оценки» can be put in its place — the strip stands under that view, and under no other", async () => {
    const user = userEvent.setup({ delay: null });
    const [a, b] = run.findings.filter((f) => f.launch && f.verdict === null);
    const closed = { ...run, project: "admin", version: 1, closed: true, findings: [a, b] } as LoadedRun;
    const strip = () => document.querySelector("[data-slot=held-strip]");
    writePref(viewKey(FINDINGS_TABLE, KEY), { filters: {}, search: "" });
    const all = renderFindingsRun(app, closed, runPath(KEY, { view: "findings" }));
    expect(strip()).toBeNull();
    all.unmount();
    writePref(viewKey(FINDINGS_TABLE, KEY), { filters: { verdict: ["none"] }, search: "" });
    renderFindingsRun(app, closed, runPath(KEY, { view: "findings", finding: a.id }));
    // its line is there before a row leaves, so the first verdict moves nothing (Strict 1)
    expect(strip()).toBeEmptyDOMElement();
    await user.click(within(detail(a.id)).getByRole("button", { name: "согласен" }));
    await user.click(within(detail(a.id)).getByRole("button", { name: "согласен" }));
    row(b.id).focus();
    await user.keyboard("1");
    expect(within(row(b.id)).getByText("вне фильтра")).toBeInTheDocument();
    await user.click(within(strip() as HTMLElement).getByRole("button", { name: "1 находка вне фильтра · убрать" }));
    expect(bodyRows().map((r) => r.dataset.rowId)).toEqual([a.id]);
    expect(strip()).toBeEmptyDOMElement();
  });

  test("where the operator hid «Состояние», the opened row says the run's decision; where the row shows it, the row does", () => {
    const f: Finding = { ...base, effectiveStatus: "candidate", decision: "candidate", units: [], unit: null, why: null, duplicateOf: null, repeatedBy: null };
    shape(1440);
    const wide = open(f);
    expect(row(f.id).querySelector("td[data-col=state]")).toHaveTextContent("кандидат");
    expect(headings(f)).not.toContain(SECTION.decision);
    wide.unmount();
    writePref(tableKey(FINDINGS_TABLE), { columns: toggleColumn(COLUMNS, null, "state", false) });
    open(f);
    expect(row(f.id).querySelector("td[data-col=state]")).toBeNull();
    expect(within(detail(f.id)).getByRole("heading", { name: SECTION.decision }).closest("section")).toHaveTextContent(FINDING_STATUS.candidate.full);
  });

  test("p3-assess-critic-improve#improve-2, design-3: «Без оценки» filters with no «Оценка» control, and keeps its name beside a report", () => {
    const [a, b] = run.findings.filter((f) => f.launch && f.verdict === null);
    const other = run.findings.find((f) => f.launch && f.launch !== a.launch) as Finding;
    const rated: Finding = { ...b, verdict: { verdict: "agree", note: null, at: null } };
    writePref(viewKey(FINDINGS_TABLE, KEY), { filters: { verdict: ["none"], report: [a.launch as string] }, search: "" });
    renderFindingsRun(app, { ...run, project: "admin", version: 1, findings: [a, rated, other] } as LoadedRun, runPath(KEY, { view: "findings" }));
    expect(screen.queryByRole("combobox", { name: /^Оценка/ })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Без оценки$/);
    expect(bodyRows().map((r) => r.dataset.rowId)).toEqual([a.id]);
  });
});

describe("the finding article (BLOCKS → FindingDetail) at the production shape", () => {
  const base = run.findings.find((f) => f.rule && f.fix && f.question && f.observation && f.location && f.severity) as Finding;
  const open = run.findings.find((f) => f.source === "open") as Finding;
  const article = (f: Finding) =>
    render(
      <UiProvider>
        <MemoryRouter>
          <FindingArticle run={run} finding={f} now={NOW} />
        </MemoryRouter>
      </UiProvider>,
    );

  test("a split text: four sections in reading order, the fix with its command; never a section twice", () => {
    expect(textSections(base).map((s) => s.title)).toEqual([SECTION.observation, SECTION.fix, SECTION.question, SECTION.rule]);
    expect(textSections(base)[1].text).toBe(`\`/impeccable ${base.fixCommand}\` — ${base.fix}`);
    article(base);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    // the frames follow the text in its own column (map craft-8), then the side column's decision and verdict
    expect(headings).toEqual([SECTION.observation, SECTION.fix, SECTION.question, SECTION.rule, ...(base.frames.length ? [SECTION.frames] : []), SECTION.decision, ...(base.verdict ? [SECTION.verdict] : [])]);
    expect(screen.getByText(base.location as string)).toBeInTheDocument();
  });

  test("craft-20: the critic's enums read in Russian with the raw value in the title; standalone, the severity stays; a saved verdict under «Ваша оценка»", () => {
    expect(enumFact(CONFIDENCE, FACT.confidence, "med")).toEqual({ text: "критик скорее уверен", title: "уверенность критика: med — критик скорее уверен в находке" });
    expect(enumFact(CAUSE, FACT.cause, "component")).toEqual({ text: "правка в общем компоненте", title: "охват правки: component — правка в общем компоненте: меняются все его экраны" });
    expect(enumFact(CAUSE, FACT.cause, "elsewhere")).toEqual({ text: "охват правки elsewhere", title: "охват правки: elsewhere" });
    expect(Object.keys(CONFIDENCE)).toEqual(["high", "med", "low"]);
    expect(Object.keys(CAUSE)).toEqual(["local", "component", "token", "conceptual"]);
    const f = { ...base, confidence: "med", cause: "component", verdict: { verdict: "agree" as const, note: null, at: new Date(NOW).toISOString() } };
    article(f);
    const facts = document.querySelector("[data-slot=finding-facts]") as HTMLElement;
    expect(within(facts).getByText("критик скорее уверен")).toHaveAttribute("title", "уверенность критика: med — критик скорее уверен в находке");
    expect(within(facts).getByText("правка в общем компоненте")).toHaveAttribute("title", "охват правки: component — правка в общем компоненте: меняются все его экраны");
    expect(facts).not.toHaveTextContent(/\bmed\b|\bcomponent\b/);
    expect(within(facts).getByText(base.severity as string)).toBeInTheDocument();
    const verdict = screen.getByRole("heading", { name: SECTION.verdict }).parentElement as HTMLElement;
    expect(verdict).toHaveTextContent(/^Ваша оценкасогласен · 19:41 МСК$/);
  });

  test("craft-20: as a row's detail the fact line leaves out the severity the row shows", () => {
    render(
      <UiProvider>
        <MemoryRouter>
          <FindingArticle run={run} finding={base} now={NOW} inRow />
        </MemoryRouter>
      </UiProvider>,
    );
    const facts = document.querySelector("[data-slot=finding-facts]") as HTMLElement;
    expect(within(facts).queryByText(base.severity as string)).toBeNull();
    expect(facts.firstElementChild).not.toHaveTextContent(/^·/);
  });

  test("an unsplit line: one «Текст находки»; no severity or place reads «не записано»", () => {
    expect(textSections(open)).toEqual([{ title: SECTION.whole, text: open.observation }]);
    article(open);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual([SECTION.whole, SECTION.decision]);
    const facts = document.querySelector("[data-slot=finding-facts]") as HTMLElement;
    expect(within(facts).getAllByText("не записано")).toHaveLength(2);
  });

  test("a loose line shows its raw text alone", () => {
    const raw = "craft-9 major — the toolbar wraps on the units page when the filters hold values";
    expect(textSections({ ...base, rule: null, fix: null, fixCommand: null, question: null, observation: null, raw })).toEqual([{ title: SECTION.whole, text: raw }]);
  });

  test("a text of 1 920 characters keeps every character at the reading measure; 8 frames in reserved boxes", () => {
    const long = `${Array.from({ length: 30 }, (_, i) => `Sentence ${i + 1} of the observation, as the critic wrote it, about src/web/file-${i}.tsx and its state.`).join(" ").slice(0, 1919)}.`;
    expect(long).toHaveLength(1920);
    const frames = Array.from({ length: 8 }, (_, i) => `p1-final-findings-${i + 1}.png`);
    article({ ...base, observation: long, frames });
    const text = document.querySelector("[data-slot=finding-text]") as HTMLElement;
    const observation = text.querySelector("[data-slot=running-text]") as HTMLElement;
    expect(observation.textContent).toBe(long);
    expect(observation).toHaveClass("max-w-measure");
    const thumbs = screen.getAllByRole("button", { name: /^Открыть кадр / });
    expect(thumbs).toHaveLength(8);
    for (const t of thumbs) expect(t).toHaveClass("h-thumb-h", "w-thumb-w");
    expect(screen.getByRole("heading", { name: SECTION.frames })).toBeInTheDocument();
  });
});
