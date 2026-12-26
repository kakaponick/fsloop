// The overview (surfaces/shell.md → VIEWS «Отчёты»; LEADS: no report open): what the user reads before choosing a
// report. The rail's current item beside it names the place, so no heading repeats it (craft-7): the region keeps the
// name for a screen reader, and a one-line lead opens it — «Баллы» the term its glossary explains for the whole list,
// the bar's floors — the run's own, or impeccable's band named as such (code-48) —, then «Расход токенов», a jump to
// the spend inside the reader's own scroller (design-18), then the link to the run's own final report (craft-28). Then
// the run's surfaces as one flat list in the margin idiom, in two groups: first those with a critical or major still
// standing after the run's decisions, or with their latest score under the bar — the surfaces to read first (craft-3)
// —, then the rest; in each, by what stands, then by the latest critique and audit, the lowest first (craft-33).
// The columns' words stand once over the list, sticky at its top, each group's heading sticking under them (verdict-3
// craft-4), its count beside its words, off the score columns (craft-8). Each surface is one 32 px row in the rail's
// face (cand-2), a link to its latest craft report: the key, then fixed tabular columns — the critical and major still
// standing (craft-11; no column on a closed run with none, whose heading says it, p3-assess craft-4), the latest audit
// and critique, the score alone where its scale is its column's (cand-6) — so the scores compare down the list; the margin holds the dot of its worst severity still standing. What the run decided is
// the report's and the rail's line (craft-2). What asks for the operator — a count still standing, a score under the
// bar — is ink; what does not is ink-3 (The Lead Rule). The list is as wide as its columns, and what the launches
// spent (u6-shape cand-1) is its neighbour where the reader holds both — there the lead's jump to it goes —, under it
// where it does not (map craft-8, p3-assess craft-6).
// Every word is sections.ts's.
import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import type { Finding, RunBar, RunTokens, Surface } from "../../../shared/model.ts";
import { SEVERITY, stageOf } from "../../../shared/states.ts";
import { count, NOUNS, num, tokens as tokensOf, type SpendRow } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import { FactList, flatItem, FlatList, GlossaryTooltip, GroupHeading, LINK_CLIP, LinkButton, ListRow, MarginCell, NotRecorded, revealIn } from "@/ui";
import { LINK_CLASS } from "../../app/links.tsx";
import { movedFrom, overviewGroups, rankSurfaces, type SurfaceLine } from "./model.ts";
import { OVERVIEW_ITEM } from "./rail.tsx";
import { seriesText } from "./scores.tsx";
import { COLUMN_WORDS, FINAL_REPORT_TITLE, GROUP_WORDS, OVERVIEW_LIST, overviewEmpty, overviewLead, SCORE_WORDS, scoreBar, scoresGlossary, severityText, SPEND_NONE, spendAgent, SPEND_TITLE, SURFACE_NOUN, underBar, type ScoreScale } from "./sections.ts";

/** An agent's own name, as written, is an identifier: its label reads in mono (craft-36), the row marked by its value. */
const WRITTEN = "[&_[data-slot=fact]:has([data-written])>dt]:font-mono [&_[data-slot=fact]:has([data-written])>dt]:text-xs";

/** One spend list: a row per key — a stage in its words, an agent as `spendAgent` names it — and its tokens, the number
 * alone: the heading over both lists says of what (ux 2). Its launches, which the rail's headings count, and the split
 * in the title. Both lists stand on the one grid of `Spend`: one label column, the values right-aligned (craft-35). */
function SpendList({ title, rows, label }: { title: string; rows: readonly SpendRow[]; label: (key: string) => { label: string; written?: boolean } }) {
  return (
    <section aria-label={title} className="col-span-2 grid grid-cols-subgrid gap-y-1">
      <h4 className="col-span-2 m-0 text-xs font-normal text-muted-foreground">{title}</h4>
      <FactList
        label={title}
        className={cn("col-span-2 grid-cols-subgrid", WRITTEN)}
        facts={rows.map((r) => {
          const t = tokensOf(r.spend);
          const { label: words, written } = label(r.key);
          return {
            key: r.key,
            label: words,
            value: (
              <span data-written={written ? "" : undefined} title={`${count(r.launches, NOUNS.launch)} · ${t.title}`} className="block text-right tabular-nums">
                {t.number}
              </span>
            ),
          };
        })}
      />
    </section>
  );
}

/** «Расход токенов», a part of the overview under its heading: by stage — with its pass, but on a closed run of one pass
 * (craft-31) —, then by agent kind; «не записано» where the launches recorded none, never a zero. */
export function Spend({ tokens, onePass }: { tokens: RunTokens; onePass: boolean }) {
  return (
    <section aria-labelledby="reports-spend" data-slot="reports-spend" className="flex max-w-measure min-w-0 flex-col gap-3">
      <h3 id="reports-spend" className="m-0 text-sm font-semibold">
        {SPEND_TITLE}
      </h3>
      {tokens.stage.length || tokens.kind.length ? (
        <div className="grid w-fit grid-cols-[auto_auto] gap-x-4 gap-y-3">
          <SpendList title="По этапам" rows={tokens.stage} label={(k) => ({ label: onePass ? stageOf(k).compact : stageOf(k).full })} />
          <SpendList title="По агентам" rows={tokens.kind} label={spendAgent} />
        </div>
      ) : (
        <p data-slot="spend-none" className="m-0">
          <NotRecorded cause={SPEND_NONE} />
        </p>
      )}
    </section>
  );
}

