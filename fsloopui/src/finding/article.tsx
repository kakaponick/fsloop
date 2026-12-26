// The finding article (surfaces/findings.md → BLOCKS → FindingDetail; rules/ui → Tables 3, Layout 5, 7): what a
// finding's row expands into, in «Находки», under a unit in «Юниты» and in a report in «Отчёты» — one article for
// all three (j12). A fact line; then the text as the critic wrote it, split once by the server into «Наблюдение»,
// «Правка», the user's question it answers, «Правило» — or one «Текст находки» where the line has no split, never a
// section twice, nor the sentence its row shows whole; then the run's decision with its units, the user's verdict and the frames the text cites.
import { CopyIcon } from "lucide-react";
import type { ReactNode } from "react";
import { plainColons } from "../../shared/first-sentence.ts";
import type { Finding, Run } from "../../shared/model.ts";
import { DECISION, FINDING_STATUS, stageOf, UNIT_STATE, type Decision, type FindingStatus } from "../../shared/states.ts";
import { frameSrc } from "@/api";
import { cn } from "@/lib/utils";
import { useCellCut } from "@/table/cell-cut.tsx";
import { Button, copyLabel, copyText, FrameStrip, Hint, NotRecorded, PLACE_WHAT, rowLine, RunningText, StatusDot, type Frame } from "@/ui";
import { ObjectLink, resolverFor, routerLink } from "../app/links.tsx";
import { SeverityCell } from "./cells.tsx";
import { DONE_STATES, FIX_STATES } from "./facets.ts";
import { CAUSE, CONFIDENCE, DECISION_WHY, enumFact, FACT, reportWord, SECTION, verdictValue } from "./words.ts";

type ArticleRun = Pick<Run, "findings" | "units" | "launches" | "journal"> & { key: string };

export interface FindingArticleProps {
  run: ArticleRun;
  finding: Finding;
  /** The verdict's place: the findings view puts the verdict control here; elsewhere the saved verdict is read-only. */
  verdict?: ReactNode;
  /** The shared clock, for the saved verdict's time. */
  now: number;
  /** The article is a row's detail: the row right above shows the severity, the state and the sentence, so the article
   * leaves out what it says whole (ux 2). */
  inRow?: boolean;
  /** Whether that row shows the run's state; where it does not — «Состояние» yielded to the box or was hidden —
   * «Решение прогона» says it. */
  stateInRow?: boolean;
  /** Whether that row shows the finding's id; where it does not — «ID» yielded to the box or was hidden — the fact line
   * opens with it, whole (p4 craft-2). */
  idInRow?: boolean;
  /** The report the article is read inside (its launch id): a finding of it leaves «отчёт» out — a link to the page the
   * user is on carries nothing (ux 2). */
  report?: string;
  className?: string;
}

/** The stage fact's value beside a report named `name`: what the name does not already say (ux 2; craft-1). A name
 * that carries the whole stage («craft · проход 1 · ревью») leaves the fact out — null; one that carries its pass
 * («design · check · проход 2») leaves the stage its word — «декомпозиция»; otherwise the stage in full. */
export function stageFact(stage: string | null | undefined, name: string | null): string | null {
  const s = stageOf(stage);
  if (!name || !s.stage) return s.full;
  const parts = name.split(" · ");
  const carries = (seq: readonly string[]) => parts.some((_, i) => seq.every((p, k) => parts[i + k] === p));
  if (carries(s.full.split(" · "))) return null;
  if (s.pass !== null && carries([`проход ${s.pass}`])) return s.compact;
  return s.full;
}

/** The sections the text splits into, in reading order; one «Текст находки» when it has no split. */
export function textSections(f: Pick<Finding, "rule" | "observation" | "fix" | "fixCommand" | "question" | "raw" | "evidence">): { title: string; text: string }[] {
  if (!f.rule && !f.fix && !f.question) {
    const whole = f.observation ?? f.raw ?? f.evidence;
    return whole ? [{ title: SECTION.whole, text: whole }] : [];
  }
  const out: { title: string; text: string }[] = [];
  if (f.observation) out.push({ title: SECTION.observation, text: f.observation });
  if (f.fix || f.fixCommand) out.push({ title: SECTION.fix, text: [f.fixCommand ? `\`/impeccable ${f.fixCommand}\`` : null, f.fix].filter(Boolean).join(" — ") });
  if (f.question) out.push({ title: SECTION.question, text: f.question });
  if (f.rule) out.push({ title: SECTION.rule, text: f.rule });
  return out;
}

/** A text as a row's sentence reads it: one plain line, its colons by the sentence's own rule. */
const asSentence = (text: string): string => plainColons(rowLine(text));

