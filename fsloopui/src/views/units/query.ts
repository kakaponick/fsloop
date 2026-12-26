// The units view's pure configuration over the run model (surfaces/units.md → LEADS, ACTIONS, BLOCKS): the row a
// unit reads as, the cell's «state · age · cause», the filters, the search's fields, the default sort, the empty
// state, a unit's launches and its checks grouped by log. The query itself — sort, filters, counts, search — is the
// table kit's (src/table/query.ts); nothing here filters a row.
import type { Launch, Run, RunningLaunch, Unit, UnitCheck } from "../../../shared/model.ts";
import { UNIT_STATE, type UnitState } from "../../../shared/states.ts";
import { duration } from "../../../shared/text.ts";
import { emptyWhen, type EmptyWhen } from "@/ui";
import type { FilterDef, Preset, SearchDef, StripEntry, StripForms } from "@/table";
// From the file, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { countFindings, MAJOR_UP } from "@/finding/facets.ts";
import { checkOutcome, logName, sliceWord, stateWord, waitsText } from "./words.ts";

/** The units table's id: its view state is kept under it. */
export const UNITS_TABLE = "units";

type RowRun = Pick<Run, "units" | "findings" | "running" | "launches"> & { key: string };

/** A unit as its row reads it: the model's unit with the facts the row counts, computed once per run. */
export interface UnitRow extends Unit {
  runKey: string;
  /** Findings critical and major whose units name this one — what «Находки» shows under the same filter. */
  majorUp: number;
  minor: number;
  /** Recorded launches plus a running one the record does not hold yet. */
  launchCount: number;
  /** The commits after the shown one: «+N». */
  moreCommits: number;
  /** The ids it waits for that are not committed yet. */
  waits: string[];
}

/** The launch of this unit that runs now: its description opens with the unit's id. */
export const runningFor = (running: readonly RunningLaunch[], unit: Pick<Unit, "id">): RunningLaunch[] => running.filter((r) => new RegExp(`^${unit.id}\\b`).test(r.description ?? ""));

/** What a unit still waits for: the ids of its `blockedBy` not committed yet — one the run does not hold stays, to
 * read «не найден» —, none once it is committed itself. The one source of the row's `waits`, which the default sort
 * ranks by, and of the detail's «Ждёт юнитов» (Conventions 3; code-25). */
export function waitsOf(units: readonly Pick<Unit, "id" | "state">[], unit: Pick<Unit, "state" | "blockedBy">): string[] {
  if (unit.state === "committed") return [];
  return unit.blockedBy.filter((id) => units.find((o) => o.id === id)?.state !== "committed");
}

/** Each unit of the run as a row, in units.md's order. */
export function unitRows(run: RowRun): UnitRow[] {
  return run.units.map((u) => {
    return {
      ...u,
      runKey: run.key,
      majorUp: countFindings(run.findings, { unit: [u.id], severity: [MAJOR_UP] }),
      minor: countFindings(run.findings, { unit: [u.id], severity: ["minor"] }),
      launchCount: launchRows(run, u).length,
      moreCommits: u.commits.filter((c) => c !== u.sha).length,
      waits: waitsOf(run.units, u),
    };
  });
}

/** The cell's «state · age · cause» parts after the word (rules/ui → Conventions 1): the age from the model's
 * `since` while the unit is in work (never a guess, Conventions 4), the cause last — the blocked reason, the units
 * it waits for, or the state as units.md wrote it when fsloopUI does not know it. */
export function stateDetail(u: Pick<UnitRow, "state" | "since" | "blockedWhy" | "waits" | "stateText">, now: number): string[] {
  const out: string[] = [];
  if (u.state !== "committed" && u.since) out.push(duration(now - Date.parse(u.since), { compact: true }));
  const cause = u.state === "unknown" ? u.stateText : u.state === "blocked" ? (u.blockedWhy ?? waitsText(u.waits)) : waitsText(u.waits);
  if (cause) out.push(cause);
  return out;
}

