// The units table's columns in the «Поля» table idiom (surfaces/shell.md → WORLD table idiom, VIEWS «Юниты»): after
// the margin the state leads — dot and word, «state · age · cause» —, then the unit, then «Что делает», the one
// width-free column, taking the slack, then the commit and the counts. Each fixed column is as wide as its header —
// the label at the platform face, its sort control and the cell's padding (table #10; `headerFits` in view.test.tsx
// holds each) — and its widest ordinary value; «Состояние» is the one a long cause may widen.
//
// «Что делает» never narrows below the typical title (craft-3): where the box is narrower, the low-value numeric
// columns yield to it first, by rank, through the kit's `placeColumns` — «Запуски», «Проход», «minor», «major+», the
// commit last; the state, the unit and the title never do. A run of one pass draws no «Проход»: it would read «1» on
// every row (ux 2).
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { UNIT_STATE } from "../../../shared/states.ts";
import { CountLink, Dash, glossaryFrom, StatusDot } from "@/ui";
import type { TableColumn } from "@/table";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { MAJOR_UP, type FindingFilter } from "@/finding/facets.ts";
import { openFindings } from "@/finding/open.ts";
import { useNow } from "../../app/clock.tsx";
import { runPath } from "../../app/routes.ts";
import type { Run } from "../../../shared/model.ts";
import { passesOf, stateDetail, stateText, waitRank, type UnitRow } from "./query.ts";
import { AGE_ENTRY, LAUNCHES_ENTRY, MAJOR_ENTRY, MINOR_ENTRY, PASS_ENTRY } from "./words.ts";

/** The state words a new reader cannot read alone, in the map's order, and what the age after them counts. */
export const STATE_GLOSSARY = [...glossaryFrom(UNIT_STATE, ["drafted", "ready", "verify", "debug", "land", "blocked"]), AGE_ENTRY];

/** «Что делает» at its floor: the median title of the real largest run (tga/a098a7d4, 39 units) — 382 px at the
 * body face — with its cell's padding, the expand mark and its gap (38 px). Below it the ranked columns yield. */
export const TITLE_MIN = 420;

/** The sha as the row shows it: its first 8 characters. */
export const shortSha = (sha: string): string => sha.slice(0, 8);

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

/** A count of the unit's findings that opens «Находки» filtered to the same slice (rules/ui → Conventions 7). */
export function FindingCount({ runKey, count, filter }: { runKey: string; count: number; filter: FindingFilter }) {
  const navigate = useNavigate();
  return <CountLink count={count} href={runPath(runKey, { view: "findings" })} onOpen={() => openFindings(runKey, filter, navigate)} />;
}

export const COLUMNS: readonly TableColumn<UnitRow>[] = [
  {
    id: "state",
    label: "Состояние",
    width: 192,
    resizable: true,
    min: 160,
    max: 480,
    rank: waitRank,
    glossary: STATE_GLOSSARY,
    cell: (u) => <StateCell unit={u} />,
    text: (u) => stateText({ ...u, since: undefined }, 0),
  },
  { id: "id", label: "Юнит", width: 68, primary: true, rank: (u) => u.id, cell: (u, c) => <span className="font-mono text-xs">{c.hl(u.id)}</span>, text: (u) => u.id },
  { id: "title", label: "Что делает", min: TITLE_MIN, cell: (u, c) => c.hl(u.title), text: (u) => u.title },
  { id: "sha", label: "Коммит", width: 88, yields: 5, rank: (u) => u.sha, cell: (u, c) => <CommitCell unit={u} hl={c.hl} />, text: (u) => (u.commits.length ? u.commits.join(", ") : u.sha) },
  {
    id: "major",
    label: "major+",
    width: 76,
    numeric: true,
    yields: 4,
    rank: (u) => u.majorUp,
    glossary: [MAJOR_ENTRY],
    cell: (u) => <FindingCount runKey={u.runKey} count={u.majorUp} filter={{ unit: [u.id], severity: [MAJOR_UP] }} />,
    text: (u) => String(u.majorUp),
  },
  {
    id: "minor",
    label: "minor",
    width: 72,
    numeric: true,
    yields: 3,
    rank: (u) => u.minor,
    glossary: [MINOR_ENTRY],
    cell: (u) => <FindingCount runKey={u.runKey} count={u.minor} filter={{ unit: [u.id], severity: ["minor"] }} />,
    text: (u) => String(u.minor),
  },
  { id: "launches", label: "Запуски", width: 88, numeric: true, yields: 1, rank: (u) => u.launchCount, glossary: [LAUNCHES_ENTRY], cell: (u) => u.launchCount, text: (u) => String(u.launchCount) },
  { id: "pass", label: "Проход", width: 80, numeric: true, yields: 2, rank: (u) => u.pass, glossary: [PASS_ENTRY], cell: (u) => u.pass, text: (u) => `проход ${u.pass}` },
];

/** The same columns without «Проход», for a run of one pass. */
const ONE_PASS: readonly TableColumn<UnitRow>[] = COLUMNS.filter((c) => c.id !== "pass");

/** The run's columns: «Проход» only where the run has more than one, as its filter (query.ts → `filtersFor`). An open
 * view holds the set of its first read (index.tsx; Strict 1, code-15). */
export const columnsFor = (run: Pick<Run, "units">): readonly TableColumn<UnitRow>[] => (passesOf(run.units).length > 1 ? COLUMNS : ONE_PASS);
