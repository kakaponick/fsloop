// @vitest-environment jsdom
import "./test-setup.ts";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { applyStylesheet, ringRoom } from "../app/layout-testing.ts";
import { Clamp } from "./clamp.tsx";
import { longText } from "./test-utils.tsx";

// jsdom lays nothing out: the box's heights are set per case, and the observer reports on observe as a browser does.
let heights = { scroll: 40, client: 40 };
const original = window.ResizeObserver;
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => heights.scroll });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => heights.client });
  window.ResizeObserver = class {
    private cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.cb = cb;
    }
    observe() {
      this.cb([], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterAll(() => {
  window.ResizeObserver = original;
});
beforeEach(() => {
  heights = { scroll: 40, client: 40 };
});

const goal = longText(8617, 50, "цель");

describe("clamp", () => {
  test("text the clamp does not cut is plain text: no trigger", () => {
    render(<Clamp what="цель прогона">Короткая цель</Clamp>);
    expect(screen.queryByRole("button")).toBeNull();
    // cut at two lines' height, the ring's room round them aside; nothing laid over the text
    expect(screen.getByText("Короткая цель")).toHaveClass("max-h-[calc(var(--clamp-lines)*1lh+--spacing(1))]", "overflow-hidden");
    expect(document.querySelector("[data-slot=clamp]")).toHaveClass("[--clamp-lines:2]");
    expect(document.querySelector("[data-slot=clamp-end]")).toBeNull();
  });

  test("a clamp that hides text ends on a word boundary: «… развернуть» takes its width at the end of the last line", () => {
    heights = { scroll: 900, client: 38 };
    render(<Clamp what="цель прогона">{goal}</Clamp>);
    const trigger = screen.getByRole("button", { name: "Развернуть цель прогона" });
    expect(trigger).toHaveTextContent("развернуть");
    const end = trigger.closest("[data-slot=clamp-end]") as HTMLElement;
    const box = end.parentElement as HTMLElement;
    // a float beside the text, never laid over it: the last line's words wrap around it, whole
    expect(end).toHaveTextContent("… развернуть");
    expect(end).toHaveClass("float-right", "clear-both");
    expect(end).not.toHaveClass("absolute");
    // the spacer pushes it down to the last visible line: one line shorter than the box, which is its lines tall
    const spacer = box.firstElementChild as HTMLElement;
    expect(spacer).toHaveAttribute("data-slot", "clamp-spacer");
    expect(spacer).toHaveClass("float-right", "h-[calc((var(--clamp-lines)-1)*1lh)]");
    expect(spacer.nextElementSibling).toBe(end);
    expect(box).toHaveClass("max-h-[calc(var(--clamp-lines)*1lh+--spacing(1))]", "overflow-hidden");
    expect(box).toHaveTextContent(goal.slice(0, 120));
  });

  test("craft-6, craft-9 · the box that cuts the lines leaves the ring of «развернуть» whole — 2 px past them on every side, its height its lines and that room — and is as wide as its lines, never wider than the clamp, so the trigger ends where they do", async () => {
    heights = { scroll: 900, client: 52 };
    render(
      <Clamp what="цель прогона" className="text-base">
        {"Run 10: bring the «roles» and «users» pages to the law.\nKeep every fact.\nNo new direction."}
      </Clamp>,
    );
    const trigger = screen.getByRole("button", { name: "Развернуть цель прогона" });
    expect(trigger).toHaveClass("focus-visible:ring-2");
    const box = trigger.closest("[data-slot=clamp-end]")?.parentElement as HTMLElement;
    await applyStylesheet();
    expect(ringRoom(box)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
    const s = getComputedStyle(box);
    // two lines of 24 px at base
    expect(s.maxHeight).toBe("52px");
    expect(s.width).toBe("fit-content");
    expect(s.overflowWrap, "a long path breaks instead of widening the box").toBe("anywhere");
  });

  test("craft-13 · a redraw with the same text measures nothing: one observer for the clamp's life, no width read; a text that changed in place is measured again, once drawn", () => {
    const kept = window.ResizeObserver;
    const client = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth");
    let observers = 0;
    let reads = 0;
    window.ResizeObserver = class extends kept {
      constructor(cb: ResizeObserverCallback) {
        super(cb);
        observers++;
      }
    };
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => (reads++, 0) });
    try {
      // a new function and new nodes on every render, as the run page's 15 s clock draws them
      const line = (cause: string) => (
        <Clamp lines={1} what="«Ждёт вас»" trigger="показать">
          {() => <span>{cause}</span>}
        </Clamp>
      );
      const view = render(line("нет решения по находке"));
      expect([observers, reads > 0]).toEqual([1, true]);
      reads = 0;
      for (let tick = 0; tick < 3; tick++) view.rerender(line("нет решения по находке"));
      expect([observers, reads]).toEqual([1, 0]);
      expect(screen.queryByRole("button")).toBeNull();
      heights = { scroll: 60, client: 24 };
      view.rerender(line("нет решения по находке, записанной вчера"));
      expect(observers).toBe(1);
      expect(screen.getByRole("button", { name: "показать" })).toBeInTheDocument();
    } finally {
      window.ResizeObserver = kept;
      if (client) Object.defineProperty(HTMLElement.prototype, "scrollWidth", client);
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
    }
  });

  test("shell#craft-7 · «… развернуть» sits on the cut line: it takes the clamped text's own size and line height, so its line box is the text's", () => {
    heights = { scroll: 900, client: 38 };
    render(
      <Clamp what="цель прогона" className="text-base">
        {goal}
      </Clamp>,
    );
    const trigger = screen.getByRole("button", { name: "Развернуть цель прогона" });
    expect(trigger).toHaveClass("text-[length:inherit]", "leading-[inherit]");
    expect(trigger).not.toHaveClass("text-xs");
    expect(trigger.closest("[data-slot=clamp-end]")).toHaveClass("h-[1lh]");
  });

  test("a clamp of four lines is cut at four; a caller may set its lines by its container (the run header's goal: one line, two from 60 rem)", () => {
    heights = { scroll: 900, client: 76 };
    render(
      <Clamp what="наблюдение" lines={4}>
        {goal}
      </Clamp>,
    );
    expect(document.querySelector("[data-slot=clamp]")).toHaveClass("[--clamp-lines:4]");
    render(
      <Clamp what="цель" className="[--clamp-lines:1] @min-[60rem]/header:[--clamp-lines:2]">
        {goal}
      </Clamp>,
    );
    const clamps = document.querySelectorAll("[data-slot=clamp]");
    expect(clamps[1]).toHaveClass("[--clamp-lines:1]", "@min-[60rem]/header:[--clamp-lines:2]");
    expect(clamps[1]).not.toHaveClass("[--clamp-lines:2]");
  });

  test("expanded, the text scrolls inside a capped region; collapsing returns focus to the trigger", async () => {
    heights = { scroll: 900, client: 38 };
    const user = userEvent.setup();
    render(<Clamp what="цель прогона">{goal}</Clamp>);
    await user.click(screen.getByRole("button", { name: "Развернуть цель прогона" }));
    const region = screen.getByRole("region", { name: "цель прогона" });
    expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
    expect(region).toHaveTextContent(goal.slice(0, 120));
    const collapse = screen.getByRole("button", { name: "Свернуть цель прогона" });
    expect(collapse).toHaveFocus();
    await user.keyboard("{Enter}");
    await act(async () => {});
    expect(screen.getByRole("button", { name: "Развернуть цель прогона" })).toHaveFocus();
  });

  test("p2-fix-critic-ui-sdk#code-9: the clamp is ui-sdk's collapsible — open, «свернуть» controls the open region, the root says open; Enter on either trigger keeps focus on the trigger that stands", async () => {
    heights = { scroll: 900, client: 38 };
    const user = userEvent.setup({ delay: null });
    render(<Clamp what="цель прогона">{goal}</Clamp>);
    const root = document.querySelector("[data-slot=clamp]") as HTMLElement;
    expect(root).toHaveAttribute("data-closed");
    const expand = screen.getByRole("button", { name: "Развернуть цель прогона" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    expand.focus();
    await user.keyboard("{Enter}");
    const collapse = screen.getByRole("button", { name: "Свернуть цель прогона" });
    expect(document.querySelector("[data-slot=clamp]")).toHaveAttribute("data-open");
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(collapse.getAttribute("aria-controls") ?? "");
    expect(panel).not.toBeNull();
    expect(panel).toContainElement(screen.getByRole("region", { name: "цель прогона" }));
    expect(collapse).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Развернуть цель прогона" })).toHaveFocus();
    expect(screen.queryByRole("region", { name: "цель прогона" })).toBeNull();
  });

  test("code-20 · the one-line form with the caller's trigger: «ещё 1 · показать», named by its own words, shown when the caller knows the line holds more; open, the children's open form scrolls in the capped region; «свернуть» names what it folds", async () => {
    const user = userEvent.setup();
    const causes = ["первая причина", "вторая причина"];
    render(
      <Clamp lines={1} what="«Ждёт вас»" trigger="ещё 1 · показать" hides>
        {(open) => (
          <ul>
            {causes.map((c) => (
              <li key={c}>{open ? `${c} целиком` : c}</li>
            ))}
          </ul>
        )}
      </Clamp>,
    );
    expect(document.querySelector("[data-slot=clamp]")).toHaveClass("[--clamp-lines:1]");
    const trigger = screen.getByRole("button", { name: "ещё 1 · показать" });
    // craft-5 · the caller's trigger stands apart from the line it ends, by the « · » its parts take — never in its name
    expect(trigger.closest("[data-slot=clamp-end]")).toHaveTextContent(/^· ещё 1 · показать$/);
    expect(trigger.previousElementSibling).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("первая причина")).toBeInTheDocument();
    await user.click(trigger);
    const region = screen.getByRole("region", { name: "«Ждёт вас»" });
    expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
    expect(region).toHaveTextContent("первая причина целиком");
    expect(screen.getByRole("button", { name: "Свернуть «Ждёт вас»" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await act(async () => {});
    expect(screen.getByRole("button", { name: "ещё 1 · показать" })).toHaveFocus();
  });

  test("u31 · the one-line form reads left to right for the keyboard: a control in the line takes Tab before the trigger that ends it, and its focus ring is drawn whole — the box that cuts the line stands the ring's 2 px past it on every side", async () => {
    const user = userEvent.setup();
    render(
      <Clamp lines={1} what="«Ждёт вас»" trigger="ещё 1 · показать" hides>
        <p>
          первая причина · решите <button type="button">в сессии прогона</button>
        </p>
      </Clamp>,
    );
    const ask = screen.getByRole("button", { name: "в сессии прогона" });
    await user.tab();
    expect(ask).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "ещё 1 · показать" })).toHaveFocus();
    // the trigger stands outside the box that cuts the line, at its end
    const cut = ask.closest(".overflow-hidden") as HTMLElement;
    expect(cut).not.toContainElement(screen.getByRole("button", { name: "ещё 1 · показать" }));
    await applyStylesheet();
    expect(ringRoom(cut)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
    // craft-8 · the box takes its line's width and gives way when the room is short, so « · ещё 1 · показать» follows the
    // line at once, never at the column's edge
    const s = getComputedStyle(cut);
    expect([s.flexGrow, s.flexShrink, s.minWidth]).toEqual(["0", "1", "0px"]);
  });

  test("craft-1 · a one-line clamp notices a cut inside its line — a part cut at its end, the caller knowing of no more: its trigger stands, and the keyboard opens the part whole", async () => {
    // jsdom lays nothing out: the part marked wide is cut at its box, as `truncate` cuts a long cause
    const widths = { scroll: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth"), client: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth") };
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: function (this: HTMLElement) { return this.hasAttribute("data-wide") ? 900 : 100; } });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 100 });
    try {
      const user = userEvent.setup();
      const cause = "p2-assess-critic-code#code-2 has no decision row";
      render(
        <Clamp lines={1} what="«Ждёт вас»" trigger="показать">
          {(open) => (open ? <p>{cause}</p> : <span data-wide className="truncate">{cause}</span>)}
        </Clamp>,
      );
      const trigger = screen.getByRole("button", { name: "показать" });
      await user.tab();
      expect(trigger).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(screen.getByRole("region", { name: "«Ждёт вас»" })).toHaveTextContent(new RegExp(`^${cause}$`));
    } finally {
      for (const [name, d] of [["scrollWidth", widths.scroll], ["clientWidth", widths.client]] as const) if (d) Object.defineProperty(HTMLElement.prototype, name, d);
    }
  });

  test("a card's clamp never offers the trigger: the full text is on the page it opens", () => {
    heights = { scroll: 900, client: 38 };
    render(
      <Clamp what="цель прогона" expandable={false}>
        {goal}
      </Clamp>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    // a card's clamp cuts with the library's ellipsis: there is no trigger to make room for
    expect(screen.getByText(goal.slice(0, 40), { exact: false })).toHaveClass("line-clamp-2");
  });
});
