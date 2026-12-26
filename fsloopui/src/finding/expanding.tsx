// The finding rows that expand in place outside «Находки» (rules/ui → Tables 3, Conventions 8; ui → Keyboard): a
// report's findings in «Отчёты», the findings a unit closes in «Юниты» — one part, written once (code → No
// duplication), composed of the list idiom's `ExpandRow` (code-5). Each row is the compact `FindingRow` behind the
// chevron in its margin; it expands under itself into «Открыть в находках» and the shared article, several may stay
// open. The list is one flat list with one Tab stop: ↑/↓ move between the rows' chevrons, Enter opens or closes, the
// id's link is the mouse's — «Открыть в находках» in the open row is the keyboard's. A click on a row's own text
// toggles it; a link or a button inside it keeps its own action. An id the run names but does not hold reads «не
// найдена» in the row's place, with no chevron and no stop.
import { useState } from "react";
import type { Finding, Run } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { CellCutsProvider, createCellCuts } from "@/table/cell-cut.tsx";
import { ExpandRow, flatItem, FlatList, MarginCell, NotFound, ROW_RULE } from "@/ui";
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
  /** A list on the page's paper, its rows ruled with a muted hover; off for one that already sits on the muted ground
   * (a unit's detail), where the rows take no rule and the row's hover and the chevron's grounds are ink over muted. */
  ruled?: boolean;
  /** The unit whose detail holds the list: a row's state leaves it out (`FindingRow` → `host`). */
  unit?: string;
  /** The report whose reader holds the list (its launch id): an open finding of it leaves «отчёт» out of its fact line
   * (`FindingArticle` → `report`). */
  report?: string;
}

export function ExpandingFindings({ run, items, label, now, slot, ruled = true, unit, report }: ExpandingFindingsProps) {
  // whether a row cut its sentence, for the detail it opens (`FindingArticle`)
  const [cuts] = useState(createCellCuts);
  return (
    <CellCutsProvider value={cuts}>
      <FlatList label={label}>
        <ol role="list" data-slot={slot} className="m-0 flex list-none flex-col p-0">
          {items.map((item) =>
            typeof item === "string" ? (
              <li key={item} data-finding={item} className="min-w-0">
                <span className={cn("flex h-8 items-center pr-2", ruled && ROW_RULE)}>
                  <MarginCell />
                  <span className="min-w-0 pl-2">
                    <NotFound kind="finding" id={item} />
                  </span>
                </span>
              </li>
            ) : (
              <li key={item.id} data-finding={item.id} className="min-w-0">
                <ExpandRow
                  {...flatItem(item.id)}
                  line={<FindingRow run={run} finding={item} host={unit} />}
                  toggle={(open) => findingToggle(item.local, open)}
                  ground={ruled ? "sheet" : "muted"}
                  detailSlot="finding-detail"
                  detail={
                    <div className="flex min-w-0 flex-col gap-2">
                      <p className="m-0 flex justify-end">
                        <ObjectLink run={run} kind="finding" id={item.id} className="text-xs">
                          {OPEN_IN_FINDINGS}
                        </ObjectLink>
                      </p>
                      <FindingArticle run={run} finding={item} now={now} inRow report={report} />
                    </div>
                  }
                />
              </li>
            ),
          )}
        </ol>
      </FlatList>
    </CellCutsProvider>
  );
}
