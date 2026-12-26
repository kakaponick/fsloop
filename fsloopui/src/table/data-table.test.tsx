// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, Profiler, useState, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { applyStylesheet, ringRoom, usedBlockSize } from "../app/layout-testing.ts";
import { forceColours } from "../ui/forced-colours-testing.ts";
import { OPEN_FRAME } from "../ui/marks.tsx";
import { revealIn } from "../ui/reveal.ts";
import { UiProvider } from "../ui/provider.tsx";
import { observeResizes } from "../ui/resize-testing.ts";
import { drawnShadows, LIGHT } from "../ui/test-marks.ts";
import { COLLAPSE_BLOCKED, collapseAllLabel } from "./collapse-all.tsx";
import { columnMoveText, RESET_COLUMNS } from "./columns-menu.tsx";
import { arrivedText, DataTable, selectAllText, type DataTableProps, type TableColumn, type TableHandle } from "./data-table.tsx";
import { filterSummary, presetFills } from "./filters.tsx";
import type { FilterDef, Preset, SearchDef } from "./query.ts";
import { copyAction, type RowAction } from "./row-menu.tsx";
import { SearchBox } from "./search.tsx";
import { StatusBar, StripCount } from "./status-bar.tsx";
import { AdaptiveToolbar, FLEX_CAP } from "./toolbar.tsx";

interface F {
  id: string;
  severity: "critical" | "major" | "minor";
  status: "candidate" | "in-progress" | "fixed";
  report: string;
  units: string[];
  text: string;
}

const SEV = { critical: 0, major: 1, minor: 2 } as const;

/** 60 findings: i % 10 = 0 critical, else i % 3 = 0 major, else minor; status by i % 3. */
const make = (n: number, from = 0): F[] =>
  Array.from({ length: n }, (_, k) => {
    const i = k + from;
    return {
      id: `f-${String(i + 1).padStart(3, "0")}`,
      severity: i % 10 === 0 ? "critical" : i % 3 === 0 ? "major" : "minor",
      status: (["candidate", "in-progress", "fixed"] as const)[i % 3],
      report: `report-${i % 5}`,
      units: i % 4 === 0 ? [`u${(i % 8) + 1}`] : [],
      text: `Finding ${i + 1} breaks the rule of the row ${"long ".repeat(i % 7)}`.trim(),
    };
  });
const ROWS = make(60);
/** The first 20: a walk that needs no second page renders 20 rows, not 50, on each of its re-renders (p1 code-1). */
const FEW = ROWS.slice(0, 20);

const COLUMNS: TableColumn<F>[] = [
  { id: "severity", label: "Серьёзность", width: 112, rank: (r) => SEV[r.severity], cell: (r) => r.severity, text: (r) => r.severity },
  { id: "id", label: "ID", width: 84, primary: true, rank: (r) => r.id, cell: (r, c) => c.hl(r.id), text: (r) => r.id },
  { id: "summary", label: "Находка", min: 240, cell: (r, c) => c.hl(r.text), text: (r) => r.text },
  { id: "report", label: "Отчёт", width: 160, resizable: true, min: 96, max: 360, rank: (r) => r.report, cell: (r) => r.report, text: (r) => r.report },
  { id: "state", label: "Состояние", width: 136, rank: (r) => r.status, cell: (r) => r.status, text: (r) => r.status },
  { id: "location", label: "Место", width: 200, hidden: true, cell: () => "src/x.tsx" },
];

/** The same columns, «Серьёзность» with its glossary on the header's dotted term (ui → Glossary). */
const GLOSSED: TableColumn<F>[] = [{ ...COLUMNS[0], glossary: [{ value: "critical", meaning: "ломает работу или данные: читать первой" }] }, ...COLUMNS.slice(1)];

const UNIT_OPTIONS =Array.from({ length: 8 }, (_, i) => ({ value: `u${i + 1}`, label: `u${i + 1}` }));
const FILTERS: FilterDef<F>[] = [
  { id: "severity", label: "Серьёзность", values: (r) => [r.severity], options: (["critical", "major", "minor"] as const).map((v) => ({ value: v, label: v })) },
  { id: "status", label: "Состояние", values: (r) => [r.status], options: (["candidate", "in-progress", "fixed"] as const).map((v) => ({ value: v, label: v })) },
  { id: "unit", label: "Юнит", values: (r) => r.units, options: UNIT_OPTIONS, placeholder: "Найти юнит" },
];
const PRESETS: Preset[] = [
  { id: "all", label: "Все", filters: {} },
  { id: "fix", label: "В исправление", filters: { status: ["in-progress", "fixed"] } },
  { id: "cand", label: "Кандидаты", filters: { status: ["candidate"] } },
];
const SEARCH: SearchDef<F> = { identifiers: (r) => [r.id, ...r.units], text: (r) => [r.text], placeholder: "Текст, id, юнит" };

const openReport = vi.fn();
const rate = vi.fn();
const ACTIONS: RowAction<F>[] = [
  copyAction<F>("copy-id", "id", (r) => r.id),
  { id: "report", label: "Открыть отчёт", scope: "single", group: 2, run: (rows) => openReport(rows.map((r) => r.id)) },
  { id: "rate", label: (rows) => `Оценить ${rows.length} находки…`, scope: "multi", group: 2, run: (rows) => rate(rows.map((r) => r.id)) },
];

const NOUN = { forms: NOUNS.finding, gender: "f" as const };

function view(p: Partial<DataTableProps<F>> = {}) {
  return (
    <DataTable<F>
      id="findings"
      runKey="tga/a098a7d4"
      label="Находки"
      rows={ROWS}
      rowId={(r) => r.id}
      rowTitle={(r) => `${r.id} ${r.text}`}
      noun={NOUN}
      columns={COLUMNS}
      filters={FILTERS}
      presets={PRESETS}
      search={SEARCH}
      actions={ACTIONS}
      detail={(r) => <p>Деталь {r.id}</p>}
      empty={{ form: "not-yet", step: "review" }}
      {...p}
    />
  );
}

/** Inside the provider every screen stands in; a rerender keeps it. */
const renderUi = (ui: ReactElement) => render(ui, { wrapper: UiProvider });
const wheel = (el: HTMLElement, deltaY: number, timeStamp: number) => {
  const event = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true });
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  fireEvent(el, event);
};

const row = (id: string) => document.querySelector<HTMLTableRowElement>(`tr[data-row-id="${id}"]`) as HTMLTableRowElement;
const pageIds = () => [...document.querySelectorAll<HTMLTableRowElement>("tr[data-row-id]")].map((tr) => tr.dataset.rowId);
const stored = (key: string) => JSON.parse(window.localStorage.getItem(`fsloopui:${key}`) ?? "null");
const header = (name: string) => screen.getByRole("columnheader", { name: new RegExp(name) });

beforeEach(() => {
  openReport.mockReset();
  rate.mockReset();
});
// a stubbed ResizeObserver (the toolbar's and «по экрану»'s measuring tests) never reaches the next test: the library's
// tooltip calls `unobserve`, which the stubs lack
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("states (rules/ui → Tables 2, Strict 1–2; Conventions 14, 15)", () => {
  test("first load: «Загрузка…» with a spinner framed over the table's place; the strip's and the status bar's lines are already there", () => {
    const { rerender, container } = renderUi(view({ rows: null }));
    const loading = screen.getByRole("status");
    expect(loading).toHaveTextContent("Загрузка…");
    expect(loading).toHaveClass("size-full", "border", "border-border", "rounded-md");
    expect(container.querySelector("[data-slot=table-region]")).toContainElement(loading);
    expect(container.querySelector("[data-slot=skeleton]")).toBeNull();
    const bar = container.querySelector("[data-slot=status-bar]");
    const strip = container.querySelector("[data-slot=held-strip]");
    expect(bar).toHaveClass("h-8", "shrink-0");
    expect(strip).toHaveClass("h-strip", "shrink-0");
    // craft-7: a filter's trigger hugs its value (table #11, ui → Widths) — no box estimated from its letters
    const item = (id: string) => container.querySelector(`[data-toolbar-item="${id}"]`) as HTMLElement;
    for (const id of ["filter-severity", "filter-status", "filter-unit"]) {
      expect(item(id).style.minWidth).toBe("");
      expect(item(id).querySelector("[data-slot=toolbar-sizer]")).toBeNull();
      expect(item(id)).not.toHaveClass("[&>*]:w-full");
    }
    // «Вид» alone keeps a reserve, because a filter changed by hand turns it «Свой набор» and would push the filter
    // clicked: the measured box of its widest value — each value an invisible sizer in the trigger's chrome, drawn as
    // generated content — and the trigger fills it
    const sizers = () => [...item("preset").querySelectorAll<HTMLElement>("[data-slot=toolbar-sizer]")];
    expect(sizers().map((s) => [s.dataset.field, s.dataset.value])).toEqual([
      ["Вид:", "Все"],
      ["Вид:", "В исправление"],
      ["Вид:", "Кандидаты"],
      ["Вид:", "Свой набор"],
    ]);
    for (const s of sizers()) {
      expect(s).toHaveClass("invisible", "pl-2.5", "pr-2", "gap-1.5", "border", "text-sm");
      expect(s).toHaveAttribute("aria-hidden", "true");
      expect(s.textContent).toBe("");
    }
    expect(item("preset").style.minWidth).toBe("");
    expect(item("preset")).toHaveClass("grid", "[&>*]:[grid-area:1/1]", "[&>*]:w-full");
    rerender(view());
    expect(sizers()).toHaveLength(4);
    // the loaded table lands in the same boxes
    expect(container.querySelector("[data-slot=status-bar]")).toHaveClass("h-8");
    expect(screen.queryByText("Загрузка…")).toBeNull();
    expect(pageIds()).toHaveLength(50);
  });

  test("not yet: the stage that fills the table", () => {
    renderUi(view({ rows: [] }));
    expect(screen.getByText("Находок ещё нет — они появятся на этапе «ревью»")).toBeInTheDocument();
  });

  test("filtered to none: the active filters and «Сбросить фильтры»", async () => {
    const user = userEvent.setup();
    renderUi(view());
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "zzz");
    expect(screen.getByText("Нет находок, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Поиск: «zzz»")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    expect(pageIds()).toHaveLength(50);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("");
    // f47's debt, p4 craft-31: focus goes on from the search, not from the page's body
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
  });

  test("a part that failed: its message in the table's place, with «Повторить»", async () => {
    const retry = vi.fn();
    renderUi(view({ rows: null, failed: { what: "Список находок", cause: "run.json занят другим процессом", onRetry: retry } }));
    expect(screen.getByText("Список находок не прочитан: run.json занят другим процессом")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Повторить" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  test("late parts keep their box: the clear button, the key cap and the sort icons are laid out before they show", () => {
    const { container } = renderUi(view());
    expect(container.querySelector("[data-slot=search-clear-box]")).toHaveClass("invisible", "size-6");
    expect(container.querySelector("[data-slot=table-search] kbd")?.parentElement).not.toHaveClass("invisible");
    for (const name of ["Серьёзность", "ID", "Отчёт", "Состояние"]) expect(within(header(name)).getByRole("button").querySelector("svg")).not.toBeNull();
    expect(container.querySelector("[data-slot=held-strip]")).toBeEmptyDOMElement();
  });
});

describe("columns (table #3, #10, #15; rules/ui → Tables 5)", () => {
  test("fixed widths reach head and cell through one colgroup; one column is width-free; the table's floor is their sum", () => {
    const { container } = renderUi(view());
    const cols = [...container.querySelectorAll("colgroup col")].map((c) => [(c as HTMLElement).dataset.col ?? "select", (c as HTMLElement).style.width]);
    // the margin column takes the theme's `w-margin` (cand-9); the others their widths
    expect(container.querySelector("colgroup col")).toHaveClass("w-margin");
    expect(cols).toEqual([
      ["select", ""],
      ["severity", "112px"],
      ["id", "84px"],
      ["summary", ""],
      ["report", "160px"],
      ["state", "136px"],
    ]);
    expect(container.querySelector("table")).toHaveClass("table-fixed");
    expect((container.querySelector("table") as HTMLElement).style.minWidth).toBe(`${24 + 112 + 84 + 240 + 160 + 136}px`);
  });

  test("a cell is one line, truncated, its full text in its title", () => {
    renderUi(view());
    const cell = within(row("f-007")).getByText(/^Finding 7/).closest("div") as HTMLElement;
    expect(cell).toHaveClass("truncate");
    expect(cell).toHaveAttribute("title", ROWS[6].text);
  });

  test("p4-review-critic-craft#craft-30: in forced colours the focused resize handle keeps an outline the system colours; outside them its hairline alone", async () => {
    renderUi(view());
    const handle = document.querySelector("[data-slot=resize-handle]") as HTMLElement;
    act(() => handle.focus());
    await applyStylesheet();
    expect(getComputedStyle(handle).outlineStyle).toBe("none");
    forceColours();
    expect([getComputedStyle(handle).outlineStyle, getComputedStyle(handle).outlineWidth]).toEqual(["solid", "2px"]);
  });

  test("a resizable column: the handle is always there, nudged by keyboard, clamped, kept per table, reset by a double click", async () => {
    // gap 14 (f10; tests 10): the handle's 22 steps re-render every row; three rows hold the property, not sixty
    const user = userEvent.setup({ delay: null });
    const { container } = renderUi(view({ rows: ROWS.slice(0, 3) }));
    const handle = screen.getByRole("separator", { name: "Ширина столбца «Отчёт»" });
    expect(screen.getAllByRole("separator")).toHaveLength(1);
    expect(handle.firstElementChild).toHaveClass("w-px", "bg-border");
    handle.focus();
    await user.keyboard("{ArrowRight}");
    expect(handle).toHaveAttribute("aria-valuenow", "176");
    expect(stored("table:findings").widths).toEqual({ report: 176 });
    expect((container.querySelector('col[data-col="report"]') as HTMLElement).style.width).toBe("176px");
    for (let i = 0; i < 20; i++) await user.keyboard("{ArrowRight}");
    expect(handle).toHaveAttribute("aria-valuenow", "360");
    await user.dblClick(handle);
    expect(handle).toHaveAttribute("aria-valuenow", "160");
    expect(stored("table:findings").widths).toEqual({});
  });

  test("a drag on the handle resizes and does not sort", async () => {
    // the gesture is ui-sdk's `bindDrag` (code-5): a pointer pressed on the handle and moved, wherever it goes
    const user = userEvent.setup();
    renderUi(view());
    const handle = screen.getByRole("separator", { name: "Ширина столбца «Отчёт»" });
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 100 } },
      { target: document.body, coords: { clientX: 140 } },
    ]);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "200"));
    await user.pointer({ keys: "[/MouseLeft]", target: document.body, coords: { clientX: 140 } });
    expect(stored("table:findings").widths).toEqual({ report: 200 });
    expect(header("Отчёт")).toHaveAttribute("aria-sort", "none");
  });

  test("the columns menu shows, hides, reorders by keyboard, switches the page split, and resets only when something differs", async () => {
    const user = userEvent.setup();
    renderUi(view());
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).queryByRole("button", { name: "Сбросить настройки таблицы" })).toBeNull();
    expect(within(menu).getByText("всегда виден")).toBeInTheDocument();
    await user.click(within(menu).getByRole("checkbox", { name: "Состояние" }));
    expect(screen.queryByRole("columnheader", { name: /Состояние/ })).toBeNull();
    await user.click(within(menu).getByRole("checkbox", { name: "Место" }));
    expect(header("Место")).toBeInTheDocument();
    within(menu).getByRole("checkbox", { name: "Серьёзность" }).focus();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    const heads = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(heads.slice(1, 3)).toEqual(["ID", "Серьёзность"]);
    await user.click(within(menu).getByRole("switch", { name: "Делить строки на страницы" }));
    expect(pageIds()).toHaveLength(60);
    expect(screen.queryByRole("navigation", { name: "Страницы" })).toBeNull();
    await user.click(within(menu).getByRole("button", { name: "Сбросить настройки таблицы" }));
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "Серьёзность", "ID", "Находка", "Отчёт", "Состояние"]);
    expect(pageIds()).toHaveLength(50);
  });
});

