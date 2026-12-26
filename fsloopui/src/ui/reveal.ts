// The reveal of an object a list holds (the design check: an object's address is a query key — the view scrolls to it,
// marks it and moves focus to it; rules/ui → Strict 1): «Журнал» and «Соглашения» bring the entry or the convention
// an address names to the top of the list's own scroller, and nothing above that scroller moves — never
// `scrollIntoView`, which scrolls every scrolling ancestor up to the page's body and takes the toolbar out of view.
import { useCallback, useLayoutEffect, useRef } from "react";

/** The room left above a revealed object at its scroller's top, so its target mark shows whole: 8 px. */
export const REVEAL_GAP = 8;

/** A list's scroller. `relative` makes it the containing block of everything in it: an absolutely placed part deep
 * in the list — a screen reader's «нет значения» under «—» — is clipped and scrolled with the list, and never hangs
 * below the view, where it would give the page's body an overflow to scroll (f22: the journal's 48 px). */
export const SCROLLER = "relative min-h-0 overflow-y-auto [scrollbar-gutter:stable]";

export interface RevealOptions {
  /** The room kept between `el` and the scroller's edge: 8 px, more under a sticky strip (a report's 40 px tabs). */
  gap?: number;
  /** Scroll only when `el` is out of the scroller's view, by as little as brings it in (the report rail's open item). */
  nearest?: boolean;
  /** Focus `el` after the scroll, with no scroll of its own; off where focus stays with the user (the outline). */
  focus?: boolean;
  /** The height of a sticky heading at the scroller's top (the design check of pass 3: a sticky heading in a scroller,
   * and a reveal into it): an object under it or above the view comes to the heading's foot, `REVEAL_GAP` clear; one
   * past the view's end by as little as shows it; one in view stays. The one rule of the table's rows and the report
   * rail (code-4); `gap` and `nearest` are its own. */
  head?: number;
  /** With `head`: the object comes to the heading's very foot, no `REVEAL_GAP` — rows ruled one from the next need no
   * room to be told apart (the table's rows, code-4). */
  flush?: boolean;
}

/** Scrolls `scroller` — and only it — so `el` stands `gap` under its top (or, `nearest`, just inside its view; or,
 * `head`, under a sticky heading), then focuses `el` with no scroll of its own. */
export function revealIn(scroller: HTMLElement, el: HTMLElement, options: RevealOptions = {}): void {
  const { head } = options;
  if (head !== undefined) {
    const under = el.getBoundingClientRect().top < scroller.getBoundingClientRect().top + head;
    return revealIn(scroller, el, under ? { gap: head + (options.flush ? 0 : REVEAL_GAP), focus: options.focus } : { nearest: true, focus: options.focus });
  }
  const { gap = REVEAL_GAP, nearest = false, focus = true } = options;
  const box = scroller.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (nearest && r.bottom > box.bottom && r.top >= box.top) scroller.scrollTop += r.bottom - box.bottom + gap;
  else if (!nearest || r.top < box.top) scroller.scrollTop = Math.max(0, r.top - box.top + scroller.scrollTop - gap);
  if (focus) el.focus({ preventScroll: true });
}

/** The reveal of the object an address names (`target`), once per address: `scroller` goes on the list's scroller,
 * `find` picks the object in it. `reveal(id)` brings an object back (a rail link to the entry already open). A list
 * whose scroller holds a sticky heading passes its height as `head` (`GROUP_HEADING` of list.tsx), so the object comes
 * to the heading's foot (the design check of pass 3: a sticky heading in a scroller, and a reveal into it); `gap` stays
 * for a list that keeps its own room. An address the view wrote itself, for a row the operator opened, is no target:
 * the view passes null (app/addressed-rows.ts). */
export function useReveal(target: string | null, find: (scroller: HTMLElement, id: string) => HTMLElement | null, { gap, head }: Pick<RevealOptions, "gap" | "head"> = {}) {
  const scroller = useRef<HTMLDivElement>(null);
  // stable, so a memoised row may take them
  const reveal = useCallback(
    (id: string) => {
      const box = scroller.current;
      const el = box ? find(box, id) : null;
      if (box && el) revealIn(box, el, head === undefined ? { gap } : { head });
    },
    [find, gap, head],
  );
  useLayoutEffect(() => {
    if (target) reveal(target);
    // the address alone decides: a `find` the caller rebuilds is the same lookup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return { scroller, reveal };
}
