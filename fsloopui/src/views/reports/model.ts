// The rail's model (surfaces/reading.md → BLOCKS 1–2, 7): every launch of the run in run order — critics of every
// lens, implementers, the map, research, verdicts — then the launches still running and the run's own final report; what
// each carries for the search and the «Агент» filter; the stage groups; the held order of a live rail; the overview's
// ranking of surfaces.
// Pure functions over the run model: the view and the tests read the same ones.
import { FINAL_REPORT, type Finding, type Launch, type Run, type RunBar, type RunningLaunch, type Surface, type SurfaceScore } from "../../../shared/model.ts";
import { agentKind, launchState, launchTook, stageOf, type Severity, type Tone } from "../../../shared/states.ts";
import { ago, count, mskDateTime, NOUNS, num } from "../../../shared/text.ts";
import type { FilterDef, SearchDef } from "@/table";
import { ofTotal } from "@/table/status-bar.tsx";
import { FINAL_REPORT_TITLE, isStanding, lensOf, outcomeOf, outcomeText, reportFindings, reportKind, resultOf, underBar, verdictCounts, verdictText, writtenText, type OtherCount, type ScoreScale } from "./sections.ts";

export { isFixed, isStanding, STANDING } from "./sections.ts";

/** The view state's id: filters and search per run, history per view. */
export const REPORTS_VIEW = "reports";

export interface RailItem {
  /** The launch id, or the running agent's id, or `FINAL_REPORT`. */
  id: string;
  launch: Launch | null;
  running: RunningLaunch | null;
  /** The run's own final report: its last write. It is no agent's, so it has no kind and no lens, and no count of
   * launches holds it. */
  final?: string;
  stage: string | null;
  /** What the run called the launch: «craft accounts», «u30 implement». */
  description: string;
  /** The agent kind's word: «критик», «исполнитель», «карта», «разведка», another agent as written; "" of the final
   * report. */
  kind: string;
  lens: string | null;
  /** The surfaces the report judges: its craft scores and its description. */
  surfaces: string[];
}

type RunLike = Pick<Run, "launches" | "running" | "surfaces" | "now" | "finalReport">;

const CRAFT = /^craft\s+(.+)$/;

export function surfacesOf(l: Pick<Launch, "id" | "description">, surfaces: readonly Surface[]): string[] {
  const own = CRAFT.exec(l.description ?? "")?.[1]?.trim();
  return surfaces.filter((s) => s.key === own || s.scores.some((sc) => sc.launch === l.id)).map((s) => s.key);
}

/** The rail's items in run order: the recorded launches, then the running ones under the run's current stage, then the
 * final report under the stage that writes it, «завершение» — only of a run that has one (improve-3). */
export function railItems(run: RunLike): RailItem[] {
  const done: RailItem[] = run.launches.map((l) => ({
    id: l.id,
    launch: l,
    running: null,
    stage: l.stage,
    description: l.description ?? l.name,
    kind: l.kind,
    lens: reportKind(l) === "critic" ? lensOf(l) : null,
    surfaces: surfacesOf(l, run.surfaces),
  }));
  const running: RailItem[] = run.running.map((r) => ({
    id: r.agentId,
    launch: null,
    running: r,
    stage: run.now?.stage ?? null,
    description: r.description ?? r.name,
    kind: agentKind(r),
    lens: null,
    surfaces: [],
  }));
  const final: RailItem[] = run.finalReport ? [{ id: FINAL_REPORT, launch: null, running: null, final: run.finalReport, stage: "finish", description: FINAL_REPORT_TITLE, kind: "", lens: null, surfaces: [] }] : [];
  return [...done, ...running, ...final];
}

const distinct = (xs: readonly string[]) => [...new Set(xs)];

/** The agent a rail row names: its kind, and a critic's lens with it — «критик craft», «исполнитель», «карта». */
const agentOf = (i: Pick<RailItem, "kind" | "lens">): string => (i.lens ? `${i.kind} ${i.lens}` : i.kind);

/** The one filter, «Агент» (improve-2, ux 2): its values name a critic's lens with its kind, the way the rail's rows
 * read, so no second «Критик» filter repeats it; a section is the search's, by its key, so no «Раздел» filter either.
 * A set that grows with the run: a combobox once it passes the select's size. The final report is no agent's: no value
 * names it. */
export function filtersFor(items: readonly RailItem[]): { agent: FilterDef<RailItem> } {
  const agents = items.filter((i) => !i.final);
  return {
    agent: { id: "agent", label: "Агент", values: (i) => (i.final ? [] : [agentOf(i)]), options: distinct(agents.map(agentOf)).map((k) => ({ value: k, label: k })), placeholder: "Найти агента" },
  };
}

