// The data table (table #1–15 as refined by rules/ui → Tables 1–5, Live data 2–3, Conventions 11–12, 16; ui →
// Roles: data table). One table for every list of a run: the view gives columns, filters, presets, the search's
// fields and row actions as configuration; the table owns the machinery — the query (query.ts), the held order of a
// live list, selection, the row menu and its pin, expanding rows, keyboard and wheel, widths, the view state.
//
// ui-sdk ships no table: the markup is the product's own, with @tanstack/react-table as the column model; sorting,
// filtering, searching and paging stay in query.ts, never in the table model. The controls in it are ui-sdk's.
import { getCoreRowModel, useReactTable, type ColumnDef, type VisibilityState } from "@tanstack/react-table";
// core's behaviours ship from its root alone, no entry exports them (rules/ui → Components 1's exception, as
// ui/flat-list.tsx's)
import { bindDrag, createChange, createRovingFocus, createSelection, definePrimitive, dragThreshold, type BindDragOptions, type PrimitiveContext } from "@ui-sdk/core";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { mergeProps, usePart, usePrimitive } from "@ui-sdk/react/primitive";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type FocusEvent as ReactFocusEvent, type Ref, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type WheelEvent as ReactWheelEvent } from "react";
import { accusative, capital, num } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { Button, CLOSE, EmptyState, ExpandChevron, FOCUS_ROW, GlossaryTooltip, HeldStrip, isTextField, Loading, markProps, OPEN_FRAME, OutOfFilter, PartFailed, ScrollBox, TARGET_MARK, revealIn, WHEEL_GESTURE_GAP, type EmptyWhen, type Gender, type GlossaryEntry, type HeldNoun, type MarkState } from "@/ui";
import { FOCUS_OUTLINE } from "@/ui/button.tsx";
import { clampWidth, mergeWidths, placeColumns, RESIZE_STEP, sameColumns, sameWidths, tableMinWidth, type ColumnLayout } from "./columns.ts";
import { ColumnsMenu } from "./columns-menu.tsx";
import { CollapseAll } from "./collapse-all.tsx";
import { KitButton, KitCheckbox } from "./controls.tsx";
import { CUSTOM_LABEL, FilterControl, filterSummary, PRESET_LABEL, presetFills, PresetSelect } from "./filters.tsx";
import { FILL_ROWS, nextSort, normalizeFilters, pageOf, pageOfIndex, presetOf, runQuery, sameFilters, tokens as toTokens, type FilterDef, type Preset, type Rank, type RowsPerPage, type SearchDef, type SortSpec } from "./query.ts";
import { OPEN_ACTION, pinnable, RowMenu, type RowAction } from "./row-menu.tsx";
import { Highlight, SearchBox } from "./search.tsx";
import { StatusBar, type BarOrder, type StripForms } from "./status-bar.tsx";
import { AdaptiveToolbar, type ToolbarItem } from "./toolbar.tsx";
import { pushHistory, useRunView, useTableView } from "./view-state.ts";

/** What a cell renderer gets besides its row: the search's tokens and the function that marks their hits in its text. */
export interface CellContext {
  tokens: readonly string[];
  hl: (text: string | null | undefined) => ReactNode;
}

export interface TableColumn<R> extends ColumnLayout {
  /** The sort key; a column without one does not sort. Status columns rank by severity, not alphabet (table #2). */
  rank?: (row: R) => Rank;
  /** Counts, durations: right-aligned, tabular (table #9). */
  numeric?: boolean;
  /** Defines the column's term or the values its cells show (ui → Glossary). */
  glossary?: readonly GlossaryEntry[];
  cell: (row: R, ctx: CellContext) => ReactNode;
  /** The cell's full text, for its title when it truncates (table #10, rules/ui → Tables 5). */
  text?: (row: R) => string | null | undefined;
}

/** Why the table is empty before any filter: u2's one rule (`emptyWhen`) gives it. */
export type { EmptyWhen };

export interface PartFailure {
  what: string;
  cause: string;
  gender?: Gender;
  onRetry?: () => void;
}

export interface DataTableProps<R> {
  /** The table's id: its view state is kept under it. */
  id: string;
  /** The run the rows belong to: filters and search are kept per table and run. */
  runKey: string;
  /** The table's accessible name: «Находки прогона a098a7d4». */
  label: string;
  /** null — the first load. */
  rows: readonly R[] | null;
  /** The rows could not be read: the part-failed message in the table's place (Conventions 14). */
  failed?: PartFailure | null;
  rowId: (row: R) => string;
  /** The row's name, for the row menu's header. */
  rowTitle: (row: R) => string;
  noun: HeldNoun;
  /** Module-level constants: a new array each render defeats the memoized query. */
  columns: readonly TableColumn<R>[];
  filters?: readonly FilterDef<R>[];
  presets?: readonly Preset[];
  search: SearchDef<R>;
  /** The row menu's items; «Открыть» comes first when rows expand. */
  actions?: readonly RowAction<R>[];
  /** The row's detail, expanded in place under it (Tables 3); `columns` — the ids of the columns its row shows, a column
   * hidden in the columns menu or yielded to the box left out, so a detail can say what the row does not (units
   * craft-1). */
  detail?: (row: R, at: { columns: readonly string[] }) => ReactNode;
  defaultSort?: SortSpec | null;
  /** Pages on by default (50 a page); the units table shows every row. */
  defaultPaged?: boolean;
  empty: EmptyWhen;
  /** The counts strip of the status bar when the list is not split: its forms over the kept rows. */
  counts?: (rows: readonly R[]) => StripForms;
  /** The status bar's order, when the view's differs from the bar's own (a module-level constant). */
  barOrder?: BarOrder;
  /** Toolbar facts, at the right end. */
  toolbarEnd?: ReactNode;
  /** The rows' noun after «Свернуть все» («находки», «юниты»): a table whose rows expand draws the kit's
   * «Свернуть все» in its right cluster, after the facts (improve-4; the design check's convention). */
  collapseAll?: string;
  /** What the view does with the selected rows, read in the status bar where «Выбрано N» would stand: «Оценить 12
   * находок» (p4 craft-6). */
  selectionAction?: { label: (count: number) => string; run: (rows: readonly R[]) => void };
  /** One line under the toolbar — the list's not-found line (design-17): its 28 px reserved from the first paint of a
   * notice until the user closes it, a live change that brings the named row included (craft-2). Falsy: no line. */
  notice?: TableNotice | null | false;
  /** The page from the URL; changes are reported to `onPageChange` for the URL (Conventions 12). */
  page?: number;
  onPageChange?: (page: number) => void;
  /** Open rows from the URL; changes are reported for the URL. */
  open?: readonly string[];
  onOpenChange?: (ids: string[]) => void;
  /** A row a link asked for: shown even when filtered out, marked, its page opened and scrolled to. */
  target?: string | null;
  /** Change marks of a row (Conventions 9). */
  marks?: (row: R) => MarkState;
  /** The data's last update and the shared clock, for the status bar's age. */
  updatedAt?: string | null;
  now?: string | number;
  /** The run is closed: no live change can move its rows, so no held strip waits at the table's foot — but while a filter
   * of the operator's own value acts (`byOperator`) — and the status bar shows no data age (f17 distill: ux goal →
   * Compact, ux 2). */
  closed?: boolean;
  /** The ids the table shows, on every page, in its held order — a live row waiting in the strip is not one of them —
   * reported whenever they change: what a view counts as the list the user reads (code-1). */
  onShownChange?: (ids: readonly string[]) => void;
  /** The table's current row — its Tab stop: the row focus was last on, else the page's first — reported whenever it
   * changes, for a view whose keys act on that row from anywhere in the view (the verdict keys of «Находки»), so the
   * view reads it from the kit, never from the kit's markup (code-1). A table that hands it out marks that row as the
   * current item while focus is in its part outside the rows — the toolbar, the notice, the status bar — so the row
   * those keys act on always shows (craft-3). */
  onCurrentChange?: (id: string | null) => void;
  /** The kit's handle for a view that walks the table's rows itself (the verdict keys of «Находки»): the page's rows
   * and a row's reveal by id, so the view reads none of the kit's markup (code-1). */
  handle?: Ref<TableHandle>;
  /** Binds `/` to this table's search (one per view). */
  searchShortcut?: boolean;
  className?: string;
}