/** The cell's whole text, for its title. */
export const stateText = (u: Parameters<typeof stateDetail>[0], now: number): string => [UNIT_STATE[u.state].compact, ...stateDetail(u, now)].join(" · ");

// ── sort (design-16; surfaces/shell.md → VIEWS «Юниты»: what waits leads) ───────────────────────

/** The states the run carries a unit through: an implementer or a check is on it. */
const IN_WORK: readonly UnitState[] = ["implement", "verify", "debug", "land"];

/** The state column's rank, ascending: a blocked unit, then one that waits for another unit, then one in work, then
 * one not started, one whose state units.md left unread, and a committed one last — what asks something of the
 * operator above what the run carries, above what is done (ux 8). Ties keep units.md's order. */
export function waitRank(u: Pick<UnitRow, "state" | "waits">): number {
  if (u.state === "blocked") return 0;
  if (u.state === "committed") return 5;
  if (u.waits.length > 0) return 1;
  if (IN_WORK.includes(u.state)) return 2;
  return u.state === "unknown" ? 4 : 3;
}

export const DEFAULT_SORT = { id: "state", desc: false } as const;

// ── «Вид» (rules/ui → Conventions 16): the slices of «Что прогон делает сейчас» ─────────────────

/** A slice of the units' states: its filter, and their words from the state map — what fills it, and where it holds
 * several its second part through the kit's `presetDetail` (improve-4), the same words that title its group in the
 * status bar. */
const slice = (id: string, label: string, states: readonly UnitState[]): Preset => ({ id, label, filters: { state: [...states] }, holds: states.map((s) => UNIT_STATE[s].compact) });

export const PRESETS: readonly Preset[] = [
  { id: "all", label: "Все", filters: {} },
  slice("work", "В работе", IN_WORK),
  // drafted and ready: no implementer launched yet (cold-read: «Ждут» left «ждут чего?»)
  slice("unstarted", "Не начаты", ["drafted", "ready"]),
  slice("blocked", "Заблокированы", ["blocked"]),
  slice("committed", "Закоммичены", ["committed"]),
];

// ── search (table #12) ──────────────────────────────────────────────────────────────────────────

export const SEARCH: SearchDef<UnitRow> = {
  identifiers: (u) => [u.id, u.sha, ...u.commits],
  text: (u) => [u.title],
  // the fields searched, each by its column's own header (table #12; ux 1), short enough for the search's room at
  // 1280 and 1440 px with «Вид» beside it; a finding's id is searched in «Находки», where its row names its units
  placeholder: "Юнит, коммит, что делает",
};

// ── the findings a unit closes: one set for the counts, the menu and the detail (Conventions 3) ──

/** What the unit closes: the ids its brief names, in its order — one the run does not hold stays, to read «не
 * найдена» — then each finding the run's decision gave it, in the run's order. The findings the run holds are
 * exactly those whose `units` name the unit: what its counts count and «Находки» shows under the unit's filter. */
export function closingIds(run: Pick<Run, "findings">, unit: Pick<Unit, "id" | "closes">): string[] {
  const out = [...new Set(unit.closes)];
  const listed = new Set(out);
  for (const f of run.findings) if (f.units.includes(unit.id) && !listed.has(f.id)) out.push(f.id);
  return out;
}

// ── filters (table #11): «Состояние» for «Вид»'s presets alone (improve-5: its control repeated «Вид» and the column),
// «Проход» only when the run has more than one ──────────────────────────────────────────────────

const STATES = Object.keys(UNIT_STATE) as UnitState[];

/** The passes the run's units belong to, in order. */
export const passesOf = (units: readonly Pick<Unit, "pass">[]): number[] => [...new Set(units.map((u) => u.pass))].sort((a, b) => a - b);

/** `withPass` — whether the view shows «Проход»: by default the run's own passes; an open view passes the set it opened
 * with, so a pass a live change brings adds no filter (Strict 1). */