/** Each column's one width, the head's and every row's, sized to its words at xs (table #10): the values align down
 * the list (craft-8), and at 900 px the key keeps its room beside them (craft-1). Every column is numeric, so every one
 * is right-aligned, the count still standing included (p2-assess craft-5, table #9). */
const COLUMN = { open: "w-38 truncate text-right", audit: "w-18 text-right", critique: "w-22 text-right" } as const;

/** Where the list and the spend stand side by side, by the overview's own width (p3-assess craft-6): with the list's two
 * score columns from 46 rem — the 1440 reader holds them —, with «Осталось critical и major» from 56 rem. The jump to
 * the spend goes there, since it is in view. Each class is written whole, so Tailwind finds it. */
const BESIDE = {
  scores: { pair: "@min-[46rem]/overview:flex-row", jump: "@min-[46rem]/overview:hidden" },
  standing: { pair: "@min-[56rem]/overview:flex-row", jump: "@min-[56rem]/overview:hidden" },
} as const;

/** The scale each column's words name: a cell on it shows the score alone. */
const SCALE: Record<ScoreScale, number> = { audit: 20, critique: 40 };

/** «Расход токенов» from the lead: the spend comes 8 px under the top of the reader's own scroller, and nothing above
 * that scroller moves — the outline's jump, never a `#hash` (DESIGN.md → Object Address; Conventions 12). */
function toSpend(e: MouseEvent<HTMLElement>) {
  const scroller = e.currentTarget.closest<HTMLElement>("[data-slot=report-reader-scroll]");
  const spend = scroller?.querySelector<HTMLElement>("[data-slot=reports-spend]");
  if (scroller && spend) revealIn(scroller, spend, { focus: false });
}

/** The latest score of one scale, against the run's bar: ink when under it, ink-3 when not; before it, in ink-3, the
 * score the run began at where it moved — «23 → 28» (craft-34); the whole series in its title. On its column's scale
 * the cell shows the score alone — its «из 20» is the column's (ux 2); a screen reader hears it. */
function Score({ line, which, bar }: { line: SurfaceLine; which: ScoreScale; bar: RunBar | null }) {
  const last = line.scores.at(-1);
  const from = movedFrom(line.scores, which);
  const value = last ? last[which] : null;
  const max = last ? (which === "audit" ? last.auditMax : last.critiqueMax) : null;
  const under = underBar(which, value, max, bar);
  const scale = max === null ? "" : ` из ${num(max)}`;
  return (
    <span data-slot={`surface-${which}`} title={line.scores.length ? seriesText(line.scores, which) : undefined} className={cn(COLUMN[which], under && "text-foreground")}>
      <span className="sr-only">{SCORE_WORDS[which]} </span>
      <span data-slot="score-shown">
        {from !== null && <span className="text-muted-foreground">{`${num(from)} → `}</span>}
        {value === null ? "—" : `${num(value)}${max === SCALE[which] ? "" : scale}`}
      </span>
      {value !== null && max === SCALE[which] && <span className="sr-only">{scale}</span>}
      {under && max !== null && <span className="sr-only">, ниже планки {num(scoreBar(bar, which, max))}</span>}
    </span>
  );
}

function Cells({ line, bar, standing }: { line: SurfaceLine; bar: RunBar | null; standing: boolean }) {
  const open = [
    { severity: "critical" as const, n: line.critical },
    { severity: "major" as const, n: line.major },
  ].filter((c) => c.n > 0);
  return (
    <span className="flex items-baseline gap-3">
      {standing && (
        <span data-slot="surface-open" title={open.length ? severityText(open) : undefined} className={cn(COLUMN.open, open.length && "text-foreground")}>
          <span className="sr-only">{COLUMN_WORDS.open} </span>
          {open.length ? severityText(open) : "0"}
        </span>
      )}
      <Score line={line} which="audit" bar={bar} />
      <Score line={line} which="critique" bar={bar} />
    </span>
  );
}

/** The columns' words on the rows' grid — the margin, the key, then each column at its width —, once over the whole
 * list, sticky at its top (verdict-3 craft-4). */
function ColumnHead({ standing }: { standing: boolean }) {
  return (
    <div data-slot="overview-columns" aria-hidden="true" className="sticky top-0 z-20 flex h-5 min-w-0 items-center bg-background text-xs text-muted-foreground">
      <MarginCell />
      <span className="flex min-w-0 flex-1 items-baseline gap-2 pr-3 pl-2">
        <span data-slot="column-word" className="min-w-0 truncate">
          {COLUMN_WORDS.surface}
        </span>
        <span className="ml-auto flex shrink-0 items-baseline gap-3">
          {standing && (
            <span data-slot="column-word" className={COLUMN.open}>
              {COLUMN_WORDS.open}
            </span>
          )}
          <span data-slot="column-word" className={COLUMN.audit}>
            {COLUMN_WORDS.audit}
          </span>
          <span data-slot="column-word" className={COLUMN.critique}>
            {COLUMN_WORDS.critique}
          </span>
        </span>
      </span>
    </div>
  );
}