/** Whether a section only repeats the sentence of the row above it: the critic's whole observation is that sentence. */
const repeatsRow = (f: Pick<Finding, "summary">, s: { title: string; text: string }): boolean => (s.title === SECTION.observation || s.title === SECTION.whole) && asSentence(s.text) === asSentence(f.summary);

function Section({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-1">
      <h3 id={id} className="m-0 text-xs font-semibold text-ink-2">
        {title}
      </h3>
      {children}
    </section>
  );
}

const Sep = ({ slot }: { slot?: string }) => (
  <span aria-hidden="true" data-slot={slot} className="text-muted-foreground">
    ·
  </span>
);

function FactLine({ run, finding: f, inRow, idInRow, report }: { run: ArticleRun; finding: Finding; inRow: boolean; idInRow: boolean; report?: string }) {
  const label = (text: string) => <span className="text-muted-foreground">{text}</span>;
  const facts: { key: string; node: ReactNode }[] = [];
  if (!idInRow)
    facts.push({
      key: "id",
      node: (
        <span>
          {label(FACT.id)} <span className="font-mono text-xs break-all">{f.id}</span>
        </span>
      ),
    });
  // a row's detail leaves out the severity its row shows right above it (ux 2)
  if (!inRow) facts.push({ key: "severity", node: <SeverityCell finding={f} form="full" /> });
  // the critic's enums in Russian, the raw value and its meaning in the title (ux 0)
  for (const [key, words, name, value] of [
    ["confidence", CONFIDENCE, FACT.confidence, f.confidence],
    ["cause", CAUSE, FACT.cause, f.cause],
  ] as const) {
    if (!value) continue;
    const fact = enumFact(words, name, value);
    facts.push({ key, node: <span title={fact.title}>{fact.text}</span> });
  }
  // inside the report it names, the finding's report is the page itself (ux 2)
  if (!(f.launch && f.launch === report))
    facts.push({
      key: "report",
      node: (
        <span>
          {label(FACT.report)}{" "}
          {f.launch ? (
            // the name in quotes: its own «·» («design · check · проход 2») never reads as the line's
            <>
              «
              <ObjectLink run={run} kind="report" id={f.launch}>
                {f.launchName}
              </ObjectLink>
              »
            </>
          ) : f.source === "own" ? (
            reportWord(f)
          ) : (
            <NotRecorded />
          )}
        </span>
      ),
    });
  // the stage says only what the report's name does not: «проход 2» once on the line; a stage of two parts in quotes,
  // as the report's name, so its own «·» never reads as the line's (p1 craft-6)
  const stage = stageFact(f.stage, f.launch ? f.launchName : null);
  if (stage !== null)
    facts.push({
      key: "stage",
      node: (
        <span>
          {label(FACT.stage)} {stage.includes(" · ") ? `«${stage}»` : stage}
        </span>
      ),
    });
  facts.push({
    key: "location",
    node: f.location ? (
      <span className="inline-flex min-w-0 items-center gap-1">
        {label(FACT.location)} <span className="min-w-0 font-mono text-xs break-all">{f.location}</span>
        <Hint label={copyLabel(PLACE_WHAT)}>
          <Button size="icon-xs" aria-label={copyLabel(PLACE_WHAT)} onClick={() => void copyText(f.location ?? "", PLACE_WHAT)}>
            <CopyIcon />
          </Button>
        </Hint>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1">
        {label(FACT.location)} <NotRecorded />
      </span>
    ),
  });
  // each «·» ends the fact before it, inside that fact's unbreakable box: a wrapped line opens with a label, never «·»
  return (
    <p data-slot="finding-facts" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
      {facts.map((fact, i) => (
        <span key={fact.key} className="inline-flex min-w-0 items-center gap-2">
          {fact.node}
          {i < facts.length - 1 && <Sep slot="fact-sep" />}
        </span>
      ))}
    </p>
  );
}

/** The states each decision of the run leads to: a state among them already says the decision (assess craft-2). */
const IMPLIED: Readonly<Record<Decision, readonly FindingStatus[]>> = {
  fix: [...FIX_STATES, ...DONE_STATES],
  candidate: ["candidate"],
  open: ["open"],
  duplicate: ["duplicate"],
  declined: ["declined"],
  dropped: ["dropped"],
  none: ["undecided"],
};

/** What «Решение прогона» says beyond the state: the run's decision where the state does not follow from it, the units,
 * the links, the why; null — nothing. */
function decisionFacts(f: Finding) {
  const decision = f.decision ? DECISION[f.decision] : null;
  const differs = f.decision && decision && !IMPLIED[f.decision].includes(f.effectiveStatus) ? decision : null;
  return { differs, more: differs !== null || f.units.length > 0 || Boolean(f.duplicateOf || f.repeatedBy || f.why) };
}

/** «Решение прогона»: the state in full — left out in a detail whose row shows it right above (ux 2) —, the run's
 * decision where it reads otherwise, each unit that fixes it with its state, then the run's why. */
