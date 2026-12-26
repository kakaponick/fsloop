// A list that is not a table (rules/ui → Conventions 8; ui → Keyboard): the sidebar's runs, the report rail and its
// overview, the journal's decisions and its stage rail, the conventions, a report's or a unit's findings — one flat list
// with one Tab stop, on ui-sdk's roving focus (`createRovingFocus`, code-18). ↑/↓ move, Home/End jump; Enter on a link
// item follows it, on a button item (an `ExpandRow`'s row or chevron) presses it, on any other item calls `onOpen` with
// its key — and Enter on a link or a button inside an item is that control's own. The Tab stop is the item focused last,
// else the open one (aria-current), else the first; headings between items are not stops. An item that holds links or
// buttons of its own (`gate`) lets them take Tab only while focus is inside it; the controls of an element marked
// `FLAT_ASIDE` (a row's cells beside its chevron) never take it — one gate, here. Every element marked by `flatItem(key)`
// is an item: a list knows its items by the mark, so a link, a collapsible's trigger or a chevron joins as it is. A
// view that must put focus back on a list asks the list for its stop (`focusListStop`), never the DOM for a tabindex.
import { createRovingFocus, definePrimitive, type PrimitiveContext } from "@ui-sdk/core";
import { usePart, usePrimitive } from "@ui-sdk/react/primitive";
import { createContext, useLayoutEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const ITEM = "data-flat-item";

/** Marks an element as an item of the enclosing flat list. */
export const flatItem = (key: string) => ({ [ITEM]: key });

const ASIDE = "data-flat-aside";

/** Marks an element beside an item whose links and buttons are the mouse's (a row's own cells beside its chevron):
 * they never take Tab, so the list keeps its one stop. */
export const FLAT_ASIDE = { [ASIDE]: "" } as const;

export interface FlatListProps {
  /** The list's name for assistive technology: «Прогоны», «Отчёты прогона». */
  label: string;
  children: ReactNode;
  /** Enter on an item that is neither a link nor a button: the item's key. */
  onOpen?: (key: string) => void;
  /** Items that hold links, buttons or scroll boxes of their own: those take Tab only while focus is inside their item,
   * so the list stays one Tab stop however much its items hold. */
  gate?: boolean;
  /** The list is one group: the view's tab and status bar say its count, so its heading draws none (DESIGN.md → Group
   * Heading; f24 open-1). The view decides it on its own count basis; a list nested in an item keeps its own. */
  oneGroup?: boolean;
  className?: string;
}

/** Whether the nearest flat list is one group — what `GroupHeading` reads. */
export const OneGroup = createContext(false);

interface Options {
  onOpen?: (key: string) => void;
  gate?: boolean;
}

interface State {
  /** The key of the item that holds the Tab stop. */
  focused: string | null;
}

interface ItemProps {
  el: HTMLElement;
}

const ROOT = "[data-slot=flat-list]";

/** Each attached list's root and the call that finds its stop (code-17). */
const stops = new WeakMap<Element, () => HTMLElement | null>();

/** The Tab stop of the first flat list in `within` (or `within` itself): the item its roving group holds the stop on —
 * the row the operator was on, where he has been on one. */
export function listStop(within: Element | null): HTMLElement | null {
  const root = within?.matches(ROOT) ? within : within?.querySelector(ROOT);
  return (root && stops.get(root)?.()) ?? null;
}

/** Puts focus on that stop without scrolling the list: where focus lands when the control that held it goes («Закрыть»
 * on a «не найдено» line). */
export function focusListStop(within: Element | null): void {
  listStop(within)?.focus({ preventScroll: true });
}

/** Puts focus on the search field of the view `within`: where it lands when «Сбросить поиск» goes with the empty state
 * that held it, and when a search leaves the list no row to stand on. */
export function focusSearch(within: Element | null): void {
  within?.querySelector<HTMLElement>("[data-slot=table-search] input")?.focus({ preventScroll: true });
}

const isCurrent = (el: HTMLElement) => {
  const current = el.getAttribute("aria-current");
  return current !== null && current !== "false";
};

/** What inside an item can take focus. */
const INNER = "a[href], button, input, select, textarea, [tabindex]";

/** Each item's own stops take Tab while `active` is inside that item, and none otherwise. */
function gateItems(all: Iterable<HTMLElement>, active: Element | null) {
  for (const item of all) {
    const open = active !== null && item.contains(active);
    for (const el of item.querySelectorAll<HTMLElement>(INNER)) el.tabIndex = open ? 0 : -1;
  }
}

const flatList = definePrimitive({
  name: "flat-list",
  options: { onOpen: "callback", gate: "boolean" },
  state: (): State => ({ focused: null }),
  api: (context: PrimitiveContext<Options, State, "root">) => {
    const roving = createRovingFocus<State, ItemProps>(context, { slot: "item", key: "focused", preferred: (item) => isCurrent(item.props.el) });
    /** The items joined to the group, each with its key and the cleanup of its join. */
    const joined = new Map<HTMLElement, { key: string; leave: () => void }>();
    let root: HTMLElement | null = null;
    /** An item of this list, not of a list nested in one of its items. */
    const ours = (el: Element) => el.closest(ROOT) === root;
    const findStop = (): HTMLElement | null => {
      const state = context.store.get();
      const items = roving.items();
      const stop = items.find((item) => roving.tabIndex(state, item) === "0") ?? items[0];
      return stop?.el ?? null;
    };
    const gate = (active: Element | null) => {
      if (context.options().gate) gateItems(joined.keys(), active);
    };
    /** Every item's tabindex from the group's stop; the controls beside the items out of the Tab order. */
    const paint = () => {
      const state = context.store.get();
      for (const [el, { key }] of joined) el.tabIndex = roving.tabIndex(state, { key, props: { el } }) === "0" ? 0 : -1;
      gate(document.activeElement);
      for (const aside of root?.querySelectorAll<HTMLElement>(`[${ASIDE}]`) ?? []) if (ours(aside)) for (const el of aside.querySelectorAll<HTMLElement>(INNER)) el.tabIndex = -1;
    };
    /** The items as the list holds them now: those that left leave the group, those that came join it. */
    const sync = () => {
      if (!root) return;
      const now = [...root.querySelectorAll<HTMLElement>(`[${ITEM}]`)].filter(ours);
      for (const [el, { key, leave }] of joined) {
        if (now.includes(el) && el.getAttribute(ITEM) === key) continue;
        leave();
        joined.delete(el);
      }
      for (const el of now) {
        if (joined.has(el)) continue;
        const key = el.getAttribute(ITEM) ?? "";
        joined.set(el, { key, leave: roving.bind(el, { key, props: { el } }) });
      }
      roving.check();
      paint();
    };
    /** The item an event happened in. */
    const itemOf = (target: EventTarget | null): [HTMLElement, string] | null => {
      for (const [el, { key }] of joined) if (target instanceof Node && el.contains(target)) return [el, key];
      return null;
    };
    context.store.subscribe(paint);
    return {
      sync,
      attach(el: HTMLElement) {
        root = el;
        stops.set(el, findStop);
        // a live update deep in a memoised row adds or drops items without rendering the list
        const watch = new MutationObserver(sync);
        watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: [ITEM, "aria-current"] });
        sync();
        return () => {
          watch.disconnect();
          stops.delete(el);
          for (const { leave } of joined.values()) leave();
          joined.clear();
          root = null;
        };
      },
      keydown(event: KeyboardEvent) {
        const at = itemOf(event.target);
        if (!at) return;
        const [item, key] = at;
        if (event.key === "Enter") {
          // a link item follows itself, a button item presses itself; a control inside an item is its own (gap 10)
          if (item instanceof HTMLAnchorElement || item instanceof HTMLButtonElement || event.target !== item) return;
          event.preventDefault();
          context.options().onOpen?.(key);
          return;
        }
        if (roving.keydown(event, item)) event.preventDefault();
      },
      focusin(event: FocusEvent) {
        const at = itemOf(event.target);
        if (at && at[0] === event.target) roving.remember(at[1]);
        gate(event.target as Element);
      },
      focusout(event: FocusEvent) {
        if (!root?.contains(event.relatedTarget as Node | null)) gate(null);
      },
    };
  },
  slots: (slot) => ({
    root: slot({
      role: "group",
      on: {
        keydown: (event, { api }) => api.keydown(event as KeyboardEvent),
        focusin: (event, { api }) => api.focusin(event as FocusEvent),
        focusout: (event, { api }) => api.focusout(event as FocusEvent),
      },
      bind: (el, part) => part.api.attach(el),
    }),
  }),
});

export function FlatList({ label, children, onOpen, gate = false, oneGroup = false, className }: FlatListProps) {
  const handle = usePrimitive(flatList, { onOpen, gate });
  // after every render the list holds exactly one Tab stop, whatever the render added or dropped
  useLayoutEffect(() => handle.api.sync());
  return usePart(handle, "root", {}, { "aria-label": label, className: cn("flex flex-col", className), children: <OneGroup.Provider value={oneGroup}>{children}</OneGroup.Provider> }, "div");
}