function SurfaceRow({ line, hrefOf, bar, standing }: { line: SurfaceLine; hrefOf: (launch: string) => string | null; bar: RunBar | null; standing: boolean }) {
  const latest = line.scores.at(-1)?.launch ?? null;
  const href = latest ? hrefOf(latest) : null;
  const worst = line.critical ? SEVERITY.critical.tone : line.major ? SEVERITY.major.tone : undefined;
  return (
    <ListRow
      {...flatItem(line.key)}
      data-surface={line.key}
      name={{ text: line.key, title: line.label === line.key ? line.key : `${line.key} — ${line.label}` }}
      fact={<Cells line={line} bar={bar} standing={standing} />}
      tone={worst}
      render={href ? <Link to={href} /> : undefined}
    />
  );
}

export interface OverviewProps {
  surfaces: readonly Surface[];
  findings: readonly Finding[];
  bar: RunBar | null;
  tokens: RunTokens;
  hrefOf: (launch: string) => string | null;
  /** The run is closed: nothing in its folder changes any more. */
  closed: boolean;
  /** A closed run of one pass: no spend row names it. */
  onePass: boolean;
  /** The address of the run's own final report; null where it has none. */
  finalHref: string | null;
}

export function Overview({ surfaces, findings, bar, tokens, hrefOf, closed, onePass, finalHref }: OverviewProps) {
  const lines = rankSurfaces(surfaces, findings, bar);
  const groups = overviewGroups(lines);
  const lead = overviewLead(bar);
  // «Осталось critical и major» leaves the list of a closed run with none standing, where every row says «0»
  // (p3-assess craft-4); taken once, as the overview opens, so a run that closes under the reader moves nothing (Strict 1)
  const [standing] = useState(() => !closed || lines.some((l) => l.critical + l.major > 0));
  // the sentence of a run with no scores, taken once too: a final report written later waits in the rail's strip
  const [none] = useState(() => overviewEmpty({ closed, final: finalHref !== null }));
  const beside = standing ? BESIDE.standing : BESIDE.scores;
  const wordsOf = (id: "attention" | "settled") => GROUP_WORDS[id === "attention" && !standing ? "below" : id];
  return (
    <section aria-label={OVERVIEW_ITEM} data-slot="reports-overview" className="@container/overview flex min-w-0 flex-col gap-2">
      {lines.length ? (
        <>
          {/* one line, its 20 px box from the first paint (Strict 1) */}
          <p data-slot="overview-lead" className="m-0 flex h-5 whitespace-pre text-muted-foreground">
            {/* in a reader too narrow for the whole line the bar's words give way, never the ways on */}
            <span title={lead[0] + lead[1]} className={cn("min-w-0 truncate", LINK_CLIP)}>
              <GlossaryTooltip term={lead[0]} entries={scoresGlossary(bar)} />
              {lead[1]}
            </span>
            <span data-slot="spend-jump" className={cn("shrink-0", beside.jump)}>
              {lead[2]}
              <LinkButton className="align-baseline text-sm" onClick={toSpend}>
                {lead[3]}
              </LinkButton>
            </span>
            {finalHref && (
              <span className="shrink-0">
                {lead[2]}
                <Link to={finalHref} className={LINK_CLASS}>
                  {FINAL_REPORT_TITLE}
                </Link>
              </span>
            )}
          </p>
          <div className={cn("flex min-w-0 flex-col items-start gap-6", beside.pair)}>
            <FlatList label={OVERVIEW_LIST} className="max-w-full min-w-0 shrink-0">
              <ColumnHead standing={standing} />
              {groups.map((g) => (
                <section key={g.id} aria-label={wordsOf(g.id)} data-group={g.id} className="flex flex-col">
                  <GroupHeading
                    label={
                      <>
                        {wordsOf(g.id)}
                        <span title={count(g.lines.length, SURFACE_NOUN)} className="font-normal text-muted-foreground tabular-nums">
                          {" · "}
                          {num(g.lines.length)}
                        </span>
                      </>
                    }
                    className="top-5"
                  />
                  {g.lines.map((line) => (
                    <SurfaceRow key={line.key} line={line} hrefOf={hrefOf} bar={bar} standing={standing} />
                  ))}
                </section>
              ))}
            </FlatList>
            <Spend tokens={tokens} onePass={onePass} />
          </div>
        </>
      ) : (
        <>
          <p data-slot="overview-empty" className="m-0 max-w-measure text-muted-foreground">
            {none[0]}
            {none[1] && finalHref && (
              <Link to={finalHref} className={LINK_CLASS}>
                {none[1]}
              </Link>
            )}
            {none[2]}
          </p>
          <Spend tokens={tokens} onePass={onePass} />
        </>
      )}
    </section>
  );
}
