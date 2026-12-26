// The findings view's pure configuration over the run model (surfaces/findings.md → LEADS, ACTIONS): the columns'
// rank functions, the «Вид» presets, the search's fields and the filters with their options. The query itself —
// sort, filters, counts, search, pages — is the table kit's (src/table/query.ts); nothing here filters a row.
import type { Finding, Run } from "../../../shared/model.ts";
import { FINDING_STATUS, NOT_RECORDED, SEVERITY, stageOf, STEPS, VERDICT, type FindingStatus, type Verdict } from "../../../shared/states.ts";
import type { FilterDef, Preset, SearchDef } from "@/table";
// From the file, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { DISPUTING, DONE_STATES, FACETS, FIX_STATES, MAJOR_UP, NONE, OBJECTED, OWN } from "@/finding/facets.ts";

// ── ranks (table #2: states by rank, never by alphabet) ─────────────────────────────────────────

/** The default order (LEADS): severity rank, then the state's rank; ties keep the run's report order (a stable
 * sort over the model's order). A finding without a severity sorts after minor (Conventions 4). */
export const severityRank = (f: Pick<Finding, "severity" | "effectiveStatus">): number => SEVERITY[f.severity ?? "none"].rank * 100 + FINDING_STATUS[f.effectiveStatus].rank;
export const stateRank = (f: Pick<Finding, "effectiveStatus">): number => FINDING_STATUS[f.effectiveStatus].rank;
export const verdictRank = (f: Pick<Finding, "verdict">): number | null => (f.verdict ? VERDICT[f.verdict.verdict].rank : null);
export const stageRank = (f: Pick<Finding, "stage">): number | null => {
  const s = stageOf(f.stage);
  return s.step ? (s.pass ?? 0) * 100 + STEPS.indexOf(s.step) : null;
};
/** The id's own order (cand-8): the pass and the stage in the run's order, then the report's name, then the finding's
 * number — «craft-2» before «craft-10» — so a descending sort is the same order reversed. */
export const idRank = (f: Pick<Finding, "id" | "stage">): string => {
  const at = f.id.lastIndexOf("#");
  const [report, local] = at > 0 ? [f.id.slice(0, at), f.id.slice(at + 1)] : [f.id, ""];
  const natural = (s: string) => s.replace(/\d+/g, (d) => d.padStart(6, "0"));
  return [String(stageRank(f) ?? 9999).padStart(4, "0"), natural(report), natural(local)].join(" ");
};
const CONFIDENCE: Record<string, number> = { high: 0, med: 1, low: 2 };
export const confidenceRank = (f: Pick<Finding, "confidence">): number | null => (f.confidence ? (CONFIDENCE[f.confidence] ?? 3) : null);

export const DEFAULT_SORT = { id: "severity", desc: false } as const;

// ── «Вид» (rules/ui → Conventions 16) ───────────────────────────────────────────────────────────

/** What a slice holds (improve-4), in the words of the states or verdicts it holds, from their maps; the kit's
 * `presetDetail` makes its second part. */
const states = (keys: readonly FindingStatus[]): string[] => keys.map((k) => FINDING_STATUS[k].compact);

export const PRESETS: readonly Preset[] = [
  { id: "all", label: "Все", filters: {} },
  { id: "unrated", label: "Без оценки", filters: { verdict: [NONE] } },
  // the three verdicts that dispute a finding, together: «…и с чем я не согласен?» (PRODUCT.md → Surfaces; cand-7) —
  // the one disputing set the filter's facet reads too (code-7)
  { id: "objected", label: "С возражением", filters: { verdict: [OBJECTED] }, holds: DISPUTING.map((v) => VERDICT[v].compact) },
  { id: "fix", label: "В исправление", filters: { state: [...FIX_STATES] }, holds: states(FIX_STATES) },
  { id: "candidates", label: "Кандидаты", filters: { state: ["candidate"] } },
  { id: "done", label: "Закоммичены", filters: { state: [...DONE_STATES] }, holds: states(DONE_STATES) },
];

