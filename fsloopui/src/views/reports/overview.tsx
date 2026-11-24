// The overview (surfaces/shell.md → VIEWS «Отчёты»; LEADS: no report open): what the user reads before choosing a
// report, under one name — the rail item's, «Обзор: оценки и токены» (improve-12 (1)). A one-line lead: «Оценки» the
// term its glossary explains for the whole list, the bar — the run's own, or impeccable's band named as such (code-48)
// —, then «Расход токенов», a jump to the spend inside the reader's own scroller (design-18). Then the run's surfaces
// as one flat list in the margin idiom, in two groups: first those with a critical or major still standing after the
// run's decisions, or with their latest score under the bar — the surfaces to read first (craft-3) —, then the rest.
// Each group's sticky box holds the columns' words over its heading, so a scrolled group keeps both (code-36).
// Each surface is one 32 px row, a link to its latest craft report: the key, then fixed tabular columns — what still
// stands, what the run decided of the rest, each decision named (craft-8), the latest audit and critique, the score
// alone where its scale is the lead's (ux 2) — so the scores compare down the list; the margin holds the dot of its
// worst severity still standing. What asks for the operator — a count still standing, a score under the bar — is
// ink; what does not is ink-3 (The Lead Rule). Under the list, what the launches spent (u6-shape cand-1): tokens by
// stage and by agent kind, as the run records them. Every word is sections.ts's.
import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import type { Finding, RunBar, RunTokens, Surface } from "../../../shared/model.ts";
import { SEVERITY, stageOf } from "../../../shared/states.ts";
import { count, NOUNS, num, tokens as tokensOf, type SpendRow } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import { FactList, flatItem, FlatList, GlossaryTooltip, GroupHeading, LinkButton, ListRow, MarginCell, NotRecorded, revealIn } from "@/ui";
import { overviewGroups, rankSurfaces, type SurfaceLine } from "./model.ts";
import { OVERVIEW_ITEM } from "./rail.tsx";
import { seriesText } from "./scores.tsx";
import {
  COLUMN_WORDS,
  decidedText,
  GROUP_WORDS,
  OVERVIEW_EMPTY,
  OVERVIEW_LIST,
  overviewLead,
  SCORE_WORDS,
  scoreBar,
  scoresGlossary,
  severityText,
  SPEND_NONE,
  SPEND_TITLE,
  SURFACE_NOUN,
  underBar,
  type ScoreScale,
} from "./sections.ts";

/** One spend list: a row per key — a stage in its full words, a kind as the map writes it — its launches and its
 * tokens, the split in the title. */
function SpendList({ title, rows, label }: { title: string; rows: readonly SpendRow[]; label: (key: string) => string }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1">
      <h4 className="m-0 text-xs font-normal text-muted-foreground">{title}</h4>
      <FactList
        label={title}
        facts={rows.map((r) => {
          const t = tokensOf(r.spend);
          return {
            key: r.key,
            label: label(r.key),
            value: (
              <span title={t.title} className="tabular-nums">
                {count(r.launches, NOUNS.launch)} · {t.compact}
              </span>
            ),
          };
        })}
      />
    </section>
  );
}

/** «Расход токенов», a part of the overview under its heading: by stage, then by agent kind; «не записано» where the
 * launches recorded none, never a zero. */
export function Spend({ tokens }: { tokens: RunTokens }) {
  return (
    <section aria-labelledby="reports-spend" data-slot="reports-spend" className="flex max-w-measure flex-col gap-3">
      <h3 id="reports-spend" className="m-0 text-sm font-semibold">
        {SPEND_TITLE}
      </h3>
      {tokens.stage.length || tokens.kind.length ? (
        <>
          <SpendList title="По этапам" rows={tokens.stage} label={(k) => stageOf(k).full} />
          <SpendList title="По агентам" rows={tokens.kind} label={(k) => k} />
        </>
      ) : (
        <p data-slot="spend-none" className="m-0">
          <NotRecorded cause={SPEND_NONE} />
        </p>
      )}
    </section>
  );
}

/** Each column's one width, the head's and every row's: the values align down the list (craft-8). */
const COLUMN = { open: "w-36", decided: "w-48 truncate", score: "w-14 text-right" } as const;

/** The scale the lead names for each score: a cell on it shows the score alone. */
const SCALE: Record<ScoreScale, number> = { audit: 20, critique: 40 };

/** «Расход токенов» from the lead: the spend comes 8 px under the top of the reader's own scroller, and nothing above
 * that scroller moves — the outline's jump, never a `#hash` (DESIGN.md → Object Address; Conventions 12). */
function toSpend(e: MouseEvent<HTMLElement>) {
  const scroller = e.currentTarget.closest<HTMLElement>("[data-slot=report-reader-scroll]");
  const spend = scroller?.querySelector<HTMLElement>("[data-slot=reports-spend]");
  if (scroller && spend) revealIn(scroller, spend, { focus: false });
}

/** The latest score of one scale, against the run's bar: ink when under it, ink-3 when not; the series in its title.
 * On the lead's scale the cell shows the score alone — its «из 20» is the lead's (ux 2); a screen reader hears it. */
