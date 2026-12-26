// @vitest-environment jsdom
// f22: an object on a list that is not a table — a journal's decision, a run's convention — has one address form on
// every view (the design check: an object's address is a query key): the reveal that brings it into view moves the
// list's own scroller and nothing above it, its menu copies the whole address,
// and an address the list does not hold reads one «не найдено» line that names what the run holds and closes.
import "./test-setup.ts";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { applyStylesheet, usedBlockSize } from "../app/layout-testing.ts";
import { MissingLine, missingText, NotFound, notFoundText, numberRange } from "./absent.tsx";
import { AddressMenu, addressWhat, itemName } from "./address.tsx";
import { revealIn, SCROLLER, useReveal } from "./reveal.ts";
import { renderUi } from "./test-utils.tsx";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Every element's box from its `data-top`: jsdom lays nothing out, so the test says where each one stands. */
function placeBoxes() {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const top = Number(this.dataset.top ?? 0) - (this.dataset.in ? (document.querySelector(`[data-testid="${this.dataset.in}"]`) as HTMLElement).scrollTop : 0);
    const height = Number(this.dataset.height ?? 40);
    return { top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  });
}

afterEach(() => vi.restoreAllMocks());

describe("p2-verdict-critic-craft-verdict-3#craft-1: the shared reveal moves the list's own scroller and nothing above it", () => {
  test("revealIn: the object 8 px under its scroller's top, focused; scrollIntoView is never called, the page around it stays", () => {
    placeBoxes();
    const into = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    render(
      <section data-testid="page" className="overflow-y-auto">
        <div data-testid="toolbar">поиск</div>
        <div data-testid="scroller" data-top="100" className={SCROLLER}>
          <article data-top="160">#39</article>
          <article data-testid="target" data-top="700" tabIndex={-1}>
            #40
          </article>
        </div>
      </section>,
    );
    const page = screen.getByTestId("page");
    const scroller = screen.getByTestId("scroller");
    scroller.scrollTop = 40;
    revealIn(scroller, screen.getByTestId("target"));
    // 40 already scrolled + (700 − 100) between the two tops − the 8 px gap
    expect(scroller.scrollTop).toBe(632);
    expect(page.scrollTop).toBe(0);
    expect(into).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByTestId("target"));
  });

  test("revealIn `nearest`: an object already in view stays; one below comes up just far enough, one above down — focus left alone; `gap` keeps a sticky strip's room", () => {
    placeBoxes();
    const into = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    render(
      <div data-testid="rail" data-top="100" data-height="400" className={SCROLLER}>
        <a href="#a" data-testid="shown" data-in="rail" data-top="200" data-height="32">
          a
        </a>
        <a href="#b" data-testid="below" data-in="rail" data-top="900" data-height="32">
          b
        </a>
        <h3 data-testid="heading" data-in="rail" data-top="1300">
          3. Parser gaps
        </h3>
      </div>,
    );
    const rail = screen.getByTestId("rail");
    revealIn(rail, screen.getByTestId("shown"), { nearest: true, focus: false });
    expect(rail.scrollTop).toBe(0);
    // its bottom (932) 8 px above the box's bottom (500)
    revealIn(rail, screen.getByTestId("below"), { nearest: true, focus: false });
    expect(rail.scrollTop).toBe(440);
    expect(document.activeElement).toBe(document.body);
    // back above the box's top: down to it, 8 px under
    revealIn(rail, screen.getByTestId("shown"), { nearest: true, focus: false });
    expect(rail.scrollTop).toBe(92);
    // a heading under a 40 px sticky strip: 48 px under the box's top
    revealIn(rail, screen.getByTestId("heading"), { gap: 48, focus: false });
    expect(rail.scrollTop).toBe(1152);
    expect(into).not.toHaveBeenCalled();
  });

  test("p3-review-critic-code#code-4: revealIn `head` — the one rule of a reveal under a sticky heading: under or above the heading, to its foot 8 px clear; past the view's end, by as little as shows it; in view, not at all", () => {
    placeBoxes();
    render(
      <div data-testid="rail" data-top="100" data-height="400" className={SCROLLER}>
        <a href="#u" data-testid="under" data-in="rail" data-top="310" data-height="40">
          under
        </a>
        <a href="#b" data-testid="below" data-in="rail" data-top="900" data-height="32">
          below
        </a>
        <a href="#v" data-testid="shown" data-in="rail" data-top="700" data-height="32">
          shown
        </a>
      </div>,
    );
    const rail = screen.getByTestId("rail");
    rail.scrollTop = 200;
    // its top at 110, under the 28 px heading over 100–128: to the heading's foot, 8 px clear — 136
    revealIn(rail, screen.getByTestId("under"), { head: 28, focus: false });
    expect(rail.scrollTop).toBe(174);
    expect(screen.getByTestId("under").getBoundingClientRect().top).toBe(136);
    // its bottom at 758, past the box's end at 500: up by as little as shows it, 8 px clear
    revealIn(rail, screen.getByTestId("below"), { head: 28, focus: false });
    expect(rail.scrollTop).toBe(440);
    // in view, below the heading: nothing moves
    revealIn(rail, screen.getByTestId("shown"), { head: 28, focus: false });
    expect(rail.scrollTop).toBe(440);
    expect(document.activeElement).toBe(document.body);
  });

  test("SCROLLER: a list's scroller is the containing block of everything in it — an sr-only text deep in the list never overflows the page's body", () => {
    // the cause of the 48 px displacement: f16 put «—» (Dash, its «нет значения» sr-only, `position: absolute`) into
    // the journal's entries; the list's scroller was not positioned, so the text's containing block was the view's
    // absolute box — the scroller neither clipped nor scrolled it, it hung below the view at its place in the list,
    // and `view-body` gained an overflow that `scrollIntoView` then scrolled by the toolbar's height
    expect(SCROLLER.split(" ")).toEqual(expect.arrayContaining(["relative", "min-h-0", "overflow-y-auto", "[scrollbar-gutter:stable]"]));
  });

  test("useReveal: an address reveals its object once; an address set by a click on the object itself leaves it where it is (Strict 1)", async () => {
    placeBoxes();
    const user = userEvent.setup();
    function List() {
      const [target, setTarget] = useState<string | null>(null);
      const { scroller, hold } = useReveal(target, (box, id) => box.querySelector<HTMLElement>(`[data-id="${id}"]`));
      return (
        <>
          <button type="button" onClick={() => setTarget("2")}>
            открыть 2
          </button>
          <div ref={scroller} data-testid="scroller" data-top="100" className={SCROLLER}>
            <article data-id="1" data-top="300" tabIndex={-1}>
              <button
                type="button"
                onClick={() => {
                  hold("1");
                  setTarget("1");
                }}
              >
                1
              </button>
            </article>
            <article data-id="2" data-top="900" tabIndex={-1}>
              2
            </article>
          </div>
        </>
      );
    }
    render(<List />);
    const scroller = screen.getByTestId("scroller");
    await user.click(screen.getByRole("button", { name: "открыть 2" }));
    expect(scroller.scrollTop).toBe(792);
    expect(document.activeElement).toBe(document.querySelector('[data-id="2"]'));
    scroller.scrollTop = 100;
    await user.click(screen.getByRole("button", { name: "1" }));
    expect(scroller.scrollTop).toBe(100);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "1" }));
  });

  test("design-3: useReveal under a sticky heading keeps its room — the object `gap` under the scroller's top, past the heading", async () => {
    placeBoxes();
    const user = userEvent.setup();
    function List() {
      const [target, setTarget] = useState<string | null>(null);
      // a 32 px sticky heading over the list: the object stands 32 + 8 px under the scroller's top
      const { scroller } = useReveal(target, (box, id) => box.querySelector<HTMLElement>(`[data-id="${id}"]`), { gap: 40 });
      return (
        <>
          <button type="button" onClick={() => setTarget("2")}>
            открыть 2
          </button>
          <div ref={scroller} data-testid="scroller" data-top="100" className={SCROLLER}>
            <article data-id="2" data-top="900" tabIndex={-1}>
              2
            </article>
          </div>
        </>
      );
    }
    render(<List />);
    await user.click(screen.getByRole("button", { name: "открыть 2" }));
    // (900 − 100) − 40
    expect(screen.getByTestId("scroller").scrollTop).toBe(760);
    expect(document.activeElement).toBe(document.querySelector('[data-id="2"]'));
  });

  test("p2-verdict-critic-code-verdict-2#verdict-1: an entry held by a click on its own number while it is already the address is revealed and focused when addressed again later", async () => {
    placeBoxes();
    const user = userEvent.setup();
    function List() {
      const [target, setTarget] = useState<string | null>(null);
      const { scroller, hold } = useReveal(target, (box, id) => box.querySelector<HTMLElement>(`[data-id="${id}"]`));
      return (
        <>
          <button type="button" onClick={() => setTarget("1")}>
            открыть 1
          </button>
          <button type="button" onClick={() => setTarget("2")}>
            открыть 2
          </button>
          <div ref={scroller} data-testid="scroller" data-top="100" className={SCROLLER}>
            <article data-id="1" data-in="scroller" data-top="300" tabIndex={-1}>
              <button
                type="button"
                onClick={() => {
                  hold("1");
                  setTarget("1");
                }}
              >
                1
              </button>
            </article>
            <article data-id="2" data-in="scroller" data-top="900" tabIndex={-1}>
              2
            </article>
          </div>
        </>
      );
    }
    render(<List />);
    const scroller = screen.getByTestId("scroller");
    const first = document.querySelector<HTMLElement>('[data-id="1"]');
    // the rail's link to 1: 300 − 100 − 8
    await user.click(screen.getByRole("button", { name: "открыть 1" }));
    expect(scroller.scrollTop).toBe(192);
    // 1 is already the address: a click on its own number leaves the URL as it is
    await user.click(screen.getByRole("button", { name: "1" }));
    await user.click(screen.getByRole("button", { name: "открыть 2" }));
    expect(scroller.scrollTop).toBe(792);
    // «Перейти к #» 1, later: 1 comes back 8 px under the scroller's top, focused
    await user.click(screen.getByRole("button", { name: "открыть 1" }));
    expect(scroller.scrollTop).toBe(192);
    expect(document.activeElement).toBe(first);
  });
});

