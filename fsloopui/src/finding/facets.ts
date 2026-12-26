// What a finding carries for each filter of the findings view (rules/ui → Conventions 7): a count on the run header,
// a unit row or the report rail links to «Находки» only when it equals what the view will show — `countFindings`
// runs the same values the view's filters run, so the two never disagree. Nothing here reaches the app's routes:
// the view's own modules read these constants while the app is still loading (`open.ts` holds the navigation).
import { isMajorUp, STANDING_STATES } from "../../shared/left.ts";
import type { Finding } from "../../shared/model.ts";
import type { FindingStatus, Verdict } from "../../shared/states.ts";

/** The findings view's table id: its view state is kept under it. */
export const FINDINGS_TABLE = "findings";

/** A value a finding carries when its field is absent: «не записано», «без оценки», «без юнита». */
export const NONE = "none";
/** The severity filter's «major и выше»: critical and major together. */
export const MAJOR_UP = "major+";
/** The verdict filter's «с возражением»: every verdict but «согласен» — the user disputes the finding (cand-7). */
export const OBJECTED = "objected";
/** The verdicts that dispute a finding — «с возражением» (cand-7): the one set the filter's facet and the «Вид»'s second
 * part both read, so a new verdict that does not dispute stays out of both. */
export const DISPUTING: readonly Verdict[] = ["disagree", "wrong-severity", "false-positive"];

/** «В исправление»: taken to fix and not yet done — waiting for a unit, in its unit, blocked, or back again: what stands
 * (shared/left.ts) less what waits for a decision. */
export const FIX_STATES: readonly FindingStatus[] = STANDING_STATES.filter((s) => s !== "open" && s !== "undecided");
/** «Закоммичены»: the fixing unit committed, or the fix's check closed it. */
export const DONE_STATES: readonly FindingStatus[] = ["fixed", "closed"];

/** The «Отчёт» value of the run's own findings (the second table of findings/<stage>.md): «прогон». */
export const OWN = "run";

type FindingLike = Pick<Finding, "severity" | "effectiveStatus" | "launch" | "source" | "units" | "verdict">;

/** Per filter id, the values a finding carries; a finding may carry several (its units, «major и выше»). */
export const FACETS = {
  severity: (f: FindingLike): string[] => (f.severity ? (isMajorUp(f.severity) ? [f.severity, MAJOR_UP] : [f.severity]) : [NONE]),
  state: (f: FindingLike): string[] => [f.effectiveStatus],
  report: (f: FindingLike): string[] => [f.launch ?? (f.source === "own" ? OWN : NONE)],
  unit: (f: FindingLike): string[] => (f.units.length ? f.units : [NONE]),
  verdict: (f: FindingLike): string[] => (f.verdict ? (DISPUTING.includes(f.verdict.verdict) ? [f.verdict.verdict, OBJECTED] : [f.verdict.verdict]) : [NONE]),
} as const;

export type FacetId = keyof typeof FACETS;

/** The slice another surface opens: values per filter, every value a filter's own. */
export type FindingFilter = Partial<Record<FacetId, readonly string[]>>;

/** What a closed run left standing, as this view filters it: the lead's count opens «Находки» on it, and the card counts
 * it by the same rule (shared/left.ts → leftStanding). */
export const LEFT: FindingFilter = { severity: [MAJOR_UP], state: STANDING_STATES };

/** How many findings the view shows under `filter` with no search: AND across filters, OR within one. */
export function countFindings(findings: readonly FindingLike[], filter: FindingFilter): number {
  const active = (Object.entries(filter) as [FacetId, readonly string[]][]).filter(([, v]) => v.length);
  return findings.filter((f) => active.every(([id, values]) => FACETS[id](f).some((v) => values.includes(v)))).length;
}

