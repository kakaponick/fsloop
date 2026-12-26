// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { act, render, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import type { HeldNoun } from "@/ui";
import { observeResizes } from "../ui/resize-testing.ts";
import { StatusBar, type BarOrder } from "./status-bar.tsx";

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

  test("p4-review-critic-craft-3#craft-16 (Strict 1): the first ticked box inserts no bar, so the row under the pointer stays; the selection is still announced", async () => {
    const at = { counted: true, closed: true, shown: 39, total: 39, noun: NOUNS.unit, strip: ONE_STATE, ...AGE } as const;
    const { rerender } = render(<StatusBar {...at} selected={{ count: 0, noun: UNIT }} />);
    rerender(<StatusBar {...at} selected={{ count: 1, noun: UNIT }} />);
    expect(bar()).toBeNull();
    await waitFor(() => expect(announced()).toContain("Выбран 1 юнит"));
  });

  test("a slot with a fact keeps the bar: a filter that narrows an open run's list, a strip entry, a pager, an open run's age, an action on the selection; a closed run's bar while it loads keeps its box", () => {
    const base = { counted: true, closed: true, noun: NOUNS.unit, strip: ONE_STATE, selected: { count: 0, noun: UNIT }, ...AGE } as const;
    // the action's place stands before anything is ticked, as every slot's does
    const { rerender } = render(<StatusBar {...base} shown={39} total={39} selected={{ count: 0, noun: UNIT, action: { label: (n) => `Оценить ${n}`, run: () => {} } }} />);
    expect(bar()).not.toBeNull();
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

  test("p4-review-critic-craft-3#craft-6: a list with an action on its selection reads it as that control, in the place reserved at its widest form", async () => {
    const run = vi.fn();
    const label = (n: number) => `Оценить ${n} находок`;
    const selected = (count: number) => ({ count, noun: FINDING, action: { label, run } });
    const view = render(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={selected(0)} />);
    const slot = () => document.querySelector("[data-slot=selected]") as HTMLElement;
    expect([...slot().querySelectorAll<HTMLElement>("[data-slot=selected-sizer]")].map((s) => s.dataset.text)).toEqual(["Оценить 111 находок", "Оценить 222 находок", "Оценить 555 находок"]);
    expect(within(slot()).queryByRole("button")).toBeNull();
    view.rerender(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={selected(12)} />);
    expect(slot()).toHaveTextContent(/^Оценить 12 находок$/);
    await userEvent.setup().click(within(slot()).getByRole("button", { name: "Оценить 12 находок" }));
    expect(run).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(announced()).toContain("Выбрано 12 находок"));
  });
});

describe("p4-review-critic-craft-3#craft-17: a search takes no room from the counts strip", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const UNIT: HeldNoun = { forms: NOUNS.unit, gender: "m" };
  // the units bar as p2-verdict-units.png measures it: «1 из 42 юнитов», the selection's reserve, «обновлено меньше минуты
  // назад», an entry's dot, gaps and three-digit count beside its word — in the 853 px box of the 900 px window
  const WIDTH: Record<string, number> = { "status-bar": 853, shown: 86, selected: 115, age: 187 };
  const WORD: Record<string, number> = { заблокирован: 79, "в работе": 51, "не начаты": 58, закоммичены: 75, "ещё 888 юнитов": 85 };
  const GROUPS = Object.keys(WORD).slice(0, 4).map((label, i) => ({ key: label, tone: "neutral" as const, label, count: i + 1 }));
  // six states that never fit whole there, as the largest run's do not
  const STATES = ["заблокирован", "проверяется", "пишется", "готовы к работе", "черновики", "закоммичены"].map((label) => ({ key: label, tone: "neutral" as const, label, count: 1 }));

  test("at 900 the strip reads the same four groups before and during it: «1 из 42 юнитов» stands in the selection's place, and yields to a selection", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const { slot, stripSizer, label } = this.dataset;
      const width = stripSizer ? (WORD[label ?? ""] ?? 90) + (stripSizer === "more" ? 0 : 40) : (WIDTH[slot ?? ""] ?? 0);
      return { width, height: 32 } as DOMRect;
    });
    const { report } = observeResizes();
    const order: BarOrder = { start: ["paging"], end: ["shown", "selected", "age"] };
    const at = { counted: true, total: 42, noun: NOUNS.unit, strip: { entries: STATES, groups: GROUPS }, updatedAt: "2026-11-16T04:00:00Z", now: "2026-11-16T04:00:20Z", order };
    const strip = () => [...document.querySelectorAll("[data-slot=counts-strip] > [data-slot=state-count]")].map((e) => e.querySelector("[data-slot=strip-label]")?.textContent);
    const slots = () => [...(document.querySelector("[data-slot=status-bar]") as HTMLElement).children].map((c) => (c as HTMLElement).dataset.slot);
    const place = () => document.querySelector("[data-slot=selected]") as HTMLElement;
    const view = render(<StatusBar {...at} shown={42} selected={{ count: 0, noun: UNIT }} />);
    report();
    const rest = [strip(), slots()];
    expect(rest[0]).toEqual(["заблокирован", "в работе", "не начаты", "закоммичены"]);
    expect(place()).toHaveTextContent(/^$/);

    view.rerender(<StatusBar {...at} shown={1} selected={{ count: 0, noun: UNIT }} />);
    report();
    expect([strip(), slots()]).toEqual(rest);
    expect(place()).toHaveTextContent(/^1 из 42 юнитов$/);

    view.rerender(<StatusBar {...at} shown={1} selected={{ count: 1, noun: UNIT }} />);
    report();
    expect([strip(), slots()]).toEqual(rest);
    expect(place()).toHaveTextContent(/^Выбран 1 юнит$/);
  });
});

describe("p4-review-critic-craft-3#craft-12: what a search or a filter keeps is heard", () => {
  test("once typing stops, the last count alone; a list shown whole says nothing", () => {
    vi.useFakeTimers();
    try {
      const at = { closed: true, counted: true, total: 1054, noun: NOUNS.finding };
      // everything the live regions read out over `ms`: the announcer empties them again
      const heard = (ms: number) => {
        let all = "";
        for (let t = 0; t < ms; t += 50) {
          act(() => void vi.advanceTimersByTime(50));
          all += `${announced()}|`;
        }
        return all;
      };
      const view = render(<StatusBar {...at} shown={1054} />);
      for (const shown of [640, 97, 12]) {
        view.rerender(<StatusBar {...at} shown={shown} />);
        expect(heard(200)).not.toContain("из 1054");
      }
      const said = heard(2000);
      expect(said).toContain("Показано 12 из 1054 находок");
      expect(said).not.toContain("97 из");
      view.rerender(<StatusBar {...at} shown={1054} />);
      expect(heard(2000)).not.toMatch(/(?:^|\|)\s*1054/);
    } finally {
      vi.useRealTimers();
    }
  });
});
