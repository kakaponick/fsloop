// Tabs with counts (rules/ui → Layout 4, Conventions 7; ui → Widths: tabs stay content-width, left-aligned) on
// ui-sdk's tabs: the views of a run and a report's sections. The strip is 40 px with a --rule line under it; every tab
// is sm in one weight — the chosen one in ink-1 with a 2 px pencil underline on that line, a tab that holds
// something in ink-2, a zero tab in ink-3 whole, its label with its «0» — so choosing a tab or a count turning from
// zero shifts nothing (Strict 1). Each count is tabular in ink-3 in a box three digits wide, so a live count never
// moves its neighbours. ←/→ move between tabs and choose them.
//
// A sticky strip is this component's own form, written once: the list pinned to the top of the region that scrolls
// it, on the page's ground, its height reserved, scrolling sideways when narrower than its tabs. The root then draws
// no box, so the list sticks within whatever scrolls its panels — a report's body — or the page. A sticky strip with
// `end` is one row instead — the list, then the page's own controls at its free right end, on the one rule line.
//
// A sticky strip with `overflow` never scrolls sideways: what does not fit folds from the right into «Ещё N», a menu of the
// folded tabs beside the list (table #14 — the packing is the toolbar's one module). The open tab and the tabs the
// caller keeps never fold, and every label left in the strip is whole. The strip measures its own room — the list
// and its «Ещё N» box together — and its tabs, and folds before the frame paints, so nothing shows clipped and then
// jumps (Strict 1).
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { count, num, type Forms } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { Button } from "./button.tsx";
import { Menu } from "./menu.tsx";
import { pack } from "./pack.ts";

export interface CountTab {
  value: string;
  label: string;
  /** Null when the count is not known yet: the box stays, empty. */
  count: number | null;
}

/** A count in its reserved box: tabular numerals in ink-3. A tab counts a whole view, and the largest runs hold over a
 * thousand findings, so its box is four digits wide, a third over the three of every other count (craft-5). */
export function TabCount({ n }: { n: number | null }) {
  return (
    <span data-slot="tab-count" className="inline-block min-w-[calc(var(--spacing-count)*4/3)] text-left text-muted-foreground tabular-nums">
      {n === null ? "" : num(n)}
    </span>
  );
}

/** The tabs' inks (surfaces/shell.md → WORLD tabs): a tab that holds something in ink-2, a zero tab in ink-3 whole;
 * the chosen tab, a zero one too, in ink-1 (`data-selected`). `tokens.test.ts` computes them from the token values. */
export const TAB_INK = "text-ink-2";
export const ZERO_TAB = "text-muted-foreground";
/** «Ещё N» reads as the tabs it folds. */
export const MORE_INK = TAB_INK;

/** «Ещё N» spoken whole: what the trigger folds, in the noun its caller passes — «Ещё 9 частей отчёта» (improve-5 (2)). */
export const moreTabsName = (n: number, noun: Forms): string => `${MORE_TABS} ${count(n, noun)}`;

/** A strip that folds what does not fit into «Ещё N». */
export interface TabsOverflow {
  /** The folded tabs' menu: «Другие части отчёта». */
  label: string;
  /** Tabs that never fold, besides the open one: «Файл отчёта», where an unread line sends the user. */
  keep?: readonly string[];
  /** What the tabs are, for the trigger's name «Ещё 9 частей отчёта» — a noun of `NOUNS` (shared/text.ts). */
  noun: Forms;
}

export interface CountTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  tabs: readonly CountTab[];
  /** The strip's name: «Разделы прогона». */
  label: string;
  /** `CountTabsContent` per tab, when the tabs own their panels. */
  children?: ReactNode;
  /** The strip stays at the top of what scrolls it (the shared sticky form above). */
  sticky?: boolean;
  /** The sticky strip's: what does not fit folds into «Ещё N» instead of scrolling sideways. With `end` the strip's own
   * row holds «Ещё N» before the controls (craft-10); without it the caller lays the strip in a row that wraps (`flex flex-wrap`) with its panels `basis-full` under it, as the reader; the list sizes itself
   * in that row, so `className` carries only its inset. */
  overflow?: TabsOverflow;
  /** The root's classes; with `sticky`, the strip's own (its inset), since the root draws no box. */
  className?: string;
  /** The sticky strip's: the page's own controls at its free right end, outside the tab list, keeping their width
   * while the tabs scroll sideways — the run page's «Модели агентов» and «Критики прогона» (craft-3). The strip is then
   * one row: the list and these, on its one rule line. `null` — none to show now: the row stays, so the tabs stand where
   * they will once there are some (craft-16). */
  end?: ReactNode;
}

/** The trigger's word: «Ещё 9» — the menu it opens names the parts. */
export const MORE_TABS = "Ещё";

/** The strip's own room: its list's padding, the gap between tabs, the «Ещё N» trigger's reserved box (w-16). */
export const FOLD = { padding: 6, gap: 4, trigger: 64 } as const;

/** The tabs that fold into «Ещё N» when the strip is narrower than its tabs: from the right, in markup order — the
 * kept ones never fold. `tabs` carry their measured widths, `strip` is the strip's room; every tab left in it shows
 * its label whole. */
export function foldTabs(tabs: readonly { id: string; width: number }[], keep: ReadonlySet<string>, strip: number): string[] {
  return pack(
    tabs.map((t) => ({ id: t.id, width: t.width, kind: keep.has(t.id) ? "pinned" : "ordinary" })),
    strip - FOLD.padding,
    { gap: FOLD.gap, overflow: FOLD.trigger },
  );
}

