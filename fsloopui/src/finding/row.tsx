// The compact read-only finding row (j12): one line per finding where another view lists findings — a unit's
// findings in «Юниты», a report's in «Отчёты». Severity · id as a link to the finding in «Находки» · its first
// sentence · its state; the same parts as the findings table's cells, so a finding reads the same everywhere. Each
// fixed column is as wide as its widest real value (table #10; craft-10, verdict-3 craft-1): the severity «critical»
// after its dot, a local id of ten mono characters («improve-14»), the state with a three-character unit («исправлена ·
// u12»); the sentence takes the slack and truncates, its whole text in the title (rules/ui → Tables 5). In one
// report's list the id is the report's own («craft-6»); where the rows come from several reports — a unit's
// «Закрывает» — it is the run's compact id that tells them apart (craft-7, `FindingId`), whole at `ID_CHARS` mono
// characters (assess craft-2). The sentence is a measured cell, so the open row's detail knows whether it was cut.
import type { Finding, Run } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { CutCell } from "@/table/cell-cut.tsx";
import { codeLine } from "@/ui";
import { ObjectLink } from "../app/links.tsx";
import { FindingId, SeverityCell, StateCell, stateTextIn } from "./cells.tsx";

type RowRun = Pick<Run, "findings" | "units" | "launches" | "journal"> & { key: string };

/** Severity · id · sentence · state: the local id's column, or the run's compact id's. */
const GRID = { local: "grid-cols-[3.75rem_4.5rem_minmax(0,1fr)_7.75rem]", run: "grid-cols-[3.75rem_11.75rem_minmax(0,1fr)_7.75rem]" } as const;

/** `host` — the unit whose detail lists the row: its rows come from several reports, so the id is the run's
 * (`FindingId`), and its state leaves that unit out («исправлена», not «исправлена · u22»), since the page already
 * names it (ux 2). */
export function FindingRow({ run, finding: f, host, className }: { run: RowRun; finding: Finding; host?: string; className?: string }) {
  // the critic's inline code in mono, the plain text in the title — the findings table's sentence cell (craft-4)
  const sentence = codeLine(f.summary);
  return (
    <div data-slot="finding-row" className={cn("grid h-8 items-center gap-x-1.5", host ? GRID.run : GRID.local, className)}>
      <SeverityCell finding={f} />
      <span className="min-w-0 truncate" title={f.id}>
        <ObjectLink run={run} kind="finding" id={f.id}>
          {host ? <FindingId id={f.id} /> : <span className="font-mono text-xs">{f.local}</span>}
        </ObjectLink>
      </span>
      <span className="min-w-0" title={sentence.title}>
        <CutCell id={f.id}>{sentence.text}</CutCell>
      </span>
      <span className="min-w-0" title={stateTextIn(f, host)}>
        <StateCell finding={f} host={host} />
      </span>
    </div>
  );
}
