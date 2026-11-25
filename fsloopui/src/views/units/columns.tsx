// The units table's columns in the «Поля» table idiom (surfaces/shell.md → WORLD table idiom, VIEWS «Юниты»): after
// the margin the state leads — dot and word, «state · age · cause» —, then the unit, then «Что делает», the one
// width-free column, taking the slack, then the commit and the counts. Each fixed column is as wide as its header —
// the label at the platform face, its sort control and the cell's padding (table #10; `headerFits` in view.test.tsx
// holds each) — and its ordinary value; «Состояние» is the one a long cause may widen.
//
// «Что делает» never narrows below the typical title (craft-3): where the box is narrower, the low-value columns yield
// to it first, by rank, through the kit's `placeColumns` — «Запуски», «Проход», the commit, then «minor», «major+»
// last, so the findings each unit closes stay at the 900 frame (craft-1); the state, the unit and the title never do.
// A run of one pass draws no «Проход»: it would read «1» on every row (ux 2).
//
// The findings counts are plain numbers under their headers (cand-2): a click on one is the row's own and opens the
// unit's «Закрывает»; «Находки» filtered by the unit is the row menu's «Открыть находки юнита».
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { UNIT_STATE } from "../../../shared/states.ts";
import { CountLink, Dash, glossaryFrom, StatusDot } from "@/ui";
import type { TableColumn } from "@/table";
import { useNow } from "../../app/clock.tsx";
import type { Run } from "../../../shared/model.ts";
import { passesOf, stateDetail, stateText, waitRank, type UnitRow } from "./query.ts";
import { AGE_ENTRY, LAUNCHES_ENTRY, MAJOR_ENTRY, MINOR_ENTRY, PASS_ENTRY } from "./words.ts";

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

// ── the title a cell cuts (craft-4, map craft-10; table #10) ──────────────────────────────────────

/** Which rows' cells cut their unit's title now: each title cell writes what it measures, an opened unit reads it to
 * bring the whole title back only where the row cuts it. */
export interface TitleCuts {
  get: (id: string) => boolean;
  set: (id: string, cut: boolean) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createTitleCuts(): TitleCuts {
  const cuts = new Map<string, boolean>();
  const listeners = new Set<() => void>();
  return {
    get: (id) => cuts.get(id) ?? false,
    set: (id, cut) => {
      if ((cuts.get(id) ?? false) === cut) return;
      cuts.set(id, cut);
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const TitleCutsContext = createContext<TitleCuts | null>(null);
export const TitleCutsProvider = TitleCutsContext.Provider;

const unmeasured = () => () => {};

/** Whether the row's cell cuts the unit's title; a detail no table measures brings its title back whole. */
export function useTitleCut(id: string): boolean {
  const cuts = useContext(TitleCutsContext);
  return useSyncExternalStore(cuts?.subscribe ?? unmeasured, () => (cuts ? cuts.get(id) : true));
}

/** Whether the cell cuts its text: the text's own width past the cell's — a cut, not a box that scrolls. */
const cutsText = (el: HTMLElement): boolean => el.scrollWidth - el.clientWidth > 1;

function TitleCell({ unit, hl }: { unit: UnitRow; hl: (text: string) => ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const cuts = useContext(TitleCutsContext);
  // measured after every commit (a search's mark, a live title) and on every resize of the cell (a column's width)
  useLayoutEffect(() => {
    if (box.current) cuts?.set(unit.id, cutsText(box.current));
  });
  useEffect(() => {
    const el = box.current;
    if (!el || !cuts) return;
    const observer = new ResizeObserver(() => cuts.set(unit.id, cutsText(el)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [cuts, unit.id]);
  return (
    <span ref={box} className="block truncate">
      {hl(unit.title)}
    </span>
  );
}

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
  { id: "title", label: "Что делает", min: TITLE_MIN, cell: (u, c) => <TitleCell unit={u} hl={c.hl} />, text: (u) => u.title },
  { id: "sha", label: "Коммит", width: 88, yields: 3, rank: (u) => u.sha, cell: (u, c) => <CommitCell unit={u} hl={c.hl} />, text: (u) => (u.commits.length ? u.commits.join(", ") : u.sha) },
  { id: "major", label: "major+", width: 76, numeric: true, yields: 5, rank: (u) => u.majorUp, glossary: [MAJOR_ENTRY], cell: (u) => <CountLink count={u.majorUp} />, text: (u) => String(u.majorUp) },
  { id: "minor", label: "minor", width: 72, numeric: true, yields: 4, rank: (u) => u.minor, glossary: [MINOR_ENTRY], cell: (u) => <CountLink count={u.minor} />, text: (u) => String(u.minor) },
  { id: "launches", label: "Запуски", width: 88, numeric: true, yields: 1, rank: (u) => u.launchCount, glossary: [LAUNCHES_ENTRY], cell: (u) => u.launchCount, text: (u) => String(u.launchCount) },
  { id: "pass", label: "Проход", width: 80, numeric: true, yields: 2, rank: (u) => u.pass, glossary: [PASS_ENTRY], cell: (u) => u.pass, text: (u) => `проход ${u.pass}` },
];

/** Every column, an open run's state width. */
export const COLUMNS: readonly TableColumn<UnitRow>[] = [stateColumn(STATE_WIDTH.open), ...AFTER_STATE];

const withoutPass = (columns: readonly TableColumn<UnitRow>[]) => columns.filter((c) => c.id !== "pass");
const CLOSED: readonly TableColumn<UnitRow>[] = [stateColumn(STATE_WIDTH.closed), ...AFTER_STATE];
const SETS = {
  open: { many: COLUMNS, one: withoutPass(COLUMNS) },
  closed: { many: CLOSED, one: withoutPass(CLOSED) },
} as const;

/** The run's columns: «Состояние» at its ordinary value for a closed or an open run, «Проход» only where the run has
 * more than one, as its filter (query.ts → `filtersFor`). An open view holds the set of its first read (index.tsx;
 * Strict 1, code-15). */
export const columnsFor = (run: Pick<Run, "units" | "closed">): readonly TableColumn<UnitRow>[] => SETS[run.closed === true ? "closed" : "open"][passesOf(run.units).length > 1 ? "many" : "one"];