describe("sort (table #2)", () => {
  test("a header sorts descending first, then flips; its state shows and persists per table", async () => {
    const user = userEvent.setup();
    const { unmount } = renderUi(view());
    // code-46: the sort control is `@/ui`'s Button in its header variant, never a bare library button
    expect(screen.getByRole("button", { name: "Сортировать: ID" })).toHaveAttribute("data-variant", "header");
    await user.click(screen.getByRole("button", { name: "Сортировать: ID" }));
    expect(header("ID")).toHaveAttribute("aria-sort", "descending");
    expect(pageIds()[0]).toBe("f-060");
    await user.click(screen.getByRole("button", { name: "Сортировать: ID" }));
    expect(header("ID")).toHaveAttribute("aria-sort", "ascending");
    await user.click(screen.getByRole("button", { name: "Сортировать: Серьёзность" }));
    expect(header("Серьёзность")).toHaveAttribute("aria-sort", "descending");
    expect(header("ID")).toHaveAttribute("aria-sort", "none");
    expect(stored("table:findings").sort).toEqual({ id: "severity", desc: true });
    unmount();
    renderUi(view());
    expect(header("Серьёзность")).toHaveAttribute("aria-sort", "descending");
  });
});

describe("selection (table #5; the design check)", () => {
  test("a checkbox, a Shift range, Ctrl on a row; never a plain click", async () => {
    const user = userEvent.setup();
    renderUi(view());
    const box = (id: string) => within(row(id)).getByRole("checkbox");
    await user.click(box("f-001"));
    await user.keyboard("{Shift>}");
    await user.click(box("f-004"));
    await user.keyboard("{/Shift}");
    expect(["f-001", "f-002", "f-003", "f-004"].every((id) => row(id).dataset.state === "selected")).toBe(true);
    expect(row("f-005").dataset.state).toBeUndefined();
    await user.keyboard("{Control>}");
    await user.click(within(row("f-006")).getByText("f-006"));
    await user.keyboard("{/Control}");
    expect(row("f-006").dataset.state).toBe("selected");
    await user.click(within(row("f-008")).getByText("f-008"));
    expect(row("f-008").dataset.state).toBeUndefined();
    expect(screen.getByRole("checkbox", { name: "Выбрать все 60 находок по фильтрам" })).toHaveAttribute("aria-checked", "mixed");
  });

  test("drag over the checkbox column selects the rows it crosses", async () => {
    // the gesture is ui-sdk's `bindDrag` (code-5), the pointer captured: the row crossed is the one under the pointer,
    // which jsdom, laying nothing out, is told — 32 px a row from the top
    const user = userEvent.setup();
    renderUi(view());
    const cell = (id: string) => within(row(id)).getByRole("checkbox").closest("td") as HTMLElement;
    const under = (_x: number, y: number) => row(`f-${String(Math.floor(y / 32) + 1).padStart(3, "0")}`);
    Object.defineProperty(document, "elementFromPoint", { value: under, configurable: true });
    try {
      await user.pointer([
        { keys: "[MouseLeft>]", target: cell("f-002"), coords: { clientX: 12, clientY: 40 } },
        { target: cell("f-003"), coords: { clientX: 12, clientY: 72 } },
        { target: cell("f-005"), coords: { clientX: 12, clientY: 140 } },
        { keys: "[/MouseLeft]", target: cell("f-005"), coords: { clientX: 12, clientY: 140 } },
      ]);
      await user.pointer({ target: cell("f-007"), coords: { clientX: 12, clientY: 200 } });
      expect(pageIds().filter((id) => row(id as string).dataset.state === "selected")).toEqual(["f-002", "f-003", "f-004", "f-005"]);
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    }
  });

  test("p2-assess-critic-improve#improve-3: select-all names the set it acts on — every row the filters keep, on every page, not the page shown — and takes exactly that set; a search clears the selection", async () => {
    const user = userEvent.setup();
    const first = renderUi(view());
    // 60 rows the filters keep, 50 of them on the page: the name counts the 60
    expect(pageIds()).toHaveLength(50);
    const all = screen.getByRole("checkbox", { name: "Выбрать все 60 находок по фильтрам" });
    await user.click(all);
    expect(all).toHaveAttribute("aria-checked", "true");
    fireEvent.contextMenu(row("f-002"));
    expect(within(await screen.findByRole("menu")).getByText("60 находок")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    first.unmount();
    // a filter narrows the set: the name follows it, and the box takes those rows and no others
    window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters: { severity: ["critical"] }, search: "" }));
    renderUi(view());
    const six = screen.getByRole("checkbox", { name: "Выбрать все 6 находок по фильтрам" });
    await user.click(six);
    expect(pageIds().every((id) => row(id as string).dataset.state === "selected")).toBe(true);
    fireEvent.contextMenu(row("f-011"));
    expect(within(await screen.findByRole("menu")).getByText("6 находок")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("f-01");
    expect(screen.getByRole("checkbox", { name: "Выбрать 1 находку по фильтрам" })).toHaveAttribute("aria-checked", "false");
  });
});

describe("the row menu and the pin (table #4, #13; rules/ui → Tables 4)", () => {
  test("one row: its title in the header and the single items; the row it opened on is marked", async () => {
    renderUi(view());
    fireEvent.contextMenu(row("f-002"));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText(`f-002 ${ROWS[1].text}`)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["ОткрытьEnter", "Скопировать id", "Открыть отчёт", "Действие по клику"]);
    expect(row("f-002")).toHaveAttribute("data-menu");
  });

  test("an item hides on a row whose object can never exist, and shows on a row that has it (table #4)", async () => {
    const openUnit = vi.fn();
    const withUnit: RowAction<F> = { id: "unit", label: "Открыть юнит", scope: "single", group: 2, hidden: (rows) => rows.every((r) => !r.units.length), run: (rows) => openUnit(rows[0].id) };
    renderUi(view({ actions: [...ACTIONS, withUnit] }));
    // f-002 (i = 1) has no unit; f-005 (i = 4) has u5
    fireEvent.contextMenu(row("f-002"));
    let menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Открыть юнит" })).toBeNull();
    expect(within(menu).queryAllByRole("menuitem", { hidden: true }).filter((i) => i.getAttribute("aria-disabled") === "true")).toEqual([]);
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.contextMenu(row("f-005"));
    menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Открыть юнит" }));
    expect(openUnit).toHaveBeenCalledWith("f-005");
  });

  test("a selection: the count in the header, the multi items, every selected row the table knows", async () => {
    const user = userEvent.setup();
    const { rerender } = renderUi(view({ rows: FEW }));
    for (const id of ["f-001", "f-002", "f-003"]) await user.click(within(row(id)).getByRole("checkbox"));
    fireEvent.contextMenu(row("f-002"));
    let menu = await screen.findByRole("menu");
    expect(within(menu).getByText("3 находки")).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Скопировать id", "Оценить 3 находки…", "Действие по клику"]);
    await user.click(within(menu).getByRole("menuitem", { name: "Оценить 3 находки…" }));
    expect(rate).toHaveBeenCalledWith(["f-001", "f-002", "f-003"]);
    // a selected row the data no longer holds degrades the header
    rerender(view({ rows: FEW.filter((r) => r.id !== "f-001") }));
    fireEvent.contextMenu(row("f-002"));
    menu = await screen.findByRole("menu");
    expect(within(menu).getByText("2 из 3 находок")).toBeInTheDocument();
  });

  test("a left click and Enter run the pinned item; the default pin is «Открыть»; another pin is kept in the browser", async () => {
    const user = userEvent.setup();
    const { unmount } = renderUi(view());
    await user.click(within(row("f-001")).getByText("f-001"));
    expect(row("f-001")).toHaveAttribute("aria-expanded", "true");
    fireEvent.contextMenu(row("f-003"));
    const menu = await screen.findByRole("menu");
    within(menu).getByRole("menuitem", { name: "Действие по клику" }).focus();
    await user.keyboard("{ArrowRight}");
    await user.click(await screen.findByRole("menuitemradio", { name: "Открыть отчёт" }));
    expect(stored("table:findings").pin).toBe("report");
    unmount();
    renderUi(view());
    await user.click(within(row("f-004")).getByText("f-004"));
    expect(openReport).toHaveBeenCalledWith(["f-004"]);
    row("f-005").focus();
    await user.keyboard("{Enter}");
    expect(openReport).toHaveBeenLastCalledWith(["f-005"]);
    expect(row("f-004")).toHaveAttribute("aria-expanded", "false");
  });
});