function Score({ line, which, bar }: { line: SurfaceLine; which: ScoreScale; bar: RunBar | null }) {
  const last = line.scores.at(-1);
  const value = last ? last[which] : null;
  const max = last ? (which === "audit" ? last.auditMax : last.critiqueMax) : null;
  const under = underBar(which, value, max, bar);
  const scale = max === null ? "" : ` из ${num(max)}`;
  return (
    <span data-slot={`surface-${which}`} title={line.scores.length ? seriesText(line.scores, which) : undefined} className={cn(COLUMN.score, under && "text-foreground")}>
      <span className="sr-only">{SCORE_WORDS[which]} </span>
      <span data-slot="score-shown">{value === null ? "—" : `${num(value)}${max === SCALE[which] ? "" : scale}`}</span>
      {value !== null && max === SCALE[which] && <span className="sr-only">{scale}</span>}
      {under && max !== null && <span className="sr-only">, ниже планки {num(scoreBar(bar, which, max))}</span>}
    </span>
  );
}

function Cells({ line, bar }: { line: SurfaceLine; bar: RunBar | null }) {
  const open = [
    { severity: "critical" as const, n: line.critical },
    { severity: "major" as const, n: line.major },
  ].filter((c) => c.n > 0);
  const decided = line.fixed || line.other.length ? decidedText(line) : "0";
  return (
    <span className="flex items-baseline gap-4">
      <span data-slot="surface-open" title={open.length ? severityText(open) : undefined} className={cn(COLUMN.open, "truncate", open.length && "text-foreground")}>
        <span className="sr-only">{COLUMN_WORDS.open} </span>
        {open.length ? severityText(open) : "0"}
      </span>
      <span data-slot="surface-decided" title={decided} className={COLUMN.decided}>
        <span className="sr-only">{COLUMN_WORDS.decided} </span>
        {decided}
      </span>
      <Score line={line} which="audit" bar={bar} />
      <Score line={line} which="critique" bar={bar} />
    </span>
  );
}

/** The columns' words on the rows' grid — the margin, the key, then each column at its width —, the first line of a
 * group's sticky box (code-36). */
function ColumnHead() {
  return (
    <div data-slot="overview-columns" aria-hidden="true" className="flex h-5 min-w-0 items-center text-xs text-muted-foreground">
      <MarginCell />
      <span className="flex min-w-0 flex-1 items-baseline gap-2 pr-3 pl-2">
        <span className="min-w-0 truncate">{COLUMN_WORDS.surface}</span>
        <span className="ml-auto flex shrink-0 items-baseline gap-4">
          <span className={COLUMN.open}>{COLUMN_WORDS.open}</span>
          <span className={COLUMN.decided}>{COLUMN_WORDS.decided}</span>
          <span className={COLUMN.score}>{COLUMN_WORDS.audit}</span>
          <span className={COLUMN.score}>{COLUMN_WORDS.critique}</span>
        </span>
      </span>
    </div>
  );
}

function SurfaceRow({ line, hrefOf, bar }: { line: SurfaceLine; hrefOf: (launch: string) => string | null; bar: RunBar | null }) {
  const latest = line.scores.at(-1)?.launch ?? null;
  const href = latest ? hrefOf(latest) : null;
  const worst = line.critical ? SEVERITY.critical.tone : line.major ? SEVERITY.major.tone : undefined;
  return (
    <ListRow
      {...flatItem(line.key)}
      data-surface={line.key}
      name={{ text: <span className="font-mono text-xs">{line.key}</span>, title: line.label === line.key ? line.key : `${line.key} — ${line.label}` }}
      fact={<Cells line={line} bar={bar} />}
      tone={worst}
      render={href ? <Link to={href} /> : undefined}
    />
  );
}

export function Overview({ surfaces, findings, bar, hrefOf }: { surfaces: readonly Surface[]; findings: readonly Finding[]; bar: RunBar | null; hrefOf: (launch: string) => string | null }) {
  const lines = rankSurfaces(surfaces, findings, bar);
  const groups = overviewGroups(lines);
  const lead = overviewLead(bar);
  return (
    <section aria-labelledby="reports-overview" data-slot="reports-overview" className="flex min-w-0 flex-col gap-2">
      <h2 id="reports-overview" className="m-0 title-lg">
        {OVERVIEW_ITEM}
      </h2>
      {lines.length ? (
        <>
          {/* one line, its 20 px box from the first paint (Strict 1) */}
          <p data-slot="overview-lead" className="m-0 h-5 whitespace-nowrap text-muted-foreground">
            <GlossaryTooltip term={lead[0]} entries={scoresGlossary(bar)} />
            {lead[1]}
            <LinkButton className="align-baseline text-sm" onClick={toSpend}>
              {lead[2]}
            </LinkButton>
          </p>
          <FlatList label={OVERVIEW_LIST}>
            {groups.map((g) => (
              <section key={g.id} aria-label={GROUP_WORDS[g.id]} data-group={g.id} className="flex flex-col">
                {/* the group's sticky box: the columns' words over its heading, as a table's head over its rows — 20 + 28,
                    the heading's own rule under both */}
                <div data-slot="overview-group-head" className="sticky top-0 z-10 flex flex-col bg-background">
                  <ColumnHead />
                  <GroupHeading label={GROUP_WORDS[g.id]} count={g.lines.length} noun={SURFACE_NOUN} className="static" />
                </div>
                {g.lines.map((line) => (
                  <SurfaceRow key={line.key} line={line} hrefOf={hrefOf} bar={bar} />
                ))}
              </section>
            ))}
          </FlatList>
        </>
      ) : (
        <p className="m-0 text-muted-foreground">{OVERVIEW_EMPTY}</p>
      )}
    </section>
  );
}