/** The strip: 40 px, a --rule line under it on which the chosen tab's underline sits. */
const STRIP = "flex h-10 items-stretch gap-1 border-b border-rule";
const TAB =
  "relative inline-flex h-full flex-none cursor-pointer items-center gap-1.5 px-2 text-sm font-normal whitespace-nowrap outline-none transition-colors duration-(--duration-fast) ease-(--ease) hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[selected]:text-foreground motion-reduce:transition-none after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-transparent data-[selected]:after:bg-pencil";
/** The sticky strip: on the page's ground at the top of what scrolls it, sideways when narrow. */
const STICKY_LIST = "sticky top-0 z-10 w-full max-w-full shrink-0 overflow-x-auto overflow-y-hidden bg-background";
/** A folding list in its caller's wrapping row: half the row at least, so it never collapses to nothing (u18 craft-1),
 * growing into what «Ещё N»'s box leaves on the strip's line — the panels wrap under both. */
const FOLDING_LIST = "w-auto min-w-0 grow basis-1/2";
/** «Ещё N» beside a sticky list: the same strip's ground, line and height. */
const STICKY_MORE = "sticky top-0 z-10 h-10 border-b border-rule bg-background";
/** A sticky strip with controls at its end: the row is the strip — its ground, its 40 px, its rule line — and the list
 * inside it takes what the controls leave, scrolling sideways when narrow. */
const STICKY_ROW = "sticky top-0 z-10 flex h-10 w-full max-w-full shrink-0 border-b border-rule bg-background";
/** The list stands a tab's own 8 px into the row's gutter, so its first label and underline start on the page's content
 * edge (craft-12). */
const ROW_LIST = "-ml-2 flex h-full min-w-0 flex-1 items-stretch gap-1 overflow-x-auto overflow-y-hidden";

export function CountTabs({ value, onValueChange, tabs, label, children, sticky = false, overflow, className, end }: CountTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  const [folded, setFolded] = useState<readonly string[]>([]);
  const hidden = new Set(sticky && overflow ? folded.filter((id) => id !== value) : []);
  const shown = tabs.filter((t) => !hidden.has(t.value));
  const ids = tabs.map((t) => t.value).join("|");
  const keepKey = overflow?.keep?.join("|") ?? "";
  const folding = sticky && overflow !== undefined;

  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !overflow || !folding) return;
    const measure = (sync: boolean) => {
      const own = el.getBoundingClientRect().width;
      if (own <= 0) return; // not laid out (hidden, or a test without layout): fold nothing
      const strip = own + (more.current?.getBoundingClientRect().width ?? 0);
      const triggers = el.querySelectorAll<HTMLElement>("[role=tab]");
      shown.forEach((t, i) => {
        const w = triggers[i]?.getBoundingClientRect().width ?? 0;
        if (w > 0) widths.current.set(t.value, w);
      });
      const next = foldTabs(
        tabs.map((t) => ({ id: t.value, width: widths.current.get(t.value) ?? 0 })),
        new Set([value, ...(overflow.keep ?? [])]),
        strip,
      );
      const apply = () => setFolded((prev) => (prev.join("|") === next.join("|") ? prev : next));
      // a resize commits before paint; inside this effect React already does
      if (sync) flushSync(apply);
      else apply();
    };
    measure(false);
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(el);
    if (more.current) observer.observe(more.current);
    return () => observer.disconnect();
    // the tab set, the fold and the open tab decide what is measured, not each render's arrays
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, folded, value, keepKey, folding]);

  const folds = tabs.filter((t) => hidden.has(t.value));
  const row = sticky && end !== undefined;
  const strip = (
    <TabsList ref={list} aria-label={label} data-sticky={sticky ? "" : undefined} className={row ? ROW_LIST : cn(STRIP, sticky && STICKY_LIST, folding && FOLDING_LIST, sticky && className)}>
      {shown.map((tab) => (
        <TabsTab key={tab.value} value={tab.value} className={cn(TAB, tab.count === 0 ? ZERO_TAB : TAB_INK)}>
          {tab.label}
          <TabCount n={tab.count} />
        </TabsTab>
      ))}
    </TabsList>
  );
  const foldedTabs = overflow && folds.length > 0 && (
    // in the page's row the row draws the strip's ground, height and rule
    <div ref={more} data-slot="tabs-more" className={cn("flex w-16 shrink-0 items-center pl-1", !row && STICKY_MORE)}>
      <Menu label={overflow.label} groups={[folds.map((t) => ({ id: t.value, label: t.count === null ? t.label : `${t.label} ${num(t.count)}`, onSelect: () => onValueChange(t.value) }))]}>
        <Button variant="ghost" size="sm" aria-label={moreTabsName(folds.length, overflow.noun)} className={cn("w-full px-2 hover:text-foreground", MORE_INK)}>
          <span>{MORE_TABS}</span> <span className="tabular-nums">{num(folds.length)}</span>
        </Button>
      </Menu>
    </div>
  );
  return (
    <Tabs value={value} onValueChange={(next) => next !== null && onValueChange(next)} className={cn(sticky ? "contents" : className)}>
      {row ? (
        <div data-slot="tabs-row" className={cn(STICKY_ROW, className)}>
          {strip}
          {foldedTabs}
          {end !== null && (
            <div data-slot="tabs-end" className="flex shrink-0 items-center gap-4 pl-4">
              {end}
            </div>
          )}
        </div>
      ) : (
        <>
          {strip}
          {foldedTabs}
        </>
      )}
      {children}
    </Tabs>
  );
}

export { TabsPanel as CountTabsContent };
