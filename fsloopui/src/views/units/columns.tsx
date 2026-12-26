// The units table's columns in the «Поля» table idiom (surfaces/shell.md → WORLD table idiom, VIEWS «Юниты»): after
// the margin the state leads — dot and word, «state · age · cause» —, then the unit, then «Что делает», the one
// width-free column, taking the slack, then the commit and what the unit closes. Each fixed column is as wide as its
// header — the label at the platform face, its sort control and the cell's padding (table #10; `headerFits` in
// view.test.tsx holds each) — and its ordinary value; «Состояние» is the one a long cause may widen.
//
// «Что делает» never narrows below the typical title (craft-3): where the box is narrower, the ranked columns yield to it
// through the kit's `placeColumns` — a column the user showed first, then «Проход», the commit, and «Закрывает» last.
// At 900 a closed run keeps both; an open run, whose state carries its age, gives up the commit, which the opened unit
// then names (design-9). The state, the unit and the title never yield.
//
// A column that says one thing on every row is out of the set a view opens with (ux 2): «Проход» of a one-pass run,
// «Состояние» of a closed run whose units all hold one state. It is out, never `hidden`: visibility is stored for every
// run's table (design-11).
//
// What a unit closes is a plain count under its header (cand-2): a click on one is the row's own and opens the
// unit's «Закрывает»; «Находки» filtered by the unit is the row menu's «Открыть находки юнита».
import type { ReactNode } from "react";
import { UNIT_STATE } from "../../../shared/states.ts";
import { count, NOUNS } from "../../../shared/text.ts";
import { CountLink, Dash, glossaryFrom, StatusDot } from "@/ui";
import { CutCell, type TableColumn } from "@/table";
import { useNow } from "../../app/clock.tsx";
import type { Run } from "../../../shared/model.ts";
import { holdsOneState, passesOf, stateDetail, stateText, waitRank, type UnitRow } from "./query.ts";
import { AGE_ENTRY, LAUNCHES_ENTRY, MAJOR_ENTRY, PASS_ENTRY } from "./words.ts";

/** The state words a new reader cannot read alone, in the map's order, and what the age after them counts. */
export const STATE_GLOSSARY = [...glossaryFrom(UNIT_STATE, ["drafted", "ready", "verify", "debug", "land", "blocked"]), AGE_ENTRY];

/** «Что делает» at its floor: the median title of the real largest run (tga/a098a7d4, 39 units) — 382 px at the
 * body face — with its cell's padding, the expand mark and its gap (38 px). Below it the ranked columns yield. */
export const TITLE_MIN = 420;

/** «Состояние» at its ordinary value with the dot, its gap and the padding (craft-1): a closed run's bare word, the
 * widest «готов к работе»; an open run's word with its age, «проверяется · 3 мин». A longer cause truncates. */
export const STATE_WIDTH = { closed: 128, open: 168 } as const;

/** The sha as the row shows it: its first 8 characters. */
export const shortSha = (sha: string): string => sha.slice(0, 8);

// ── the cells ─────────────────────────────────────────────────────────────────────────────────

function StateCell({ unit }: { unit: UnitRow }) {
  const now = useNow();
  return <StatusDot state={UNIT_STATE[unit.state]} detail={stateDetail(unit, now)} truncate />;
}

function CommitCell({ unit, hl }: { unit: UnitRow; hl: (text: string) => ReactNode }) {
  if (!unit.sha) return <Dash />;
  return (
    <span className="font-mono text-xs">
      {hl(shortSha(unit.sha))}
      {unit.moreCommits > 0 && <span className="text-muted-foreground"> +{unit.moreCommits}</span>}
    </span>
  );
}

const stateColumn = (width: number): TableColumn<UnitRow> => ({
  id: "state",
  label: "Состояние",
  width,
  resizable: true,
  min: 112,
  max: 480,
  rank: waitRank,
  glossary: STATE_GLOSSARY,
  cell: (u) => <StateCell unit={u} />,
  text: (u) => stateText({ ...u, since: undefined }, 0),
});

const AFTER_STATE: readonly TableColumn<UnitRow>[] = [
  { id: "id", label: "Юнит", width: 68, primary: true, rank: (u) => u.id, cell: (u, c) => <span className="font-mono text-xs">{c.hl(u.id)}</span>, text: (u) => u.id },
  { id: "title", label: "Что делает", min: TITLE_MIN, cell: (u, c) => <CutCell id={u.id}>{c.hl(u.title)}</CutCell>, text: (u) => u.title },
  // no rank: a sha's hex digits order nothing (craft-6)
  { id: "sha", label: "Коммит", width: 88, yields: 4, cell: (u, c) => <CommitCell unit={u} hl={c.hl} />, text: (u) => (u.commits.length ? u.commits.join(", ") : u.sha) },
  // «Закрывает: 25 major+» — the header names the relation, the cell its severity (craft-3); the minor ones wait in the menu
  {
    id: "major",
    label: "Закрывает",
    width: 104,
    numeric: true,
    yields: 5,
    rank: (u) => u.majorUp,
    glossary: [MAJOR_ENTRY],
    cell: (u) => <CountLink count={u.majorUp} suffix={MAJOR_ENTRY.value} />,
    text: (u) => `${count(u.majorUp, NOUNS.finding)} critical и major`,
  },
  { id: "minor", label: "Закрывает minor", width: 144, numeric: true, hidden: true, yields: 1, rank: (u) => u.minor, cell: (u) => <CountLink count={u.minor} />, text: (u) => String(u.minor) },
  // on the real largest run 35 of 39 units read «1», and the opened unit lists its launches: in the columns menu (distill)
  { id: "launches", label: "Запуски", width: 88, numeric: true, hidden: true, yields: 2, rank: (u) => u.launchCount, glossary: [LAUNCHES_ENTRY], cell: (u) => u.launchCount, text: (u) => String(u.launchCount) },
  { id: "pass", label: "Проход", width: 80, numeric: true, yields: 3, rank: (u) => u.pass, glossary: [PASS_ENTRY], cell: (u) => u.pass, text: (u) => `проход ${u.pass}` },
];

/** Every column, an open run's state width. */
export const COLUMNS: readonly TableColumn<UnitRow>[] = [stateColumn(STATE_WIDTH.open), ...AFTER_STATE];
const CLOSED: readonly TableColumn<UnitRow>[] = [stateColumn(STATE_WIDTH.closed), ...AFTER_STATE];

/** The columns a view of the run opens with and holds (index.tsx; Strict 1, code-15): «Состояние» at its ordinary value
 * for a closed or an open run, and only where the run can tell units apart by it; «Проход» only where the run has more
 * than one, as its filter (query.ts → `filtersFor`). */
export function columnsFor(run: Pick<Run, "units" | "closed">): readonly TableColumn<UnitRow>[] {
  const same = [...(holdsOneState(run) ? ["state"] : []), ...(passesOf(run.units).length > 1 ? [] : ["pass"])];
  return (run.closed === true ? CLOSED : COLUMNS).filter((c) => !same.includes(c.id));
}