describe("p2-verdict-critic-craft-verdict-3#craft-4: an object's own address, one form on both views", () => {
  test("a right click on the item copies the whole address", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const href = "/r/admin/a5b5ec85?view=journal&entry=40";
    renderUi(
      <AddressMenu kind="entry" href={href} header={{ text: "#40 · Question 40: which way?" }}>
        <article data-testid="item" tabIndex={-1}>
          #40 · проход 1 · карта
        </article>
      </AddressMenu>,
    );
    fireEvent.contextMenu(screen.getByTestId("item"));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("#40 · Question 40: which way?")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать адрес решения" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${href}`);
    expect(await screen.findByText("Скопировано: адрес решения")).toBeInTheDocument();
  });

  test("a decision's address is copied as «адрес решения», a convention's as «адрес соглашения»", () => {
    expect(addressWhat("entry")).toBe("адрес решения");
    expect(addressWhat("convention")).toBe("адрес соглашения");
  });

  test("p3-review-critic-craft-3#craft-5: an item a list numbers has one name on both lists — its number, then its lead", () => {
    const entry = itemName("entry", "143", "Which report does the map read first?");
    expect(entry).toBe("Решение #143: Which report does the map read first?");
    expect(entry.split(/\s+/)).toHaveLength(9);
    const convention = itemName("convention", "26", "A fold behind «Подробнее»");
    expect(convention).toBe("Соглашение 26: A fold behind «Подробнее»");
    expect(convention.split(/\s+/)).toHaveLength(6);
  });
});