/** What a view asks of the table's rows without its markup (code-1). */
export interface TableHandle {
  /** The ids of the rows the page shows, first to last, as the table last rendered them. */
  pageRows: () => readonly string[];
  /** Focus on the row with this id, brought into the table's own box by the kit's one row reveal (`revealIn`'s gapless `head`); false
   * when the page does not show it. */
  reveal: (id: string) => boolean;
  /** The row whose own line or open detail holds focus now; null — focus is on no row. */
  focused: () => string | null;
  /** The ids of the selected rows the data holds, on every page. */
  selected: () => readonly string[];
}

/** The notice slot's line: the address its list lacks — a link's `finding=`, `unit=` — and the line itself. */
export interface TableNotice {
  /** The id the address names and the rows do not hold. */
  id: string;
  /** The line; its way out calls `close`, the kit's — which releases the slot and puts focus on the table's Tab stop —
   * after its own work (dropping the address), so no view reaches into the kit's markup (code-2). */
  line: (close: () => void) => ReactNode;
}

export const OPEN_LABEL = "Открыть";
export const CLOSE_LABEL = "Свернуть";

const ARRIVED: Record<HeldNoun["gender"], string> ={ m: "появился", f: "появилась", n: "появилось" };

/** The notice slot's line once the row its address named arrives with a live change (craft-2): «Юнит u33 появился.»,
 * «Находка … появилась.» — the noun and its agreement the table's own. */
const arrivedWords = (noun: HeldNoun) => ({ word: capital(noun.forms[0]), verb: ARRIVED[noun.gender] });
export const arrivedText = (noun: HeldNoun, id: string): string => `${arrivedWords(noun).word} ${id} ${arrivedWords(noun).verb}.`;
/** The header box's name (improve-3; the design check of pass 3: a control's name says what it acts on, and is true):
 * the rows it selects are every row the filters keep, on every page — «Выбрать все 60 находок по фильтрам». */
export const selectAllText = (n: number, noun: HeldNoun): string => `Выбрать ${n === 1 ? "" : "все "}${num(n)} ${accusative(n, noun.forms, noun.gender)} по фильтрам`;
export const SELECT_ROW = "Выбрать строку";

/** A collapsed row's and the header's height (DESIGN.md → Data Table: h-8), until the table measures its own. */
const ROW_HEIGHT = 32;
/** «по экрану» before the table's box is measured (a test without layout). */
const FILL_FALLBACK = 50;

// An open row and its detail read as one block (p1 cand-11) inside `@/ui`'s one `OPEN_FRAME`, the frame
// `ExpandingFindings` draws too (design-4): the row its top and sides, the detail its sides and bottom; a link's
// target keeps its ink mark on the row, and the ink frames its detail too.

/** The current item of a list (design-15): the muted ground and the pencil bar on the margin (`shadow-current`), the
 * target mark's own form; it wins over an edge mark, as on the rail. */
const CURRENT_MARK = TARGET_MARK;

/** The ruled margin every row and the header open with (design-15): 24 px, its `--rule` line on the right. */
const MARGIN_CELL = "relative w-margin border-r border-r-rule p-0 align-middle";
/** The margin's checkbox takes the whole cell as its target (p4 craft-9): its unseen overlay fills the cell's box. */
const MARGIN_BOX = "mx-auto before:absolute before:inset-0";

/** The sort icon in the header's muted ink at full strength (improve-3): a dimmed idle icon fell to about 2:1 on the
 * dark paper, so a column's sort read only on hover. */
const sortIcon = (dir: false | "asc" | "desc") => (dir === "desc" ? <ArrowDownIcon /> : dir === "asc" ? <ArrowUpIcon /> : <ArrowUpDownIcon />);

/** A header's sort control: `@/ui`'s Button in its header variant (the header's ink, ink-1 on hover, the full focus
 * ring: j23, code-46); the cell sizes it. */
const SORT = { variant: "header", size: "none" } as const;

/** The first row the held strip's click places, in the order it places them: a new row, or a kept row that leaves
 * its held place; null when the click only removes rows that left. */
function firstPlaced(held: readonly string[], result: readonly string[]): string | null {
  const was = new Set(held);
  const now = new Set(result);
  const kept = held.filter((id) => now.has(id));
  let k = 0;
  for (const id of result) {
    if (!was.has(id) || kept[k] !== id) return id;
    k++;
  }
  return null;
}

/** An element inside a row that handles its own click. */
const ownClick = (target: EventTarget | null, row: HTMLElement): boolean => {
  const el = target instanceof Element ? target.closest("a, button, input, textarea, select, label, [role='checkbox'], [role='separator'], [data-no-row-click]") : null;
  return el !== null && el !== row && row.contains(el);
};

/** What a table row keeps of its collapsible trigger's props: its id, state, `aria-expanded`, `aria-controls` and ref —
 * never its own click and keys (the row's click runs the pin; Enter and Space are the row group's) or a button's type. */
function rowTrigger(props: Record<string, unknown>): Record<string, unknown> {
  const keep = { ...props };
  for (const key of ["onClick", "onKeyDown", "type"]) delete keep[key];
  return keep;
}

/** The keys that turn the page from a row (table #1). */
const TURNS = ["ArrowLeft", "ArrowRight", "Home", "End"];

interface RowsOptions {
  /** The selected rows' ids, the table's own (table #5: in memory, kept across pages). */
  selected?: string[];
  onSelectedChange?: (value: string[]) => void;
  /** Every row the table shows, on every page, in its order: what a range and select-all reach. */
  order?: readonly string[];
  /** Enter on a row: its pinned action (table #13). */
  onRun?: (key: string) => void;
  /** ←/→ and Home/End on a row: the page turned, and the row focus lands on. */
  onTurn?: (key: string, from: string) => string | undefined;
  /** ↑/↓ arrive at a row: brought into the table's own box first, by the kit's one row reveal. */
  onReveal?: (el: HTMLElement) => void;
  /** The row that holds the Tab stop, whenever it changes. */
  onStop?: (key: string | null) => void;
}

interface RowsState {
  focused: string | null;
  selected: string[];
}

/** The table's rows on ui-sdk (code-2, code-3): one roving group of `tr[data-row-id]` — one Tab stop, ↑/↓ between
 * rows, the page turns a `move` of its own — and one selection over every page: Space and Ctrl+click toggle a row,
 * Shift+↑/↓ and Shift+click extend from the anchor the keys move, Ctrl+A and the header's box toggle them all. */