export function filtersFor(run: Pick<Run, "units">, withPass = passesOf(run.units).length > 1): FilterDef<UnitRow>[] {
  const out: FilterDef<UnitRow>[] = [
    { id: "state", label: "Состояние", values: (u) => [u.state], options: STATES.map((v) => ({ value: v, label: UNIT_STATE[v].compact })), byPreset: true },
  ];
  const passes = passesOf(run.units);
  if (withPass) out.push({ id: "pass", label: "Проход", values: (u) => [String(u.pass)], options: passes.map((p) => ({ value: String(p), label: String(p) })) });
  return out;
}

/** The states the run's units are in, by the map's rank — the counts strip's entries (table #8). */
export const statesOf = (units: readonly Pick<Unit, "state">[]): UnitState[] => STATES.filter((s) => units.some((u) => u.state === s)).sort((a, b) => UNIT_STATE[a].rank - UNIT_STATE[b].rank);

/** A closed run whose units are all committed (tga/a098a7d4: 39): what a closed run is expected to end on, so the state
 * tells the operator nothing, every «Вид» slice is the whole list or none of it, and no live change can bring a second
 * state. Units that all share another state — every one blocked — are news, and the rows say it (p4 craft-19). */
export const allCommitted = (run: Pick<Run, "units" | "closed">): boolean => run.closed === true && run.units.every((u) => u.state === "committed");

/** The strip's entries over a live run (rules/ui → Strict 1): every state once seen keeps its slot — a muted 0 when
 * no unit is in it any more — and a state a live change brings is appended at the end, so no entry moves. */
export function stripStates(seen: readonly UnitState[], units: readonly Pick<Unit, "state">[]): readonly UnitState[] {
  const fresh = statesOf(units).filter((s) => !seen.includes(s));
  return fresh.length ? [...seen, ...fresh] : seen;
}

/** The counts strip's two forms over the kept units (table #8; p2 craft-1, craft-2): every state of `states` with its
 * count; and the «Вид» groups — «заблокированы», «в работе», «не начаты», «закоммичены» — in the order their first
 * state takes in `states`, each titled by the states it holds; a state no group holds stays its own entry. Every word
 * agrees with the count after it (Copy 3; craft-6). The status bar picks the form its room holds whole. A run whose
 * units have held one state only draws no entry: the tab already counts them and every row says the state (ux 2;
 * craft-3); the strip's slot stays in the bar, and a second state a live change brings fills it. */
export function unitStrip(states: readonly UnitState[], units: readonly Pick<Unit, "state">[]): StripForms {
  if (states.length < 2) return { entries: [], groups: [] };
  const by = new Map<UnitState, number>();
  for (const u of units) by.set(u.state, (by.get(u.state) ?? 0) + 1);
  const n = (s: UnitState) => by.get(s) ?? 0;
  // every form a word takes, so its box holds when a live count crosses 1 ↔ 2 (Strict 1; p1-fix-f6-implement#open-1)
  const forms = (word: (n: number) => string) => [word(1), word(2), word(5)];
  const entries: StripEntry[] = states.map((s) => ({ key: s, tone: UNIT_STATE[s].tone, label: stateWord(s, n(s)), forms: forms((k) => stateWord(s, k)), count: n(s) }));
  const groups: StripEntry[] = [];
  for (const s of states) {
    const preset = PRESETS.find((p) => p.id !== "all" && p.filters.state?.includes(s));
    const key = preset?.id ?? s;
    if (groups.some((g) => g.key === key)) continue;
    const members = preset ? states.filter((x) => preset.filters.state?.includes(x)) : [s];
    const tones = new Set(members.map((m) => UNIT_STATE[m].tone));
    const total = members.reduce((sum, m) => sum + n(m), 0);
    groups.push({
      key,
      tone: tones.size === 1 ? UNIT_STATE[s].tone : "neutral",
      label: preset ? sliceWord(preset.id, total) : stateWord(s, total),
      forms: forms((k) => (preset ? sliceWord(preset.id, k) : stateWord(s, k))),
      count: total,
      title: members.map((m) => `${stateWord(m, n(m))} ${n(m)}`).join(", "),
    });
  }
  return { entries, groups };
}