describe("rows expand in place (rules/ui → Tables 3, Live data 3)", () => {
  test("under the row across the table's width, several open at once, reported for the URL, kept through a refresh", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = renderUi(view({ onOpenChange }));
    await user.click(within(row("f-001")).getByText("f-001"));
    await user.click(within(row("f-003")).getByText("f-003"));
    expect(onOpenChange).toHaveBeenLastCalledWith(["f-001", "f-003"]);
    const detail = document.querySelector('tr[data-detail-for="f-001"]') as HTMLElement;
    expect(detail.previousElementSibling).toBe(row("f-001"));
    expect(detail.querySelector("td")).toHaveAttribute("colspan", "6");
    rerender(view({ onOpenChange, rows: ROWS.map((r) => ({ ...r })) }));
    expect(screen.getByText("Деталь f-001")).toBeInTheDocument();
    expect(screen.getByText("Деталь f-003")).toBeInTheDocument();
  });

  test("cand-6: a row that expands says so — a chevron before its name turns as it opens, a click on it opens; the row's cursor is the pointer", async () => {
    const user = userEvent.setup();
    renderUi(view());
    const chevron = (id: string) => row(id).querySelector("[data-slot=row-expand]") as HTMLElement;
    // the turn is `@/ui`'s one chevron's (p2-fix-f16-implement#open-1)
    const glyph = (id: string) => chevron(id).querySelector("[data-slot=expand-chevron]") as HTMLElement;
    expect(chevron("f-001")).toHaveAttribute("aria-hidden", "true");
    expect(chevron("f-001").closest("td")).toHaveAttribute("data-col", "summary");
    expect(glyph("f-001")).not.toHaveClass("rotate-90");
    expect(row("f-001")).toHaveClass("cursor-pointer");
    await user.click(chevron("f-002"));
    expect(screen.getByText("Деталь f-002")).toBeInTheDocument();
    expect(glyph("f-002")).toHaveClass("rotate-90");
  });

  test("cand-6: rows with no detail draw no chevron", () => {
    renderUi(view({ detail: undefined }));
    expect(document.querySelector("[data-slot=row-expand]")).toBeNull();
  });

  test("cand-11: the detail sits on the full muted ground, told from the table's paper in both themes", async () => {
    renderUi(view({ open: ["f-001"] }));
    const cell = document.querySelector('tr[data-detail-for="f-001"] > td') as HTMLElement;
    expect(cell).toHaveClass("bg-muted");
    expect(cell.className).not.toMatch(/bg-muted\//);
  });

  test("p1 cand-11 (partial in p2): an open row and its detail are one block, told from the table in dark — a 1 px frame around both in the rule's ink; a link's target framed in pencil", () => {
    renderUi(view({ open: ["f-001", "f-003"], target: "f-003" }));
    const cell = (id: string) => document.querySelector(`tr[data-detail-for="${id}"] > td`) as HTMLElement;
    // design-4: the open row's frame is the one export of `@/ui` that `ExpandingFindings` draws too — the row its top
    // and sides, its detail the sides and the bottom
    expect(row("f-001")).toHaveClass(OPEN_FRAME.muted, OPEN_FRAME.row);
    expect(cell("f-001")).toHaveClass("bg-muted", OPEN_FRAME.muted, OPEN_FRAME.detail);
    expect(OPEN_FRAME).toEqual({ muted: "[--frame:var(--rule)]", target: "[--frame:var(--pencil)]", row: "shadow-open-row", detail: "shadow-open-detail" });
    // a closed row has none
    expect(row("f-002").className).not.toContain("--frame");
    expect(row("f-002")).not.toHaveClass(OPEN_FRAME.row);
    // a link's target: its row keeps the target mark, and the mark's ink frames its detail too
    expect(row("f-003")).toHaveAttribute("data-target");
    expect(cell("f-003")).toHaveClass(OPEN_FRAME.target, OPEN_FRAME.detail);

    // the dark theme's values: the muted ground alone is about 1.1:1 on the paper (p2-verdict-findings.png); the
    // frame's muted ink clears the 3:1 a boundary needs (WCAG 1.4.11) on both
    // the package root is the runner's cwd; jsdom's module URL is not a file URL
    const css = readFileSync(join(process.cwd(), "src/styles/index.css"), "utf8").replace(/\r\n/g, "\n");
    const darkBlock = css.slice(css.indexOf("@media (prefers-color-scheme: dark) {"));
    const token = (name: string) => (darkBlock.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`)) as RegExpMatchArray)[1];
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    expect([token("--background"), token("--muted"), token("--muted-foreground")]).toEqual(["#15141c", "#22212e", "#908da6"]);
    expect(contrast(token("--muted"), token("--background"))).toBeLessThan(1.2);
    expect(contrast(token("--muted-foreground"), token("--muted"))).toBeGreaterThanOrEqual(3);
    expect(contrast(token("--muted-foreground"), token("--background"))).toBeGreaterThanOrEqual(3);
  });
});

describe("a row brought into view (craft-1; rules/ui → Conventions 12)", () => {
  // The box at 100 px, 450 px inside, its sticky header 32 px; rows lay out under the header, 32 px each, a detail 240.
  const layout = () => {
    const scrollBy = vi.fn();
    (HTMLElement.prototype as unknown as { scrollBy: unknown }).scrollBy = scrollBy;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? 450 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const rect = (top: number, height: number) => ({ top, bottom: top + height, height, width: 0, x: 0, y: top, left: 0, right: 0, toJSON: () => ({}) }) as DOMRect;
      if (this.dataset.slot === "table-scroll") return rect(100, 450);
      if (this.tagName === "THEAD") return rect(100, 32);
      if (this.tagName === "TR" && this.parentElement?.tagName === "TBODY") {
        let top = 132;
        for (const tr of this.parentElement.children) {
          if (tr === this) break;
          top += (tr as HTMLElement).dataset.detailFor ? 240 : 32;
        }
        return rect(top, this.dataset.detailFor ? 240 : 32);
      }
      return rect(0, 0);
    });
    return scrollBy;
  };
  afterEach(() => {
    delete (HTMLElement.prototype as unknown as { scrollBy?: unknown }).scrollBy;
  });

  test("a link's row is scrolled to the top of the box, under the sticky header, so its detail is in view", () => {
    const scrollBy = layout();
    renderUi(view({ target: "f-011", open: ["f-011"] }));
    expect(row("f-011")).toHaveAttribute("data-target");
    // f-011 is the 11th row: 132 + 10 × 32 = 452, the header's bottom at 132 → 320 px down
    expect(scrollBy).toHaveBeenCalledWith({ top: 320 });
  });

  test("a row the user expands near the box's end is scrolled to the top; one whose detail fits stays where it is", async () => {
    const scrollBy = layout();
    const user = userEvent.setup();
    renderUi(view());
    await user.click(within(row("f-001")).getByText("f-001"));
    // f-001's detail ends at 132 + 32 + 240 = 404, inside the box's 550: nothing moves
    expect(scrollBy).not.toHaveBeenCalled();
    await user.click(within(row("f-007")).getByText("f-007"));
    // f-007 under f-001's detail: 132 + 32 + 240 + 5 × 32 = 564, its detail past the box's end → 432 px down
    expect(scrollBy).toHaveBeenCalledWith({ top: 432 });
  });

  // p1-verdict craft-1, unresolved in p2: the box is measured only after the first render, so a link's page is first
  // taken at 50 rows, then «по экрану» measures 14 and the page size changes under the link. The order of events is
  // the frame's: paging from 50, then the measured 14 — never a table already at its final size.
  for (const [target, page] of [
    ["f-151", "стр. 11 из 15"],
    ["f-166", "стр. 12 из 15"],
  ] as const)
    test(`p1 craft-1: a link to ${target} while «по экрану» goes from 50 rows to the measured 14 — its page, its row under the sticky header, its detail in view`, () => {
      let scrolled = 0;
      const scrollBy = vi.fn(({ top }: { top: number }) => {
        scrolled += top;
      });
      (HTMLElement.prototype as unknown as { scrollBy: unknown }).scrollBy = scrollBy;
      // the box at 100 px, 480 px inside: (480 − 32) / 32 = 14 rows; its header sticky; rows and details move as it scrolls
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this.dataset.slot === "table-scroll" ? 480 : 0;
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const rect = (top: number, height: number) => ({ top, bottom: top + height, height, width: 0, x: 0, y: top, left: 0, right: 0, toJSON: () => ({}) }) as DOMRect;
        if (this.dataset.slot === "table-scroll") return rect(100, 480);
        if (this.tagName === "THEAD") return rect(100, 32);
        if (this.tagName === "TR" && this.parentElement?.tagName === "TBODY") {
          let top = 132 - scrolled;
          for (const tr of this.parentElement.children) {
            if (tr === this) break;
            top += (tr as HTMLElement).dataset.detailFor ? 240 : 32;
          }
          return rect(top, this.dataset.detailFor ? 240 : 32);
        }
        return rect(0, 0);
      });
      renderUi(view({ rows: make(200), target, open: [target] }));
      expect(pageIds()).toHaveLength(14);
      expect(screen.getByRole("navigation", { name: "Страницы" })).toHaveTextContent(page);
      expect(pageIds()).toContain(target);
      expect(row(target)).toHaveAttribute("data-target");
      // the row's top on the header's bottom: the article under it fills the box
      expect(row(target).getBoundingClientRect().top).toBe(132);
      const detailRow = document.querySelector(`tr[data-detail-for="${target}"]`) as HTMLElement;
      expect(detailRow.getBoundingClientRect().top).toBe(164);
      expect(detailRow.getBoundingClientRect().bottom).toBeLessThanOrEqual(100 + 480);
    });

  test("p2-verdict-critic-code-verdict-2#verdict-2: a link's row is scrolled to once, on its measured page — a later change of the measured page size leaves the user's scroll where it is", () => {
    let scrolled = 0;
    const scrollBy = vi.fn(({ top }: { top: number }) => {
      scrolled += top;
    });
    (HTMLElement.prototype as unknown as { scrollBy: unknown }).scrollBy = scrollBy;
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
    // the box 480 px inside → 14 rows; a window resize later makes it 640 → 19
    let inner = 480;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? inner : 0;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const rect = (top: number, height: number) => ({ top, bottom: top + height, height, width: 0, x: 0, y: top, left: 0, right: 0, toJSON: () => ({}) }) as DOMRect;
      if (this.dataset.slot === "table-scroll") return rect(100, inner);
      if (this.tagName === "THEAD") return rect(100, 32);
      if (this.tagName === "TR" && this.parentElement?.tagName === "TBODY") {
        let top = 132 - scrolled;
        for (const tr of this.parentElement.children) {
          if (tr === this) break;
          top += (tr as HTMLElement).dataset.detailFor ? 240 : 32;
        }
        return rect(top, this.dataset.detailFor ? 240 : 32);
      }
      return rect(0, 0);
    });
    try {
      renderUi(view({ rows: make(200), target: "f-151", open: ["f-151"] }));
      expect(pageIds()).toHaveLength(14);
      expect(row("f-151").getBoundingClientRect().top).toBe(132);
      // the user scrolls the box back up by 100 px, then resizes the window
      scrolled -= 100;
      scrollBy.mockClear();
      inner = 640;
      act(() => callbacks.forEach((cb) => cb()));
      expect(pageIds()).toHaveLength(19);
      expect(pageIds()).toContain("f-151");
      // the box keeps the user's scroll: 320 down to the link's row, 100 back up
      expect(scrollBy).not.toHaveBeenCalled();
      expect(scrolled).toBe(220);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("gap 5 (f12): a row the caller opens — a verdict key moving on to the next row — is brought into view as one the user expands", () => {
    const scrollBy = layout();
    const { rerender } = renderUi(view({ open: [] }));
    rerender(view({ open: ["f-012"] }));
    // f-012 is the 12th row: 132 + 11 × 32 = 484, its detail past the box's end at 550 → 352 px down
    expect(scrollBy).toHaveBeenCalledWith({ top: 352 });
    scrollBy.mockClear();
    // the caller's echo of the same set opens nothing new: nothing moves
    rerender(view({ open: ["f-012"] }));
    expect(scrollBy).not.toHaveBeenCalled();
  });
});

describe("keyboard (ui → Keyboard; rules/ui → Conventions 11)", () => {
  test("↑/↓ move the row focus, Enter runs the pin, Space selects, ←/→ page, `/` focuses the search", async () => {
    const user = userEvent.setup();
    renderUi(view());
    expect(row("f-001")).toHaveAttribute("tabindex", "0");
    expect(row("f-002")).toHaveAttribute("tabindex", "-1");
    row("f-001").focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    expect(row("f-002")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(row("f-002")).toHaveAttribute("aria-expanded", "true");
    await user.keyboard(" ");
    expect(row("f-002").dataset.state).toBe("selected");
    await user.keyboard("{ArrowRight}");
    expect(pageIds()[0]).toBe("f-051");
    await waitFor(() => expect(row("f-051")).toHaveFocus());
    await user.keyboard("{ArrowLeft}");
    expect(pageIds()[0]).toBe("f-001");
    (document.activeElement as HTMLElement).blur();
    // the shortcut binds the physical key: «/» in the English layout, «.» in the Russian one
    fireEvent.keyDown(document.body, { code: "Slash", key: "." });
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
  });

  test("the wheel pages past the list's edge, one page per gesture", () => {
    const { container } = renderUi(view());
    const scroll = container.querySelector("[data-slot=table-scroll]") as HTMLElement;
    wheel(scroll, 120, 1000);
    expect(pageIds()[0]).toBe("f-051");
    wheel(scroll, 120, 1050);
    wheel(scroll, -120, 1100);
    expect(pageIds()[0]).toBe("f-051");
    wheel(scroll, -120, 2000);
    expect(pageIds()[0]).toBe("f-001");
  });
});

describe("the adaptive toolbar (table #11, #12, #14; rules/ui → Conventions 16)", () => {
  test("in order: «Вид», search, filters, the columns menu", () => {
    const { container } = renderUi(view());
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["preset", "search", "filter-severity", "filter-status", "filter-unit", "columns"]);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveAttribute("placeholder", "Текст, id, юнит");
  });

  test("«Вид» replaces the filters and keeps the search; a filter changed by hand reads «Свой набор»", async () => {
    const user = userEvent.setup();
    renderUi(view());
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "row");
    screen.getByRole("combobox", { name: "Вид" }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Все60", "В исправление40", "Кандидаты20"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Кандидаты$/));
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("row");
    expect(screen.getByRole("combobox", { name: "Состояние" })).toHaveTextContent("candidate");
    screen.getByRole("combobox", { name: "Серьёзность" }).focus();
    await user.keyboard("{Enter}");
    // counts over the set without the severity filter: candidates are i % 3 = 0 — critical where i % 30 = 0 (0, 30), the other 18 major
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Все20", "critical2", "major18", "minor0"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent("Вид:Свой набор"));
    expect(pageIds()).toHaveLength(18);
  });

  test("a filter over more than six values is a combobox of several values", async () => {
    const user = userEvent.setup();
    renderUi(view());
    const unit = screen.getByRole("combobox", { name: "Юнит: Все" });
    unit.focus();
    await user.keyboard("{Enter}");
    await screen.findByPlaceholderText("Найти юнит");
    // u1 is carried by i = 0, 8, 16, …, 56: 8 rows
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("u18");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("combobox", { name: "Юнит: u1" })).toBeInTheDocument();
    expect(pageIds()).toHaveLength(8);
  });

  test("search with history: a committed term is kept per table and chosen again", async () => {
    const user = userEvent.setup();
    const { unmount } = renderUi(view({ rows: FEW }));
    // the term as one paste, then Enter: the history is under test, not the keystrokes (each would re-render the page)
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("f-01");
    await user.keyboard("{Enter}");
    expect(pageIds()).toEqual(["f-010", "f-011", "f-012", "f-013", "f-014", "f-015", "f-016", "f-017", "f-018", "f-019"]);
    expect(within(row("f-010")).getByText("f-01", { selector: "mark" })).toBeInTheDocument();
    expect(stored("table:findings").history).toEqual(["f-01"]);
    unmount();
    renderUi(view({ rows: FEW, runKey: "tga/other" }));
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Недавние запросы" }));
    await user.click(await screen.findByRole("option", { name: "f-01" }));
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("f-01");
  });

  test("gap 1 (f11): a search that `/` does not focus draws no «/» key cap; one that it does keeps the cap's box", () => {
    const props = { value: "", onChange: () => {}, placeholder: "Проект, id, цель", history: [], onCommit: () => {} };
    const { container, rerender } = renderUi(<SearchBox {...props} shortcut={false} />);
    expect(container.querySelector("[data-slot=table-search] kbd")).toBeNull();
    rerender(<SearchBox {...props} />);
    expect(container.querySelector("[data-slot=table-search] kbd")).not.toBeNull();
  });

  test("open-1 (f13): the search carries its floor — an invisible, unread copy of its placeholder at its field's padding, out of the flow — for the toolbar to measure", () => {
    const { container } = renderUi(view());
    const box = container.querySelector("[data-slot=table-search]") as HTMLElement;
    const sizer = box.querySelector("[data-flex-sizer]") as HTMLElement;
    expect(sizer).toHaveAttribute("data-text", "Текст, id, юнит");
    expect(sizer).toHaveAttribute("aria-hidden", "true");
    expect(sizer.textContent).toBe("");
    expect(sizer).toHaveClass("invisible", "absolute", "px-1.5", "whitespace-nowrap");
    expect(box.querySelector("input")).toHaveAttribute("data-flex-field");
  });

  test("p2 craft-2 (conventions): a placeholder wider than the 20 rem cap raises the search's cap to its floor — «Задача, решение, пример, правило», 219 px, whole", () => {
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
    // p2-verdict-conventions.png: the field capped at 320 px leaves about 212 px of text after its chrome, and the
    // 219 px placeholder reads «…правилс»; the chrome is the item less its field, the field's padding 6 px a side
    const PLACEHOLDER = "Задача, решение, пример, правило";
    const TEXT = 219;
    const PADDING = 12;
    const CHROME = 96;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const w =
        this.getAttribute("role") === "toolbar" ? 1084 : this.dataset.toolbarItem === "search" ? 320 : this.hasAttribute("data-flex-field") ? 320 - CHROME : this.hasAttribute("data-flex-sizer") ? TEXT + PADDING : 0;
      return { width: w, height: 28, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 28, toJSON: () => ({}) } as DOMRect;
    });
    const { container } = renderUi(
      <AdaptiveToolbar label="Поиск по соглашениям" items={[{ id: "search", kind: "pinned", flex: true, node: <SearchBox value="" onChange={() => {}} placeholder={PLACEHOLDER} history={[]} onCommit={() => {}} shortcut={false} /> }]} />,
    );
    act(() => callbacks.forEach((cb) => cb()));
    const item = container.querySelector("[data-toolbar-item=search]") as HTMLElement;
    // the cap becomes the floor: the chrome and the whole placeholder at the field's padding
    expect(item.style.maxWidth).toBe(`${CHROME + TEXT + PADDING}px`);
    expect(CHROME + TEXT + PADDING).toBeGreaterThan(FLEX_CAP);
  });

  test("the last filters fold into «…» as the toolbar narrows; a folded filter with a value marks «…»", async () => {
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
    let width = 900;
    const WIDTHS: Record<string, number> = { preset: 110, search: 192, "filter-severity": 150, "filter-status": 150, "filter-unit": 110, columns: 28 };
    const user = userEvent.setup();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const w = this.getAttribute("role") === "toolbar" ? width : (WIDTHS[this.dataset.toolbarItem ?? ""] ?? 0);
      return { width: w, height: 28, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 28, toJSON: () => ({}) } as DOMRect;
    });
    window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters: { unit: ["u2"] }, search: "" }));
    const { container } = renderUi(view());
    const items = () => [...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem);
    act(() => callbacks.forEach((cb) => cb()));
    expect(items()).toHaveLength(6);
    expect(container.querySelector("[data-slot=toolbar-overflow]")).toBeNull();
    // 740 of items + 5 gaps = 780; at 700 the unit filter folds
    width = 700;
    act(() => callbacks.forEach((cb) => cb()));
    expect(items()).toEqual(["preset", "search", "filter-severity", "filter-status", "columns"]);
    const more = within(container.querySelector("[data-slot=toolbar-overflow]") as HTMLElement).getByRole("button");
    expect(more).toHaveAccessibleName("Ещё фильтры: есть выбранные");
    await user.click(more);
    const group = await screen.findByRole("toolbar", { name: "Ещё фильтры" });
    expect(group.closest("[data-slot=popover-content]")).not.toBeNull();
    expect(within(group).getByRole("combobox", { name: "Юнит: u2" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    // code-19: two filters folded — their rows are ui-sdk's vertical toolbar, with no key handling of the kit's own. A
    // select's trigger keeps ↑/↓ and Home/End, which open its list (ui-sdk's combobox keys), so a select row keeps its
    // own Tab stop inside the popover and every row is reached
    width = 560;
    act(() => callbacks.forEach((cb) => cb()));
    expect(items()).toEqual(["preset", "search", "filter-severity", "columns"]);
    await user.click(within(container.querySelector("[data-slot=toolbar-overflow]") as HTMLElement).getByRole("button"));
    const rows = await screen.findByRole("toolbar", { name: "Ещё фильтры" });
    expect(rows).toHaveAttribute("aria-orientation", "vertical");
    const [status, unit] = within(rows).getAllByRole("combobox");
    expect([status, unit].map((el) => el.getAttribute("tabindex"))).not.toContain("-1");
    act(() => status.focus());
    await user.tab();
    expect(unit).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(await screen.findAllByRole("option")).not.toHaveLength(0);
    expect(readFileSync(join(__dirname, "toolbar.tsx"), "utf8")).not.toMatch(/onOverflowKey|focusables/);
  });

  test("p2-assess-craft-findings#craft-3, design-8: a folded value the chosen «Вид» names puts no dot on «…»; a stored value of a filter the view no longer defines is dropped on read", async () => {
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
    const WIDTHS: Record<string, number> = { preset: 110, search: 192, "filter-severity": 150, "filter-status": 150, "filter-unit": 110, columns: 28 };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const w = this.getAttribute("role") === "toolbar" ? 560 : (WIDTHS[this.dataset.toolbarItem ?? ""] ?? 0);
      return { width: w, height: 28, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 28, toJSON: () => ({}) } as DOMRect;
    });
    // «Кандидаты» holds «Состояние: candidate»; «cause» is a filter this table never had (a removed one, kept by the browser)
    window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters: { status: ["candidate"], cause: ["local"] }, search: "" }));
    const { container } = renderUi(view());
    act(() => callbacks.forEach((cb) => cb()));
    // the stale key is no filter: the view is named, never «Свой набор»
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Кандидаты$/);
    // «Состояние» folded into «…», its value the one «Вид: Кандидаты» already says: no dot, no «есть выбранные»
    const items = [...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem);
    expect(items).not.toContain("filter-status");
    const more = container.querySelector("[data-slot=toolbar-overflow]") as HTMLElement;
    expect(within(more).getByRole("button")).toHaveAccessibleName("Ещё фильтры");
    expect(more.querySelector("[data-slot=dot]")).toBeNull();
  });
});

describe("p4-decompose-design-check#design-3: a filter only presets set", () => {
  const BY_PRESET = FILTERS.map((f) => (f.id === "status" ? { ...f, byPreset: true } : f));
  const keep = (filters: Record<string, string[]>) => window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters, search: "" }));

  test("the toolbar draws no control for it; «Вид» sets it and keeps its name while a visible filter narrows the slice", async () => {
    const user = userEvent.setup();
    keep({ status: ["candidate"] });
    const { container } = renderUi(view({ filters: BY_PRESET }));
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["preset", "search", "filter-severity", "filter-unit", "columns"]);
    expect(pageIds()).toHaveLength(20);
    screen.getByRole("combobox", { name: "Серьёзность" }).focus();
    await user.keyboard("{Enter}");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(pageIds()).toHaveLength(18));
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Кандидаты$/);
  });

  test("a value no preset holds — kept by an earlier version — filters nothing", () => {
    keep({ status: ["fixed"] });
    renderUi(view({ filters: BY_PRESET, rows: FEW }));
    expect(pageIds()).toHaveLength(20);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
  });

  test("filtered to none: the state names what the toolbar shows — «Вид» and the visible filter —, and «Сбросить фильтры» clears both", async () => {
    const user = userEvent.setup();
    keep({ status: ["candidate"], unit: ["u2"] });
    renderUi(view({ filters: BY_PRESET, rows: FEW }));
    expect(screen.getByText("Нет находок, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Вид: Кандидаты · Юнит: u2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    expect(pageIds()).toHaveLength(20);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
  });
});

describe("p2-assess-craft-units#craft-1: a row's detail knows the columns its row shows", () => {
  test("a detail open from the first paint — a link's row — opens on the columns its box leaves, never on the ones that yield to it", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-region" ? 640 : 0;
    });
    const Held = ({ columns }: { columns: readonly string[] }) => {
      const [opened] = useState(columns);
      return <p data-slot="probe-detail">{opened.join(" ")}</p>;
    };
    renderUi(view({ rows: FEW, columns: COLUMNS.map((c) => (c.id === "report" ? { ...c, yields: 1 } : c)), open: ["f-001"], detail: (_, at) => <Held columns={at.columns} /> }));
    expect(document.querySelector("[data-slot=probe-detail]")).toHaveTextContent(/^severity id summary state$/);
  });

  test("a column hidden in the columns menu — or yielded to the box — is not among them, so the detail can say what the row does not", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW, detail: (r, at) => <p data-slot="probe-detail">{`${r.id}: ${at.columns.join(" ")}`}</p> }));
    await user.click(within(row("f-001")).getByText("f-001"));
    expect(document.querySelector("[data-slot=probe-detail]")).toHaveTextContent(/^f-001: severity id summary report state$/);
  });
});

describe("the status bar (table #8; the design check)", () => {
  test("pagination with a page size, «<shown> из <total noun>» through the plural, the data's age with its МСК time", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const { container } = renderUi(view({ onPageChange, updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:05:00Z" }));
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    // p1-fix-f5-implement#open-3: with nothing filtered the total is the view's tab count — the bar does not say it again
    // (ux 2); it names the total only beside what the filters keep
    expect(bar.querySelector("[data-slot=shown]")).toBeNull();
    expect(bar).not.toHaveTextContent("60 находок");
    expect(within(bar).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 1 из 2");
    // «по экрану» by default; unmeasured (jsdom lays nothing out) it holds 50 rows
    expect(within(bar).getByRole("combobox", { name: "Строк" })).toHaveTextContent(/^Строк:по экрану$/);
    expect(within(bar).getByText("обновлено 5 мин назад")).toHaveAttribute("title", "16.11.2026 07:00 МСК");
    await user.click(within(bar).getByRole("button", { name: "Следующая страница" }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    expect(pageIds()).toHaveLength(10);
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "f-00");
    expect(within(bar).getByText("9 из 60 находок")).toBeInTheDocument();
    expect(onPageChange).toHaveBeenLastCalledWith(1);
  });

  test("«Выбрано N» in the bar's line, in a place reserved before anything is selected (table #5; Strict 1)", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:05:00Z" }));
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    const slot = () => bar.querySelector("[data-slot=selected]") as HTMLElement;
    expect(slot()).toHaveTextContent(/^$/);
    // gap 12 (f9): the place is the measured box of the widest three-digit forms — each an invisible sizer drawn as
    // generated content, unread — never an estimate of letters, so a count that grows moves nothing
    expect(slot().style.minWidth).toBe("");
    const sizers = [...slot().querySelectorAll<HTMLElement>("[data-slot=selected-sizer]")];
    expect(sizers.map((s) => s.dataset.text)).toEqual(["Выбрано 111 находок", "Выбрано 222 находки", "Выбрано 555 находок"]);
    for (const s of sizers) {
      expect(s).toHaveClass("invisible");
      expect(s).toHaveAttribute("aria-hidden", "true");
      expect(s.textContent).toBe("");
    }
    expect(slot()).toHaveClass("inline-grid", "[&>*]:[grid-area:1/1]");
    // p2-fix-critic-ui-sdk#code-12: the count is plain text; ui-sdk's announcer says the change
    expect(slot()).not.toHaveAttribute("aria-live");
    const order = () => [...bar.children].map((el) => (el as HTMLElement).dataset.slot);
    expect(order()).toEqual(["pager", "selected", "age"]);
    await user.click(within(row("f-001")).getByRole("checkbox"));
    expect(slot()).toHaveTextContent(/^Выбрана 1 находка$/);
    await waitFor(() => expect([...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ")).toContain("Выбрана 1 находка"));
    await user.click(screen.getByRole("checkbox", { name: "Выбрать все 60 находок по фильтрам" }));
    expect(slot()).toHaveTextContent(/^Выбрано 60 находок$/);
    expect(order()).toEqual(["pager", "selected", "age"]);
  });

  test("«по экрану»: the page holds as many collapsed rows as the table's box shows, measured; a resize keeps the first row", async () => {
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
    let box = 354;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? box : 0;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      // the header and a collapsed row are 32 px; a row's detail is taller and never counts
      const h = this.tagName === "THEAD" || (this.tagName === "TR" && this.dataset.rowId) ? 32 : this.tagName === "TR" ? 120 : 0;
      return { width: 0, height: h, x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, toJSON: () => ({}) } as DOMRect;
    });
    const user = userEvent.setup();
    const { container } = renderUi(view());
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    // (354 − 32) / 32 = 10 rows
    expect(pageIds()).toHaveLength(10);
    expect(within(bar).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 1 из 6");
    await user.click(within(bar).getByRole("button", { name: "Следующая страница" }));
    await user.click(within(bar).getByRole("button", { name: "Следующая страница" }));
    expect(pageIds()[0]).toBe("f-021");
    // the box grows to 20 rows: the page that holds f-021 is shown, f-021 still on it
    box = 674;
    act(() => callbacks.forEach((cb) => cb()));
    expect(pageIds()).toHaveLength(20);
    expect(pageIds()).toContain("f-021");
    expect(within(bar).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 2 из 3");
    // a fixed size is still there: 100 shows every row
    within(bar).getByRole("combobox", { name: "Строк" }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["по экрану", "50", "100", "все"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(pageIds()).toHaveLength(60));
    // the measured row height is never stored (table #7)
    expect(stored("table:findings").pageSize).toBe(100);
  });

  test("no split: the counts strip takes the pager's slot", () => {
    renderUi(view({ defaultPaged: false, counts: (rows) => ({ entries: [{ key: "kept", tone: "neutral", label: "в счёте", count: rows.length }] }) }));
    expect(screen.queryByRole("navigation", { name: "Страницы" })).toBeNull();
    expect(document.querySelector("[data-slot=counts-strip] > [data-slot=state-count]")).toHaveTextContent(/^в счёте60$/);
    expect(pageIds()).toHaveLength(60);
  });

  const UNIT = { forms: NOUNS.unit, gender: "m" as const };
  const AGE = { updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:05:00Z" };
  const slots = (bar: HTMLElement) => [...bar.children].map((c) => (c as HTMLElement).dataset.slot);

  test("craft-3: the order is the caller's prop — the total first, the strip after it, the selection and the age packed at the right end", () => {
    const { container } = renderUi(<StatusBar noun={NOUNS.unit} shown={42} total={42} counts={<span>полоса</span>} selected={{ count: 0, noun: UNIT }} {...AGE} order={{ start: ["shown", "paging"], end: ["selected", "age"] }} />);
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    expect(slots(bar)).toEqual(["shown", "counts-strip", "selected", "age"]);
    // the end group opens at the right end; the strip's width moves neither of them
    expect(bar.querySelector("[data-slot=selected]")).toHaveClass("ml-auto", "shrink-0");
    expect(bar.querySelector("[data-slot=age]")).not.toHaveClass("ml-auto");
    // the age never shrinks; the strip clips in its own box and never paints over a neighbour
    expect(bar.querySelector("[data-slot=age]")).toHaveClass("shrink-0");
    expect(bar.querySelector("[data-slot=shown]")).toHaveClass("shrink-0");
    expect(bar.querySelector("[data-slot=counts-strip]")).toHaveClass("min-w-0", "overflow-hidden");
    expect(bar).toHaveClass("h-8");
  });

  test("p1-fix-f5-implement#open-3: a list its view's tab counts (`counted`) names its total only while the filters narrow it; a list no tab counts names it always", () => {
    const counted = renderUi(<StatusBar counted noun={NOUNS.report} shown={98} total={98} {...AGE} />);
    expect(counted.container.querySelector("[data-slot=shown]")).toBeNull();
    counted.rerender(<StatusBar counted noun={NOUNS.report} shown={1} total={98} {...AGE} />);
    expect(counted.container.querySelector("[data-slot=shown]")).toHaveTextContent(/^1 из 98 отчётов$/);
    counted.unmount();
    const own = renderUi(<StatusBar noun={NOUNS.report} shown={98} total={98} {...AGE} />);
    expect(own.container.querySelector("[data-slot=shown]")).toHaveTextContent(/^98 отчётов$/);
  });

  test("craft-3: by default paging leads and the age alone is at the right end; a list that does not select reserves no selection", () => {
    const { container } = renderUi(<StatusBar noun={NOUNS.decision} shown={44} total={143} counts={<span>на экране</span>} {...AGE} />);
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    expect(slots(bar)).toEqual(["counts-strip", "shown", "age"]);
    expect(bar.querySelector("[data-slot=age]")).toHaveClass("ml-auto", "shrink-0");
  });

  test("p2 craft-2: a strip entry is always its dot, its word and its count — never a bare number, whatever the bar's width", () => {
    const { container } = renderUi(
      <>
        <StripCount tone="success" label="закоммичен" count={30} />
        <StripCount tone="warning" label="заблокирован" count={0} />
      </>,
    );
    const [done, blocked] = [...container.querySelectorAll<HTMLElement>("[data-slot=state-count]")];
    expect(done).toHaveAttribute("title", "закоммичен 30");
    expect(done).toHaveTextContent(/^закоммичен30$/);
    // the word is never sent to the screen reader alone: no class hides it at any width
    expect(done.querySelector("[data-slot=strip-label]")?.className).toBe("");
    expect(done.querySelector("[data-slot=strip-count]")).toHaveClass("min-w-count", "tabular-nums", "text-foreground");
    expect(done.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "success");
    // a state the filters empty keeps its slot: a neutral dot and a muted 0
    expect(blocked.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "neutral");
    expect(blocked.querySelector("[data-slot=strip-count]")).not.toHaveClass("text-foreground");
  });
});

describe("view state (table #7; rules/ui → Tables 4, Conventions 12)", () => {
  test("filters and search per table and run, sort and page size per table; restored on return; never in the URL", async () => {
    const user = userEvent.setup();
    const url = window.location.href;
    const { unmount } = renderUi(view({ rows: FEW }));
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("row");
    await user.click(screen.getByRole("button", { name: "Сортировать: Отчёт" }));
    screen.getByRole("combobox", { name: "Состояние" }).focus();
    await user.keyboard("{Enter}");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Состояние" })).toHaveTextContent("candidate"));
    expect(stored("table:findings:run:tga/a098a7d4")).toEqual({ filters: { status: ["candidate"] }, search: "row" });
    expect(window.location.href).toBe(url);
    unmount();
    const again = renderUi(view({ rows: FEW }));
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("row");
    expect(screen.getByRole("combobox", { name: "Состояние" })).toHaveTextContent("candidate");
    expect(header("Отчёт")).toHaveAttribute("aria-sort", "descending");
    again.unmount();
    renderUi(view({ rows: FEW, runKey: "tga/other" }));
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("");
    expect(header("Отчёт")).toHaveAttribute("aria-sort", "descending");
  });

  test("a page the user turns reaches the caller in the same commit as the page: no commit shows one page under another's URL", async () => {
    const user = userEvent.setup();
    const commits: [number, string | undefined][] = [];
    const url = { page: 1 };
    function Host() {
      const [page, setPage] = useState(1);
      url.page = page;
      // the profiler reports every commit of the table, the caller's or its own, with the DOM in place
      return (
        <Profiler id="table" onRender={() => commits.push([url.page, pageIds()[0]])}>
          {view({ page, onPageChange: setPage })}
        </Profiler>
      );
    }
    renderUi(<Host />);
    const first = (p: number) => (p === 1 ? "f-001" : "f-051");
    await user.click(screen.getByRole("button", { name: "Следующая страница" }));
    expect(pageIds()[0]).toBe("f-051");
    expect(commits.at(-1)).toEqual([2, "f-051"]);
    // a search starts at page 1, in the same commit too
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "f");
    expect(commits.at(-1)).toEqual([1, "f-001"]);
    row("f-001").focus();
    await user.keyboard("{ArrowRight}");
    expect(commits.at(-1)).toEqual([2, "f-051"]);
    for (const [page, top] of commits) expect(top, `page ${page}`).toBe(first(page));
  });

  test("the page comes from the caller's URL and changes are reported back", () => {
    const onPageChange = vi.fn();
    const { rerender } = renderUi(view({ page: 2, onPageChange }));
    expect(pageIds()[0]).toBe("f-051");
    rerender(view({ page: 1, onPageChange }));
    expect(pageIds()[0]).toBe("f-001");
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});

describe("live data (rules/ui → Live data 2–3; Conventions 12)", () => {
  test("a row the new data takes out of the filter stays marked «вне фильтра»; new rows wait in the strip; the click places them", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters: { severity: ["critical"] }, search: "" }));
    const { rerender, container } = renderUi(view());
    expect(pageIds()).toEqual(["f-001", "f-011", "f-021", "f-031", "f-041", "f-051"]);
    row("f-021").focus();
    // f-011 is no longer critical; f-061 arrives critical
    const next = [...ROWS.map((r) => (r.id === "f-011" ? { ...r, severity: "minor" as const } : r)), { ...make(1, 60)[0], severity: "critical" as const }];
    rerender(view({ rows: next }));
    expect(pageIds()).toEqual(["f-001", "f-011", "f-021", "f-031", "f-041", "f-051"]);
    expect(within(row("f-011")).getByText("вне фильтра")).toBeInTheDocument();
    expect(row("f-021")).toHaveFocus();
    const strip = container.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(within(strip).getByRole("button")).toHaveAccessibleName("1 новая находка · 1 находка вне фильтра · обновить список");
    expect(within(container.querySelector("[data-slot=status-bar]") as HTMLElement).getByText("6 из 61 находки")).toBeInTheDocument();
    await user.click(within(strip).getByRole("button"));
    expect(pageIds()).toEqual(["f-001", "f-021", "f-031", "f-041", "f-051", "f-061"]);
    expect(strip).toBeEmptyDOMElement();
  });

  test("p3-decompose-design-check#design-10: «показать» brings the first row it placed under the sticky header, focused — the table's own box alone scrolls", async () => {
    // the box at 100 px, 450 px inside, its sticky header 32 px; rows 32 px each, moving as the box scrolls
    const box = () => document.querySelector("[data-slot=table-scroll]") as HTMLElement;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const rect = (top: number, height: number) => ({ top, bottom: top + height, height, width: 0, x: 0, y: top, left: 0, right: 0, toJSON: () => ({}) }) as DOMRect;
      if (this.dataset.slot === "table-scroll") return rect(100, 450);
      if (this.tagName === "THEAD") return rect(100, 32);
      if (this.tagName === "TR" && this.parentElement?.tagName === "TBODY") return rect(132 + [...this.parentElement.children].indexOf(this) * 32 - box().scrollTop, 32);
      return rect(0, 0);
    });
    const user = userEvent.setup();
    const sort = { id: "severity", desc: false };
    const { rerender, container } = renderUi(view({ defaultPaged: false, rows: FEW, defaultSort: sort }));
    // critical first: f-001, f-011; a new critical finding is placed third, above the rows in view
    box().scrollTop = 320;
    rerender(view({ defaultPaged: false, rows: [...FEW, { ...make(1, 20)[0], severity: "critical" as const }], defaultSort: sort }));
    const strip = container.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(within(strip).getByRole("button")).toHaveAccessibleName("1 новая находка · показать");
    await user.click(within(strip).getByRole("button"));
    expect(pageIds().slice(0, 3)).toEqual(["f-001", "f-011", "f-021"]);
    expect(row("f-021")).toHaveFocus();
    expect(row("f-021").getBoundingClientRect().top).toBe(132);
    expect(box().scrollTop).toBe(64);
  });

  test("a row asked for by id shows even when filtered out, marked, on its page", async () => {
    window.localStorage.setItem("fsloopui:table:findings:run:tga/a098a7d4", JSON.stringify({ filters: { severity: ["minor"] }, search: "" }));
    const onPageChange = vi.fn();
    renderUi(view({ target: "f-061", rows: [...ROWS, { ...make(1, 60)[0], severity: "critical" as const }], onPageChange }));
    // minor rows: 36 of 60, the target after them in the data's order → page 1 of 50
    expect(row("f-061")).toHaveAttribute("data-target");
    expect(within(row("f-061")).getByText("вне фильтра")).toBeInTheDocument();
    // code-30: the target's mark as the browser paints it — the muted ground and the 2 px pencil bar (light #3552d4)
    await applyStylesheet();
    expect(drawnShadows(row("f-061"))).toEqual([`${LIGHT.pencil} 2px 0px inset`]);
    expect(getComputedStyle(row("f-061")).backgroundColor).toBe(LIGHT.muted);
  });

  test("a target on a later page opens that page and reports it", () => {
    const onPageChange = vi.fn();
    renderUi(view({ target: "f-055", onPageChange }));
    expect(pageIds()).toContain("f-055");
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});

describe("p2-assess-critic-improve#improve-3: the table kit, read at a glance", () => {
  test("improve-3 (1): an idle sort icon is drawn at the muted ink's full strength, never dimmed", async () => {
    renderUi(view());
    await applyStylesheet();
    const idle = within(header("Отчёт")).getByRole("button").querySelector("svg") as SVGElement;
    expect(getComputedStyle(idle).opacity || "1").toBe("1");
    // the header's own muted ink (light #625f78, DESIGN.md → Colors), which the icon takes
    expect(getComputedStyle(header("Отчёт")).color).toBe("rgb(98, 95, 120)");
  });

  test("code-24: a row's focus frame is every list's (FOCUS_ROW) — drawn when the keys brought focus there, not on a mouse click; it leaves with the focus", async () => {
    const user = userEvent.setup();
    renderUi(view());
    await user.click(within(row("f-002")).getByText("f-002"));
    expect(row("f-002")).toHaveFocus();
    // A browser never matches :focus-visible on a focus the mouse gave (its heuristic); jsdom matches it on any
    // focus — so the stylesheet is read as the mouse user's browser applies it.
    const asAfterClick = async () => {
      await applyStylesheet();
      const style = document.head.querySelector("style[data-product-stylesheet]") as HTMLStyleElement;
      style.textContent = (style.textContent ?? "").replaceAll(":focus-visible", ":not(*)");
    };
    // the focus frame: 2 px of pencil inside the row's box (light #3552d4)
    const FOCUS_FRAME = `${LIGHT.pencil} 0px 0px 0px 2px inset`;
    await asAfterClick();
    expect(drawnShadows(row("f-002"))).not.toContain(FOCUS_FRAME);
    // ↓ moves the focus by the keys: the row it lands on draws the frame
    await user.keyboard("{ArrowDown}");
    expect(row("f-003")).toHaveFocus();
    await applyStylesheet();
    expect(drawnShadows(row("f-003"))).toEqual([FOCUS_FRAME]);
    act(() => row("f-003").blur());
    await applyStylesheet();
    expect(drawnShadows(row("f-003"))).toEqual([]);
  });

  test("improve-3 (3), code-29: a hairline cue at the box's bottom edge while its rows or a detail run past it (scrollHeight > clientHeight), hidden once the box is scrolled to its end; drawn over the box, it takes no room", async () => {
    let content = 900;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? 450 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? content : 0;
    });
    // the box is measured as a browser measures it: on observe and on every resize of the box or its table (code-14)
    const { report } = observeResizes();
    const { container, rerender } = renderUi(view());
    report();
    const cue = () => container.querySelector("[data-slot=overflow-cue][data-cue-edge=bottom]") as HTMLElement;
    const box = container.querySelector("[data-slot=table-scroll]") as HTMLElement;
    await applyStylesheet();
    const s = getComputedStyle(cue());
    expect(s.visibility).toBe("visible");
    expect([s.position, s.top, s.right, s.bottom, s.left, s.pointerEvents]).toEqual(["absolute", "0px", "0px", "0px", "0px", "none"]);
    // one inset hairline under the box's content, in the muted ink (light #625f78, DESIGN.md → Colors); nothing else
    expect(s.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px, /g, "")).toBe("rgb(98, 95, 120) 0px -1px inset");
    expect(cue()).toHaveAttribute("aria-hidden", "true");
    expect(getComputedStyle(container.querySelector("[data-slot=table-region]") as HTMLElement).position).toBe("relative");
    // scrolled to the end: nothing runs past the bottom edge any more (the scroll area reads a scroll on its next frame)
    box.scrollTop = 450;
    fireEvent.scroll(box);
    await waitFor(() => expect(getComputedStyle(cue()).visibility).toBe("hidden"));
    box.scrollTop = 0;
    fireEvent.scroll(box);
    await waitFor(() => expect(getComputedStyle(cue()).visibility).toBe("visible"));
    // the rows fit the box: no cue
    content = 450;
    rerender(view({ rows: FEW }));
    report();
    await waitFor(() => expect(getComputedStyle(cue()).visibility).toBe("hidden"));
    vi.unstubAllGlobals();
  });

  test("p3-verdict-critic-craft-verdict#craft-1: a table wider than its box (at 900: the 886 px floor in an 830 px box) — an open detail's content stands inside the box, held to its visible width at its left edge while the table scrolls sideways, and the box's right edge carries the cue while the table runs past it", async () => {
    const { report } = observeResizes();
    let inside = 830;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? inside : 0;
    });
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? 886 : 0;
    });
    const user = userEvent.setup();
    const { container } = renderUi(view());
    await user.click(within(row("f-002")).getByText("f-002"));
    const content = (document.querySelector("tr[data-detail-for]") as HTMLElement).querySelector("[data-slot=row-detail]") as HTMLElement;
    expect(content).toHaveTextContent(/^Деталь f-002$/);
    report();
    await applyStylesheet();
    const s = getComputedStyle(content);
    // pinned to the box's left edge, as wide as the box shows: «Решение прогона» and the verdict's toggles stand in it
    expect([s.position, s.left, s.width, s.boxSizing]).toEqual(["sticky", "0px", "830px", "border-box"]);
    // the box's right edge: one inset hairline of muted ink over the box (light #625f78), taking no room
    const end = container.querySelector("[data-slot=overflow-cue][data-cue-edge=end]") as HTMLElement;
    const c = getComputedStyle(end);
    expect(c.visibility).toBe("visible");
    expect([c.position, c.top, c.right, c.bottom, c.left, c.pointerEvents]).toEqual(["absolute", "0px", "0px", "0px", "0px", "none"]);
    expect(c.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px, /g, "")).toBe("rgb(98, 95, 120) -1px 0px inset");
    // over the box: the scroll box's frame, as large as the table's region (code-14)
    expect(end.parentElement?.parentElement).toHaveAttribute("data-slot", "table-region");
    expect(end.parentElement).toHaveClass("size-full");
    // scrolled to the table's end: nothing runs past the right edge — the cue hides; back, it shows again
    const box = container.querySelector("[data-slot=table-scroll]") as HTMLElement;
    box.scrollLeft = 56;
    fireEvent.scroll(box);
    await waitFor(() => expect(getComputedStyle(end).visibility).toBe("hidden"));
    box.scrollLeft = 0;
    fireEvent.scroll(box);
    await waitFor(() => expect(getComputedStyle(end).visibility).toBe("visible"));
    // the box resized (a narrower window): the detail keeps to its new width
    inside = 760;
    report();
    await applyStylesheet();
    expect(getComputedStyle(content).width).toBe("760px");
  });

  test("p3-review-critic-code#code-28: the cue's look is the theme's — `--shadow-overflow` and `--shadow-overflow-end` in the theme, and no product part writes an arbitrary shadow", () => {
    const src = join(__dirname, "..");
    const css = readFileSync(join(src, "styles", "index.css"), "utf8").replace(/\r\n/g, "\n");
    expect(css).toContain("--shadow-overflow: inset 0 -1px 0 0 var(--muted-foreground);");
    expect(css).toContain("--shadow-overflow-end: inset -1px 0 0 0 var(--muted-foreground);");
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) {
          // the library's own source keeps its own look; the product's parts take the theme's
          if (name !== "ui" || !dir.endsWith("components")) walk(p);
        } else if (/\.tsx?$/.test(name) && !/\.test\./.test(name) && /shadow-\[/.test(readFileSync(p, "utf8"))) hits.push(name);
      }
    };
    walk(src);
    expect(hits).toEqual([]);
  });

  test("improve-3 (4): ↑/↓ move focus inside the table's own box through `revealIn` — under the sticky header, by as little as brings the row in — and never call scrollIntoView", async () => {
    const into = vi.fn();
    const proto = HTMLElement.prototype as unknown as { scrollIntoView: unknown };
    const before = proto.scrollIntoView;
    proto.scrollIntoView = into;
    try {
      // the box at 100 px, 450 px inside, its sticky header 32 px; rows 32 px each, moving as the box scrolls
      const box = () => document.querySelector("[data-slot=table-scroll]") as HTMLElement;
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this.dataset.slot === "table-scroll" ? 450 : 0;
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const rect = (top: number, height: number) => ({ top, bottom: top + height, height, width: 0, x: 0, y: top, left: 0, right: 0, toJSON: () => ({}) }) as DOMRect;
        if (this.dataset.slot === "table-scroll") return rect(100, 450);
        if (this.tagName === "THEAD") return rect(100, 32);
        if (this.tagName === "TR" && this.parentElement?.tagName === "TBODY") return rect(132 + [...this.parentElement.children].indexOf(this) * 32 - box().scrollTop, 32);
        return rect(0, 0);
      });
      const user = userEvent.setup();
      const handle = createRef<TableHandle>();
      renderUi(view({ defaultPaged: false, rows: FEW, handle }));
      // f-013 ends at 548, inside the box's 550; f-014 ends at 580 → 30 px past it, plus the 8 px gap
      act(() => row("f-013").focus());
      await user.keyboard("{ArrowDown}");
      expect(row("f-014")).toHaveFocus();
      expect(box().scrollTop).toBe(38);
      // a row inside the box moves nothing
      await user.keyboard("{ArrowUp}");
      expect(row("f-013")).toHaveFocus();
      expect(box().scrollTop).toBe(38);
      // p2-assess-craft-units#craft-3: f-010 under the sticky header (its top at 100 when scrolled by 320) lands at the
      // header's foot — no sliver of f-009 cut under the header (rules/ui → Run conventions «A sticky heading in a
      // scroller»)
      box().scrollTop = 320;
      act(() => row("f-011").focus());
      await user.keyboard("{ArrowUp}");
      expect(row("f-010")).toHaveFocus();
      expect(box().scrollTop).toBe(288);
      expect(row("f-010").getBoundingClientRect().top).toBe(132);
      // u14: the same reveal is the kit's handle, `reveal(id)`, which a view calls for a row it moves focus to (the
      // verdict keys) — one rule, never a copy at the view
      box().scrollTop = 0;
      act(() => void handle.current?.reveal("f-014"));
      expect(row("f-014")).toHaveFocus();
      expect(box().scrollTop).toBe(38);
      box().scrollTop = 320;
      act(() => void handle.current?.reveal("f-010"));
      expect(row("f-010")).toHaveFocus();
      expect(box().scrollTop).toBe(288);
      // p3-review-critic-code#code-4: that rule is `revealIn`'s own `head`, gapless — the rows are ruled — never a copy
      box().scrollTop = 320;
      act(() => revealIn(box(), row("f-010"), { head: 32, flush: true }));
      expect(box().scrollTop).toBe(288);
      expect(into).not.toHaveBeenCalled();
    } finally {
      proto.scrollIntoView = before;
    }
  });

  test("p3-verdict-critic-craft-verdict#craft-4: a header's glossary term shows its dotted underline — the box that truncates it holds the underline's offset inside, above and below alike, within the header's 32 px", async () => {
    renderUi(view({ columns: GLOSSED }));
    // the term's one Tab stop, named by its sort as the pointer's icon beside it is (improve-18)
    const term = header("Серьёзность").querySelector("[data-slot=glossary-term]") as HTMLElement;
    await applyStylesheet();
    const s = getComputedStyle(term);
    const px = (v: string) => Number.parseFloat(v) || 0;
    // the term's mark: a dotted underline 4 px under the text
    expect([s.getPropertyValue("text-decoration-line"), s.getPropertyValue("text-decoration-style"), s.getPropertyValue("text-underline-offset")]).toEqual(["underline", "dotted", "4px"]);
    // still one line, truncated against its column (table #10)
    expect([s.overflowX, s.textOverflow, s.whiteSpace]).toEqual(["hidden", "ellipsis", "nowrap"]);
    // the clip box reaches past the underline: its padding under the line holds the offset, and the same above keeps
    // the term on the header's centre line beside the plain headers
    expect(px(s.paddingBottom)).toBeGreaterThanOrEqual(px(s.getPropertyValue("text-underline-offset")));
    expect(px(s.paddingTop)).toBe(px(s.paddingBottom));
    // the box fits the header's 32 px, which stays 32 px: nothing in the row moves (Strict 1)
    expect(px(s.lineHeight) + px(s.paddingTop) + px(s.paddingBottom)).toBeLessThanOrEqual(32);
    expect(usedBlockSize(header("Серьёзность"))).toBe(32);
  });

  test("p3-verdict-critic-code-verdict#code-1: the kit hands its view the table's current row — its Tab stop — whenever it changes: the page's first row, the row focus was last on, the first row of a page turned to", async () => {
    const onCurrentChange = vi.fn();
    const user = userEvent.setup();
    renderUi(view({ onCurrentChange }));
    expect(onCurrentChange).toHaveBeenLastCalledWith("f-001");
    act(() => row("f-005").focus());
    expect(onCurrentChange).toHaveBeenLastCalledWith("f-005");
    expect(row("f-005")).toHaveAttribute("tabindex", "0");
    await user.keyboard("{ArrowDown}");
    expect(onCurrentChange).toHaveBeenLastCalledWith("f-006");
    // page 2: its first row is the stop
    await user.keyboard("{ArrowRight}");
    expect(pageIds()[0]).toBe("f-051");
    expect(onCurrentChange).toHaveBeenLastCalledWith("f-051");
    // reported on a change only
    const calls = onCurrentChange.mock.calls.length;
    act(() => row("f-051").focus());
    expect(onCurrentChange).toHaveBeenCalledTimes(calls);
  });

  test("p3-verdict-critic-code-verdict#code-1 (follow-up): the kit's handle gives its view the rows of the page it shows, in order, and reveals one by id through the kit's one row reveal — so a view walks the rows without the kit's markup", async () => {
    const into = vi.fn();
    const proto = HTMLElement.prototype as unknown as { scrollIntoView: unknown };
    const before = proto.scrollIntoView;
    proto.scrollIntoView = into;
    try {
      const handle = createRef<TableHandle>();
      const user = userEvent.setup();
      renderUi(view({ handle, rows: FEW, defaultSort: { id: "severity", desc: false } }));
      const t = handle.current as TableHandle;
      // the page as the table shows it: sorted, its rows in their order
      expect(t.pageRows()).toEqual(pageIds());
      expect(t.pageRows().slice(0, 3)).toEqual(["f-001", "f-011", "f-004"]);
      // a row on the page: focused and brought into the box, never by scrollIntoView
      let done = false;
      act(() => {
        done = t.reveal("f-004");
      });
      expect(done).toBe(true);
      expect(row("f-004")).toHaveFocus();
      expect(into).not.toHaveBeenCalled();
      // an id the page does not show: nothing moves, and the caller hears so
      act(() => {
        done = t.reveal("f-999");
      });
      expect(done).toBe(false);
      expect(row("f-004")).toHaveFocus();
      // the row focus is in: its own line, or anything in its open detail; none off the rows
      expect(t.focused()).toBe("f-004");
      await user.click(within(row("f-011")).getByText("f-011"));
      const inDetail = document.createElement("button");
      act(() => {
        (document.querySelector("tr[data-detail-for] [data-slot=row-detail]") as HTMLElement).append(inDetail);
        inDetail.focus();
      });
      expect(t.focused()).toBe("f-011");
      act(() => screen.getByRole("button", { name: "Столбцы" }).focus());
      expect(t.focused()).toBeNull();
      // the handle follows the table: a search narrows the page, and the handle reads the new one
      await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "f-011 f-004");
      expect((handle.current as TableHandle).pageRows()).toEqual(["f-011", "f-004"]);
    } finally {
      proto.scrollIntoView = before;
    }
  });

  test("p3-verdict-critic-craft-verdict#craft-3: a view that takes the current row marks it while focus is in the table's part outside its rows — the current mark (the muted ground and the pencil bar), inside the row's box; on a row, in a text field or outside the table, no mark", async () => {
    renderUi(view({ onCurrentChange: () => {} }));
    const columns = screen.getByRole("button", { name: "Столбцы" });
    act(() => row("f-005").focus());
    // on the row itself: its own focus ring, no second mark
    expect(document.querySelector("tr[data-current]")).toBeNull();
    // on the toolbar: the row the view's keys act on is marked, alone
    act(() => columns.focus());
    expect([...document.querySelectorAll<HTMLElement>("tr[data-current]")].map((tr) => tr.dataset.rowId)).toEqual(["f-005"]);
    await applyStylesheet();
    const s = getComputedStyle(row("f-005"));
    // the current item's form (p1-decompose-design-check#design-1, code-30): the muted ground (light #ecebf2) and the
    // 2 px pencil bar on the margin (light #3552d4) — drawn inside, so the row keeps its 32 px and nothing moves (Strict 1)
    expect(drawnShadows(row("f-005"))).toEqual([`${LIGHT.pencil} 2px 0px inset`]);
    expect(s.backgroundColor).toBe(LIGHT.muted);
    expect(usedBlockSize(row("f-005"))).toBe(32);
    // the status bar is the table's part too
    act(() => within(screen.getByRole("navigation", { name: "Страницы" })).getAllByRole("button")[0].focus());
    expect(row("f-005")).toHaveAttribute("data-current");
    // in the search a digit is text, so no row is the keys' target
    act(() => screen.getByRole("combobox", { name: /^Поиск/ }).focus());
    expect(document.querySelector("tr[data-current]")).toBeNull();
    act(() => columns.focus());
    expect(row("f-005")).toHaveAttribute("data-current");
    // back on a row: the ring, not the mark
    act(() => row("f-007").focus());
    expect(document.querySelector("tr[data-current]")).toBeNull();
    // focus out of the table: no mark
    act(() => columns.focus());
    act(() => columns.blur());
    expect(document.querySelector("tr[data-current]")).toBeNull();
  });

  test("p3-verdict-critic-craft-verdict#craft-3: a table whose view takes no current row («Юниты») marks none, wherever focus is", () => {
    renderUi(view());
    act(() => row("f-005").focus());
    act(() => screen.getByRole("button", { name: "Столбцы" }).focus());
    expect(document.querySelector("tr[data-current]")).toBeNull();
  });

  test("design-22: the columns menu's list, drawn `list-none`, keeps its list role", async () => {
    const user = userEvent.setup();
    renderUi(view());
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    expect(await screen.findByRole("list", { name: "Столбцы" })).toHaveAttribute("role", "list");
  });
});

describe("p2-assess-critic-improve#improve-4: «Вид» with its states and «Свернуть все» in the kit; the notice slot (design-17)", () => {
  const NAMED: Preset[] = [
    { id: "all", label: "Все", filters: {} },
    { id: "fix", label: "В исправление", filters: { status: ["in-progress", "fixed"] }, holds: ["исправляется", "исправлена"] },
    { id: "cand", label: "Кандидаты", filters: { status: ["candidate"] } },
  ];
  const choose = async (user: ReturnType<typeof userEvent.setup>, steps: number) => {
    screen.getByRole("combobox", { name: "Вид" }).focus();
    await user.keyboard("{Enter}");
    await screen.findAllByRole("option");
    await user.keyboard(`${"{ArrowDown}".repeat(steps)}{Enter}`);
  };

  test("improve-4 (1): each «Вид» option shows its states as a muted second part; the trigger and its box's sizers read the labels alone", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ presets: NAMED }));
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item=preset] [data-slot=toolbar-sizer]")].map((s) => s.dataset.value)).toEqual(["Все", "В исправление", "Кандидаты", "Свой набор"]);
    screen.getByRole("combobox", { name: "Вид" }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Все60", "В исправление— исправляется, исправлена40", "Кандидаты20"]);
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:В исправление$/));
  });

  test("improve-4 (2), craft-6, code-43: a named view the search alone emptied names the search as the cause and what it hid; «Сбросить поиск» clears the search and keeps the view", async () => {
    const user = userEvent.setup();
    renderUi(view({ presets: NAMED }));
    await choose(user, 1);
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "zzz");
    // the view holds 40 findings (20 in work, 20 fixed); the search hid every one
    expect(screen.getByText("Поиск «zzz» скрыл 40 находок вида «В исправление»")).toBeInTheDocument();
    expect(screen.getByText("В вид входят: исправляется, исправлена")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Сбросить фильтры" })).toBeNull();
    // the same words as the search's own clear button and the sidebar's reset: one action, one word (ux 1)
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    expect(screen.queryByRole("button", { name: "Очистить поиск" })).toBeNull();
    expect(pageIds()).toHaveLength(40);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:В исправление$/);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveValue("");
  });

  test("improve-4 (2), craft-6: a named view that holds none names itself and what fills it — «входит» for one value, in its filter's own words; «Сбросить фильтры» returns to «Все»", async () => {
    const user = userEvent.setup();
    renderUi(view({ presets: NAMED, rows: ROWS.filter((r) => r.status !== "candidate") }));
    await choose(user, 2);
    expect(await screen.findByText("В виде «Кандидаты» нет находок")).toBeInTheDocument();
    expect(screen.getByText("В вид входит: candidate")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    expect(pageIds()).toHaveLength(40);
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
    // «Все» holds no filter of its own: a search empties it into the plain form
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "zzz");
    expect(screen.getByText("Нет находок, подходящих под фильтры")).toBeInTheDocument();
  });

  test("p3-review-critic-code#code-11: one label helper — a value with no option reads as itself in a named view's fills and in the filters' summary alike", () => {
    expect(presetFills({ id: "odd", label: "Архив", filters: { status: ["archived"] } }, FILTERS)).toEqual(["archived"]);
    expect(presetFills({ id: "fix", label: "В исправление", filters: { status: ["fixed", "in-progress"] } }, FILTERS)).toEqual(["in-progress", "fixed"]);
    expect(filterSummary(FILTERS, { status: ["archived", "fixed"] }, "")).toEqual(["Состояние: fixed, archived"]);
    expect(filterSummary(FILTERS, { status: ["archived"] }, " zzz ")).toEqual(["Состояние: archived", "Поиск: «zzz»"]);
    // a report's name holds a «·» of its own, which would read as the summary's
    expect(filterSummary(FILTERS, { status: ["craft · shell"] }, "")).toEqual(["Состояние: «craft · shell»"]);
  });

  test("improve-4 (3), design-11: «Свернуть все <noun>» is one kit part — an icon-only 28 px button always in its box at the toolbar's end, blocked with the one reason while no row is open", async () => {
    expect(collapseAllLabel("находки")).toBe("Свернуть все находки");
    expect(collapseAllLabel("юниты")).toBe("Свернуть все юниты");
    expect(COLLAPSE_BLOCKED).toBe("Нет открытых строк — откройте строку");
    expect(COLLAPSE_BLOCKED.split(" ")).toHaveLength(6);
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    const { container } = renderUi(view({ collapseAll: "находки", onOpenChange }));
    expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem).slice(-2)).toEqual(["facts", "columns"]);
    const button = within(container.querySelector("[data-toolbar-item=facts]") as HTMLElement).getByRole("button", { name: "Свернуть все находки" });
    const box = async () => {
      await applyStylesheet();
      const s = getComputedStyle(button);
      return [s.width, s.height, s.visibility];
    };
    // nothing open: the blocked action — in view, focusable, inert, its reason in its tooltip
    expect(await box()).toEqual(["28px", "28px", "visible"]);
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    // ui-sdk opens a tooltip on real focus only after a key was pressed in the document (common.md, fact 3): this
    // test presses one itself, so it passes run alone (code-3)
    await user.tab();
    act(() => button.focus());
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Нет открытых строк — откройте строку$/);
    act(() => button.blur());
    await user.click(button);
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(within(row("f-001")).getByText("f-001"));
    await user.click(within(row("f-003")).getByText("f-003"));
    expect(button).not.toHaveAttribute("aria-disabled");
    // the same box, now an action: a click never moves what was clicked (Strict 1)
    expect(await box()).toEqual(["28px", "28px", "visible"]);
    await user.click(button);
    expect(document.querySelectorAll("tr[data-detail-for]")).toHaveLength(0);
    expect(onOpenChange).toHaveBeenLastCalledWith([]);
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  test("improve-4 (3): a table whose rows do not expand draws no «Свернуть все»", () => {
    renderUi(view({ collapseAll: "находки", detail: undefined }));
    expect(screen.queryByRole("button", { name: "Свернуть все находки" })).toBeNull();
  });

  test("design-17: the notice slot — a line under the toolbar, its 28 px reserved while it holds a notice; none drawn without one", async () => {
    const { container, rerender } = renderUi(view());
    expect(container.querySelector("[data-slot=table-notice]")).toBeNull();
    rerender(view({ notice: { id: "f-999", line: () => <span>Находка f-999 не найдена</span> } }));
    const notice = container.querySelector("[data-slot=table-notice]") as HTMLElement;
    expect(notice.previousElementSibling).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(notice).toHaveTextContent(/^Находка f-999 не найдена$/);
    await applyStylesheet();
    expect(usedBlockSize(notice)).toBe(28);
  });

  test("p3-review-critic-code#code-32: a falsy notice — the `missing && …` idiom's `false` or `\"\"` — reserves no blank line", () => {
    const { container, rerender } = renderUi(view({ notice: false }));
    expect(container.querySelector("[data-slot=table-notice]")).toBeNull();
    rerender(view({ notice: "" as unknown as false }));
    expect(container.querySelector("[data-slot=table-notice]")).toBeNull();
    rerender(view({ notice: null }));
    expect(container.querySelector("[data-slot=table-notice]")).toBeNull();
  });
});

describe("p3-review: the notice slot holds its line through a live change, and the kit owns «focus the table»", () => {
  /** A view over the kit as «Находки» and «Юниты» are: an address the rows lack reads a line whose «Закрыть» drops the
   * address and hands focus back through the kit. */
  function Host({ rows }: { rows: readonly F[] }) {
    const [param, setParam] = useState<string | null>("f-999");
    const missing = param !== null && !rows.some((r) => r.id === param) ? param : null;
    return view({
      rows,
      notice: missing
        ? {
            id: missing,
            line: (close) => (
              <span>
                Находка {missing} не найдена
                <button
                  type="button"
                  onClick={() => {
                    setParam(null);
                    close();
                  }}
                >
                  Закрыть
                </button>
              </span>
            ),
          }
        : null,
    });
  }
  const ARRIVED = [...ROWS, ...make(1, 998)]; // f-999 arrives with a live update
  const slot = () => document.querySelector("[data-slot=table-notice]") as HTMLElement | null;

  test("p3-review-critic-code#code-2: the line's «Закрыть» goes through the kit — the slot released, focus on the table's Tab stop; the view reaches into none of the kit's markup", async () => {
    const user = userEvent.setup();
    renderUi(<Host rows={ROWS} />);
    expect(slot()).toHaveTextContent("Находка f-999 не найдена");
    await user.click(within(slot() as HTMLElement).getByRole("button", { name: "Закрыть" }));
    expect(slot()).toBeNull();
    expect(document.activeElement).toBe(row("f-001"));
    expect(row("f-001")).toHaveAttribute("tabindex", "0");
  });

  test("p3-review-critic-craft-2#craft-2: the named row arriving live keeps the line's 28 px box — «Находка f-999 появилась» with «Открыть» and «Закрыть» — so nothing under it moves (Strict 1)", async () => {
    const user = userEvent.setup();
    const { rerender } = renderUi(<Host rows={ROWS} />);
    await applyStylesheet();
    expect(usedBlockSize(slot() as HTMLElement)).toBe(28);
    rerender(<Host rows={ARRIVED} />);
    const line = slot() as HTMLElement;
    expect(line).not.toBeNull();
    expect(line.nextElementSibling).toHaveAttribute("data-slot", "table-region");
    await applyStylesheet();
    expect(usedBlockSize(line)).toBe(28);
    expect(within(line).getByRole("status")).toHaveTextContent(/^Находка f-999 появилась\.ОткрытьЗакрыть$/);
    expect(arrivedText(NOUN, "f-999")).toBe("Находка f-999 появилась.");
    expect(arrivedText(NOUN, "f-999").split(" ")).toHaveLength(3);
    expect(arrivedText({ forms: NOUNS.unit, gender: "m" }, "u33")).toBe("Юнит u33 появился.");
    // «Открыть» opens it as a link would: its page, expanded, marked, focused; the line has done its work
    await user.click(within(line).getByRole("button", { name: "Открыть" }));
    await waitFor(() => expect(row("f-999")).toHaveAttribute("aria-expanded", "true"));
    expect(row("f-999")).toHaveAttribute("data-target");
    expect(document.activeElement).toBe(row("f-999"));
    expect(slot()).toBeNull();
  });

  test("p3-review-critic-craft-2#craft-2: «Закрыть» on the arrived line releases the slot and puts focus on the table's Tab stop", async () => {
    const user = userEvent.setup();
    const { rerender } = renderUi(<Host rows={ROWS} />);
    rerender(<Host rows={ARRIVED} />);
    await user.click(within(slot() as HTMLElement).getByRole("button", { name: "Закрыть" }));
    expect(slot()).toBeNull();
    expect(document.activeElement).toBe(row("f-001"));
  });

  test("p3-review-critic-craft-2#craft-2: a line its view drops while the named row is still missing (the address went another way) releases the slot", () => {
    const { rerender } = renderUi(view({ notice: { id: "f-999", line: () => <span>Находка f-999 не найдена</span> } }));
    expect(slot()).not.toBeNull();
    rerender(view({ notice: null }));
    expect(slot()).toBeNull();
  });
});

describe("u4: the kit on ui-sdk, in the «Поля» world (craft-4, design-9, design-15)", () => {
  test("craft-4: no part of the kit imports a shadcn component", () => {
    const dir = join(process.cwd(), "src/table");
    const kit = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    // the path is built, so `git grep` over the kit (the done-criterion) finds no match in this test either
    const shadcn = ["components", "ui", ""].join("/");
    expect(kit.filter((f) => readFileSync(join(dir, f), "utf8").includes(shadcn))).toEqual([]);
  });

  test("design-15: the selection column is the ruled margin — 24 px with its rule, on every row and the header; the row's box is ui-sdk's checkbox, no Tab stop of its own, pencil when checked; the header's is mixed while part is selected", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ rows: FEW }));
    // the margin's width is the theme's token, drawn by its utility (p1-review-critic-code-2#cand-9)
    expect(container.querySelector("colgroup col")).toHaveClass("w-margin");
    const box = within(row("f-001")).getByRole("checkbox");
    expect(box.closest("td")).toHaveClass("w-margin", "border-r", "border-r-rule");
    expect(container.querySelector("thead th")).toHaveClass("w-margin", "border-r", "border-r-rule");
    expect(box).toHaveAttribute("data-slot", "checkbox");
    expect(box).toHaveAttribute("tabindex", "-1");
    await user.click(box);
    expect(box).toHaveAttribute("data-checked");
    expect(row("f-001").dataset.state).toBe("selected");
    const all = screen.getByRole("checkbox", { name: selectAllText(20, NOUN) });
    expect(all).toHaveAttribute("data-indeterminate");
    await applyStylesheet();
    // the pencil of the light theme (#3552d4): a checked box is the operator's own
    expect(getComputedStyle(box).backgroundColor).toBe("rgb(53, 82, 212)");
    await user.click(all);
    expect(all).toHaveAttribute("data-checked");
    expect(within(row("f-020")).getByRole("checkbox")).toHaveAttribute("data-checked");
  });

  test("design-9: a ranked column yields to the table's box, measured — the columns menu keeps it checked and says why it is hidden; a wider box brings it back", async () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          callbacks.push(cb);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    let region = 700;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-region" ? region : 0;
    });
    // 24 + 112 + 84 + 240 + 160 + 136 and the frame's 18 = 774: at 700 «Состояние» (rank 1) yields, 638 fits
    const ranked = COLUMNS.map((c) => (c.id === "state" ? { ...c, yields: 1 } : c));
    const user = userEvent.setup();
    renderUi(view({ rows: FEW, columns: ranked }));
    act(() => callbacks.forEach((cb) => cb()));
    expect(screen.queryByRole("columnheader", { name: /Состояние/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("checkbox", { name: "Состояние" })).toHaveAttribute("data-checked");
    expect(within(menu).getByText("скрыт по ширине окна")).toBeInTheDocument();
    expect(window.localStorage.getItem("fsloopui:table:findings")).toBeNull();
    region = 1124;
    act(() => callbacks.forEach((cb) => cb()));
    expect(header("Состояние")).toBeInTheDocument();
    expect(within(menu).queryByText("скрыт по ширине окна")).toBeNull();
  });

  test("code-45: the toolbar is ui-sdk's and one Tab stop — «Вид» first —, ←/→ walking every control: the search, its history, the filters, «Свернуть все», the columns menu", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ rows: FEW, collapseAll: "находки" }));
    const toolbar = within(container.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement).getByRole("toolbar", { name: "Фильтры: Находки" });
    expect(toolbar).toHaveAttribute("data-slot", "toolbar");
    const preset = screen.getByRole("combobox", { name: "Вид" });
    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    const history = screen.getByRole("button", { name: "Недавние запросы" });
    const severity = screen.getByRole("combobox", { name: "Серьёзность" });
    const status = screen.getByRole("combobox", { name: "Состояние" });
    const unit = screen.getByRole("combobox", { name: "Юнит: Все" });
    const collapse = screen.getByRole("button", { name: "Свернуть все находки" });
    const columns = screen.getByRole("button", { name: "Столбцы" });
    const walk = [preset, search, history, severity, status, unit, collapse, columns];
    expect(walk.map((el) => el.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1", "-1", "-1", "-1", "-1"]);
    await user.tab();
    expect(preset).toHaveFocus();
    // into the field and out at its end, then on control by control
    await user.keyboard("{ArrowRight}");
    expect(search).toHaveFocus();
    for (const next of walk.slice(2)) {
      await user.keyboard("{ArrowRight}");
      expect(next).toHaveFocus();
    }
    expect(columns).toHaveAttribute("tabindex", "0");
    // one stop: the next Tab leaves the toolbar
    await user.tab();
    expect(toolbar.contains(document.activeElement)).toBe(false);
  });

  test("search with history on ui-sdk: ↓ in the field opens the list of recent terms, a term chosen fills the field; before any, the list says how one is kept", async () => {
    // code-6: the history is the field's Autocomplete listbox, the field a combobox
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    await user.click(search);
    await user.keyboard("{ArrowDown}");
    const empty = await screen.findByText("Запросов ещё нет — Enter в поле поиска сохраняет запрос");
    expect(empty.closest("[data-slot=autocomplete-content]")).not.toBeNull();
    await user.keyboard("{Escape}");
    await user.click(search);
    await user.paste("f-01");
    await user.keyboard("{Enter}{Escape}");
    expect(search).toHaveValue("");
    await user.keyboard("{ArrowDown}");
    await user.click(within(await screen.findByRole("listbox")).getByRole("option", { name: "f-01" }));
    expect(search).toHaveValue("f-01");
    expect(pageIds()).toHaveLength(10);
  });

  test("the pager is ui-sdk's pagination: ‹ is inert on the first page and › on the last, both kept in their place", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view());
    const bar = container.querySelector("[data-slot=status-bar]") as HTMLElement;
    const prev = within(bar).getByRole("button", { name: "Предыдущая страница" });
    const next = within(bar).getByRole("button", { name: "Следующая страница" });
    // ui-sdk's pagination step drawn as `@/ui`'s button
    expect(prev.closest("[data-slot=pagination-item]")?.parentElement).toHaveAttribute("data-slot", "pagination-list");
    // p2-assess-craft-findings#craft-6: the steps share the 28 px of the «Строк» select beside them — one height for
    // the group (ui → Type, density and component sizes)
    expect(prev).toHaveClass("size-7");
    expect(next).toHaveClass("size-7");
    expect(within(bar).getByRole("combobox", { name: "Строк" })).toHaveClass("h-7");
    expect(prev).toHaveAttribute("aria-disabled", "true");
    expect(next).not.toHaveAttribute("aria-disabled");
    await user.click(next);
    expect(within(bar).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 2 из 2");
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(prev).not.toHaveAttribute("aria-disabled");
    await user.click(next);
    expect(pageIds()[0]).toBe("f-051");
  });
});

