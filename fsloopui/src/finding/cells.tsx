// A finding's compact parts, one per fact, read by the findings table's cells, the compact finding row other views
// list and the finding article (rules/ui → Conventions 1, 4, 5): the severity, the run's state with its unit, the
// user's verdict. Words and tones come from shared/states.ts; an absent field reads «не записано», never a guess.
import { ImageIcon } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import type { Finding } from "../../shared/model.ts";
import { FINDING_STATUS, NOT_RECORDED, SEVERITY, stageOf, VERDICT } from "../../shared/states.ts";
import { count, NOUNS } from "../../shared/text.ts";
import { Dash, OwnMark, StatusDot, type DotState } from "@/ui";
import { verdictLine } from "./words.ts";

type Severe = Pick<Finding, "severity">;

/** The severity's map entry; a finding without one reads «не записано» with a neutral dot (Conventions 4). */
export const severityState = (f: Severe): DotState => (f.severity ? SEVERITY[f.severity] : { tone: "neutral", label: NOT_RECORDED });

/** The unit a state names after its word: the fixing unit, else the first unit whose brief closes it — none in that
 * unit's own detail (`host`), where it would repeat the unit the page is about (ux 2). */
export const stateUnit = (f: Pick<Finding, "unit" | "units">, host?: string): string | null => {
  const unit = f.unit ?? f.units[0] ?? null;
  return unit === host ? null : unit;
};

/** «исправляется · u3», «кандидат»: the compact state, the unit last so truncation cuts only it. */
export const stateText = (f: Pick<Finding, "effectiveStatus" | "unit" | "units">): string => stateTextIn(f, undefined);

/** The same, in a list `host` holds: in that unit's own detail the word alone. */
export const stateTextIn = (f: Pick<Finding, "effectiveStatus" | "unit" | "units">, host: string | undefined): string => [FINDING_STATUS[f.effectiveStatus].compact, stateUnit(f, host)].filter(Boolean).join(" · ");

export function SeverityCell({ finding, form = "compact" }: { finding: Severe; form?: "compact" | "full" }) {
  return <StatusDot state={severityState(finding)} form={form} truncate />;
}

export function StateCell({ finding, host }: { finding: Pick<Finding, "effectiveStatus" | "unit" | "units">; host?: string }) {
  const unit = stateUnit(finding, host);
  return <StatusDot state={FINDING_STATUS[finding.effectiveStatus]} detail={unit ?? undefined} truncate />;
}

/** A finding's frames, counted where its sentence stands, so a row with frames shows it before it expands
 * (u4-shape cand-4): a picture's mark and the number, «2 кадра» in its title and for a screen reader. It keeps its
 * width; the sentence beside it truncates (rules/ui → Tables 5). */
export function FrameCount({ frames }: { frames: number }) {
  const full = count(frames, NOUNS.frame);
  return (
    <span data-slot="frame-count" title={full} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
      <ImageIcon aria-hidden="true" className="size-3.5" />
      <span className="sr-only">{full}</span>
      <span aria-hidden="true">{frames}</span>
    </span>
  );
}

/** The mono characters an id cell holds whole (p3-assess-craft-findings#craft-1): the form is cut to them where the cut
 * leaves it distinct, and the cells are as wide as they are. */
export const ID_CHARS = 26;

/** An id's report, and the lens its local part names: «p1-review-critic-code», «code» of «…#code-3». */
function idParts(id: string): { report: string; lens: string } {
  const at = id.lastIndexOf("#");
  return { report: id.slice(0, Math.max(0, at)), lens: id.slice(at + 1).replace(/-?\d+$/, "") };
}

/** The forms a report may take before «#local», the first the shortest that tells the most: its name without the head
 * the run's reports share («p1-map-craft-») — and without its first words where the whole id would pass `ID_CHARS`
 * («agent-servers») —, then with its kind («critic-code»); then what tells passes and stages apart, never a word the
 * local part repeats: «p2-findings», «p1-review» before «#code-3»; then the report whole. */
function reportForms(report: string, lens: string, local: number): string[] {
  const parts = report.split("-");
  // «p1-review», or the run's own «integrate» and «finish», which belong to no pass
  const head = stageOf(parts.slice(0, 2).join("-")).pass !== null ? 2 : stageOf(parts[0]).step !== null ? 1 : 0;
  if (!head || parts.length <= head) return [report];
  const tail = (cut: number) => parts.slice(cut).join("-");
  let cut = Math.min(head + 1, parts.length - 1);
  while (cut < parts.length - 1 && tail(cut).length + local > ID_CHARS) cut++;
  const out: string[] = [];
  for (; cut >= head; cut--) out.push(tail(cut));
  const isWord = (p: string) => /\p{L}{2}/u.test(p);
  const named = parts.slice(head).filter((p) => ![lens, parts[head - 1], "critic"].includes(p));
  // «craft-findings» is «findings» beside another word: a surface's critic is a craft critic
  const own = named.filter((p) => p !== "craft").some(isWord) ? named.filter((p) => p !== "craft") : named;
  if (head === 2 && own.some(isWord)) out.push([parts[0], ...own].join("-"));
  if (own.length || parts.slice(head).includes(lens)) out.push([...parts.slice(0, head), ...own].join("-"));
  return [...out, report];
}

