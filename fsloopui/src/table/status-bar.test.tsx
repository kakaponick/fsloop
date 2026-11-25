// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import type { HeldNoun } from "@/ui";
import { StatusBar } from "./status-bar.tsx";

/** What ui-sdk's live regions read out (common.md j30 fact 2). */
const announced = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");

const FINDING: HeldNoun = { forms: NOUNS.finding, gender: "f" };

describe("p2-assess-craft-units#craft-2: a closed run's bar with nothing to say draws nothing", () => {
  const UNIT: HeldNoun = { forms: NOUNS.unit, gender: "m" };
  const bar = () => document.querySelector("[data-slot=status-bar]");
  // tga/a098a7d4's «Юниты»: 39 units, every one committed — no strip entry, the total in the tab, no age on a closed run
  const ONE_STATE = { entries: [], groups: [] };
  const AGE = { updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:05:00Z" };

  test("closed, one state, the whole list, nothing selected: no bar — the table's box takes its 32 px", () => {
    render(<StatusBar counted closed shown={39} total={39} noun={NOUNS.unit} strip={ONE_STATE} selected={{ count: 0, noun: UNIT }} {...AGE} />);
    expect(bar()).toBeNull();
  });

  test("p3-review-critic-code#code-2 (Strict 1): a search or a filter that narrows that list inserts no bar — whether the bar stands never hangs on what the operator types", () => {
    const { rerender } = render(<StatusBar counted closed shown={39} total={39} noun={NOUNS.unit} strip={ONE_STATE} selected={{ count: 0, noun: UNIT }} {...AGE} />);
    expect(bar()).toBeNull();
    rerender(<StatusBar counted closed shown={3} total={39} noun={NOUNS.unit} strip={ONE_STATE} selected={{ count: 0, noun: UNIT }} {...AGE} />);
    expect(bar()).toBeNull();
  });

  test("a slot with a fact keeps the bar: a selection, a filter that narrows an open run's list, a strip entry, a pager, an open run's age; a closed run's bar while it loads keeps its box", () => {
    const base = { counted: true, closed: true, noun: NOUNS.unit, strip: ONE_STATE, selected: { count: 0, noun: UNIT }, ...AGE } as const;
    const { rerender } = render(<StatusBar {...base} shown={39} total={39} selected={{ count: 2, noun: UNIT }} />);
    expect(bar()).toHaveTextContent("Выбрано 2 юнита");
    rerender(<StatusBar {...base} closed={false} shown={3} total={39} />);
    expect(bar()).toHaveTextContent("3 из 39 юнитов");
    rerender(<StatusBar {...base} shown={39} total={39} strip={{ entries: [{ key: "committed", tone: "success", label: "закоммичен", count: 38 }, { key: "blocked", tone: "warning", label: "заблокирован", count: 1 }] }} />);
    expect(bar()).toHaveTextContent("закоммичен");
    rerender(<StatusBar {...base} shown={39} total={39} pager={{ page: 1, pageCount: 2, onPage: () => {}, pageSize: 50, onPageSize: () => {} }} />);
    expect(bar()).not.toBeNull();
    rerender(<StatusBar {...base} closed={false} shown={39} total={39} />);
    expect(bar()).toHaveTextContent("обновлено 5 мин назад");
    rerender(<StatusBar {...base} />);
    expect(bar()).not.toBeNull();
  });
});

describe("the status bar's selection", () => {
  test("p2-fix-critic-ui-sdk#code-12: a changed selection is announced; its slot shows the count as plain text, no live region", async () => {
    const view = render(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={{ count: 0, noun: FINDING }} />);
    view.rerender(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={{ count: 3, noun: FINDING }} />);
    await waitFor(() => expect(announced()).toContain("Выбрано 3 находки"));
    const slot = document.querySelector("[data-slot=selected]") as HTMLElement;
    expect(slot).not.toHaveAttribute("aria-live");
    expect(slot.textContent).toContain("Выбрано 3 находки");
  });
});