// ── search (table #12) ──────────────────────────────────────────────────────────────────────────

export const SEARCH: SearchDef<Finding> = {
  identifiers: (f) => [f.id, f.location, f.launchName, f.launch, ...f.units],
  text: (f) => [f.summary, f.observation, f.rule, f.fix, f.question, f.why, f.raw, f.evidence],
  placeholder: "Текст, файл, id, юнит",
};

/** The search over a run whose cells show its ids in compact forms: an id typed as the row shows it is found too. */
export const searchFor = (short: ReadonlyMap<string, string>): SearchDef<Finding> => ({ ...SEARCH, identifiers: (f) => [...SEARCH.identifiers(f), short.get(f.id)] });

// ── filters (table #11): options over the run, counts from the query ───────────────────────────

type FilterRun = Pick<Run, "findings" | "launches" | "units">;

/** The «Отчёт» options: every launch that holds a finding, in the run's order, by its name — the run's launch names
 * are never alike (shared/states.ts → launchNames; craft-verdict cand-13). */
export function reportOptions(run: FilterRun): { value: string; label: string }[] {
  const holding = new Set(run.findings.map((f) => f.launch));
  const out = run.launches.filter((l) => holding.has(l.id)).map((l) => ({ value: l.id, label: l.name }));
  if (run.findings.some((f) => f.source === "own")) out.push({ value: OWN, label: "прогон" });
  if (run.findings.some((f) => !f.launch && f.source !== "own")) out.push({ value: NONE, label: NOT_RECORDED });
  return out;
}

/** The filters in the order of the surface's question (improve-1; PRODUCT.md → Surfaces «Находки»): what was found,
 * what the run decided, then where it came from — the toolbar folds right to left, so «Юнит» and «Отчёт» fold first.
 * «Оценка» is «Вид»'s alone (improve-2): its presets «Без оценки» and «С возражением» name it, and no control repeats
 * them. «Охват правки» and «Правка» are no filters (improve-1, design-7: no count link sets them, «интерфейс
 * перегружен»); their columns stay in the columns menu, and a value a browser kept for them is dropped on read
 * (`normalizeFilters`, design-8). */
export function filtersFor(run: FilterRun): FilterDef<Finding>[] {
  const unitIds = [...new Set([...run.units.map((u) => u.id), ...run.findings.flatMap((f) => f.units)])];
  const title = new Map(run.units.map((u) => [u.id, u.title]));
  return [
    {
      id: "severity",
      label: "Серьёзность",
      values: FACETS.severity,
      options: [{ value: MAJOR_UP, label: "major и выше" }, ...(["critical", "major", "minor"] as const).map((v) => ({ value: v, label: SEVERITY[v].compact })), { value: NONE, label: NOT_RECORDED }],
    },
    { id: "state", label: "Состояние", values: FACETS.state, options: (Object.keys(FINDING_STATUS) as FindingStatus[]).map((v) => ({ value: v, label: FINDING_STATUS[v].compact })), placeholder: "Найти состояние" },
    {
      id: "verdict",
      label: "Оценка",
      values: FACETS.verdict,
      options: [{ value: OBJECTED, label: "с возражением" }, ...(Object.keys(VERDICT) as Verdict[]).map((v) => ({ value: v, label: VERDICT[v].compact })), { value: NONE, label: "без оценки" }],
      byPreset: true,
      byOperator: true,
    },
    { id: "report", label: "Отчёт", values: FACETS.report, options: reportOptions(run), placeholder: "Найти отчёт" },
    { id: "unit", label: "Юнит", values: FACETS.unit, options: [...unitIds.map((id) => ({ value: id, label: title.has(id) ? `${id} «${title.get(id)}»` : id })), { value: NONE, label: "без юнита" }], placeholder: "Найти юнит" },
  ];
}