function Decision({ run, finding: f, withState }: { run: ArticleRun; finding: Finding; withState: boolean }) {
  const status = FINDING_STATUS[f.effectiveStatus];
  const { differs } = decisionFacts(f);
  const units = f.units.map((id) => ({ id, unit: run.units.find((u) => u.id === id) ?? null }));
  return (
    <div className="flex flex-col gap-1.5">
      {(withState || differs) && (
        <p className="m-0 flex flex-wrap items-center gap-x-2">
          {withState && <StatusDot state={status} form="full" />}
          {withState && differs && <Sep />}
          {differs && <span className="text-muted-foreground">решение: {differs.full}</span>}
        </p>
      )}
      {units.length > 0 && (
        <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0">
          {units.map(({ id, unit }) => (
            <li key={id} className="flex min-w-0 flex-wrap items-center gap-x-2">
              <ObjectLink run={run} kind="unit" id={id}>
                <span className="font-mono text-xs">{id}</span>
                {unit && <> «{unit.title}»</>}
              </ObjectLink>
              {unit && (
                <>
                  <span aria-hidden="true" className="text-muted-foreground">
                    —
                  </span>
                  <StatusDot state={UNIT_STATE[unit.state]} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {f.duplicateOf && (
        <p className="m-0">
          дубликат находки <ObjectLink run={run} kind="finding" id={f.duplicateOf} />
        </p>
      )}
      {f.repeatedBy && (
        <p className="m-0">
          повторилась в находке <ObjectLink run={run} kind="finding" id={f.repeatedBy} />
        </p>
      )}
      {f.why && (
        // the run's why, named beside its first line (map craft-7) rather than under a label of its own (assess
        // craft-3): running text at the body step like every text of the article
        <div data-slot="decision-why" className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2">
          <span className="text-xs text-muted-foreground">{DECISION_WHY}</span>
          <RunningText text={f.why} resolve={resolverFor(run)} renderLink={routerLink} />
        </div>
      )}
    </div>
  );
}

export function FindingArticle({ run, finding: f, verdict, now, inRow = false, stateInRow = inRow, idInRow = true, report, className }: FindingArticleProps) {
  // the row's sentence said again only where its cell cut it, measured as the row opened (craft-5, design-10)
  const cut = useCellCut(f.id);
  const all = textSections(f);
  const sections = inRow && !cut ? all.filter((s) => !repeatsRow(f, s)) : all;
  const withState = !stateInRow;
  // the verdict under its own heading: the control where the view writes it, else the saved one read-only
  const shownVerdict = verdict ?? (f.verdict ? <p className="m-0">{verdictValue(f.verdict, now)}</p> : null);
  const resolve = resolverFor(run);
  const frames: Frame[] = f.frames.map((name) => ({ src: frameSrc(run.key, name), name }));
  const base = `finding-${f.id.replace(/[^\w-]/g, "-")}`;
  return (
    <article data-slot="finding-article" aria-label={`Находка ${f.id}`} className={cn("@container/finding flex flex-col gap-4", className)}>
      <FactLine run={run} finding={f} inRow={inRow} idInRow={idInRow} report={report} />
      {/* from 52 rem (`beside`) the decision and the verdict stand beside the text; the frames follow the text in its own column's
          flow, so no row of the grid waits on the side column's height (map craft-8) */}
      <div className="grid items-start gap-x-10 gap-y-4 @min-beside/finding:grid-cols-article">
        <div data-slot="finding-text" className="flex min-w-0 flex-col gap-3 empty:hidden">
          {sections.map((s, i) => (
            <Section key={s.title} title={s.title} id={`${base}-t${i}`}>
              <RunningText text={s.text} resolve={resolve} renderLink={routerLink} />
            </Section>
          ))}
          {!all.length && (
            <Section title={SECTION.whole} id={`${base}-t0`}>
              <NotRecorded />
            </Section>
          )}
          {frames.length > 0 && (
            <div data-slot="finding-frames" className="min-w-0">
              <Section title={SECTION.frames} id={`${base}-f`}>
                <FrameStrip frames={frames} />
              </Section>
            </div>
          )}
        </div>
        <div data-slot="finding-side" className="flex min-w-0 flex-col gap-4">
          {/* a row's detail whose decision adds nothing to the row's state draws no heading over nothing */}
          {(withState || decisionFacts(f).more) && (
            <Section title={SECTION.decision} id={`${base}-d`}>
              <Decision run={run} finding={f} withState={withState} />
            </Section>
          )}
          {shownVerdict && (
            <Section title={SECTION.verdict} id={`${base}-v`}>
              {shownVerdict}
            </Section>
          )}
        </div>
      </div>
    </article>
  );
}