describe("f17: the table kit's shared form, distilled", () => {
  const AGE = { updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:05:00Z" };

  test("p1-assess-craft-conventions#craft-9, p1-assess-craft-journal#craft-7, p1-assess-craft-units#craft-10, #craft-9, p1-assess-craft-findings#craft-7: a closed run's table draws no data age and no held-strip box — its folder changes no more; an open run's keeps both", () => {
    const { container, rerender } = renderUi(view(AGE));
    expect(container.querySelector("[data-slot=age]")).toHaveTextContent("обновлено 5 мин назад");
    expect(container.querySelector("[data-slot=held-strip]")).not.toBeNull();
    rerender(view({ ...AGE, closed: true }));
    expect(container.querySelector("[data-slot=age]")).toBeNull();
    expect(container.querySelector("[data-slot=held-strip]")).toBeNull();
    // the bar itself stays: the pager and what the filters keep
    expect(within(container.querySelector("[data-slot=status-bar]") as HTMLElement).getByRole("navigation", { name: "Страницы" })).toBeInTheDocument();
  });

  test("craft-9 (conventions), craft-7 (journal): a view's own status bar on a closed run shows no age either", () => {
    const { container, rerender } = render(<StatusBar shown={3} total={3} noun={NOUNS.convention} {...AGE} />);
    expect(container.querySelector("[data-slot=age]")).toHaveTextContent("обновлено 5 мин назад");
    rerender(<StatusBar shown={3} total={3} noun={NOUNS.convention} {...AGE} closed />);
    expect(container.querySelector("[data-slot=age]")).toBeNull();
  });

  test("p2-fix-f16-implement#open-1: an expandable row draws `@/ui`'s one `ExpandChevron`, as every row that opens in place", () => {
    renderUi(view());
    const mark = row("f-001").querySelector("[data-slot=row-expand]") as HTMLElement;
    expect(mark.querySelector("[data-slot=expand-chevron]")).not.toBeNull();
  });

  // p3-assess-craft-units#craft-5, design-8 reverse the pointer's half of p1-map-craft-units#craft-11: a click on the
  // term sorted the table the operator only asked a word of
  test("p3-assess-craft-units#craft-5: a glossary header is one Tab stop — its term; a pointer press keeps its glossary open and leaves the order, Enter and Space sort", async () => {
    const user = userEvent.setup();
    renderUi(view({ columns: GLOSSED }));
    const th = header("Серьёзность");
    const stops = [...th.querySelectorAll<HTMLElement>("button, [tabindex]")].filter((el) => el.tabIndex >= 0);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveAttribute("data-slot", "glossary-term");
    const before = pageIds();
    await user.click(stops[0]);
    expect(th).toHaveAttribute("aria-sort", "none");
    expect(pageIds()).toEqual(before);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("critical — ломает работу или данные: читать первой");
    // the term reads as a term under the pointer, as every other glossary's
    expect(stops[0]).toHaveClass("cursor-help");
    expect(stops[0]).not.toHaveClass("cursor-pointer");
    act(() => stops[0].focus());
    await user.keyboard("{Enter}");
    expect(th).toHaveAttribute("aria-sort", "descending");
    await user.keyboard(" ");
    expect(th).toHaveAttribute("aria-sort", "ascending");
  });

  test("p3-assess-craft-units#craft-5, p3-verdict-critic-craft-verdict-3#craft-3: the pointer sorts by the icon, which takes no focus on the press — no focus rests outside the accessibility tree", async () => {
    const user = userEvent.setup();
    renderUi(view({ columns: GLOSSED }));
    const th = header("Серьёзность");
    const icon = th.querySelector("button[aria-hidden]") as HTMLElement;
    act(() => row("f-001").focus());
    await user.click(icon);
    expect(th).toHaveAttribute("aria-sort", "descending");
    expect(icon).not.toHaveFocus();
    expect(document.activeElement?.closest("[aria-hidden=true]")).toBeNull();
    // the pointer's whole target: 24 px over the 16 px icon (WCAG 2.5.8), the header's layout as it was
    await applyStylesheet();
    const px = (el: HTMLElement, pseudo?: string) => Number.parseFloat(getComputedStyle(el, pseudo).width);
    expect(px(icon)).toBe(16);
    expect(icon).toHaveClass("relative", "before:absolute", "before:-inset-1");
  });

  test("p3-assess-craft-units#craft-6: a stored sort of a column that no longer sorts falls back to the table's default — no arrow on a header that has none", () => {
    window.localStorage.setItem("fsloopui:table:findings", JSON.stringify({ sort: { id: "summary", desc: true } }));
    renderUi(view({ defaultSort: { id: "severity", desc: false } }));
    expect(header("Находка")).not.toHaveAttribute("aria-sort");
    expect(header("Серьёзность")).toHaveAttribute("aria-sort", "ascending");
    expect(pageIds()[0]).toBe("f-001");
  });

  test("p2-assess-critic-improve#improve-18: a glossary header's one Tab stop names its sort, as the plain sortable header's does — «Сортировать: <label>»", () => {
    renderUi(view({ columns: GLOSSED }));
    const term = header("Серьёзность").querySelector("[data-slot=glossary-term]") as HTMLElement;
    expect(term).toHaveAccessibleName("Сортировать: Серьёзность");
    expect(term).toHaveTextContent(/^Серьёзность$/);
    // p3-review-critic-craft-2#craft-2: the pointer's icon beside it is out of the accessibility tree — a screen reader
    // meets the sort once, on the term
    expect(within(header("Серьёзность")).getAllByRole("button", { name: "Сортировать: Серьёзность" })).toEqual([term]);
    expect(within(header("Отчёт")).getByRole("button")).toHaveAccessibleName("Сортировать: Отчёт");
  });

  test("p1-assess-craft-units#craft-7: «all» reads one way across the kit — «Вид: Все», «Состояние: Все», «Юнит: Все»", () => {
    renderUi(view());
    expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:Все$/);
    expect(screen.getByRole("combobox", { name: "Состояние" })).toHaveTextContent(/^Состояние:Все$/);
    expect(screen.getByRole("combobox", { name: "Юнит: Все" })).toBeInTheDocument();
  });

  test("p1-verdict-critic-code-verdict#cand-4: «Столбцы» is a ghost icon button, as «…» and every icon-only control of the line", () => {
    renderUi(view());
    expect(screen.getByRole("button", { name: "Столбцы" })).toHaveAttribute("data-variant", "ghost");
  });

  test("p1-review-critic-code-2#cand-9: the margin column's width is the theme's `--spacing-margin`, drawn by its utility, never a literal", () => {
    renderUi(view());
    const col = document.querySelector("colgroup > col") as HTMLElement;
    expect(col).toHaveClass("w-margin");
    expect(col.style.width).toBe("");
  });
});

