// The overview (surfaces/shell.md → VIEWS «Отчёты»; LEADS: no report open): what the user reads before choosing a
// report, under one name — the rail item's, «Обзор: оценки и токены» (improve-12 (1)). A one-line lead: «Оценки» the
// term its glossary explains for the whole list, the bar, then «Расход токенов», a jump to the spend inside the
// reader's own scroller (design-18). Then the run's surfaces as one flat list in the margin idiom, in two groups under
// the shared sticky headings: first those with a critical or major still standing after the run's decisions, or with
// their latest score under the bar — the surfaces to read first (craft-3) —, then the rest. Each surface is one 32 px
// row, a link to its latest craft report: the key, then fixed tabular columns — what still stands, what is fixed (the
// muted second part, craft-1), the latest audit and critique — so the scores compare down the list (craft-8); the
// margin holds the dot of its worst severity still standing. What asks for the operator — a count still standing, a
// score under the bar — is ink; what does not is ink-3 (The Lead Rule). Under the list, what the launches spent
// (u6-shape cand-1): tokens by stage and by agent kind, as the run records them.
import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import type { Finding, RunTokens, Surface } from "../../../shared/model.ts";
import { SEVERITY, stageOf } from "../../../shared/states.ts";
import { count, NOUNS, num, tokens as tokensOf, type Forms, type SpendRow } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import { FactList, flatItem, FlatList, GlossaryTooltip, GroupHeading, LinkButton, ListRow, NotRecorded, revealIn } from "@/ui";
import { barOf, overviewGroups, rankSurfaces, underBar, type OverviewGroup, type SurfaceLine } from "./model.ts";
import { OVERVIEW_ITEM } from "./rail.tsx";
import { SCORE_WORDS, SCORES_GLOSSARY, seriesText } from "./scores.tsx";
import { severityText } from "./sections.ts";

export const SPEND_TITLE = "Расход токенов";
export const SPEND_NONE = "в записях запусков прогона нет токенов";
const SURFACE_NOUN: Forms = ["раздел", "раздела", "разделов"];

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

// The list of reports is a rail on the left in a wide view and the «Отчёт» picker above in a narrow one: the copy
// names the list, never its side.
/** The lead's three parts: the glossary term, the bar, the jump to the spend (improve-12 (2–4)). */
export const OVERVIEW_LEAD = ["Оценки", ` против планки: ${SCORE_WORDS.audit} ${barOf(20)} из 20, ${SCORE_WORDS.critique} ${barOf(40)} из 40 · `, SPEND_TITLE] as const;
export const OVERVIEW_EMPTY = "Критики craft не оценивали разделов интерфейса в этом прогоне — выберите отчёт в списке отчётов.";
export const OVERVIEW_LIST = "Разделы интерфейса";
/** The two groups' headings: what leads, and the rest. */
export const GROUP_WORDS: Record<OverviewGroup["id"], string> = {
  attention: "Ниже планки или остались critical и major",
  settled: "Не ниже планки, critical и major не осталось",
};
/** The columns' words, once over the list: each cell repeats none of them (ux 2). */
export const COLUMN_WORDS = { surface: "Раздел", open: "Осталось", fixed: "Исправлено", audit: "Аудит", critique: "Критика" } as const;

/** Each column's one width, the head's and every row's: the values align down the list (craft-8). */
const COLUMN = { open: "w-36", fixed: "w-20 text-right", score: "w-20 text-right" } as const;

/** «Расход токенов» from the lead: the spend comes 8 px under the top of the reader's own scroller, and nothing above
 * that scroller moves — the outline's jump, never a `#hash` (DESIGN.md → Object Address; Conventions 12). */
function toSpend(e: MouseEvent<HTMLElement>) {
  const scroller = e.currentTarget.closest<HTMLElement>("[data-slot=report-reader-scroll]");
  const spend = scroller?.querySelector<HTMLElement>("[data-slot=reports-spend]");
  if (scroller && spend) revealIn(scroller, spend, { focus: false });
}

/** The latest score of one scale, against its bar: ink when under it, ink-3 when not; the series in its title. */
function Score({ line, which }: { line: SurfaceLine; which: "audit" | "critique" }) {
  const last = line.scores.at(-1);
  const value = last ? last[which] : null;
  const max = last ? (which === "audit" ? last.auditMax : last.critiqueMax) : null;
  const under = underBar(value, max);
  return (
    <span data-slot={`surface-${which}`} title={line.scores.length ? seriesText(line.scores, which) : undefined} className={cn(COLUMN.score, under && "text-foreground")}>
      <span className="sr-only">{SCORE_WORDS[which]} </span>
      {value === null ? "—" : `${num(value)}${max === null ? "" : ` из ${num(max)}`}`}
      {under && max !== null && <span className="sr-only">, ниже планки {num(barOf(max))}</span>}
    </span>
  );
}

