// «Развернуть все <noun>» / «Свернуть все <noun>» (the design check of pass 4; ux 6: a set the user means to read is
// never opened one item at a time): one control over a flat list whose rows open in place — «Соглашения», «Журнал» — in
// the toolbar's right cluster, an icon-only 28 px button. With no row open it opens every row the list draws; with any
// open it closes them all, as the tables' `CollapseAll` does. Its name says what the next press does. A list that
// draws no row — a search that keeps none — leaves it nothing to do: its box stays, empty (Strict 1).
import { ListChevronsDownUpIcon, ListChevronsUpDownIcon } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import { GROUP_HEADING, Hint, listStop } from "@/ui";
import { collapseAllLabel } from "./collapse-all.tsx";
import { KitButton } from "./controls.tsx";

export const expandAllLabel = (what: string): string => `Развернуть все ${what}`;

export interface ExpandAllProps {
  /** The rows' noun after «все»: «соглашения», «решения». */
  what: string;
  /** The keys of the rows the list draws now: all of them, or those a search keeps. */
  rows: readonly string[];
  /** The rows open, and the call that sets them (`useOpenRows`). */
  opened: ReadonlySet<string>;
  onChange: (open: ReadonlySet<string>) => void;
  /** The list's scroller. */
  list: RefObject<HTMLElement | null>;
}

/** A row and where its line stands on screen before the press. */
interface Place {
  row: HTMLElement;
  top: number;
}

/** The row that keeps its place: the one the operator was on — the list's Tab stop —, else the first in view. A row
 * counts with its open detail; one whose own line is above the view keeps the heading's foot. */
function placeOf(list: HTMLElement): Place | null {
  const view = list.getBoundingClientRect();
  const foot = view.top + GROUP_HEADING.height;
  const inView = (row: HTMLElement) => {
    const box = (row.closest("[data-slot=collapsible]") ?? row).getBoundingClientRect();
    return box.bottom > foot && box.top < view.bottom;
  };
  const stop = listStop(list);
  const row = stop && inView(stop) ? stop : [...list.querySelectorAll<HTMLElement>("[data-flat-item]")].find(inView);
  return row ? { row, top: Math.max(row.getBoundingClientRect().top, foot) } : null;
}

export function ExpandAll({ what, rows, opened, onChange, list }: ExpandAllProps) {
  const open = rows.some((key) => opened.has(key));
  const watch = useRef<MutationObserver | null>(null);
  useEffect(() => () => watch.current?.disconnect(), []);

  const press = () => {
    const box = list.current;
    const place = box && placeOf(box);
    watch.current?.disconnect();
    if (box && place) {
      // ui-sdk drops a closing panel after the render that closed it, so the place is kept on the list's own changes —
      // each before the next paint — until the last panel is gone
      watch.current = new MutationObserver((_, self) => {
        if (place.row.isConnected) box.scrollTop += place.row.getBoundingClientRect().top - place.top;
        if (!open || !box.querySelector("[data-slot=collapsible-panel]")) self.disconnect();
      });
      watch.current.observe(box, { subtree: true, childList: true });
    }
    onChange(open ? new Set() : new Set([...opened, ...rows]));
  };
  const label = open ? collapseAllLabel(what) : expandAllLabel(what);
  return (
    <span data-slot="expand-all" className="inline-flex size-7 shrink-0">
      {rows.length > 0 && (
        <Hint label={label}>
          <KitButton size="icon-sm" aria-label={label} onClick={press}>
            {open ? <ListChevronsDownUpIcon aria-hidden="true" /> : <ListChevronsUpDownIcon aria-hidden="true" />}
          </KitButton>
        </Hint>
      )}
    </span>
  );
}