describe("f31: the table kit takes its behaviour from UI SDK (p2-fix-critic-ui-sdk)", () => {
  const selectedIds = () => pageIds().filter((id) => row(id as string).dataset.state === "selected");

  test("code-2: the rows are one ui-sdk roving group — ↑/↓ between rows, End and Home turn to the last and first page and land on its first row; the kit writes no row keys of its own", async () => {
    const user = userEvent.setup();
    renderUi(view());
    expect(row("f-001")).toHaveAttribute("tabindex", "0");
    act(() => row("f-001").focus());
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(row("f-003")).toHaveFocus();
    await user.keyboard("{End}");
    expect(pageIds()[0]).toBe("f-051");
    await waitFor(() => expect(row("f-051")).toHaveFocus());
    await user.keyboard("{Home}");
    await waitFor(() => expect(row("f-001")).toHaveFocus());
    const source = readFileSync(join(process.cwd(), "src/table/data-table.tsx"), "utf8");
    expect(source).toMatch(/createRovingFocus/);
    expect(source).not.toMatch(/onBodyKey|focusRow|tabIndex=\{rid === tabRow/);
  });

  test("code-3: Shift+↓ from a focused row extends the selection by one row, and Shift+↑ takes it back", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    act(() => row("f-002").focus());
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(row("f-003")).toHaveFocus();
    expect(selectedIds()).toEqual(["f-002", "f-003"]);
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(selectedIds()).toEqual(["f-002", "f-003", "f-004"]);
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(selectedIds()).toEqual(["f-002", "f-003"]);
  });

  test("code-3: Shift+click selects the range from the row the keys moved to last", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    act(() => row("f-003").focus());
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{Shift>}");
    await user.click(within(row("f-006")).getByText("f-006"));
    await user.keyboard("{/Shift}");
    expect(selectedIds()).toEqual(["f-004", "f-005", "f-006"]);
  });

  test("code-3: select-all toggles — the header's box, and Ctrl+A on a row, select every row the filters keep and clear them again", async () => {
    const user = userEvent.setup();
    renderUi(view());
    const all = screen.getByRole("checkbox", { name: selectAllText(60, NOUN) });
    await user.click(all);
    expect(all).toHaveAttribute("aria-checked", "true");
    expect(selectedIds()).toHaveLength(50);
    await user.click(all);
    expect(all).toHaveAttribute("aria-checked", "false");
    act(() => row("f-001").focus());
    await user.keyboard("{Control>}a{/Control}");
    expect(all).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{Control>}a{/Control}");
    expect(all).toHaveAttribute("aria-checked", "false");
    expect(selectedIds()).toEqual([]);
  });

  test("code-4: an open row is a ui-sdk collapsible — the row, its trigger, carries aria-expanded and aria-controls naming its detail, and keeps its row role; closing with focus inside the detail returns focus to the row", async () => {
    const user = userEvent.setup();
    function Host() {
      const [open, setOpen] = useState<string[]>([]);
      const done = (id: string) => (
        <button type="button" onClick={() => setOpen((ids) => ids.filter((x) => x !== id))}>
          Готово {id}
        </button>
      );
      return view({ rows: FEW, open, onOpenChange: setOpen, detail: (r) => done(r.id) });
    }
    renderUi(<Host />);
    expect(row("f-002")).toHaveAttribute("aria-expanded", "false");
    await user.click(within(row("f-002")).getByText("f-002"));
    const detail = document.querySelector('tr[data-detail-for="f-002"]') as HTMLElement;
    expect(row("f-002")).toHaveAttribute("aria-expanded", "true");
    expect(detail.id).not.toBe("");
    expect(row("f-002")).toHaveAttribute("aria-controls", detail.id);
    expect(screen.getAllByRole("row")).toContain(row("f-002"));
    await user.click(screen.getByRole("button", { name: "Готово f-002" }));
    expect(document.querySelector('tr[data-detail-for="f-002"]')).toBeNull();
    expect(row("f-002")).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(row("f-002")).toHaveFocus());
  });

  test("code-5: a column's resize follows the pointer through ui-sdk's drag — Escape mid-drag puts the width back and keeps nothing; a drag let go keeps its width and sorts nothing", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: ROWS.slice(0, 3) }));
    const handle = screen.getByRole("separator", { name: "Ширина столбца «Отчёт»" });
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 100, clientY: 10 } },
      { target: handle, coords: { clientX: 140, clientY: 10 } },
    ]);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "200"));
    await user.keyboard("{Escape}");
    expect(handle).toHaveAttribute("aria-valuenow", "160");
    await user.pointer({ keys: "[/MouseLeft]", target: handle, coords: { clientX: 140, clientY: 10 } });
    expect(stored("table:findings")?.widths ?? {}).toEqual({});
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 100, clientY: 10 } },
      { target: handle, coords: { clientX: 124, clientY: 10 } },
      { keys: "[/MouseLeft]", target: handle, coords: { clientX: 124, clientY: 10 } },
    ]);
    expect(handle).toHaveAttribute("aria-valuenow", "184");
    expect(stored("table:findings").widths).toEqual({ report: 184 });
    expect(header("Отчёт")).toHaveAttribute("aria-sort", "none");
  });

  test("code-5: a drag down the margin selects the rows it crosses through ui-sdk's drag; Escape mid-drag puts the selection back", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    const cell = (id: string) => within(row(id)).getByRole("checkbox").closest("td") as HTMLElement;
    // jsdom lays nothing out: the row under the pointer is the one its height names, 32 px a row from the top
    const under = (_x: number, y: number) => row(`f-${String(Math.floor(y / 32) + 1).padStart(3, "0")}`);
    Object.defineProperty(document, "elementFromPoint", { value: under, configurable: true });
    try {
      await user.pointer([
        { keys: "[MouseLeft>]", target: cell("f-002"), coords: { clientX: 12, clientY: 40 } },
        { target: cell("f-005"), coords: { clientX: 12, clientY: 140 } },
      ]);
      await waitFor(() => expect(selectedIds()).toEqual(["f-002", "f-003", "f-004", "f-005"]));
      await user.keyboard("{Escape}");
      expect(selectedIds()).toEqual([]);
      await user.pointer({ keys: "[/MouseLeft]", target: cell("f-005"), coords: { clientX: 12, clientY: 140 } });
      await user.pointer([
        { keys: "[MouseLeft>]", target: cell("f-003"), coords: { clientX: 12, clientY: 72 } },
        { target: cell("f-004"), coords: { clientX: 12, clientY: 110 } },
        { keys: "[/MouseLeft]", target: cell("f-004"), coords: { clientX: 12, clientY: 110 } },
      ]);
      expect(selectedIds()).toEqual(["f-003", "f-004"]);
      // let go, the drag is over: a pointer passing down the margin selects nothing more
      await user.pointer({ target: cell("f-007"), coords: { clientX: 12, clientY: 200 } });
      expect(selectedIds()).toEqual(["f-003", "f-004"]);
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    }
  });

  /** What ui-sdk's live regions read out (common.md j30 fact 2). */
  const announced = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");

  test("code-7: Alt+↓ moves a column through ui-sdk's reorder — the menu's order and the table's follow, focus stays on the moved row's box, and the move is read out", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    const menu = await screen.findByRole("dialog");
    act(() => within(menu).getByRole("checkbox", { name: "Серьёзность" }).focus());
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent).slice(1, 3)).toEqual(["ID", "Серьёзность"]);
    expect([...menu.querySelectorAll<HTMLElement>("li")].map((li) => li.dataset.column)).toEqual(["id", "severity", "summary", "report", "state", "location"]);
    await waitFor(() => expect(within(menu).getByRole("checkbox", { name: "Серьёзность" })).toHaveFocus());
    await waitFor(() => expect(announced()).toContain("Столбец «Серьёзность» перемещён на место 2 из 6 в таблице"));
  });

  test("code-7: the columns menu holds no focus stop without a role — the column always shown is plain text", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    await user.click(screen.getByRole("button", { name: "Столбцы" }));
    const menu = await screen.findByRole("dialog");
    const bare = [...menu.querySelectorAll<HTMLElement>("[tabindex]")].filter((el) => el.tabIndex >= 0 && el !== menu && !el.getAttribute("role") && !["BUTTON", "INPUT", "A"].includes(el.tagName));
    expect(bare).toEqual([]);
    expect(within(menu).getByText("всегда виден")).toBeInTheDocument();
  });

  test("code-7: what a screen reader hears at each step of a column's move (rules/ui → Copy 4)", () => {
    const at = (type: "grab" | "move" | "drop" | "cancel", position: number) => columnMoveText({ type, key: "severity", label: "Серьёзность", count: 1, position, total: 6 });
    expect(at("grab", 1)).toBe("Столбец «Серьёзность» перетаскивается, сейчас на месте 1 из 6 в таблице");
    expect(at("move", 2)).toBe("Столбец «Серьёзность» перемещён на место 2 из 6 в таблице");
    expect(at("drop", 2)).toBe("Столбец «Серьёзность» оставлен на месте 2 из 6 в таблице");
    expect(at("cancel", 1)).toBe("Перенос отменён: столбец «Серьёзность» снова на месте 1 из 6 в таблице");
    expect(at("grab", 1).split(" ")).toHaveLength(11);
    expect(at("move", 2).split(" ")).toHaveLength(10);
    expect(at("drop", 2).split(" ")).toHaveLength(10);
    expect(at("cancel", 1).split(" ")).toHaveLength(12);
  });
});