const tableRows = definePrimitive({
  name: "table-rows",
  options: { selected: "value", onSelectedChange: "callback", order: "value", onRun: "callback", onTurn: "action", onReveal: "callback", onStop: "callback" },
  controlled: ["selected"],
  state: (options: RowsOptions): RowsState => ({ focused: null, selected: options.selected ?? [] }),
  sync: (options) => (options.selected === undefined ? {} : { selected: options.selected }),
  api: (context: PrimitiveContext<RowsOptions, RowsState, "root">) => {
    const change = createChange(context);
    const roving = createRovingFocus<RowsState, { el: HTMLElement }>(context, {
      slot: "row",
      key: "focused",
      move: (event, { from, items }) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
        if (TURNS.includes(event.key)) return context.options().onTurn?.(event.key, from.key);
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return undefined;
        const to = items[items.findIndex((item) => item.key === from.key) + (event.key === "ArrowDown" ? 1 : -1)] ?? from;
        context.options().onReveal?.(to.el);
        return to.key;
      },
    });
    const selection = createSelection(context, { key: "selected", set: (value, details) => change("selected", value, details), order: () => context.options().order ?? [], multiple: () => true });
    const joined = new Map<HTMLElement, { key: string; leave: () => void }>();
    let root: HTMLElement | null = null;
    let stop: string | null | undefined;
    const paint = () => {
      const state = context.store.get();
      for (const [el, { key }] of joined) el.tabIndex = roving.tabIndex(state, { key, props: { el } }) === "0" ? 0 : -1;
      if (state.focused === stop) return;
      stop = state.focused;
      context.options().onStop?.(stop);
    };
    /** The rows as the body holds them now: those that left leave the group, those that came join it. */
    const sync = () => {
      if (!root) return;
      const now = [...root.querySelectorAll<HTMLElement>("tr[data-row-id]")];
      for (const [el, { key, leave }] of joined) {
        if (now.includes(el) && el.dataset.rowId === key) continue;
        leave();
        joined.delete(el);
      }
      for (const el of now) {
        if (joined.has(el)) continue;
        const key = el.dataset.rowId ?? "";
        joined.set(el, { key, leave: roving.bind(el, { key, props: { el } }) });
      }
      roving.check();
      paint();
    };
    /** The row an event happened on itself — not a control inside it, nor its detail. */
    const rowOf = (target: EventTarget | null): [HTMLElement, string] | null => {
      const at = target instanceof HTMLElement ? joined.get(target) : undefined;
      return at ? [target as HTMLElement, at.key] : null;
    };
    context.store.subscribe(paint);
    return {
      roving,
      selection,
      sync,
      /** A pointer's pick of a row: Shift extends the range from the anchor, else the row toggles. */
      pick(key: string, event?: MouseEvent) {
        if (event?.shiftKey) selection.extend(key, { reason: "item-press", event, from: context.store.get().focused });
        else selection.toggle(key, { reason: "item-press", event });
      },
      attach(el: HTMLElement) {
        root = el;
        sync();
        return () => {
          for (const { leave } of joined.values()) leave();
          joined.clear();
          root = null;
        };
      },
      keydown(event: KeyboardEvent) {
        const at = rowOf(event.target);
        if (!at) return;
        const [el, key] = at;
        if (event.key === "Enter") {
          event.preventDefault();
          context.options().onRun?.(key);
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
          selection.toggle(key, { reason: "item-press", event });
          return;
        }
        // the physical key, so Ctrl+A works in the Russian layout too (rules/ui → Conventions 11)
        if ((event.ctrlKey || event.metaKey) && event.code === "KeyA") {
          event.preventDefault();
          selection.toggleAll({ reason: "list-navigation", event });
          return;
        }
        const moved = roving.keydown(event, el);
        if (!moved) return;
        event.preventDefault();
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        if (moved.shift) selection.extend(moved.key, { reason: "list-navigation", event, from: moved.from });
        else selection.setAnchor(moved.key);
      },
      focusin(event: FocusEvent) {
        const at = rowOf(event.target);
        if (at) roving.remember(at[1]);
      },
    };
  },
  slots: (slot) => ({
    root: slot({
      on: {
        keydown: (event, { api }) => api.keydown(event as KeyboardEvent),
        focusin: (event, { api }) => api.focusin(event as FocusEvent),
      },
      bind: (el, part) => part.api.attach(el),
    }),
  }),
});