// ── empty (rules/ui → Conventions 15) ───────────────────────────────────────────────────────────

/** A closed or init run never had units; an open one names the stage that brings them. */
export function emptyFor(run: Pick<Run, "closed" | "mode">): EmptyWhen {
  return emptyWhen(run, "decompose");
}

/** «Список юнитов не прочитан»: units.md or the run folder failed. */
export const unitsFailure = (run: Pick<Run, "errors">) => run.errors.find((e) => /(^|[\\/])units\.md$/.test(e.file)) ?? null;

/** «Бриф units/u3/brief.md не прочитан»: the brief named on the unit, or at its usual place, failed. */
export const briefFailure = (run: Pick<Run, "errors">, unit: Pick<Unit, "id" | "brief">) => {
  const paths = [unit.brief, `units/${unit.id}/brief.md`].filter((p): p is string => Boolean(p)).map((p) => p.replace(/\\/g, "/"));
  return run.errors.find((e) => paths.some((p) => e.file.replace(/\\/g, "/").endsWith(p))) ?? null;
};

// ── launches ────────────────────────────────────────────────────────────────────────────────────

export type LaunchRow = { key: string; launch: Launch; running: boolean; startedAt: string | null } | { key: string; launch: null; running: true; startedAt: string | null; live: RunningLaunch };

/** A unit's launches in the run's order; a recorded launch with no end that a running one matches runs now, and a
 * running one the record does not hold yet is listed last. */
export function launchRows(run: Pick<Run, "launches" | "running">, unit: Pick<Unit, "id" | "launches">): LaunchRow[] {
  const live = runningFor(run.running, unit);
  const used = new Set<RunningLaunch>();
  const out: LaunchRow[] = [];
  for (const l of run.launches) {
    if (!unit.launches.includes(l.id)) continue;
    const match = l.endedAt ? undefined : live.find((r) => !used.has(r) && (r.agentId === l.id || r.startedAt === l.startedAt));
    if (match) used.add(match);
    out.push({ key: l.id, launch: l, running: Boolean(match), startedAt: match?.startedAt ?? l.startedAt });
  }
  for (const r of live) if (!used.has(r)) out.push({ key: r.agentId, launch: null, running: true, startedAt: r.startedAt, live: r });
  return out;
}

// ── checks ──────────────────────────────────────────────────────────────────────────────────────

/** The unit's checks when the model carries them; null while it does not (Conventions 4: «не записано»). */
export const checksOf = (unit: Pick<Unit, "checks">): readonly UnitCheck[] | null => unit.checks ?? null;

export interface CheckLine {
  label: string;
  attempts: number;
  exit: number | null;
  outcome: string;
  /** What the last attempt's line said after its numbers: «2 failed». */
  note: string | null;
  endedAt: string | null;
}

/** The checks grouped by log, each label once with its last outcome and how many times it ran. */
export function checkGroups(checks: readonly UnitCheck[]): { log: string; lines: CheckLine[] }[] {
  const logs = new Map<string, Map<string, CheckLine>>();
  for (const c of checks) {
    const log = logName(c.file);
    const lines = logs.get(log) ?? new Map<string, CheckLine>();
    logs.set(log, lines);
    const label = c.label ?? c.line ?? "";
    const before = lines.get(label);
    lines.set(label, { label, attempts: (before?.attempts ?? 0) + 1, exit: c.exit, outcome: checkOutcome(c.exit), note: c.label ? c.line || null : null, endedAt: c.endedAt ?? null });
  }
  return [...logs].map(([log, lines]) => ({ log, lines: [...lines.values()] }));
}