describe("p4-review-critic-craft-3: the table kit's fixes", () => {
  const announced = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");

  test("#craft-9: the whole 24 px margin cell is the checkbox's target, the header's too; a press that lands in it never opens the row", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ rows: FEW }));
    const cell = row("f-001").querySelector("td") as HTMLElement;
    for (const at of [cell, container.querySelector("thead th") as HTMLElement]) {
      expect(at).toHaveClass("relative", "w-margin");
      // the box's own unseen overlay fills the cell, so a press anywhere in it is the box's
      expect(within(at).getByRole("checkbox")).toHaveClass("before:absolute", "before:inset-0");
      expect(within(at).getByRole("checkbox")).not.toHaveClass("relative");
    }
    await user.click(cell);
    expect(screen.queryByText("Деталь f-001")).toBeNull();
  });

  test("#craft-10: the toolbar's one line clips past the 2 px a control's focus ring takes, on every side, and keeps its 28 px and its place; its box is one a scrollbar gutter stands on", async () => {
    const { container } = renderUi(view({ rows: FEW }));
    await applyStylesheet();
    const bar = container.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement;
    expect(ringRoom(bar)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
    // 28 px of content: the padding stands outside it, and the margin takes it back
    expect(getComputedStyle(bar).height).toBe("28px");
    expect(getComputedStyle(bar).boxSizing).toBe("content-box");
  });

  test("#craft-10, craft-2#craft-17: what fits is the line's own width — never the ring's room or the gutter round it", () => {
    const { report } = observeResizes();
    const WIDTHS: Record<string, number> = { preset: 110, search: 192, "filter-severity": 150, "filter-status": 150, "filter-unit": 110, columns: 28 };
    // the items and their gaps take 780: the line has 771, its box 2 + 2 px of ring room and a 15 px gutter more
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const width = this.dataset.slot === "adaptive-toolbar" ? 790 : this.getAttribute("role") === "toolbar" ? 771 : (WIDTHS[this.dataset.toolbarItem ?? ""] ?? 0);
      return { width, height: 28 } as DOMRect;
    });
    try {
      const { container } = renderUi(view());
      report();
      expect([...container.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["preset", "search", "filter-severity", "filter-status", "columns"]);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  test("#craft-11: rows that open and take arrow keys are a tree grid's, each saying whether it is selected", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    expect(screen.getByRole("treegrid", { name: "Находки" })).toHaveAttribute("aria-multiselectable", "true");
    expect(row("f-001")).toHaveAttribute("aria-selected", "false");
    expect(row("f-001")).toHaveAttribute("aria-expanded", "false");
    await user.click(within(row("f-001")).getByRole("checkbox"));
    expect(row("f-001")).toHaveAttribute("aria-selected", "true");
    expect(row("f-002")).toHaveAttribute("aria-selected", "false");
  });

  test("#craft-14: the name column's header stands over its cells' text, past the mark that opens a row; without the mark it keeps the cell's padding", async () => {
    const pad = async (el: Element) => {
      await applyStylesheet();
      return Number.parseFloat(getComputedStyle(el).paddingLeft);
    };
    const opens = renderUi(view({ rows: FEW }));
    const cell = row("f-001").querySelector("td[data-col=summary]") as HTMLElement;
    const line = cell.firstElementChild as HTMLElement;
    const mark = line.querySelector("[data-slot=expand-chevron]")?.parentElement as HTMLElement;
    expect(mark).toHaveAttribute("data-slot", "row-expand");
    // the cell's 8 px, the mark's 20 px box and the 6 px after it
    expect(await pad(cell)).toBe(8);
    expect(line).toHaveClass("gap-1.5");
    expect(await pad(header("Находка"))).toBe(8 + 20 + 6);
    expect(await pad(header("ID"))).toBe(8);
    opens.unmount();
    renderUi(view({ rows: FEW, detail: undefined }));
    expect(await pad(header("Находка"))).toBe(8);
  });

  test("#craft-16 (Strict 1): the first ticked box of a closed table with nothing to say in its bar mounts nothing under it", async () => {
    const user = userEvent.setup();
    const { container } = renderUi(view({ rows: FEW, closed: true, defaultPaged: false, counts: () => ({ entries: [] }) }));
    const under = () => [...(container.querySelector("[data-slot=data-table]") as HTMLElement).children].map((el) => (el as HTMLElement).dataset.slot);
    const before = under();
    expect(before).toEqual(["adaptive-toolbar", "table-region"]);
    await user.click(within(row("f-003")).getByRole("checkbox"));
    expect(row("f-003").dataset.state).toBe("selected");
    expect(under()).toEqual(before);
    await waitFor(() => expect(announced()).toContain("Выбрана 1 находка"));
  });

  test("#craft-21: the reset brings back the list's own order too, and stands while the order differs", async () => {
    const user = userEvent.setup();
    renderUi(view({ rows: FEW }));
    const own = pageIds();
    const menu = async () => {
      await user.click(screen.getByRole("button", { name: "Столбцы" }));
      return screen.findByRole("dialog");
    };
    expect(within(await menu()).queryByRole("button", { name: RESET_COLUMNS })).toBeNull();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Сортировать: ID" }));
    expect(pageIds()).toEqual([...own].reverse());
    await user.click(within(await menu()).getByRole("button", { name: RESET_COLUMNS }));
    expect(pageIds()).toEqual(own);
    expect(header("ID")).toHaveAttribute("aria-sort", "none");
    expect(screen.queryByRole("button", { name: RESET_COLUMNS })).toBeNull();
  });

  test("#craft-6, #craft-7: the selection's action in the bar takes every selected row; the handle names the selected rows", async () => {
    const user = userEvent.setup();
    const run = vi.fn();
    const handle = createRef<TableHandle>();
    renderUi(view({ rows: FEW, handle, selectionAction: { label: (n) => `Оценить ${n}`, run } }));
    expect(handle.current?.selected()).toEqual([]);
    await user.click(within(row("f-002")).getByRole("checkbox"));
    await user.click(within(row("f-004")).getByRole("checkbox"));
    expect(handle.current?.selected()).toEqual(["f-002", "f-004"]);
    await user.click(screen.getByRole("button", { name: "Оценить 2" }));
    expect(run.mock.calls.map(([rows]) => (rows as F[]).map((r) => r.id))).toEqual([["f-002", "f-004"]]);
  });
});
