// «Юниты» (PRODUCT.md → Surfaces; surfaces/shell.md → VIEWS «Юниты»): every unit of the run in one table of the
// «Поля» idiom under the full table contract — the ruled margin with the selection, then the state that leads, then
// what the unit does, taking the slack; «Вид», the pass filter, search, sort, selection, the row menu — each row
// expanding in place into the unit's outcome and facts — its whole title first where the row's cell cuts it —, the findings it closes, its agent launches and its
// checks. What waits leads the default order: blocked and waiting units, then those in work, then the rest. The
// distribution by state is the status bar's counts strip. The findings no unit takes are «Находки»' own (its «Вид»
// counts the candidates), never a fact of this view (craft-2).
//
// The URL holds the open unit (`unit=`), replaced on expand; filters, search and sort are the table's view state in
// the browser (rules/ui → Conventions 12). A link to a unit expands, scrolls to and marks it, «вне фильтра» when the
// filters hide it.
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { NOUNS } from "../../../shared/text.ts";
import { MissingLine, VIEW_FRAME, type HeldNoun } from "@/ui";
import { CellCutsProvider, copyAction, createCellCuts, DataTable, type BarOrder, type Preset, type RowAction, type TableNotice } from "@/table";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { countFindings } from "@/finding/facets.ts";
import { openFindings } from "@/finding/open.ts";
import { useNow } from "../../app/clock.tsx";
import { useUpdatedAt } from "../../app/live.tsx";
import { isoOf } from "../../app/time.ts";
import type { LoadedRun, ViewProps } from "../index.ts";
import { columnsFor } from "./columns.tsx";
import { UnitDetail } from "./detail.tsx";
import { useUnitMarks } from "./marks.ts";
import { allCommitted, checksOf, DEFAULT_SORT, emptyFor, filtersFor, PRESETS, SEARCH, statesOf, stripStates, unitRows, unitsFailure, UNITS_TABLE, unitStrip, type UnitRow } from "./query.ts";
import { OPEN_FINDINGS, tableLabel, UNITS_PART } from "./words.ts";

const NOUN: HeldNoun = { forms: NOUNS.unit, gender: "m" };
const rowId = (u: UnitRow) => u.id;
const rowTitle = (u: UnitRow) => `${u.id} — ${u.title}`;

export function UnitsView({ run }: ViewProps) {
  // a run of its own: the open rows and the held order never cross to another run
  return <Units key={run.key} run={run} />;
}

/** The status bar's order on this view (rules/ui → Strict 1): the counts strip alone at the start, so a state a live
 * change brings appends at its end; packed at the right end, «3 из 42 юнитов», which a search or a filter brings, then
 * the selection's reserved place and the data's age — it comes and goes into the slack and moves none of them. */
export const BAR_ORDER: BarOrder = { start: ["paging"], end: ["shown", "selected", "age"] };

/** No «Вид»: a closed run whose units are all committed (a module-level constant, as the table asks). */
const NO_PRESETS: readonly Preset[] = [];

