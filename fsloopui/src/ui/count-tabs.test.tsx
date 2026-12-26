// @vitest-environment jsdom
// The tabs with counts on ui-sdk's tabs, in the world «Поля»: 40 px, every tab one weight, the chosen tab in ink-1
// with a 2 px pencil underline sitting on the strip's --rule line; a tab that holds something in ink-2, a zero tab
// in ink-3 whole; each count tabular in ink-3 (common.md → Design conventions «The operator's own, in pencil»).
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { applyStylesheet, flexLines, leftEdge, stripLayout, usedBlockSize } from "../app/layout-testing.ts";
import { CountTabs, CountTabsContent, TAB_INK, ZERO_TAB } from "./count-tabs.tsx";

const tabs = [
  { value: "findings", label: "Находки", count: 723 },
  { value: "units", label: "Юниты", count: 42 },
  { value: "conventions", label: "Соглашения", count: 0 },
  { value: "journal", label: "Журнал", count: null },
];

describe("tabs with counts in the new world", () => {
  test("the chosen tab is ink-1 with a 2 px pencil underline on the --rule line; the strip and every tab 40 px, one weight", () => {
    render(<CountTabs value="units" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" />);
    const list = screen.getByRole("tablist", { name: "Разделы прогона" });
    expect(list).toHaveAttribute("data-slot", "tabs-list");
    expect(list).toHaveClass("h-10", "border-b", "border-rule");
    const all = within(list).getAllByRole("tab");
    for (const tab of all) {
      expect(tab).toHaveAttribute("data-slot", "tabs-tab");
      // the tab fills the strip's 40 px down to its rule; the underline sits on the rule's top edge
      expect(tab).toHaveClass("h-full", "text-sm", "font-normal", "data-[selected]:text-foreground", "after:h-0.5", "after:bottom-0", "data-[selected]:after:bg-pencil");
      expect(tab.className).not.toMatch(/font-(?:medium|semibold|bold)/);
      expect(tab.querySelector("[data-slot=tab-count]")).toHaveClass("min-w-[calc(var(--spacing-count)*4/3)]", "tabular-nums", "text-muted-foreground");
    }
    expect(all[1]).toHaveAttribute("aria-selected", "true");
    expect(all[1]).toHaveAttribute("data-selected");
    expect(all[0]).not.toHaveAttribute("data-selected");
    expect(TAB_INK).toBe("text-ink-2");
    expect(ZERO_TAB).toBe("text-muted-foreground");
    expect(all[0]).toHaveClass(TAB_INK);
    expect(all[2]).toHaveClass(ZERO_TAB);
    expect(all[2]).not.toHaveClass(TAB_INK);
  });

  test("craft-3 · a sticky strip's `end`: the page's own controls at the strip's free right end — one 40 px row on the rule line, outside the tab list, keeping their width while the tabs scroll", () => {
    render(<CountTabs sticky value="units" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" className="px-4" end={<button type="button">Модели агентов</button>} />);
    const list = screen.getByRole("tablist", { name: "Разделы прогона" });
    const row = list.closest("[data-slot=tabs-row]") as HTMLElement;
    const end = row.querySelector("[data-slot=tabs-end]") as HTMLElement;
    expect(row).toHaveClass("sticky", "top-0", "h-10", "border-b", "border-rule", "bg-background", "px-4");
    expect(list.contains(end)).toBe(false);
    expect(within(list).getAllByRole("tab")).toHaveLength(4);
    expect(list).toHaveClass("min-w-0", "flex-1", "overflow-x-auto");
    expect(list).not.toHaveClass("border-b");
    expect(end).toHaveClass("shrink-0");
    expect(within(end).getByRole("button", { name: "Модели агентов" })).toBeInTheDocument();
    // without `end` the strip is as before: the list itself is the sticky row
    const { container } = render(<CountTabs sticky value="units" onValueChange={() => {}} tabs={tabs} label="Отчёт" />);
    expect(container.querySelector("[data-slot=tabs-row]")).toBeNull();
    expect(screen.getByRole("tablist", { name: "Отчёт" })).toHaveClass("sticky", "border-b");
  });

  test("craft-12 · in the page's row the first tab's label starts on the row's content edge, where the title, the goal and the view start: the tabs stand their own 8 px into the gutter; with no controls to show the row stays, and draws no empty box", async () => {
    const { rerender } = render(<CountTabs sticky value="units" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" className="px-4" end={<button type="button">Модели агентов</button>} />);
    await applyStylesheet();
    const list = screen.getByRole("tablist", { name: "Разделы прогона" });
    const row = list.closest("[data-slot=tabs-row]") as HTMLElement;
    const first = within(list).getAllByRole("tab")[0];
    expect(getComputedStyle(row).paddingLeft).toBe("16px");
    expect(leftEdge(first, row) + Number.parseFloat(getComputedStyle(first).paddingLeft)).toBe(16);
    rerender(<CountTabs sticky value="units" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" className="px-4" end={null} />);
    expect(screen.getByRole("tablist", { name: "Разделы прогона" }).closest("[data-slot=tabs-row]")).toBe(row);
    expect(row.querySelector("[data-slot=tabs-end]")).toBeNull();
  });

  test("calibrate craft-5 · a tab's count keeps room for four digits — the largest real run has 1054 findings —, so neither the run's load nor a live 999 → 1000 moves the tabs after it", async () => {
    render(<CountTabs value="findings" onValueChange={() => {}} tabs={[{ value: "findings", label: "Находки", count: 1054 }, ...tabs.slice(1)]} label="Разделы прогона" />);
    await applyStylesheet();
    for (const tab of screen.getAllByRole("tab")) {
      const box = getComputedStyle(tab.querySelector("[data-slot=tab-count]") as HTMLElement);
      // three digits of the shared count box, and a third of it more
      expect(box.getPropertyValue("--spacing-count")).toBe("3ch");
      // jsdom takes 1ch as half the font size: 6.5 px at sm, so four digits are 26 px
      expect(box.minWidth).toBe("26px");
    }
  });

  test("calibrate craft-10 · the page's row folds the tabs its controls leave no room for into «Ещё N», between the list and the controls: no tab is out of view in a strip that scrolls sideways", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    // four tabs of 100 px with their gaps do not fit 380
    const spy = stripLayout(380, () => 100);
    try {
      render(<CountTabs sticky value="units" onValueChange={onValueChange} tabs={tabs} label="Разделы прогона" end={<button type="button">Модели агентов</button>} overflow={{ label: "Другие разделы прогона", noun: ["раздел прогона", "раздела прогона", "разделов прогона"] }} />);
      const list = screen.getByRole("tablist", { name: "Разделы прогона" });
      expect(within(list).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Находки723", "Юниты42"]);
      const more = screen.getByRole("button", { name: "Ещё 2 раздела прогона" });
      const row = list.closest("[data-slot=tabs-row]") as HTMLElement;
      expect([...row.children].map((el) => el.getAttribute("data-slot"))).toEqual(["tabs-list", "tabs-more", "tabs-end"]);
      // the row draws the ground and the rule: «Ещё N» none of its own
      expect(more.closest("[data-slot=tabs-more]")).not.toHaveClass("border-b");
      await user.click(more);
      const menu = await screen.findByRole("menu");
      expect(within(menu).getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Соглашения 0", "Журнал"]);
      await user.click(within(menu).getByRole("menuitem", { name: "Журнал" }));
      expect(onValueChange).toHaveBeenCalledWith("journal");
    } finally {
      spy.mockRestore();
    }
  });

  test("a click and ←/→ choose a tab; its panel shows, the others are gone", async () => {
    const user = userEvent.setup();
    function Strip() {
      const [value, setValue] = useState("findings");
      return (
        <CountTabs value={value} onValueChange={setValue} tabs={tabs} label="Разделы прогона">
          {tabs.map((t) => (
            <CountTabsContent key={t.value} value={t.value}>
              панель {t.label}
            </CountTabsContent>
          ))}
        </CountTabs>
      );
    }
    render(<Strip />);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("панель Находки");
    await user.click(screen.getByRole("tab", { name: /Юниты/ }));
    await act(settle);
    expect(screen.getByRole("tab", { name: /Юниты/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("панель Юниты");
    await user.keyboard("{ArrowRight}");
    await act(settle);
    expect(screen.getByRole("tab", { name: /Соглашения/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Соглашения/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
  });

  test("p3-review-critic-code#code-7: a folding strip lays itself out — with `overflow` and no caller classes, the list and «Ещё N» share the strip's line, the list taking what «Ещё N» leaves, the panels under it", async () => {
    const room = 400;
    // jsdom lays nothing out: the list takes the room «Ещё N»'s 64 px leave, each tab 150 px — four do not fit
    const spy = stripLayout(room, () => 150);
    try {
      render(
        <div data-testid="row" className="flex flex-wrap items-start">
          <CountTabs sticky value="findings" onValueChange={() => {}} tabs={tabs} label="Части отчёта" overflow={{ label: "Другие части отчёта", noun: NOUNS.reportPart }}>
            {tabs.map((t) => (
              <CountTabsContent key={t.value} value={t.value} className="basis-full">
                панель {t.label}
              </CountTabsContent>
            ))}
          </CountTabs>
        </div>,
      );
      const list = screen.getByRole("tablist", { name: "Части отчёта" });
      const more = screen.getByRole("button", { name: /^Ещё \d+ част/ }).closest("[data-slot=tabs-more]") as HTMLElement;
      await applyStylesheet();
      const lines = flexLines(screen.getByTestId("row"), room);
      expect(lines.get(list)).toEqual({ line: 0, width: room - 64 });
      expect(lines.get(more)?.line, "«Ещё N» beside the list").toBe(0);
      expect(lines.get(screen.getByRole("tabpanel"))?.line, "the panel under the strip").toBe(1);
      expect(usedBlockSize(list)).toBe(40);
    } finally {
      spy.mockRestore();
    }
  });
});
