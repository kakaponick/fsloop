// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { applyStylesheet, SCROLLBAR } from "../app/layout-testing.ts";
import { assertLayout, DataTable, fitsRegion, headerWidth, mergeWidths, placeColumns } from "@/table";
import { UiProvider } from "../ui/provider.tsx";
import { COLUMNS as VIEW_COLUMNS } from "../views/findings/columns.tsx";
import { FINDING_COLUMNS, TableSection, UNIT_COLUMNS } from "./table.tsx";

// code-32: the view's box in the «Поля» shell, from the shell's tokens, as views/findings/view.test.tsx takes it — beside
// the sidebar (`--spacing-sidebar`) from the 980 px breakpoint and under its band below it, less the page's stable
// scrollbar and the view's gutters: 24 px from a 60 rem view, 16 px below (DESIGN.md → Layout)
const THEME = readFileSync(join(__dirname, "../styles/index.css"), "utf8");
const SIDEBAR = Number(/--spacing-sidebar:\s*([\d.]+)rem/.exec(THEME)?.[1]) * 16;
const region = (viewport: number) => (viewport >= 980 ? viewport - SIDEBAR - SCROLLBAR - 2 * (viewport - SIDEBAR >= 960 ? 24 : 16) : viewport - SCROLLBAR - 2 * 16);

/** The kit's findings columns ranked as «Находки» ranks its own (DESIGN.md → Finding Row): «Отчёт» yields first, then
 * «Оценка», then «Состояние» — the view's ranks, never stand-ins. */
const RANKED = FINDING_COLUMNS.map((c) => ({ ...c, yields: VIEW_COLUMNS.find((v) => v.id === c.id)?.yields }));