function Units({ run }: { run: LoadedRun }) {
  const now = useNow();
  const updated = useUpdatedAt();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const edge = useUnitMarks(run.version, run.units, now);

  const rows = useMemo(() => unitRows(run), [run]);
  // the column set of the first read, «Проход» and its filter with it: a pass a live change brings inserts nothing
  // under the reader (Strict 1; code-15); the next open of the view reads the run again
  const [columns] = useState(() => columnsFor(run));
  // the titles the rows' cells cut, measured on the cells as a unit opens (craft-4)
  const [cuts] = useState(createCellCuts);
  const withPass = columns.some((c) => c.id === "pass");
  // a closed run whose units are all committed draws neither «Состояние» nor «Вид» (distill: ux 2, ux 0 rung 2) — held
  // from the opening, so a run that closes under the operator takes neither away (Strict 1; design-11). With no «Вид» a
  // state a browser kept filters nothing (`normalizeFilters`).
  const [presets] = useState(() => (allCommitted(run) ? NO_PRESETS : PRESETS));
  const filters = useMemo(() => filtersFor(run, withPass), [run, withPass]);
  const empty = useMemo(() => emptyFor(run), [run]);
  // the strip's entries: the states of the first read in the map's order, then each new one at the end (Strict 1)
  const [seen, setSeen] = useState(() => statesOf(run.units));
  const states = stripStates(seen, run.units);
  if (states !== seen) setSeen([...states]);
  const failure = unitsFailure(run);

  // ── the URL: the open unit ─────────────────────────────────────────────────────────────────────
  const param = params.get("unit");
  const holds = (id: string | null): id is string => id !== null && run.units.some((u) => u.id === id);
  const [link, setLink] = useState(() => ({ param, target: holds(param) ? param : null }));
  const [written, setWritten] = useState<string | null>(null);
  const [open, setOpen] = useState<string[]>(() => (holds(param) ? [param] : []));
  if (param !== link.param) {
    // a link from elsewhere opens its unit; the param this view wrote on an expand is only remembered
    if (param !== written) {
      setLink({ param, target: holds(param) ? param : null });
      if (holds(param) && !open.includes(param)) setOpen([...open, param]);
    } else setLink({ ...link, param });
  }
  const onOpenChange = (ids: string[]) => {
    setOpen(ids);
    const last = ids.at(-1) ?? null;
    setWritten(last);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (last) next.set("unit", last);
        else next.delete("unit");
        return next;
      },
      { replace: true },
    );
  };

  // ── the row menu (table #4; the design check's items) ──────────────────────────────────────────
  const actions = useMemo<RowAction<UnitRow>[]>(
    () => [
      {
        id: "open-findings",
        label: OPEN_FINDINGS,
        scope: "single",
        group: 1,
        // an item whose object the row lacks is not listed (table #4; the product has no disabled action)
        hidden: (rs) => !rs[0] || countFindings(run.findings, { unit: [rs[0].id] }) === 0,
        run: (rs) => {
          if (rs[0]) openFindings(run.key, { unit: [rs[0].id] }, navigate);
        },
      },
      copyAction<UnitRow>("copy-id", "id", (u) => u.id, "both", 2),
      { ...copyAction<UnitRow>("copy-sha", "коммит", (u) => u.sha, "both", 2), hidden: (rs) => rs.every((u) => !u.sha) },
      { ...copyAction<UnitRow>("copy-brief", "путь брифа", (u) => u.brief, "both", 2), hidden: (rs) => rs.every((u) => !u.brief) },
      { ...copyAction<UnitRow>("copy-tree", "путь рабочей копии", (u) => u.tree, "both", 2), hidden: (rs) => rs.every((u) => !u.tree) },
    ],
    [run, navigate],
  );

  // an address the run does not hold: the one not-found line in the table's notice slot under its toolbar, with the
  // run's units (improve-13, design-17); «Закрыть» drops `unit=`, and the kit's `close` puts focus on the table's Tab
  // stop (code-2)
  const missing = param !== null && !holds(param) ? param : null;
  const unitIds = useMemo(() => run.units.map((u) => u.id), [run.units]);
  const notice: TableNotice | null = missing
    ? {
        id: missing,
        line: (close) => (
          <MissingLine
            kind="unit"
            id={missing}
            ids={unitIds}
            slot="unit-missing"
            onClose={() => {
              setParams(
                (prev) => {
                  const next = new URLSearchParams(prev);
                  next.delete("unit");
                  return next;
                },
                { replace: true },
              );
              close();
            }}
          />
        ),
      }
    : null;

  return (
    <div data-slot="units-view" className={VIEW_FRAME}>
      <CellCutsProvider value={cuts}>
        <DataTable<UnitRow>
          id={UNITS_TABLE}
          runKey={run.key}
          label={tableLabel(run.id)}
          rows={rows}
          failed={failure ? { what: UNITS_PART, cause: failure.cause } : null}
          rowId={rowId}
          rowTitle={rowTitle}
          noun={NOUN}
          columns={columns}
          filters={filters}
          presets={presets}
          search={SEARCH}
          actions={actions}
          // the commit where the row does not show it — «Коммит» yields at 900 or the user hid it (craft-1)
          detail={(u, at) => <UnitDetail run={run} unit={u} checks={checksOf(u)} now={now} commitInRow={at.columns.includes("sha")} />}
          defaultSort={DEFAULT_SORT}
          defaultPaged={false}
          empty={empty}
          // the counts strip (table #8): every state the run's units have been in since the view opened, a state the
          // filters or a live change empty a muted 0 in its place; where the bar's room cannot hold them whole, the «Вид»
          // groups, then the groups that fit and «ещё N юнитов» — each entry worded, each count whole (p2 craft-1, craft-2);
          // none while the units have held one state only (craft-3)
          counts={(kept) => unitStrip(states, kept)}
          barOrder={BAR_ORDER}
          // the kit's «Свернуть все юниты», blocked with the same reason as in «Находки» (improve-4; design-11)
          collapseAll="юниты"
          notice={notice}
          open={open}
          onOpenChange={onOpenChange}
          target={link.target}
          marks={(u) => ({ edge: edge(u.id) })}
          updatedAt={isoOf(updated)}
          now={now}
          closed={run.closed === true}
          className="min-h-0 flex-1"
        />
      </CellCutsProvider>
    </div>
  );
}