export function DataTable<R>(props: DataTableProps<R>) {
  const { id, runKey, label, rows, failed, rowId, rowTitle, noun, columns, filters = [], presets = [], search, actions = [], detail, defaultSort = null, defaultPaged = true, empty, counts, barOrder, toolbarEnd, collapseAll, selectionAction, notice, marks, updatedAt, now, closed = false, searchShortcut = true, className } = props;
  const [tprefs, setT] = useTableView(id, { sort: defaultSort, paged: defaultPaged });
  const [rprefs, setR] = useRunView(id, runKey);
  // the stored filters as the view defines them: a value of a filter the view no longer has, or that no preset holds
  // where only presets set it, is dropped on read (design-8, design-3), so no filter acts that the toolbar cannot name
  const chosen = normalizeFilters(rprefs.filters, filters, presets);
  const named = presetOf(chosen, presets, filters);
  // a stored sort of a column that no longer sorts gives way to the table's default
  const sort = columns.some((c) => c.id === tprefs.sort?.id && c.rank) ? tprefs.sort : defaultSort;
  // the row the notice's «Открыть» brought in (craft-2): shown, opened and marked as a link's row is, while the caller
  // names none of its own
  const [opened, setOpened] = useState<string | null>(null);
  const target = props.target ?? opened;

  // ── the query ──────────────────────────────────────────────────────────────────────────────
  const queryKey = JSON.stringify([sort, chosen, rprefs.search, target]);
  const sortColumns = useMemo(() => columns.flatMap((c) => (c.rank ? [{ id: c.id, rank: c.rank }] : [])), [columns]);
  const result = useMemo(
    () => (rows ? runQuery({ rows, rowId, columns: sortColumns, filters, search, state: { sort, filters: chosen, search: rprefs.search }, include: target ? new Set([target]) : undefined, presets }) : null),
    // the stored values are re-parsed every render; their JSON is the key
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, queryKey, sortColumns, filters, search, presets],
  );
  const toks = useMemo(() => toTokens(rprefs.search), [rprefs.search]);
  const byId = useMemo(() => new Map((rows ?? []).map((r) => [rowId(r), r])), [rows, rowId]);
  const resultIds = useMemo(() => (result ? result.rows.map(rowId) : []), [result, rowId]);

  // ── the held order of a live list (rules/ui → Live data 2–3; ui → Live data) ──────────────────
  const [frozen, setFrozen] = useState<{ key: string; ids: readonly string[] } | null>(null);
  if (result && (!frozen || frozen.key !== queryKey)) setFrozen({ key: queryKey, ids: resultIds });
  const frozenIds = frozen && frozen.key === queryKey ? frozen.ids : resultIds;
  const held = useMemo(() => {
    const resultSet = new Set(resultIds);
    const frozenSet = new Set(frozenIds);
    const display = frozenIds.filter((x) => byId.has(x));
    const left = display.filter((x) => !resultSet.has(x));
    const fresh = resultIds.filter((x) => !frozenSet.has(x)).length;
    const kept = resultIds.filter((x) => frozenSet.has(x));
    const before = display.filter((x) => resultSet.has(x));
    let moved = 0;
    for (let i = 0; i < kept.length; i++) if (kept[i] !== before[i]) moved++;
    const outside = new Set([...left, ...(result?.outside ?? [])]);
    return { display, outside, counts: { fresh, moved, left: left.length } };
  }, [resultIds, frozenIds, byId, result]);
  const display = held.display;
  // the ids shown, handed to the view whenever they change (code-1): never the query's result, which holds the rows
  // that wait in the strip too
  const shownKey = useRef<string | null>(null);
  const onShownChange = props.onShownChange;
  useEffect(() => {
    if (!result) return;
    const key = display.join("\n");
    if (key === shownKey.current) return;
    shownKey.current = key;
    onShownChange?.(display);
  });

  // ── paging, open rows, selection: in memory; the page and open rows reported for the URL ───────
  // «по экрану» (table #1 Fill): the rows the scroll box shows, measured from a collapsed row; until measured — a
  // test without layout — 50 a page
  const fillMode = tprefs.paged && tprefs.pageSize === FILL_ROWS;
  const [fill, setFill] = useState<number | null>(null);
  const size: RowsPerPage | null = !tprefs.paged ? null : tprefs.pageSize === FILL_ROWS ? (fill ?? FILL_FALLBACK) : tprefs.pageSize;
  const [pageState, setPageState] = useState(props.page ?? 1);
  const [seenSize, setSeenSize] = useState(size);
  if (size !== seenSize) {
    // a new page size keeps a link's row in view while it is on the page — «по экрану» measures the box only after
    // the first render, so a link's page is first taken at 50 rows (p1 craft-1) — and otherwise the page's first row
    setSeenSize(size);
    if (typeof seenSize === "number") {
      const at = target ? display.indexOf(target) : -1;
      const keep = at >= 0 && pageOfIndex(at, seenSize) === pageState ? at : (pageState - 1) * seenSize;
      setPageState(pageOfIndex(keep, size));
    }
  }
  const [seenPageProp, setSeenPageProp] = useState(props.page);
  if (props.page !== undefined && props.page !== seenPageProp) {
    setSeenPageProp(props.page);
    setPageState(props.page);
  }
  const [seenQuery, setSeenQuery] = useState(queryKey);
  const [seenSearch, setSeenSearch] = useState(rprefs.search);
  // the selection is the rows' ui-sdk selection's controlled value, handed back as it was given, so a range keeps its
  // anchor (code-3)
  const [selected, setSelected] = useState<string[]>([]);
  const isSelected = useMemo(() => new Set(selected), [selected]);
  if (queryKey !== seenQuery) {
    // a search, filter or sort change starts at page 1; a search change clears the selection (table #7)
    setSeenQuery(queryKey);
    setPageState(1);
    if (rprefs.search !== seenSearch) {
      setSeenSearch(rprefs.search);
      setSelected([]);
    }
  }
  const [seenTarget, setSeenTarget] = useState<string | null>(null);
  if (target !== seenTarget && result) {
    setSeenTarget(target);
    const at = target ? display.indexOf(target) : -1;
    if (at >= 0) setPageState(pageOfIndex(at, size));
  }
  const pg = pageOf(display, pageState, size);
  // The page reaches the caller's URL with the page itself: a page the user turns, or a query change that starts at
  // page 1, is reported in the same event, so both land in one commit; a page the render derives (a link's target, a
  // new page size, rows that shrank) is reported after its commit — a passive effect, because the caller's router
  // ignores a navigation from a layout effect on its first commit.
  const reported = useRef(props.page ?? 1);
  const onPageChange = props.onPageChange;
  const report = (p: number) => {
    if (reported.current === p) return;
    reported.current = p;
    onPageChange?.(p);
  };
  useEffect(() => {
    if (!rows || reported.current === pg.page) return;
    reported.current = pg.page;
    onPageChange?.(pg.page);
  }, [pg.page, rows, onPageChange]);
  /** A search, filter or sort change starts at page 1 (table #7). */
  const restart = () => {
    setPageState(1);
    if (rows) report(1);
  };
  const setQuery = (patch: Partial<typeof rprefs>) => {
    setR(patch);
    restart();
  };
  const setSort = (sort: SortSpec | null) => {
    setT({ sort });
    restart();
  };

  const [openState, setOpenState] = useState<readonly string[]>(props.open ?? []);
  const [seenOpenProp, setSeenOpenProp] = useState(props.open);
  /** A row the caller opened — a verdict key moving on to the next row — brought into view once, as one the user
   * expands; a new object for each, so the same row opened again counts again. */
  const [callerOpened, setCallerOpened] = useState<{ id: string } | null>(null);
  if (props.open !== undefined && props.open !== seenOpenProp) {
    setSeenOpenProp(props.open);
    const added = props.open.filter((x) => !openState.includes(x)).at(-1);
    if (added) setCallerOpened({ id: added });
    setOpenState(props.open);
  }
  const openSet = new Set(openState);
  const setOpen = (ids: string[]) => {
    setOpenState(ids);
    props.onOpenChange?.(ids);
  };
  /** A row the user just expanded: once its detail renders, brought to the box's top if the detail runs past its end. */
  const expanded = useRef<string | null>(null);
  const toggleOpen = (rid: string) => {
    const opening = !openSet.has(rid);
    expanded.current = opening ? rid : null;
    setOpen(opening ? [...openState, rid] : openState.filter((x) => x !== rid));
  };

  // ── row actions and the pin (table #13, rules/ui → Tables 4) ─────────────────────────────────
  const allActions: RowAction<R>[] = detail
    ? [{ id: OPEN_ACTION, label: (rs) => (rs.length === 1 && openSet.has(rowId(rs[0])) ? CLOSE_LABEL : OPEN_LABEL), scope: "single", group: 0, run: (rs) => toggleOpen(rowId(rs[0])) }, ...actions]
    : [...actions];
  const pins = pinnable(allActions);
  const pin = pins.find((a) => a.id === tprefs.pin) ?? pins[0];
  const runPinned = (row: R) => pin?.run([row]);

  // ── focus and keyboard: the rows' roving group holds the Tab stop (code-2); the row it is on, mirrored for the view ──
  const [stop, setStop] = useState<string | null>(null);
  const rowEls = useRef(new Map<string, HTMLTableRowElement>());
  const scroller = useRef<HTMLDivElement | null>(null);
  const region = useRef<HTMLDivElement | null>(null);
  const tableShown = Boolean(!failed && rows?.length && display.length);
  useLayoutEffect(() => {
    if (!fillMode || !tableShown) return;
    const measure = () => {
      const el = scroller.current;
      // inside the frame, less a horizontal scrollbar: the room the rows have under the header
      const inner = el?.clientHeight ?? 0;
      if (!el || inner <= 0) return; // not laid out: keep the fallback
      const head = el.querySelector("thead")?.getBoundingClientRect().height || ROW_HEIGHT;
      const row = el.querySelector("tr[data-row-id]")?.getBoundingClientRect().height || ROW_HEIGHT;
      const n = Math.max(1, Math.floor((inner - head) / row));
      setFill((prev) => (prev === n ? prev : n));
    };
    // measured before the first paint, so the page never shows 50 rows and then shrinks (Strict 1)
    measure();
    const observer = new ResizeObserver(measure);
    if (region.current) observer.observe(region.current);
    return () => observer.disconnect();
  }, [fillMode, tableShown]);
  const pageIds = pg.rows;
  const tabRow = stop && pageIds.includes(stop) ? stop : (pageIds[0] ?? null);
  // the current row handed to the view on every change (code-1)
  const onCurrentChange = props.onCurrentChange;
  const currentReported = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!onCurrentChange || !result || currentReported.current === tabRow) return;
    currentReported.current = tabRow;
    onCurrentChange(tabRow);
  });
  /** Focus in the table's part outside its rows and its text fields — where a digit is no text and the view's keys act
   * on the current row, which then wears the current item's mark (craft-3). */
  const [aside, setAside] = useState(false);
  const onFocusIn = (event: ReactFocusEvent<HTMLDivElement>) => setAside(!isTextField(event.target) && !(event.target as Element).closest("tr[data-row-id], tr[data-detail-for]"));
  const onFocusOut = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setAside(false);
  };
  /** Focus moved to a row by the keyboard (the rows' `onReveal`) or by a view (the handle's `reveal`), brought into the
   * table's own box (improve-3): only that box scrolls, through `revealIn` — never `scrollIntoView`, which also scrolls
   * the page around the table. A row under the sticky header lands at its foot with no sliver of the row above cut under
   * it (units craft-3; rules/ui → Run conventions «A sticky heading in a scroller»): `revealIn`'s own `head` rule,
   * gapless — the rows are ruled (code-4). */
  const revealTr = (tr: HTMLElement): void => {
    const box = tr.closest<HTMLElement>("[data-slot=table-scroll]");
    if (!box) return tr.focus({ preventScroll: true });
    revealIn(box, tr, { head: box.querySelector("thead")?.getBoundingClientRect().height || ROW_HEIGHT, flush: true });
  };
  const revealRowId = (rid: string): boolean => {
    const el = rowEls.current.get(rid);
    if (el) revealTr(el);
    return Boolean(el);
  };
  /** Turns to page `p`; the first row of the page turned to, or nothing when the page stays. */
  const goPage = (p: number): string | undefined => {
    const next = Math.min(Math.max(1, p), pg.pageCount);
    if (next === pg.page) return undefined;
    setPageState(next);
    report(next);
    if (scroller.current) scroller.current.scrollTop = 0;
    return pageOf(display, next, size).rows[0];
  };
  // «показать» brings its result into view (design-10, as the journal's craft-3): the first row it placed — on its page,
  // under the sticky header, focused — the motion the operator's own click causes (Strict 1)
  const placing = useRef<string | null>(null);
  useLayoutEffect(() => {
    const rid = placing.current;
    if (rid === null || revealRowId(rid)) return void (placing.current = null);
    const at = display.indexOf(rid);
    if (at < 0 || goPage(pageOfIndex(at, size)) === undefined) placing.current = null;
  });
  /** A page turned from a row (the roving group's `move`): focus lands on the new page's first row; ←/→ at an end keep
   * it where it is, Home/End without pages are the box's own. */
  const turn = (key: string, from: string): string | undefined => {
    if (key === "Home" || key === "End") return size ? (goPage(key === "Home" ? 1 : pg.pageCount) ?? from) : undefined;
    return goPage(pg.page + (key === "ArrowRight" ? 1 : -1)) ?? from;
  };

  // ── a table wider than its box (its columns' floor past a narrow region, craft-1): an open detail's content held to
  // the width the box shows, at its left edge, so what a detail says never runs past the box — measured before paint
  // and on every resize of the box ───────────
  const [boxWidth, setBoxWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!tableShown || !el) return;
    // not laid out (a test without layout): the detail spans the table, as before any measure
    const measure = () => setBoxWidth(el.clientWidth > 0 ? el.clientWidth : null);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tableShown]);

  // ── selection (table #5; the design check: a checkbox column, Shift range, drag, Space; never a plain click) — the
  // rows' ui-sdk selection (code-3); a drag down the margin sets a range of its own ─
  /** The one pointer gesture under way — a column's resize or a drag down the margin — on ui-sdk's `bindDrag` (code-5):
   * the pointer captured, Escape cancels it; ended with the table. */
  const gesture = useRef<(() => void) | null>(null);
  useEffect(() => {
    const held = gesture;
    return () => held.current?.();
  }, []);
  const follow = (el: HTMLElement, down: PointerEvent, options: BindDragOptions) => {
    gesture.current?.();
    gesture.current = bindDrag(el, down, {
      ...options,
      onEnd: (event, canceled) => {
        gesture.current = null;
        options.onEnd(event, canceled);
      },
    });
  };
  /** A drag down the margin: the rows from the one it started on to the one under the pointer take the start row's new
   * state, over the selection it started from — which Escape, or a gesture the browser takes over, puts back. */
  const startDrag = (event: ReactPointerEvent<HTMLElement>, origin: string) => {
    const before = selected;
    const value = !isSelected.has(origin);
    let over = origin;
    follow(event.currentTarget, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onMove: ({ x, y }) => {
        const rid = document.elementFromPoint(x, y)?.closest<HTMLElement>("tr[data-row-id]")?.dataset.rowId;
        const a = display.indexOf(origin);
        const b = rid === undefined ? -1 : display.indexOf(rid);
        if (rid === undefined || rid === over || a < 0 || b < 0) return;
        over = rid;
        const next = new Set(before);
        for (const x of display.slice(Math.min(a, b), Math.max(a, b) + 1)) {
          if (value) next.add(x);
          else next.delete(x);
        }
        setSelected([...next]);
      },
      onEnd: (_event, canceled) => {
        if (canceled) setSelected(before);
      },
    });
  };
  // select-all reaches what the selection's order holds: every row the table shows, on every page
  const allSelected = display.length > 0 && display.every((x) => isSelected.has(x));
  const someSelected = !allSelected && display.some((x) => isSelected.has(x));
  /** The selected rows the data still holds: what the row menu acts on (table #4), counted in the status bar. */
  const heldSelection = selected.filter((x) => byId.has(x));

  // ── the row menu: the row it opened on, or every selected row the table knows (table #4) ───────
  const [menuFor, setMenuFor] = useState<readonly string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRows = menuFor.map((x) => byId.get(x)).filter((r): r is R => r !== undefined);

  // ── widths (table #15) ─────────────────────────────────────────────────────────────────────
  const [live, setLive] = useState<{ id: string; w: number } | null>(null);
  const stored = tprefs.widths;
  const widths = { ...mergeWidths(columns, stored), ...(live ? { [live.id]: live.w } : {}) };
  const setWidth = (column: ColumnLayout, w: number | null) => {
    const next = { ...stored };
    if (w === null) delete next[column.id];
    else next[column.id] = clampWidth(column, w);
    setT({ widths: next });
  };
  const startResize = (event: ReactPointerEvent<HTMLElement>, column: ColumnLayout) => {
    event.preventDefault();
    event.stopPropagation(); // not a drag-select, not a sort
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startW = widths[column.id] ?? column.width ?? 0;
    let w = startW;
    follow(event.currentTarget, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onMove: ({ x }) => {
        w = clampWidth(column, startW + x - startX);
        setLive({ id: column.id, w });
      },
      // Escape, or a gesture the browser takes over, leaves the width as it was; a press that never moved keeps none
      onEnd: (_event, canceled) => {
        setLive(null);
        if (!canceled && w !== startW) setWidth(column, w);
      },
    });
  };

  // ── columns: the placed order and visibility, as the table model's state; the ranked columns yield to the region's
  // measured width (design-9), never stored, so the columns menu's state stays the user's ─────────────
  const [regionWidth, setRegionWidth] = useState<number | null>(null);
  /** The columns stand as the box leaves them: a detail open from the first render — a link's row — opens only then,
   * before the first paint, so what it holds from its opening is what its row shows (Strict 1). */
  const [placedInBox, setPlacedInBox] = useState(false);
  useLayoutEffect(() => {
    const el = region.current;
    if (!el) return;
    // not laid out (a test without layout): nothing yields
    const measure = () => {
      setRegionWidth(el.clientWidth > 0 ? el.clientWidth : null);
      setPlacedInBox(true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const placed = placeColumns(columns, tprefs.columns, regionWidth === null ? null : { box: regionWidth, widths });
  const yielded = placed.filter((p) => p.yielded).map((p) => p.column.id);
  const visible = placed.filter((p) => p.visible).map((p) => p.column as TableColumn<R>);
  const columnVisibility: VisibilityState = Object.fromEntries(placed.map((p) => [p.column.id, p.visible]));
  const columnDefs = useMemo<ColumnDef<R>[]>(() => columns.map((c) => ({ id: c.id, header: c.label, accessorFn: (row: R) => c.text?.(row) ?? "" })), [columns]);
  const pageRowsData = useMemo(() => pageIds.map((x) => byId.get(x)).filter((r): r is R => r !== undefined), [pageIds, byId]);
  // the view's handle (code-1): the rows this render draws, set in the commit's layout phase, so a view's effect after a
  // page turn reads the page it asked for
  const drawn = tableShown ? pageRowsData.map(rowId) : [];
  const focusedRow = (): string | null => {
    const at = document.activeElement;
    const tr = at instanceof Element ? at.closest<HTMLElement>("tr[data-row-id], tr[data-detail-for]") : null;
    if (!tr || !scroller.current?.contains(tr)) return null;
    return tr.dataset.rowId ?? tr.dataset.detailFor ?? null;
  };
  useImperativeHandle(props.handle, () => ({ pageRows: () => drawn, reveal: revealRowId, focused: focusedRow, selected: () => heldSelection }));
  const model = useReactTable({
    data: pageRowsData,
    columns: columnDefs,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => rowId(row),
    state: { columnVisibility, columnOrder: placed.map((p) => p.column.id) },
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
  });
  const leaf = model.getVisibleLeafColumns().map((c) => c.id);
  const ordered = leaf.map((x) => visible.find((c) => c.id === x)).filter((c): c is TableColumn<R> => c !== undefined);
  const shownColumns = ordered.map((c) => c.id);
  const slack = ordered.find((c) => c.width === undefined);
  const minWidth = tableMinWidth(ordered, widths);
  const changed = !sameColumns(columns, tprefs.columns) || !sameWidths(columns, stored) || tprefs.paged !== defaultPaged || sort?.id !== defaultSort?.id || sort?.desc !== defaultSort?.desc;
  const hl = (text: string | null | undefined): ReactNode => (text ? <Highlight text={text} tokens={toks} /> : null);
  const ctx: CellContext = { tokens: toks, hl };

  // ── toolbar ────────────────────────────────────────────────────────────────────────────────
  const items: ToolbarItem[] = [];
  if (presets.length)
    items.push({ id: "preset", kind: "sticky", values: [...presets.map((p) => `${PRESET_LABEL}: ${p.label}`), `${PRESET_LABEL}: ${CUSTOM_LABEL}`], node: <PresetSelect presets={presets} current={named} counts={result?.presetCounts} onChoose={(p) => setQuery({ filters: p.filters })} /> });
  items.push({
    id: "search",
    kind: "pinned",
    flex: true,
    node: <SearchBox value={rprefs.search} onChange={(v) => setQuery({ search: v })} placeholder={search.placeholder} history={tprefs.history} onCommit={(term) => setT({ history: pushHistory(tprefs.history, term) })} shortcut={searchShortcut} />,
  });
  for (const f of filters.filter((d) => !d.byPreset))
    items.push({
      id: `filter-${f.id}`,
      kind: "ordinary",
      // a folded value marks «…» only where the chosen «Вид» does not already name it (craft-3; table #14: no filter
      // acts unseen)
      active: Boolean(chosen[f.id]) && !named?.filters[f.id],
      // a filter's trigger hugs the value the user picked (table #11): no reserve
      node: <FilterControl def={f} value={chosen[f.id] ?? []} counts={result?.counts[f.id]} onChange={(v) => setQuery({ filters: { ...chosen, [f.id]: v } })} />,
    });
  // the right cluster: the view's facts, then «Свернуть все» where rows expand — always in its box (Strict 1)
  const collapse = detail && collapseAll ? <CollapseAll what={collapseAll} open={openState.length > 0} onCollapse={() => setOpen([])} /> : null;
  const end = toolbarEnd && collapse ? (
    <span className="flex items-center gap-2">
      {toolbarEnd}
      {collapse}
    </span>
  ) : (toolbarEnd ?? collapse);
  if (end) items.push({ id: "facts", kind: "pinned", end: true, node: end });
  items.push({
    id: "columns",
    kind: "pinned",
    end: !end,
    node: (
      <ColumnsMenu
        id={id}
        columns={columns}
        state={tprefs.columns}
        yielded={yielded}
        onChange={(c) => setT({ columns: c })}
        paged={tprefs.paged}
        onPagedChange={(paged) => setT({ paged })}
        changed={changed}
        // the sort goes with them (p4 craft-21): no column sorts by the list's own order, so nothing else brings it back
        onReset={() => {
          setT({ columns: null, widths: {}, paged: defaultPaged, sort: null });
          restart();
        }}
      />
    ),
  });

  // ── handlers ───────────────────────────────────────────────────────────────────────────────
  const rowsKit = usePrimitive(tableRows, {
    selected,
    onSelectedChange: setSelected,
    order: display,
    onRun: (rid: string) => {
      const row = byId.get(rid);
      if (row) runPinned(row);
    },
    onTurn: turn,
    onReveal: revealTr,
    onStop: setStop,
  });
  // after every render the rows hold one Tab stop, whatever the render added or dropped
  useLayoutEffect(() => rowsKit.api.sync());
  const onRowClick = (event: ReactMouseEvent<HTMLTableRowElement>, row: R) => {
    const rid = rowId(row);
    if (ownClick(event.target, event.currentTarget)) return;
    if (event.shiftKey || event.ctrlKey || event.metaKey) return rowsKit.api.pick(rid, event.nativeEvent);
    runPinned(row);
  };
  const lastWheel = useRef(-Infinity);
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!size || pg.pageCount <= 1 || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const gap = event.timeStamp - lastWheel.current;
    lastWheel.current = event.timeStamp;
    if (gap < WHEEL_GESTURE_GAP) return; // one step per gesture
    const el = event.currentTarget;
    if (event.deltaY > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && pg.page < pg.pageCount) goPage(pg.page + 1);
    else if (event.deltaY < 0 && el.scrollTop <= 0 && pg.page > 1) goPage(pg.page - 1);
  };
  const onContextMenu = (rid: string) => {
    setMenuFor(isSelected.has(rid) && selected.length > 1 ? selected : [rid]);
    rowsKit.api.roving.remember(rid);
  };

  // ── a row brought into view: to the top of the box, under the sticky header, so its detail shows (craft-1) ──
  // Only the table's own box scrolls: the page around it and the header above it stay where the user left them.
  const scrollToTop = (rid: string) => {
    const box = scroller.current;
    const tr = rowEls.current.get(rid);
    const head = box?.querySelector("thead");
    if (!box || !tr || !head) return;
    const by = tr.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
    if (by) box.scrollBy?.({ top: by });
  };
  const targetOnPage = target !== null && pageIds.includes(target);
  /** The link the scroll was taken for, and whether on its final layout: «по экрану» before its first measure is not. */
  const linkScrolled = useRef<{ target: string | null; final: boolean } | null>(null);
  const layoutFinal = !fillMode || fill !== null;
  useLayoutEffect(() => {
    // once per link: the row it names, on its page — and once more when «по экрану» first measures the box and the
    // page re-forms around it, so the scroll is taken on the final layout, not the 50-row one (p1 craft-1). A later
    // measure (a window resized) or page size the user picks leaves the box's scroll to the user (Strict 1).
    // a new link — or none, so the same link followed again later counts again — starts over
    if (linkScrolled.current?.target !== target) linkScrolled.current = null;
    if (!targetOnPage || !target) return;
    const taken = linkScrolled.current;
    if (taken && (taken.final || !layoutFinal)) return;
    linkScrolled.current = { target, final: layoutFinal };
    scrollToTop(target);
    // `size`: the measured page size is the layout's change; the scroll reads the DOM it produced
  }, [targetOnPage, target, size, layoutFinal]);
  const handledOpen = useRef<{ id: string } | null>(null);
  useLayoutEffect(() => {
    let rid = expanded.current;
    expanded.current = null;
    if (callerOpened && handledOpen.current !== callerOpened) {
      handledOpen.current = callerOpened;
      rid = callerOpened.id;
    }
    const box = scroller.current;
    const detailRow = rid && box ? [...box.querySelectorAll<HTMLElement>("tr[data-detail-for]")].find((tr) => tr.dataset.detailFor === rid) : null;
    if (!rid || !box || !detailRow) return;
    const end = box.getBoundingClientRect().top + box.clientTop + box.clientHeight;
    if (detailRow.getBoundingClientRect().bottom > end) scrollToTop(rid);
  });

  // ── the notice slot (design-17): held from a notice's first paint until the user closes it (craft-2) ────────
  // A live change that brings the row the address named takes the view's line away; the slot keeps its 28 px and says
  // the row arrived, with «Открыть» and «Закрыть», so the table under it never jumps. A notice its view drops while
  // the row is still missing — the address went another way — releases the slot.
  const [slotFor, setSlotFor] = useState<string | null>(null);
  if (notice && notice.id !== slotFor) setSlotFor(notice.id);
  const arrived = !notice && slotFor !== null && byId.has(slotFor) ? slotFor : null;
  if (!notice && slotFor !== null && arrived === null) setSlotFor(null);
  /** The slot's way out, the kit's own (code-2): the slot released, focus on the table's Tab stop. */
  const closeNotice = () => {
    setSlotFor(null);
    rowsKit.api.roving.focus(tabRow ?? undefined);
  };
  /** The arrived row «Открыть» brought in: opened, and focused once it renders on its page (the roving group's own
   * «focus a row about to render»). */
  const openArrived = (rid: string) => {
    setSlotFor(null);
    setOpened(rid);
    if (!openSet.has(rid)) setOpen([...openState, rid]);
    rowsKit.api.roving.focus(rid);
  };

  // ── the rows: the roving group's body, the row menu's area ─────────────────────────────────────
  const rowLines = tableShown
    ? model.getRowModel().rows.map((mrow) => {
        const row = mrow.original;
        const rid = mrow.id;
        const isOpen = Boolean(detail) && placedInBox && openSet.has(rid);
        const outside = held.outside.has(rid);
        const chosen = isSelected.has(rid);
        const mark = { ...(marks?.(row) ?? {}), target: rid === target || undefined };
        const mp = markProps(mark);
        const current = Boolean(onCurrentChange) && aside && rid === tabRow;
        const own = {
          ref: (el: HTMLTableRowElement | null) => {
            if (el) rowEls.current.set(rid, el);
            else rowEls.current.delete(rid);
          },
        };
        const line = (trigger: Record<string, unknown>) => (
            <tr
              {...(mergeProps(rowTrigger(trigger), own) as typeof own)}
              // a table row, whatever the trigger would be: the collapsible writes no role or Tab stop of its own over these
              role="row"
              aria-selected={chosen}
              data-row-id={rid}
              data-state={chosen ? "selected" : undefined}
              data-menu={menuOpen && menuFor.includes(rid) ? "" : undefined}
              data-outside={outside ? "" : undefined}
              data-edge={mp["data-edge"]}
              data-target={mp["data-target"]}
              data-current={current ? "" : undefined}
              // the roving group sets the stop's 0
              tabIndex={-1}
              onClick={(e) => onRowClick(e, row)}
              onContextMenu={() => onContextMenu(rid)}
              className={cn("h-8 hover:bg-muted data-[menu]:bg-muted data-[state=selected]:bg-muted", FOCUS_ROW, pin ? "cursor-pointer" : "cursor-default", isOpen && [OPEN_FRAME.muted, OPEN_FRAME.row], mp.className, current && CURRENT_MARK)}
            >
              <td
                data-no-row-click=""
                className={cn(MARGIN_CELL, "border-b")}
                onPointerDown={(e) => {
                  if (e.button === 0) startDrag(e, rid);
                }}
              >
                <KitCheckbox aria-label={`${SELECT_ROW}: ${rowTitle(row)}`} checked={chosen} tabStop={false} onCheckedChange={(_, details) => rowsKit.api.pick(rid, details.event as MouseEvent | undefined)} className={MARGIN_BOX} />
              </td>
              {ordered.map((c) => {
                const full = c.text?.(row) ?? undefined;
                return (
                  <td key={c.id} data-col={c.id} className={cn("border-b px-2 py-0 align-middle whitespace-nowrap", c.numeric && "text-right tabular-nums")}>
                    {c === slack && (outside || detail) ? (
                      <div className="flex min-w-0 items-center gap-1.5">
                        {detail && <ExpandMark open={isOpen} onToggle={() => toggleOpen(rid)} />}
                        <div className="min-w-0 flex-1 truncate" title={full ?? undefined}>
                          {c.cell(row, ctx)}
                        </div>
                        {outside && <OutOfFilter className="shrink-0" />}
                      </div>
                    ) : (
                      <div className="truncate" title={full ?? undefined}>
                        {c.cell(row, ctx)}
                      </div>
                    )}
                  </td>
                );
              })}
              {!slack && (
                <td className="border-b p-0 align-middle">
                  {(outside || detail) && (
                    <div className="flex items-center justify-end gap-1.5 px-2">
                      {outside && <OutOfFilter />}
                      {detail && <ExpandMark open={isOpen} onToggle={() => toggleOpen(rid)} />}
                    </div>
                  )}
                </td>
              )}
            </tr>
        );
        if (!detail) return <Fragment key={rid}>{line({})}</Fragment>;
        // a row that opens is ui-sdk's collapsible (code-4): the row its trigger — `aria-expanded`, `aria-controls` naming
        // the detail, focus back on the row when the detail closes with focus inside — and the detail row its panel. The
        // open rows stay the table's (the URL's); the root draws no element, so the one body keeps tanstack's rows, the
        // row menu's area and the sticky header as they are.
        return (
          <Collapsible key={rid} open={isOpen} render={(root) => <>{(root as { children?: ReactNode }).children}</>}>
            <CollapsibleTrigger render={(trigger) => line(trigger)} />
            <CollapsiblePanel
              render={(panel) => (
                <tr {...(panel as ComponentPropsWithRef<"tr">)} data-detail-for={rid}>
                  <td colSpan={ordered.length + (slack ? 1 : 2)} className={cn("border-b bg-muted p-0 whitespace-normal", rid === target ? OPEN_FRAME.target : OPEN_FRAME.muted, OPEN_FRAME.detail)}>
                    <div data-slot="row-detail" className="sticky left-0 px-4 py-3" style={boxWidth === null ? undefined : { width: boxWidth }}>
                      {detail(row, { columns: shownColumns })}
                    </div>
                  </td>
                </tr>
              )}
            />
          </Collapsible>
        );
      })
    : null;
  const tbody = usePart(
    rowsKit,
    "root",
    {},
    {
      children: rowLines,
      render: (part) => (
        <RowMenu rows={menuRows} requested={menuFor.length} title={rowTitle} noun={noun.forms} actions={allActions} pin={pin?.id ?? ""} onPin={(p) => setT({ pin: p })} onOpenChange={setMenuOpen} label={`Действия: ${label}`}>
          <tbody {...(part as ComponentPropsWithRef<"tbody">)} />
        </RowMenu>
      ),
    },
    "tbody",
  );

  // ── the body ───────────────────────────────────────────────────────────────────────────────
  let body: ReactNode;
  if (failed) body = <div className="flex size-full items-center justify-center rounded-md border p-4"><PartFailed what={failed.what} cause={failed.cause} gender={failed.gender} onRetry={failed.onRetry} /></div>;
  else if (!rows || !result) body = <Loading framed />;
  else if (!rows.length)
    body = (
      <div className="flex size-full items-center justify-center rounded-md border">
        {empty.form === "not-yet" ? <EmptyState form="not-yet" noun={noun.forms} step={empty.step} lead={empty.lead} subject={empty.subject} /> : <EmptyState form="never" noun={noun.forms} description={empty.description} />}
      </div>
    );
  else if (!display.length) {
    // a named view with filters of its own names itself and what fills it; its filters are the view, so only the
    // search is listed beside it (rules/ui → Conventions 16; improve-4). A view that holds rows the search alone hides
    // names the search as the cause, and its way out clears the search and keeps the view (craft-6). With a filter of
    // the user's own beside the view, that filter hid the rows: the plain form lists what the toolbar shows (design-3).
    const term = rprefs.search.trim();
    const hid = term && result.unsearched > 0 ? { search: term, count: result.unsearched } : undefined;
    const view = named && Object.keys(named.filters).length && sameFilters(named.filters, chosen) ? { label: named.label, fills: presetFills(named, filters), hid } : undefined;
    body = (
      <div className="flex size-full items-center justify-center rounded-md border">
        <EmptyState
          form="filtered"
          noun={noun.forms}
          filters={filterSummary(filters, view ? {} : chosen, rprefs.search, named)}
          view={view}
          onlySearch={Boolean(view?.hid)}
          onReset={() => setQuery(view?.hid ? { search: "" } : { filters: {}, search: "" })}
        />
      </div>
    );
  } else
    body = (
      // `@/ui`'s scroll box: the cue at its bottom while rows or a detail run past it (improve-3, code-29), and at its
      // right edge while a table wider than its box runs past it (craft-1) — each hidden at that scroll's end
      <ScrollBox
        ref={scroller}
        slot="table-scroll"
        cue={["bottom", "end"]}
        cueClassName="rounded-md"
        frameClassName="size-full"
        onWheel={onWheel}
        className="size-full scroll-pt-8 overflow-auto rounded-md border [scrollbar-gutter:stable]"
        // rows that take the arrow keys, open and are selected are a grid's, not a plain table's (p4 craft-11)
        inner={<table role={detail ? "treegrid" : "grid"} aria-multiselectable aria-label={label} className="w-full table-fixed border-separate border-spacing-0 text-sm" style={{ minWidth }} />}
      >
          <colgroup>
            <col className="w-margin" />
            {ordered.map((c) => (
              <col key={c.id} data-col={c.id} style={c.width === undefined ? undefined : { width: widths[c.id] }} />
            ))}
            {!slack && <col data-col="spacer" />}
          </colgroup>
          <thead className="sticky top-0 z-10 bg-background">
            <tr>
              <th className={cn(MARGIN_CELL, "h-8 border-b border-b-rule")}>
                <KitCheckbox aria-label={selectAllText(display.length, noun)} checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={(_, details) => rowsKit.api.selection.toggleAll({ reason: "item-press", event: details.event })} className={MARGIN_BOX} />
              </th>
              {ordered.map((c) => (
                <HeaderCell key={c.id} column={c} pastMark={Boolean(detail) && c === slack} sort={sort} onSort={() => setSort(nextSort(sort, c.id))} width={widths[c.id]} onResizeStart={startResize} onResizeKey={(delta) => setWidth(c, (widths[c.id] ?? 0) + delta)} onResizeReset={() => setWidth(c, null)} />
              ))}
              {!slack && <th className="h-8 border-b border-rule" aria-hidden="true" />}
            </tr>
          </thead>
          {tbody}
      </ScrollBox>
    );

  return (
    <div data-slot="data-table" onFocus={onFocusIn} onBlur={onFocusOut} className={cn("@container flex size-full min-h-0 flex-col gap-2", className)}>
      <AdaptiveToolbar items={items} label={`Фильтры: ${label}`} />
      {(notice || arrived !== null) && (
        <div data-slot="table-notice" className="flex h-7 shrink-0 items-center overflow-hidden text-sm whitespace-nowrap">
          {notice ? notice.line(closeNotice) : arrived !== null && <ArrivedLine noun={noun} id={arrived} onOpen={() => openArrived(arrived)} onClose={closeNotice} />}
        </div>
      )}
      <div ref={region} data-slot="table-region" className="relative min-h-0 flex-1">
        {body}
      </div>
      {/* on a closed run only the operator's own act takes a row out of the list, and only out of a filter of his own
          value: the strip stands while one acts, to place the row (p4 craft-4) */}
      {(!closed || filters.some((f) => f.byOperator && chosen[f.id])) && (
        <HeldStrip
          counts={held.counts}
          noun={noun}
          onApply={() => {
            placing.current = firstPlaced(frozenIds, resultIds);
            setFrozen({ key: queryKey, ids: resultIds });
          }}
          className="-mt-2 border-t-0"
        />
      )}
      <StatusBar
        counted
        closed={closed}
        noun={noun.forms}
        shown={result?.matched}
        total={result?.total}
        pager={result && size ? { page: pg.page, pageCount: pg.pageCount, onPage: (p) => goPage(p), pageSize: tprefs.pageSize, onPageSize: (s) => setT({ pageSize: s }) } : null}
        strip={result && counts ? counts(result.rows.filter((r) => !result.outside.has(rowId(r)))) : undefined}
        selected={{ count: heldSelection.length, noun, action: selectionAction && { label: selectionAction.label, run: () => selectionAction.run(heldSelection.map((x) => byId.get(x) as R)) } }}
        updatedAt={updatedAt}
        now={now}
        order={barOrder}
      />
    </div>
  );
}

/** The notice slot's line once the row its address named arrived (craft-2): one line like the not-found line it
 * replaces — the sentence truncating, whole in its title, the id in mono — then «Открыть» and «Закрыть», which keep
 * their boxes; a polite status, so a screen reader hears that the row came. */
function ArrivedLine({ noun, id, onOpen, onClose }: { noun: HeldNoun; id: string; onOpen: () => void; onClose: () => void }) {
  const { word, verb } = arrivedWords(noun);
  const text = arrivedText(noun, id);
  return (
    <p role="status" data-slot="notice-arrived" className="m-0 flex max-w-measure min-w-0 items-baseline gap-x-2">
      <span className="min-w-0 truncate" title={text}>
        {word} <span className="font-mono text-xs">{id}</span> {verb}.
      </span>
      <KitButton size="xs" onClick={onOpen}>
        {OPEN_LABEL}
      </KitButton>
      <KitButton size="xs" onClick={onClose}>
        {CLOSE}
      </KitButton>
    </p>
  );
}

/** The mark of a row that expands (ux 0: the row carries its own meaning): `@/ui`'s one `ExpandChevron` before the
 * row's name, turning as the detail opens — every row that opens in place says so the same way. The row itself is the
 * control — its click, Enter and «Открыть» in its menu; a click on the mark opens the detail whatever action is pinned. */
function ExpandMark({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <span aria-hidden="true" data-slot="row-expand" data-no-row-click="" onClick={onToggle} className="flex shrink-0">
      <ExpandChevron open={open} />
    </span>
  );
}

/** The cell's 8 px, the expand mark's 20 px box and the 6 px after it. */
const PAST_MARK = "pl-8.5";

interface HeaderCellProps<R> {
  column: TableColumn<R>;
  /** Its cells open with the row's expand mark: the header's text starts where theirs does (p4 craft-14). */
  pastMark: boolean;
  sort: SortSpec | null;
  onSort: () => void;
  width: number | undefined;
  onResizeStart: (event: ReactPointerEvent<HTMLElement>, column: ColumnLayout) => void;
  onResizeKey: (delta: number) => void;
  onResizeReset: () => void;
}

function HeaderCell<R>({ column, pastMark, sort, onSort, width, onResizeStart, onResizeKey, onResizeReset }: HeaderCellProps<R>) {
  const dir = sort?.id === column.id ? (sort.desc ? "desc" : "asc") : false;
  const sortable = Boolean(column.rank);
  const sortLabel = `Сортировать: ${column.label}`;
  // a glossary header is one Tab stop (craft-11): Enter or Space on its term — a click no pointer made (`detail` 0) —
  // sorts; a pointer's press on it asks for the glossary alone, and the pointer sorts by the icon beside it (design-8)
  const termSorts = column.glossary && sortable ? (event: ReactMouseEvent<HTMLDivElement>) => event.detail === 0 && (event.target as Element).closest("[data-slot=glossary-term]") && onSort() : undefined;
  return (
    <th
      data-col={column.id}
      aria-sort={dir === "desc" ? "descending" : dir === "asc" ? "ascending" : sortable ? "none" : undefined}
      className={cn("relative h-8 border-b border-rule px-2 text-left align-middle text-xs font-normal whitespace-nowrap text-muted-foreground", column.numeric && "text-right", pastMark && PAST_MARK)}
    >
      <div onClickCapture={termSorts} className={cn("flex min-w-0 items-center gap-1", column.numeric && "justify-end")}>
        {column.glossary ? (
          <>
            {/* the box that truncates the term clips at its padding edge: 4 px above and below hold the dotted
                underline's 4 px offset inside it, so the term keeps its mark (craft-4), centred in the 32 px header */}
            <GlossaryTooltip term={column.label} entries={column.glossary} label={sortable ? sortLabel : undefined} className="truncate py-1" />
            {sortable && (
              // the pointer's alone: out of the Tab order and of the accessibility tree — the term carries the name and
              // the sort (craft-2) —, so a press leaves the focus where it was; its target 24 px over the 16 px icon
              <Button {...SORT} tabIndex={-1} aria-hidden onMouseDown={(e) => e.preventDefault()} onClick={onSort} className="relative size-4 before:absolute before:-inset-1">
                {sortIcon(dir)}
              </Button>
            )}
          </>
        ) : sortable ? (
          <Button {...SORT} aria-label={sortLabel} onClick={onSort} className={cn("min-w-0 shrink gap-1", column.numeric && "flex-row-reverse")}>
            <span className="truncate">{column.label}</span>
            {sortIcon(dir)}
          </Button>
        ) : (
          <span className="truncate">{column.label}</span>
        )}
      </div>
      {column.resizable && width !== undefined && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`Ширина столбца «${column.label}»`}
          aria-valuenow={width}
          aria-valuemin={column.min}
          aria-valuemax={column.max}
          tabIndex={0}
          data-slot="resize-handle"
          onPointerDown={(e) => onResizeStart(e, column)}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={onResizeReset}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            onResizeKey(e.key === "ArrowRight" ? RESIZE_STEP : -RESIZE_STEP);
          }}
          className={cn("group/resize absolute inset-y-0 right-0 flex w-2 cursor-col-resize justify-end", FOCUS_OUTLINE)}
        >
          <span className="my-1.5 w-px bg-border group-hover/resize:w-0.5 group-hover/resize:bg-muted-foreground group-focus-visible/resize:w-0.5 group-focus-visible/resize:bg-ring group-active/resize:w-0.5 group-active/resize:bg-foreground" />
        </div>
      )}
    </th>
  );
}