describe("p2-verdict-critic-craft-verdict-2#craft-6: an entry's id is written one way — «#12»", () => {
  test("«не найдено» writes an entry's number with «#», as its head, its range and the glossary do; a convention's stays bare", () => {
    expect(notFoundText("entry", "12")).toBe("решение #12 не найдено");
    expect(notFoundText("convention", "99", { start: true })).toBe("Соглашение 99 не найдено");
    expect(numberRange("entry", "1", "143")).toBe("#1–#143");
    expect(numberRange("entry", "5", "5")).toBe("#5");
    expect(numberRange("convention", "1", "26")).toBe("1–26");
    const { container } = render(<NotFound kind="entry" id="999" start />);
    expect(container).toHaveTextContent(/^Решение #999 не найдено$/);
    expect(container.querySelector(".font-mono")).toHaveTextContent(/^#999$/);
  });
});

describe("p2-verdict-critic-craft-verdict-3#craft-5: one «не найдено» line for both views — what is missing, what the run holds, and a way out", () => {
  test("the line's words: the range the run holds, agreed; no range when the list is empty", () => {
    expect(missingText({ kind: "entry", range: ["1", "143"] }, "999")).toBe("Решение #999 не найдено: в этом прогоне решения #1–#143.");
    expect(words(missingText({ kind: "entry", range: ["1", "143"] }, "999"))).toBe(9);
    // p3-assess-craft-conventions#craft-3: no row prints a convention's number, so the run's are counted, never ranged
    expect(missingText({ kind: "convention", count: 26 }, "99")).toBe("Соглашение 99 не найдено: в этом прогоне 26 соглашений.");
    expect(words(missingText({ kind: "convention", count: 26 }, "99"))).toBe(9);
    expect(missingText({ kind: "convention", count: 1 }, "9")).toBe("Соглашение 9 не найдено: в этом прогоне 1 соглашение.");
    expect(missingText({ kind: "entry", range: ["1", "1"] }, "7")).toBe("Решение #7 не найдено: в этом прогоне решение #1.");
    expect(missingText({ kind: "convention", count: 0 }, "9")).toBe("Соглашение 9 не найдено.");
  });

  test("p3-assess-craft-journal#craft-5, design-7: `margin` opens the line with the list's own margin cell, its text on the rows' content edge, 28 px as before; without it the line is as it was", async () => {
    render(
      <div>
        <MissingLine margin kind="entry" id="999" range={["1", "143"]} onClose={() => {}} slot="on-margin" />
        <MissingLine kind="finding" id="x#none-1" count={723} onClose={() => {}} slot="plain" />
      </div>,
    );
    const line = document.querySelector("[data-slot=on-margin]") as HTMLElement;
    expect(line.firstElementChild).toHaveAttribute("data-slot", "list-margin");
    expect(line.firstElementChild).toHaveClass("w-margin", "border-r", "border-rule");
    expect(line).toHaveTextContent(/^Решение #999 не найдено: в этом прогоне решения #1–#143\.\s*Закрыть$/);
    expect(document.querySelector("[data-slot=plain] [data-slot=list-margin]")).toBeNull();
    await applyStylesheet();
    expect(usedBlockSize(line)).toBe(28);
    expect(getComputedStyle(line.lastElementChild as HTMLElement).paddingLeft).toBe("8px");
  });

  test("MissingLine: a polite status with the id in mono, then «Закрыть», which is the caller's way out", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderUi(<MissingLine kind="convention" id="99" count={26} onClose={onClose} slot="convention-missing" />);
    const line = document.querySelector("[data-slot=convention-missing]") as HTMLElement;
    expect(line).toHaveAttribute("role", "status");
    expect(line).toHaveTextContent(/^Соглашение 99 не найдено: в этом прогоне 26 соглашений\.\s*Закрыть$/);
    expect(line.querySelector("[data-slot=not-found] .font-mono")).toHaveTextContent(/^99$/);
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
