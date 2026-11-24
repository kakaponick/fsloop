// The finding rows that expand in place outside «Находки» (rules/ui → Tables 3, Conventions 8; ui → Keyboard): a
// report's findings in «Отчёты», the findings a unit closes in «Юниты» — one part, written once (code → No
// duplication). Each row is the compact `FindingRow` behind a chevron; it expands under itself into «Открыть в
// находках» and the shared article, several may stay open. The list is one flat list with one Tab stop: ↑/↓ move
// between the rows' chevrons, Enter opens or closes, the id's link is the mouse's — «Открыть в находках» in the open
// row is the keyboard's. A click on a row's own text toggles it; a link or a button inside it keeps its own action.
// An id the run names but does not hold reads «не найдена» in the row's place, with no chevron and no stop.
import { ChevronRightIcon } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import type { Finding, Run } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { Button, flatItem, FlatList, Hint, NotFound, OPEN_FRAME } from "@/ui";
import { ObjectLink } from "../app/links.tsx";
import { FindingArticle } from "./article.tsx";
import { FindingRow } from "./row.tsx";
import { findingToggle, OPEN_IN_FINDINGS } from "./words.ts";

type ListRun = Pick<Run, "findings" | "units" | "launches" | "journal"> & { key: string };

export interface ExpandingFindingsProps {
  run: ListRun;
  /** In order: a finding, or the id of one the run names but does not hold. */
  items: readonly (Finding | string)[];
  /** The list's name for assistive technology: «Находки отчёта». */
  label: string;
  /** The shared clock. */
  now: number;
  /** The list's own slot: «report-findings», «unit-closes». */
  slot: string;
  /** A hairline between rows, a muted hover and an open ground — a list on the page's paper; off for one that already
   * sits on the muted ground (a unit's detail), where the row's hover and the chevron's grounds are ink over muted. */
  ruled?: boolean;
  /** The unit whose detail holds the list: a row's state leaves it out (`FindingRow` → `host`). */
  unit?: string;
  /** The report whose reader holds the list (its launch id): an open finding of it leaves «отчёт» out of its fact line
   * (`FindingArticle` → `report`). */
  report?: string;
}

/** The chevron's hover and open grounds on the muted ground of a unit's detail: the ghost button's own are that same
 * muted and would show nothing there, so ink over it takes their place — a step off muted in both themes (craft-6). */
const ON_MUTED = "hover:bg-foreground/8 dark:hover:bg-foreground/8 aria-expanded:bg-foreground/8";

/** The ruled margin every list opens with (DESIGN.md → Layout, The margin column): 24 px, the rule on its right on every
 * row, its detail and a missing row, so it runs the list's full height; here it holds the row's chevron. */
const MARGIN = "flex self-stretch items-center justify-center border-r border-rule";
/** The margin's track, then the row 8 px after the rule: content starts at 32 px. */
const LINE = "grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2";

/** A click on a row's own text toggles it; a link or a button inside the row keeps its own action. */
const ownClick = (e: MouseEvent<HTMLElement>) => !(e.target as HTMLElement).closest("a, button");

export function ExpandingFindings({ run, items, label, now, slot, ruled = true, unit, report }: ExpandingFindingsProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const list = useRef<HTMLOListElement>(null);
  const base = useId();
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // the row's id link leaves the Tab order: one stop for the list
  useLayoutEffect(() => {
    for (const a of list.current?.querySelectorAll<HTMLElement>("[data-slot=finding-line] [data-slot=finding-row] a") ?? []) a.tabIndex = -1;
  });
  return (
    <FlatList label={label} onOpen={toggle}>
      <ol ref={list} role="list" data-slot={slot} className={cn("m-0 flex list-none flex-col p-0", ruled && "border-t")}>
        {items.map((item) => {
          if (typeof item === "string")
            return (
              <li key={item} data-finding={item} className={cn("min-w-0", ruled && "border-b")}>
                <span className={cn(LINE, "h-8 items-center pr-2")}>
                  <span data-slot="list-margin" className={MARGIN} />
                  <span className="min-w-0">
                    <NotFound kind="finding" id={item} />
                  </span>
                </span>
              </li>
            );
          const f = item;
          const isOpen = open.has(f.id);
          const panel = `${base}-${f.id.replace(/[^\w-]/g, "-")}`;
          const name = findingToggle(f.local, isOpen);
          return (
            <li key={f.id} data-finding={f.id} className={cn("min-w-0", ruled && "border-b")}>
              <div
                data-slot="finding-line"
                data-state={isOpen ? "open" : "closed"}
                onClick={(e) => ownClick(e) && toggle(f.id)}
                className={cn(LINE, "cursor-default items-center pr-2", ruled ? "hover:bg-muted" : "hover:bg-foreground/4", isOpen && [OPEN_FRAME.muted, OPEN_FRAME.row])}
              >
                <span data-slot="list-margin" className={MARGIN}>
                  <Hint label={name}>
                    <Button
                      size="icon-xs"
                      {...flatItem(f.id)}
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? panel : undefined}
                      aria-label={name}
                      onClick={() => toggle(f.id)}
                      className={cn("size-5", !ruled && ON_MUTED)}
                    >
                      <ChevronRightIcon aria-hidden="true" className={cn("transition-transform duration-(--duration-fast) ease-(--ease) motion-reduce:transition-none", isOpen && "rotate-90")} />
                    </Button>
                  </Hint>
                </span>
                <FindingRow run={run} finding={f} host={unit} />
              </div>
              {isOpen && (
                <div id={panel} data-slot="finding-detail" className={cn(LINE, OPEN_FRAME.muted, OPEN_FRAME.detail)}>
                  <span data-slot="list-margin" className={MARGIN} />
                  <div className="flex min-w-0 flex-col gap-2 pt-1 pr-4 pb-4">
                    <p className="m-0 flex justify-end">
                      <ObjectLink run={run} kind="finding" id={f.id} className="text-xs">
                        {OPEN_IN_FINDINGS}
                      </ObjectLink>
                    </p>
                    <FindingArticle run={run} finding={f} now={now} inRow report={report} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </FlatList>
  );
}