export const SEARCH: SearchDef<RailItem> = {
  identifiers: (i) => [i.id, ...i.surfaces, i.launch?.report],
  text: (i) => [i.description, i.kind, i.lens],
  // the search spans the rail and the reader: it names the list it narrows (craft-7)
  placeholder: "Найти отчёт: описание, id запуска, раздел",
};

// ── stage groups ─────────────────────────────────────────────────────────────────────────────

export interface RailGroup {
  stage: string | null;
  items: RailItem[];
}

/** The items of each stage, the stages in the order the run reached them, the items in run order within each — one
 * heading per stage, even when a launch of another stage started between two of its own. */
export function groupsOf(items: readonly RailItem[]): RailGroup[] {
  const out: RailGroup[] = [];
  for (const item of items) {
    const group = out.find((g) => g.stage === item.stage);
    if (group) group.items.push(item);
    else out.push({ stage: item.stage, items: [item] });
  }
  return out;
}

/** The kind most of a group's rows share — a tie keeps the one that came first. The rail names a row's kind only
 * where it differs from it (cand-2): «карта · проход 1» holds the map and 20 critics, and only the map says «карта».
 * A row with no kind, the final report's, counts for none. */
export function commonKind(items: readonly Pick<RailItem, "kind">[]): string | null {
  const counts = new Map<string, number>();
  for (const i of items) if (i.kind) counts.set(i.kind, (counts.get(i.kind) ?? 0) + 1);
  let best: string | null = null;
  for (const [kind, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = kind;
  return best;
}

/** A group's implementers (`of`, the recorded ones) and the result most of them share, when two or more share it
 * (improve-10 (3)): the rail says «итог: <result>» only on a row whose result differs from it — «итог: done» on 16
 * rows of one stage ranked nothing — and names the shared one once, under the group's heading (craft-10). */
export function groupResult(items: readonly Pick<RailItem, "launch">[]): { of: number; shared: { result: string; n: number } | null } {
  const counts = new Map<string, number>();
  let of = 0;
  for (const i of items) {
    if (!i.launch || reportKind(i.launch) !== "implement") continue;
    of++;
    const result = resultOf(i.launch);
    if (result) counts.set(result, (counts.get(result) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [result, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = result;
  const n = best === null ? 0 : (counts.get(best) ?? 0);
  return { of, shared: best !== null && n >= 2 ? { result: best, n } : null };
}

/** The line under a group's heading: «итог: done — у 15 из 16 отчётов» (of the group's reports, the heading's own
 * count), «у всех отчётов» where every report shares it — the heading says how many (craft-6) —, or «общего итога нет»
 * where no two share one — then every row says its own. */
export function sharedResultText(shared: { result: string; n: number } | null, total: number): string {
  if (!shared) return "общего итога нет";
  return `итог: ${shared.result} — у ${shared.n === total ? `всех ${NOUNS.report[2]}` : `${num(shared.n)} ${ofTotal(total, NOUNS.report)}`}`;
}

/** The narrow view's «Отчёт» option for an item: what the rail shows of it — the description, its stage heading and
 * its state line (cand-4: the picker stands in for the rail, so it recalls nothing the rail shows). */
export function pickerLabel(item: RailItem, state: ItemState, onePass = false): string {
  const title = groupTitle(item.stage, onePass);
  return `${item.description} · ${title.word}${title.pass ? `, ${title.pass}` : ""} · ${state.text}`;
}

/** A closed run that made one pass: «проход 1» on every stage tells nothing (craft-26), as «Проход» in «Юниты». */
export function madeOnePass(run: Pick<Run, "closed" | "launches">): boolean {
  return run.closed === true && new Set(run.launches.map((l) => stageOf(l.stage).pass).filter((p) => p !== null)).size <= 1;
}

/** A group's heading: the stage word, «проход k» — «ревью», «проход 2» —, the word alone on a closed run of one pass; a
 * launch with no stage — «этап не записан». */
export function groupTitle(stage: string | null, onePass = false): { word: string; pass: string | null } {
  if (!stage) return { word: "этап не записан", pass: null };
  const s = stageOf(stage);
  return { word: s.compact, pass: s.pass === null || onePass ? null : `проход ${s.pass}` };
}

// ── an item's state line ─────────────────────────────────────────────────────────────────────

export interface ItemState {
  tone: Tone;
  text: string;
  /** The line's title where it says more than the line: the moment behind «8 д назад». */
  title?: string;
}

/** How long a finished launch took, «за 9 мин» (`launchTook`): a row with a report has ended, so «завершён» would
 * tell nothing (craft-6); «завершён» only where the record names no duration. */
const took = (seconds: number | null, now: number): string => launchTook(seconds) || launchState({ running: false }, now).label;

/** The rail's second line: a critic's findings as `outcomeText` says them — the severity's tone is the row's margin
 * dot; a verdict's counts; an implementer's result — but for the result its group shares (`usual`), where it reads how
 * long it took; «работает · 12 мин» while it runs; «нет отчёта», in its warning tone, when its file is missing; the
 * final report's last write. */
export function itemState(item: RailItem, findings: readonly Finding[], now: number, { ended = false, usual = null }: { ended?: boolean; usual?: string | null } = {}): ItemState {
  if (item.final) return { tone: "neutral", text: writtenText(ago(item.final, now)), title: writtenText(mskDateTime(item.final)) };
  if (item.running) {
    if (ended) return { tone: "neutral", text: launchState({ running: false }, now).label };
    const s = launchState({ running: true, startedAt: item.running.startedAt }, now);
    return { tone: s.tone, text: s.label };
  }
  const l = item.launch as Launch;
  if (l.reportMissing) {
    const s = launchState({ running: false, reportMissing: true }, now);
    return { tone: s.tone, text: s.label };
  }
  const kind = reportKind(l);
  const verdicts = kind === "critic" ? verdictCounts(l) : null;
  if (verdicts) return { tone: "neutral", text: verdictText(verdicts) };
  const own = reportFindings(findings, l.id);
  if (kind === "implement") {
    const result = resultOf(l);
    const open = own.length ? ` · ${count(own.length, NOUNS.finding)}` : "";
    return { tone: "neutral", text: result && result !== usual ? `итог: ${result}${open}` : `${took(l.seconds, now)}${open}` };
  }
  if (kind === "critic") return { tone: "neutral", text: own.length ? outcomeText(own) : "без находок" };
  return { tone: launchState({ running: false }, now).tone, text: took(l.seconds, now) };
}

// ── the held order (rules/ui → Live data; ui → Live data) ────────────────────────────────────

export interface Held {
  /** The ids in the order the user sees. */
  order: string[];
  /** The last copy of every placed item: a running launch that ended is drawn from here until the strip is clicked. */
  known: Record<string, RailItem>;
  /** Placed by a click on the strip: they carry the edge mark. */
  arrived: string[];
}

export function placeItems(items: readonly RailItem[], previous?: Held): Held {
  const before = previous ? new Set(previous.order) : null;
  return {
    order: items.map((i) => i.id),
    known: Object.fromEntries(items.map((i) => [i.id, i])),
    arrived: before ? items.filter((i) => !before.has(i.id)).map((i) => i.id) : [],
  };
}

export interface HeldItem {
  item: RailItem;
  /** A running launch that has since ended: it waits for the strip in its old place. */
  ended: boolean;
}

/** The rail as placed, with today's copies; what waits in the strip: new launches, and ended ones to re-place. */
export function heldItems(held: Held, items: readonly RailItem[]): { shown: HeldItem[]; fresh: number; moved: number } {
  const current = new Map(items.map((i) => [i.id, i]));
  const placed = new Set(held.order);
  const shown = held.order.map((id) => ({ item: current.get(id) ?? held.known[id], ended: !current.has(id) }));
  return { shown, fresh: items.filter((i) => !placed.has(i.id)).length, moved: shown.filter((s) => s.ended).length };
}

/** The item a `report=` id names: a launch, a running agent, or — once a running agent ended — the launch the run
 * recorded for it: the one whose record names that agent's id, read from the run whenever the page opens (craft-12);
 * for a record that names none, the one placed while it ran, by description (the latest). */
export function resolveItem(id: string | null, items: readonly RailItem[], known: Readonly<Record<string, RailItem>>): RailItem | null {
  if (!id) return null;
  const direct = items.find((i) => i.id === id) ?? items.find((i) => i.launch?.agentId === id);
  if (direct) return direct;
  const was = known[id];
  if (was?.running) return [...items].reverse().find((i) => i.launch && i.description === was.description) ?? was;
  return null;
}

// ── what the run's decisions leave standing (craft-1, craft-2) ──────────────────────────────

const SEVERE: readonly Severity[] = ["critical", "major", "minor"];

/** The worst severity among the findings still standing; null when none stands. */
export function worstStanding(findings: readonly Pick<Finding, "severity" | "effectiveStatus">[]): Exclude<Severity, "none"> | null {
  const standing = findings.filter(isStanding);
  return (SEVERE.find((s) => standing.some((f) => (f.severity ?? "minor") === s)) as Exclude<Severity, "none"> | undefined) ?? null;
}

// ── the overview (BLOCKS 7) ──────────────────────────────────────────────────────────────────

export interface SurfaceLine {
  key: string;
  label: string;
  /** Critical and major findings still standing. */
  critical: number;
  major: number;
  /** Critical and major findings fixed or closed. */
  fixed: number;
  /** Critical and major findings the run decided otherwise: kept as ideas, duplicates, declined, dropped. */
  other: OtherCount[];
  scores: SurfaceScore[];
  /** The latest audit or critique under the bar. */
  below: boolean;
}

/** A surface's latest score of one scale as a share of it, so a critique of 32 ranks among critiques of 40; a surface no
 * stage scored comes after every scored one. */
function latestShare(scores: readonly SurfaceScore[], which: ScoreScale): number {
  const last = scores.at(-1);
  const [value, max] = which === "audit" ? [last?.audit, last?.auditMax] : [last?.critique, last?.critiqueMax];
  return value !== null && value !== undefined && max ? value / max : Number.POSITIVE_INFINITY;
}

/** The score a scale stood at when the run first judged the surface, where the latest differs from it — «23» of
 * «23 → 28» (craft-34); null where it did not move, or the two were scored on different scales. */
export function movedFrom(scores: readonly SurfaceScore[], which: ScoreScale): number | null {
  const of = (s: SurfaceScore) => (which === "audit" ? { value: s.audit, max: s.auditMax } : { value: s.critique, max: s.critiqueMax });
  const last = scores.length ? of(scores[scores.length - 1]) : null;
  const first = scores.map(of).find((s) => s.value !== null);
  if (!last || last.value === null || !first || first.max !== last.max || first.value === last.value) return null;
  return first.value;
}

function belowBar(scores: readonly SurfaceScore[], bar: RunBar | null): boolean {
  const last = scores.at(-1);
  return Boolean(last && (underBar("audit", last.audit, last.auditMax, bar) || underBar("critique", last.critique, last.critiqueMax, bar)));
}

/** The surfaces ranked as the list's columns read (craft-33): by the critical + major findings still standing, most
 * first; equal ones by their latest critique, the lower first, then by their latest audit; a surface no stage scored
 * after them; then by key. `bar` — the run's own (code-48). */
export function rankSurfaces(surfaces: readonly Surface[], findings: readonly Pick<Finding, "surface" | "severity" | "effectiveStatus">[], bar: RunBar | null): SurfaceLine[] {
  // two surfaces with no score are equal: Infinity less Infinity is no order
  const by = (which: ScoreScale) => (a: SurfaceLine, b: SurfaceLine) => latestShare(a.scores, which) - latestShare(b.scores, which) || 0;
  return surfaces
    .map((s) => {
      const own = findings.filter((f) => f.surface === s.key && (f.severity === "critical" || f.severity === "major"));
      const o = outcomeOf(own);
      const standing = (severity: Severity) => o.standing.find((c) => c.severity === severity)?.n ?? 0;
      return {
        key: s.key,
        label: s.label,
        critical: standing("critical"),
        major: standing("major"),
        fixed: o.fixed,
        other: o.other,
        scores: s.scores,
        below: belowBar(s.scores, bar),
      };
    })
    .sort((a, b) => b.critical + b.major - (a.critical + a.major) || b.critical - a.critical || by("critique")(a, b) || by("audit")(a, b) || a.key.localeCompare(b.key));
}

export interface OverviewGroup {
  /** «attention»: a critical or major still standing, or the latest score under the bar; «settled»: the rest. */
  id: "attention" | "settled";
  lines: SurfaceLine[];
}

/** The overview's two groups, in rank order inside each; a group with no surface is left out. */
export function overviewGroups(lines: readonly SurfaceLine[]): OverviewGroup[] {
  const attention = (l: SurfaceLine) => l.critical + l.major > 0 || l.below;
  return [
    { id: "attention" as const, lines: lines.filter(attention) },
    { id: "settled" as const, lines: lines.filter((l) => !attention(l)) },
  ].filter((g) => g.lines.length > 0);
}

/** The report that scored the same surface just before `launch` — a craft report's earlier counterpart (u6 shape,
 * cand-3: p1-map against p2-assess); null for a surface's first report, or one that scores none. */
export function earlierReport(surfaces: readonly Pick<Surface, "scores">[], launch: string): string | null {
  for (const s of surfaces) {
    const at = s.scores.findIndex((sc) => sc.launch === launch);
    if (at > 0) return s.scores[at - 1].launch;
  }
  return null;
}

/** One score series: the stages that wrote it, in order, and the scale its last stage used. */
export function series(scores: readonly SurfaceScore[], which: "audit" | "critique"): { points: { value: number; stage: string; launch: string }[]; max: number | null } {
  const points = scores.flatMap((s) => (s[which] === null ? [] : [{ value: s[which] as number, stage: s.stage, launch: s.launch }]));
  const maxes = scores.map((s) => (which === "audit" ? s.auditMax : s.critiqueMax)).filter((m): m is number => m !== null);
  return { points, max: maxes.at(-1) ?? null };
}