/** The compact form of each of the run's finding ids (f5 craft-2): the report in the first of its `reportForms` no other
 * report's findings of that lens read alike in, then «#local», so the compact ids are as distinct as the ids. An id
 * outside the run's «<stage>-<report>» naming is kept whole. `held` — the forms the view has shown: a report shown before keeps
 * its form while the run is live, and a report added later that would read like it takes the longer form itself
 * (verdict-3 cand-3: the id the operator learned never changes under him). */
export function shortIds(ids: Iterable<string>, held?: ReadonlyMap<string, string>): Map<string, string> {
  /** A report's findings of one lens, in the form they take. */
  interface Series {
    lens: string;
    forms: string[];
    at: number;
    held: boolean;
  }
  const keyOf = (id: string) => `${idParts(id).report}#${idParts(id).lens}`;
  const all = [...ids];
  const local = new Map<string, number>();
  for (const id of all) local.set(keyOf(id), Math.max(local.get(keyOf(id)) ?? 0, id.length - idParts(id).report.length));
  const kept = new Map([...(held ?? [])].map(([id, shown]) => [keyOf(id), idParts(shown).report]));
  const series = new Map<string, Series>();
  for (const id of all) {
    const key = keyOf(id);
    const { report, lens } = idParts(id);
    const shown = kept.get(key);
    if (report && !series.has(key)) series.set(key, { lens, forms: shown === undefined ? reportForms(report, lens, local.get(key) ?? 0) : [shown], at: 0, held: shown !== undefined });
  }
  const form = (s: Series) => s.forms[s.at];
  for (;;) {
    const by = new Map<string, Series[]>();
    for (const s of series.values()) by.set(`${form(s)}#${s.lens}`, [...(by.get(`${form(s)}#${s.lens}`) ?? []), s]);
    const alike = [...by.values()].filter((g) => g.length > 1).flat().filter((s) => !s.held && s.at < s.forms.length - 1);
    if (!alike.length) break;
    for (const s of alike) s.at++;
  }
  return new Map(
    all.map((id) => {
      const s = series.get(keyOf(id));
      return [id, s ? form(s) + id.slice(idParts(id).report.length) : id];
    }),
  );
}

/** The run's compact ids, given by the view that shows them; none — the cell reads the whole id. */
export const ShortIds = createContext<ReadonlyMap<string, string> | null>(null);

/** A finding's id in the run's compact form — what tells it from another report's finding (f5 craft-2), whole in its
 * cell; a longer one cuts the report's part, never «#local», and the whole id is the title (rules/ui → Tables 5). The report's part, repeated
 * down a page, in ink-3, «#local» in ink-2, so the mono id never reads heavier than the sentence (assess craft-5). */
export function FindingId({ id, hl = (t) => t }: { id: string; hl?: (text: string) => ReactNode }) {
  const short = useContext(ShortIds)?.get(id) ?? id;
  const at = short.lastIndexOf("#");
  const [report, local] = at > 0 ? [short.slice(0, at), short.slice(at)] : ["", short];
  return (
    <span data-slot="finding-id" title={id} className="flex min-w-0 font-mono text-xs">
      <span className="min-w-0 truncate text-muted-foreground">{hl(report)}</span>
      <span className="shrink-0 text-ink-2">{hl(local)}</span>
    </span>
  );
}

/** The operator's 6 px pencil square after a rated finding's severity — his verdict on the row at every width, «Оценка»
 * yielding at 900 (f5 craft-1; DESIGN.md → The Pencil Rule); the verdict's words in its title and for a screen reader.
 * Nothing before it is set; it takes no room from the severity's word. */
export function VerdictMark({ finding }: { finding: Pick<Finding, "verdict"> }) {
  if (!finding.verdict) return null;
  const words = verdictLine({ verdict: finding.verdict.verdict, at: null }, 0);
  return (
    <span data-slot="verdict-mark" title={words} className="inline-flex shrink-0">
      <OwnMark />
      <span className="sr-only">{words}</span>
    </span>
  );
}

/** The user's verdict, compact: its word in ink, the square standing beside the severity; «—» before one is set. */
export function VerdictCell({ finding }: { finding: Pick<Finding, "verdict"> }) {
  return finding.verdict ? <span className="truncate">{VERDICT[finding.verdict.verdict].compact}</span> : <Dash />;
}
