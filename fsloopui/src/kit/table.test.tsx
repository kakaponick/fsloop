// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { applyStylesheet } from "../app/layout-testing.ts";
import { assertLayout, DataTable, fitsRegion, headerWidth, mergeWidths } from "@/table";
import { UiProvider } from "../ui/provider.tsx";
import { FINDING_COLUMNS, TableSection, UNIT_COLUMNS } from "./table.tsx";

// 1280 px beside the 316 px sidebar
const REGION = 964;

describe("the kit's tables at the production shape (Done-criterion 4)", () => {
  test("the findings and units columns fit the 964 px region and wider; every header clears its width", () => {
    for (const columns of [FINDING_COLUMNS, UNIT_COLUMNS] as const) {
      expect(() => assertLayout(columns)).not.toThrow();
      const visible = columns.filter((c) => !c.hidden);
      expect(fitsRegion(visible, mergeWidths(columns, null), REGION)).toBe(true);
      expect(fitsRegion(visible, mergeWidths(columns, null), 1920 - 316)).toBe(true);
      for (const c of columns) if (c.width !== undefined) expect(headerWidth(c.label, { sortable: Boolean(c.rank) }), c.id).toBeLessThanOrEqual(c.width);
    }
  });

  test("723 findings at 50 a page are 15 pages; 42 units are one unsplit list with the counts strip", () => {
    const { container } = render(<TableSection />, { wrapper: UiProvider });
    const [findings, units] = [...container.querySelectorAll<HTMLElement>("[data-slot=data-table]")];
    expect(within(findings).getAllByRole("row").filter((r) => r.dataset.rowId)).toHaveLength(50);
    expect(within(findings).getByRole("navigation", { name: "Страницы" })).toHaveTextContent("стр. 1 из 15");
    expect(within(findings).getByText("723 находки")).toBeInTheDocument();
    expect(within(units).getAllByRole("row").filter((r) => r.dataset.rowId)).toHaveLength(42);
    expect(within(units).queryByRole("navigation", { name: "Страницы" })).toBeNull();
    expect(units.querySelector("[data-slot=counts-strip]")).toHaveTextContent(/закоммичен30заблокирован1$/);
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
  // «Оценка» yields first, then «Отчёт» (design-9: the views rank their own; these ranks stand in for u5's)
  const RANKED = FINDING_COLUMNS.map((c) => ({ ...c, yields: ({ verdict: 1, report: 2 } as Record<string, number>)[c.id] }));
  const ROW = 32;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** The kit laid out in a region `region` px wide whose table box shows the header and 15 rows. */
  function shape(region: number) {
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
      return this.dataset.slot === "table-region" ? region : this.dataset.slot === "table-scroll" ? region - 18 : 0;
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
    const region = table.querySelector("[data-slot=table-region]") as HTMLElement;
    const box = region.querySelector("[data-slot=table-scroll]") as HTMLElement;
    const bar = table.querySelector("[data-slot=status-bar]") as HTMLElement;
    await applyStylesheet();
    const [t, r, b, s] = [table, region, box, bar].map((el) => getComputedStyle(el));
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

  test("at 1440 (a 1124 px region) every column shows; «по экрану» holds 15 rows — 71 pages — and a page turned leaves the box, the bar and the pager where they were", async () => {
    const { container } = shape(1440 - 316);
    const { box, bar, pager } = await frame(container);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "Серьёзность", "ID", "Находка", "Отчёт", "Состояние", "Оценка"]);
    expect(box.querySelectorAll("tr[data-row-id]")).toHaveLength(15);
    expect(pager).toHaveTextContent("стр. 1 из 71");
    expect(within(bar).getByText("1054 находки")).toBeInTheDocument();
    await userEvent.setup().click(within(bar).getByRole("button", { name: "Следующая страница" }));
    expect(pager).toHaveTextContent("стр. 2 из 71");
    const again = await frame(container);
    expect([again.box, again.bar, again.pager]).toEqual([box, bar, pager]);
  });

  test("at 900 (an 830 px region) «Оценка» yields and the table fits its box (934 px less 128 is 806); the box, the bar and the pager hold the same frame", async () => {
    const { container } = shape(830);
    await frame(container);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "Серьёзность", "ID", "Находка", "Отчёт", "Состояние"]);
    expect((container.querySelector("table") as HTMLElement).style.minWidth).toBe(`${24 + 116 + 112 + 240 + 160 + 136}px`);
    expect(container.querySelectorAll("tr[data-row-id]")).toHaveLength(15);
  });
});