function Cells({ line }: { line: SurfaceLine }) {
  const open = [
    { severity: "critical" as const, n: line.critical },
    { severity: "major" as const, n: line.major },
  ].filter((c) => c.n > 0);
  return (
    <span className="flex items-baseline gap-4">
      <span data-slot="surface-open" title={open.length ? severityText(open) : undefined} className={cn(COLUMN.open, "truncate", open.length && "text-foreground")}>
        <span className="sr-only">{COLUMN_WORDS.open} </span>
        {open.length ? severityText(open) : "0"}
      </span>
      <span data-slot="surface-fixed" className={COLUMN.fixed}>
        <span className="sr-only">{COLUMN_WORDS.fixed} </span>
        {num(line.fixed)}
      </span>
      <Score line={line} which="audit" />
      <Score line={line} which="critique" />
    </span>
  );
}

/** The columns' words over the list, on the rows' grid: the margin, the key, then each column at its width. */
function ColumnHead() {
  return (
    <div data-slot="overview-columns" aria-hidden="true" className="flex h-7 min-w-0 items-end text-xs text-muted-foreground">
      <span className="w-margin shrink-0 self-stretch border-r border-rule" />
      <span className="flex min-w-0 flex-1 items-baseline gap-2 pr-3 pb-1 pl-2">
        <span className="min-w-0 truncate">{COLUMN_WORDS.surface}</span>
        <span className="ml-auto flex shrink-0 items-baseline gap-4">
          <span className={COLUMN.open}>{COLUMN_WORDS.open}</span>
          <span className={COLUMN.fixed}>{COLUMN_WORDS.fixed}</span>
          <span className={COLUMN.score}>{COLUMN_WORDS.audit}</span>
          <span className={COLUMN.score}>{COLUMN_WORDS.critique}</span>
        </span>
      </span>
    </div>
  );
}

function SurfaceRow({ line, hrefOf }: { line: SurfaceLine; hrefOf: (launch: string) => string | null }) {
  const latest = line.scores.at(-1)?.launch ?? null;
  const href = latest ? hrefOf(latest) : null;
  const worst = line.critical ? SEVERITY.critical.tone : line.major ? SEVERITY.major.tone : undefined;
  return (
    <ListRow
      {...flatItem(line.key)}
      data-surface={line.key}
      name={{ text: <span className="font-mono text-xs">{line.key}</span>, title: line.label === line.key ? line.key : `${line.key} — ${line.label}` }}
      fact={<Cells line={line} />}
      tone={worst}
      className="border-b border-border"
      render={href ? <Link to={href} /> : undefined}
    />
  );
}

export function Overview({ surfaces, findings, hrefOf }: { surfaces: readonly Surface[]; findings: readonly Finding[]; hrefOf: (launch: string) => string | null }) {
  const lines = rankSurfaces(surfaces, findings);
  const groups = overviewGroups(lines);
  return (
    <section aria-labelledby="reports-overview" data-slot="reports-overview" className="flex min-w-0 flex-col gap-2">
      <h2 id="reports-overview" className="m-0 title-lg">
        {OVERVIEW_ITEM}
      </h2>
      {lines.length ? (
        <>
          {/* one line, its 20 px box from the first paint (Strict 1) */}
          <p data-slot="overview-lead" className="m-0 h-5 whitespace-nowrap text-muted-foreground">
            <GlossaryTooltip term={OVERVIEW_LEAD[0]} entries={SCORES_GLOSSARY} />
            {OVERVIEW_LEAD[1]}
            <LinkButton className="align-baseline text-sm" onClick={toSpend}>
              {OVERVIEW_LEAD[2]}
            </LinkButton>
          </p>
          <div className="flex min-w-0 flex-col">
            <ColumnHead />
            <FlatList label={OVERVIEW_LIST}>
              {groups.map((g) => (
                <section key={g.id} aria-label={GROUP_WORDS[g.id]} data-group={g.id} className="flex flex-col">
                  <GroupHeading label={GROUP_WORDS[g.id]} count={g.lines.length} noun={SURFACE_NOUN} />
                  {g.lines.map((line) => (
                    <SurfaceRow key={line.key} line={line} hrefOf={hrefOf} />
                  ))}
                </section>
              ))}
            </FlatList>
          </div>
        </>
      ) : (
        <p className="m-0 text-muted-foreground">{OVERVIEW_EMPTY}</p>
      )}
    </section>
  );
}
