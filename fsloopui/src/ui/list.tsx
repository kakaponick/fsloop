// The list idiom of the world «Поля» (surfaces/shell.md → WORLD signature, table and list idiom; common.md → Design
// conventions): every flat list — the runs, the report rail, the conventions, the journal — opens each row and heading
// with one 24 px margin cell, ruled on its right, so the rule runs the list's full height and the eye scans one column
// for every row's state. A row is one, two or three lines at 32, 44 or 60 px; it is one link or one item of the
// `FlatList`, and nothing inside it takes focus. Its marks — the current row's pencil bar, the edge mark — are the
// caller's `markProps` on the row.
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import { useState, type ComponentPropsWithRef, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import type { Tone } from "../../shared/states.ts";
import { count as countText, num, ofCount, type Forms } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { openItemMenu } from "./flat-list.tsx";
import { FOCUS_ROW, markProps, OPEN_FRAME, type MarkState } from "./marks.tsx";
import { RunningText } from "./running-text.tsx";
import { Dot } from "./status-dot.tsx";

/** A line of a row: its text, or a node with the whole text for its title. */
export type ListLine = string | { text: ReactNode; title: string };

const textOf = (line: ListLine): ReactNode => (typeof line === "string" ? line : line.text);
const titleOf = (line: ListLine): string => (typeof line === "string" ? line : line.title);

/** The margin cell: 24 px, ruled on its right, the same on every row and heading. */
const MARGIN = "flex w-margin shrink-0 justify-center self-stretch border-r border-rule";

/** 4 + 20 + 16 + 16 + 4: one line 32, two 44, three 60. */
const HEIGHT = ["h-8", "h-11", "h-15"] as const;
const MIN_HEIGHT = ["min-h-8", "min-h-11", "min-h-15"] as const;

export interface ListRowProps extends Omit<ComponentPropsWithRef<"div">, "title" | "children"> {
  /** L1, sm 13/20: the row's name — a project, a pattern, a question — at 600. */
  name: ListLine;
  /** A short fact at L1's right («молчит · 32 д», «2 д»): it keeps its width, only the name truncates. */
  fact?: ReactNode;
  /** L2, xs 12/16 in ink-2. */
  second?: ListLine;
  /** L3, xs 12/16 in ink-3. */
  third?: ListLine;
  /** The row's state: its lead dot in the margin, centred on L1. None — a convention, a decision — leaves the margin
   * empty. */
  tone?: Tone;
  /** The open row of an `ExpandRow`: its lines wrap whole, with no title repeating them. */
  whole?: boolean;
  /** What the row is: a link (`<a href>`, the router's link), a collapsible's trigger; a `div` by default. */
  render?: RenderProp;
}

function Line({ line, ink, whole }: { line: ListLine; ink: string; whole: boolean }) {
  return (
    <span data-slot="list-line" className={cn("flex min-w-0 text-xs", ink, whole ? "min-h-4" : "h-4")}>
      <span title={whole ? undefined : titleOf(line)} className={cn("min-w-0", whole ? "break-words" : "truncate")}>
        {textOf(line)}
      </span>
    </span>
  );
}

export function ListRow({ name, fact, second, third, tone, whole = false, render, className, ...rest }: ListRowProps) {
  const count = 1 + (second !== undefined ? 1 : 0) + (third !== undefined ? 1 : 0);
  const pad = count === 1 ? "py-1.5" : "py-1";
  const children = (
    <>
      <span data-slot="list-margin" className={cn(MARGIN, pad)}>
        {tone && (
          <span className="flex h-5 items-center">
            <Dot tone={tone} />
          </span>
        )}
      </span>
      <span className={cn("flex min-w-0 flex-1 flex-col pr-3 pl-2", pad)}>
        <span data-slot="list-line" className={cn("flex min-w-0 items-baseline gap-2 text-sm", whole ? "min-h-5" : "h-5")}>
          <span title={whole ? undefined : titleOf(name)} className={cn("min-w-0 font-semibold text-foreground", whole ? "break-words" : "truncate")}>
            {textOf(name)}
          </span>
          {fact != null && <span className="ml-auto shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">{fact}</span>}
        </span>
        {second !== undefined && <Line line={second} ink="text-ink-2" whole={whole} />}
        {third !== undefined && <Line line={third} ink="text-muted-foreground" whole={whole} />}
      </span>
    </>
  );
  return renderElement(
    "div",
    { ...rest, "data-slot": "list-row", className: cn("flex w-full min-w-0 text-left hover:bg-muted", FOCUS_ROW, whole ? MIN_HEIGHT[count - 1] : HEIGHT[count - 1], className), children },
    render,
  );
}

export interface ExpandRowProps extends Omit<ListRowProps, "render" | "whole" | "onClick"> {
  /** What opens under the row: running text (a string), or the caller's blocks built from `RunningText`. */
  detail: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The current row or a link's target, the edge mark: closed, the row wears the mark; open, the frame takes the
   * target's pencil. */
  marks?: MarkState;
  /** The row's address menu around the row (`AddressMenu`, `Menu kind="context"`): a right click, the ContextMenu key
   * and Shift+F10 open it; Enter does not — it toggles the row. */
  menu?: (row: ReactElement) => ReactElement;
}

const isMenuKey = (event: KeyboardEvent) => event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");

/** A flat-list row that expands in place (rules/ui → Tables 3, Layout 5): the `ListRow` is the collapsible's trigger,
 * so a click, Enter and Space toggle it; the detail opens under it, inside the same margin, as running text within the
 * measure, and `OPEN_FRAME` runs round the row and the detail. Several rows may be open; opening moves nothing above
 * the clicked row (Strict 1), and the open row shows its lines whole. */
export function ExpandRow({ detail, open, defaultOpen = false, onOpenChange, marks = {}, menu, className, ...row }: ExpandRowProps) {
  const [own, setOwn] = useState(defaultOpen);
  const isOpen = open ?? own;
  const change = (next: boolean) => {
    if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  const ink = marks.target ? OPEN_FRAME.target : OPEN_FRAME.muted;
  const marked = markProps(marks);
  const trigger = (
    <CollapsibleTrigger
      render={(props) => (
        <ListRow
          {...row}
          {...props}
          whole={isOpen}
          data-edge={marked["data-edge"]}
          data-target={marked["data-target"]}
          className={cn(isOpen ? ["bg-muted", ink, OPEN_FRAME.row] : marked.className, className)}
          render={<button type="button" />}
        />
      )}
    />
  );
  return (
    <Collapsible open={isOpen} onOpenChange={change} className="flex min-w-0 flex-col">
      {menu ? (
        menu(
          <div
            data-slot="expand-row-line"
            className="flex min-w-0 flex-col"
            onKeyDown={(event) => {
              if (!isMenuKey(event)) return;
              event.preventDefault();
              openItemMenu(event.target as HTMLElement);
            }}
          >
            {trigger}
          </div>,
        )
      ) : (
        trigger
      )}
      <CollapsiblePanel className={cn("flex min-w-0", ink, OPEN_FRAME.detail)}>
        <span data-slot="list-margin" className={MARGIN} />
        <div className="min-w-0 flex-1 pt-1 pr-3 pb-4 pl-2">{typeof detail === "string" ? <RunningText text={detail} /> : detail}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

/** The heading's heights: a scroller passes the one it holds as `revealIn`'s (or `useReveal`'s) `head` and takes the
 * matching `scrollPad` class, so a reveal or a keyboard step lands a row at the heading's foot, never under it. */
export const GROUP_HEADING = {
  height: 28,
  withFact: 48,
  scrollPad: { plain: "scroll-pt-7", withFact: "scroll-pt-12" },
} as const;

export interface GroupHeadingProps {
  /** xs 600 in ink-2: the group's name, or a node that carries a glossary or a link. */
  label: ReactNode;
  /** The rows the group holds. */
  count: number;
  /** The rows a search or filter keeps: the count reads «shown из count». */
  shown?: number;
  /** The rows' noun, for the count's title («64 прогона», «1 из 64 прогонов»). */
  noun?: Forms;
  /** The group's shared fact, on a fixed 20 px second line inside the sticky box (the rail's result line). */
  fact?: string;
  /** The region's ground under the sticky box: the sheet, the sidebar's shell, or an overlay's raised ground. */
  ground?: "sheet" | "shell" | "raised";
  level?: 2 | 3 | 4;
  className?: string;
}

export function GroupHeading({ label, count, shown = count, noun, fact, ground = "sheet", level = 3, className }: GroupHeadingProps) {
  const Heading = `h${level}` as const;
  const narrowed = shown !== count;
  const title = noun && (narrowed ? `${num(shown)} ${ofCount(count, noun)}` : countText(count, noun));
  return (
    <div
      data-slot="group-heading"
      className={cn("sticky top-0 z-10 flex shrink-0 border-b border-rule", { sheet: "bg-background", shell: "bg-shell", raised: "bg-popover" }[ground], fact === undefined ? "h-7" : "h-12", className)}
    >
      <span data-slot="list-margin" className={MARGIN} />
      <div className="flex min-w-0 flex-1 flex-col pr-3 pl-2">
        <Heading className="m-0 flex min-h-0 flex-1 items-center gap-2 text-xs font-normal">
          <span className="min-w-0 truncate text-xs font-semibold text-ink-2">{label}</span>
          <span data-slot="group-count" title={title} className="ml-auto min-w-count shrink-0 text-right text-muted-foreground tabular-nums">
            {narrowed ? `${num(shown)} из ${num(count)}` : num(count)}
          </span>
        </Heading>
        {fact !== undefined && (
          <p title={fact} className="m-0 h-5 shrink-0 truncate text-xs text-muted-foreground">
            {fact}
          </p>
        )}
      </div>
    </div>
  );
}

/** A view's caption: one line of xs ink-3, first in the list's own scroller, on the content edge after the margin;
 * there from first paint and never wrapping — the caller's string is written to fit a 900 px viewport. */
export function ListCaption({ children, className }: { children: string; className?: string }) {
  return (
    <p data-slot="list-caption" className={cn("m-0 flex h-7 shrink-0 items-center", className)}>
      <span data-slot="list-margin" className={MARGIN} />
      <span title={children} className="min-w-0 flex-1 truncate pr-3 pl-2 text-xs text-muted-foreground">
        {children}
      </span>
    </p>
  );
}