describe("the kit's tables at the production shape (Done-criterion 4)", () => {
  test("the shell's box: 20 rem beside it, the scrollbar and the gutters off — 1057 px at 1440, 897 at 1280, 853 at 900", () => {
    expect(SIDEBAR).toBe(320);
    expect([region(1440), region(1280), region(900)]).toEqual([1057, 897, 853]);
  });

  test("the findings columns fit the shell's box at 1280 and wider once the ranked ones yield; the units columns fit whole; every header clears its width", () => {
    for (const viewport of [1280, 1440, 1920]) {
      const box = region(viewport);
      const widths = mergeWidths(RANKED, null);
      const shown = placeColumns(RANKED, null, { box, widths })
        .filter((p) => p.visible)
        .map((p) => p.column);
      expect(fitsRegion(shown, widths, box), `findings at ${viewport}`).toBe(true);
      expect(fitsRegion(UNIT_COLUMNS.filter((c) => !c.hidden), mergeWidths(UNIT_COLUMNS, null), box), `units at ${viewport}`).toBe(true);
    }
    for (const columns of [FINDING_COLUMNS, UNIT_COLUMNS] as const) {
      expect(() => assertLayout(columns)).not.toThrow();
      for (const c of columns) if (c.width !== undefined) expect(headerWidth(c.label, { sortable: Boolean(c.rank) }), c.id).toBeLessThanOrEqual(c.width);
    }
  });

  test("723 findings at 50 a page are 15 pages; 42 units are one unsplit list with the counts strip, each word agreed with its count", () => {
    const { container } = render(<TableSection />, { wrapper: UiProvider });
    const [findings, units] = [...container.querySelectorAll<HTMLElement>("[data-slot=data-table]")];
    expect(within(findings).getAllByRole("row").filter((r) => r.dataset.rowId)).toHaveLength(50);
    expect(within(findings).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 1 из 15");
    // nothing filtered: the total is the view's tab count, never said again in the bar (ux 2)
    expect(findings.querySelector("[data-slot=status-bar] [data-slot=shown]")).toBeNull();
    expect(within(units).getAllByRole("row").filter((r) => r.dataset.rowId)).toHaveLength(42);
    expect(within(units).queryByRole("navigation", { name: "Страницы" })).toBeNull();
    // p1-fix-own#2: f6 agreed each strip word with its count — «закоммичены 30», «заблокирован 1»
    expect(units.querySelector("[data-slot=counts-strip]")).toHaveTextContent(/закоммичены30заблокирован1$/);
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Загрузка…")).toBe(true);
    expect(screen.getByText("Юнитов ещё нет — они появятся на этапе «декомпозиция»")).toBeInTheDocument();
  });

  test("improve-4: both tables carry the kit's «Свернуть все» at the toolbar's end, blocked while no row is open", () => {
    const { container } = render(<TableSection />, { wrapper: UiProvider });
    const [findings, units] = [...container.querySelectorAll<HTMLElement>("[data-slot=data-table]")];
    for (const [table, name] of [
      [findings, "Свернуть все находки"],
      [units, "Свернуть все юниты"],
    ] as const)
      expect(within(table.querySelector("[data-toolbar-item=facts]") as HTMLElement).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("u4: the kit at the production shape — 1054 findings of tga/a098a7d4, 15 rows a page (Map §6; Strict 1)", () => {
  type Row = Parameters<(typeof FINDING_COLUMNS)[number]["cell"]>[0];
  // real-length rows: a critic's first sentence runs 60–190 characters, its report and unit names as the run writes them
  const SENTENCE =
    "The row wraps its summary onto two lines at the 964 px region, and the same holds on every surface that reads a launch's error: the rail, the reader and the unit row";
  const ROWS: Row[] = Array.from({ length: 1054 }, (_, i) => ({
    id: `p${(i % 3) + 1}-review-critic-craft-findings#craft-${i + 1}`,
    severity: i % 9 === 0 ? "critical" : i % 3 === 0 ? "major" : "minor",
    summary: SENTENCE.slice(0, 60 + ((i * 37) % 130)),
    launchName: `craft · ${["shell", "findings", "units", "reports"][i % 4]}`,
    effectiveStatus: i % 13 === 0 ? "fixed" : i % 4 === 0 ? "in-progress" : "candidate",
    units: i % 4 === 0 ? [`u${(i % 39) + 1}`] : [],
    location: `fsloopui/src/table/data-table.tsx:${(i % 900) + 1}`,
    observation: SENTENCE,
    verdict: null,
  }));
  const ROW = 32;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** The kit laid out in the shell's box at `viewport`, its table box showing the header and 15 rows. */
  function shape(viewport: number) {
    const box = region(viewport);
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
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-region" ? box : this.dataset.slot === "table-scroll" ? box - 18 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "table-scroll" ? ROW + 15 * ROW : 0;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const h = this.tagName === "THEAD" || this.tagName === "TR" ? ROW : 0;
      return { width: 0, height: h, x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, toJSON: () => ({}) } as DOMRect;
    });
    const view = render(
      <div className="flex h-[38rem] flex-col">
        <DataTable<Row>
          id="kit-shape"
          runKey="tga/a098a7d4"
          label="Находки прогона a098a7d4"
          rows={ROWS}
          rowId={(r) => r.id}
          rowTitle={(r) => r.summary}
          noun={{ forms: NOUNS.finding, gender: "f" }}
          columns={RANKED}
          search={{ identifiers: (r) => [r.id], text: (r) => [r.summary], placeholder: "Текст, id" }}
          detail={(r) => <p>{r.observation}</p>}
          collapseAll="находки"
          empty={{ form: "not-yet", step: "review" }}
          updatedAt="2026-11-16T06:57:00Z"
          now="2026-11-16T07:00:00Z"
        />
      </div>,
      { wrapper: UiProvider },
    );
    act(() => callbacks.forEach((cb) => cb()));
    return view;
  }

  /** The kit's frame: the table's box bounded in height inside its region, the status bar after it, the pager in it. */
  async function frame(container: HTMLElement) {
    const table = container.querySelector("[data-slot=data-table]") as HTMLElement;
    const reg = table.querySelector("[data-slot=table-region]") as HTMLElement;
    const box = reg.querySelector("[data-slot=table-scroll]") as HTMLElement;
    const bar = table.querySelector("[data-slot=status-bar]") as HTMLElement;
    await applyStylesheet();
    const [t, r, b, s] = [table, reg, box, bar].map((el) => getComputedStyle(el));
    expect([t.display, t.flexDirection, t.minHeight]).toEqual(["flex", "column", "0px"]);
    // the box: the region's leftover height, never its content's — it scrolls both ways inside (table #1)
    expect([r.flexGrow, r.minHeight]).toEqual(["1", "0px"]);
    expect([b.height, b.overflow]).toEqual(["100%", "auto"]);
    // the status bar: last, 32 px, never shrinking, outside the box that scrolls; the pager in it
    expect(table.lastElementChild).toBe(bar);
    expect([s.height, s.flexShrink]).toEqual(["32px", "0"]);
    expect(box.contains(bar)).toBe(false);
    return { box, bar, pager: within(bar).getByRole("navigation", { name: "Страницы" }) };
  }

  test("at 1440 (the shell's 1057 px box) every column shows; «по экрану» holds 15 rows — 71 pages — and a page turned leaves the box, the bar and the pager where they were", async () => {
    const { container } = shape(1440);
    const { box, bar, pager } = await frame(container);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "Серьёзность", "ID", "Находка", "Отчёт", "Состояние", "Оценка"]);
    expect(box.querySelectorAll("tr[data-row-id]")).toHaveLength(15);
    expect(pager).toHaveTextContent("стр. 1 из 71");
    expect(bar.querySelector("[data-slot=shown]")).toBeNull();
    await userEvent.setup().click(within(bar).getByRole("button", { name: "Следующая страница" }));
    expect(pager).toHaveTextContent("стр. 2 из 71");
    const again = await frame(container);
    expect([again.box, again.bar, again.pager]).toEqual([box, bar, pager]);
  });

  test("at 900 (the shell's 853 px box under the band) «Отчёт» yields, as the view ranks it, and the table fits its box (934 px less 160 is 774); the box, the bar and the pager hold the same frame", async () => {
    const { container } = shape(900);
    await frame(container);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "Серьёзность", "ID", "Находка", "Состояние", "Оценка"]);
    expect((container.querySelector("table") as HTMLElement).style.minWidth).toBe(`${24 + 116 + 112 + 240 + 136 + 128}px`);
    expect(container.querySelectorAll("tr[data-row-id]")).toHaveLength(15);
  });
});
