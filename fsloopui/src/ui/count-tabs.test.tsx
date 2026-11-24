// @vitest-environment jsdom
// The tabs with counts on ui-sdk's tabs, in the world «Поля»: 40 px, every tab one weight, the chosen tab in ink-1
// with a 2 px pencil underline sitting on the strip's --rule line; a tab that holds something in ink-2, a zero tab
// in ink-3 whole; each count tabular in ink-3 (common.md → Design conventions «The operator's own, in pencil»).
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";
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
      expect(tab.querySelector("[data-slot=tab-count]")).toHaveClass("min-w-count", "tabular-nums", "text-muted-foreground");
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
});
