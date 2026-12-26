// The report reader (surfaces/reading.md → BLOCKS 3–6, LEADS; `ux 9`): one launch as an object page — its identity
// (the description as the title, the way to the previous and the next report right beside it (map cand-4), then one
// muted line: agent · model · duration · tokens; the launch id and the report's path, which restate the title and the
// rail's menu, are facts behind «Подробнее» — craft-5), then one fact list of the outcome alone (the state; what still
// stands, only while anything does, and what was fixed; the RESULT, or the verdicts; for a craft report, the scores
// across stages) with every other fact behind «Подробнее». Then the report's parts as tabs with counts — the ones that
// hold something as it opens —, «Кадры» and «Файл отчёта» last; the strip stays in view while the report scrolls, and
// what does not fit its width folds into «Ещё N». The run's own final report is its file alone, its outline pinned in the
// strip's place. Bodies are running text at the reading measure — a file's tables take the reader's width (craft-25) —,
// each critic's part led by what it holds; ids in them are links; the findings are compact rows that expand in place (craft-13: the product first, in the first viewport).
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FINAL_REPORT, type Finding, type Launch } from "../../../shared/model.ts";
import { launchState, launchTook, NOT_RECORDED, SEVERITY, stageOf } from "../../../shared/states.ts";
import { ago, count, genitive, mskDateTime, mskTime, NOUNS, num, tokens } from "../../../shared/text.ts";
import { frameSrc } from "@/api";
import { cn } from "@/lib/utils";
import {
  Button,
  ChoiceToggles,
  CountLink,
  CountTabs,
  CountTabsContent,
  Dot,
  FactList,
  FrameStrip,
  Hint,
  LinkButton,
  Loading,
  NotRecorded,
  parseBlocks,
  PartFailed,
  REVEAL_GAP,
  revealIn,
  RunningText,
  ScrollBox,
  StatusDot,
  usePref,
  useShortcut,
  type Fact,
  type Frame,
} from "@/ui";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { ExpandingFindings } from "@/finding/expanding.tsx";
import { openFindings } from "@/finding/open.ts";
import { LINK_CLASS, ObjectLink, resolverFor, routerLink } from "../../app/links.tsx";
import { runPath } from "../../app/routes.ts";
import type { LoadedRun } from "../index.ts";
import { useReportText } from "./report-text.ts";
import { earlierReport, type RailItem } from "./model.ts";
import { SurfaceScores } from "./scores.tsx";
import {
  bySeverity,
  compareFindings,
  DECIDED_GLOSSARY,
  emptyTabText,
  FILE_TAB,
  isStanding,
  labelOf,
  lensGlossary,
  OUTCOME_WORDS,
  outcomeOf,
  partCounts,
  reportKind,
  reportTabs,
  resultOf,
  reportFindings,
  RUNNING_NOTE,
  scoresGlossary,
  SECTION_LABELS,
  SECTION_LEADS,
  severityCounts,
  shownParts,
  STANDING_GLOSSARY,
  uncounted,
  unfixedText,
  unparsedText,
  verdictCounts,
  verdictText,
  writtenText,
  type ReportTab,
  type TabBody,
} from "./sections.ts";

export const ALL_CONVENTIONS = "Все соглашения прогона";
/** A design check's line's ordinal: where it leads, for a screen reader. */
export const conventionLinkLabel = (n: number): string => `Соглашение ${n} в «Соглашениях»`;
/** A report's tabs are its parts: «раздел» is a part of the interface everywhere in fsloopUI (cand-6, ux 1). */
export const SECTIONS_LABEL = "Части отчёта";
/** Which critic wrote the report — its lens's words, each explained in the label's glossary (craft-10). */
const CRITIC_LABEL = "Критик";
export const MORE_SECTIONS = "Другие части отчёта";
/** The strip's fold: «Файл отчёта», where an unread line sends the user, never folds (craft-1). */
const SECTIONS_OVERFLOW = { label: MORE_SECTIONS, keep: [FILE_TAB], noun: NOUNS.reportPart } as const;
export const PREV_REPORT = "Предыдущий отчёт";
export const NEXT_REPORT = "Следующий отчёт";
export const NO_PREV = "Предыдущего отчёта нет: этот — первый в списке";
export const NO_NEXT = "Следующего отчёта нет: этот — последний в списке";
/** J and K, by the physical key: the next and the previous report of the list. */
export const NEXT_KEY = "KeyJ";
export const PREV_KEY = "KeyK";
export const OUTLINE_LABEL = "Содержание отчёта";
export const FINDINGS_LIST_LABEL = "Находки отчёта";
/** The severity chosen over a report's findings: one per view, kept in the browser (cand-3). */
export const SEVERITY_PREF = "reports:severity";
export const SEVERITY_LABEL = "Серьёзность находок";

/** The report file's full path: the run folder joined with the launch's relative report path. */
export function reportPath(dir: string, report: string): string {
  const sep = dir.includes("\\") ? "\\" : "/";
  return `${dir.replace(/[\\/]+$/, "")}${sep}${report.replace(/[\\/]/g, sep)}`;
}

const basename = (p: string) => p.split(/[\\/]/).at(-1) ?? p;

export interface ReaderProps {
  run: LoadedRun;
  item: RailItem;
  /** The tab the URL names; an unknown or absent one opens the first. */
  tab: string | null;
  onTab: (tab: string) => void;
  /** The reports before and after this one in the list as the user sees it; null at its ends. */
  prev: string | null;
  next: string | null;
  hrefOf: (id: string) => string;
  now: number;
}

export function Reader({ run, item, tab, onTab, prev, next, hrefOf, now }: ReaderProps) {
  const l = item.launch;
  // «Состояние» stands only while the launch is not «завершён» (improve-10 (2)): a running one, a missing file. An
  // open reader keeps the rows it opened with (the design check's convention; Strict 1) — a launch that ends under
  // it keeps its row, now «завершён», and a row never appears above what the user reads.
  const [withState] = useState(() => !l || l.reportMissing);
  return (
    <article data-slot="report-reader" data-report={item.id} aria-labelledby="report-title" className="flex min-w-0 flex-col gap-4 pt-4">
      <Identity item={item} prev={prev} next={next} hrefOf={hrefOf} now={now} />
      {item.final ? (
        // the run's own final report (improve-3): no launch wrote it, so it has no facts and no parts — the file as written
        <section data-slot="report-sections" aria-label={SECTION_LABELS.FILE} className="flex min-w-0 flex-col">
          <ReportFile run={run} file={FINAL_REPORT} pinned />
        </section>
      ) : l ? (
        <Finished run={run} launch={l} item={item} tab={tab} onTab={onTab} now={now} withState={withState} />
      ) : (
        <Running item={item} now={now} />
      )}
    </article>
  );
}

/** ‹ › of the list (p1-review cand-6): a link each, with J and K; at an end the control stays, says why, does nothing. */
function Neighbours({ prev, next, hrefOf }: { prev: string | null; next: string | null; hrefOf: (id: string) => string }) {
  const navigate = useNavigate();
  useShortcut(PREV_KEY, () => prev && navigate(hrefOf(prev)));
  useShortcut(NEXT_KEY, () => next && navigate(hrefOf(next)));
  const step = (id: string | null, name: string, blocked: string, key: string, icon: ReactNode) =>
    id ? (
      <Hint label={name} keys={[key]}>
        <Button variant="ghost" size="icon-sm" aria-label={name} render={<Link to={hrefOf(id)} />}>
          {icon}
        </Button>
      </Hint>
    ) : (
      <Hint label={blocked}>
        <Button variant="ghost" size="icon-sm" aria-label={name} disabled className="text-muted-foreground">
          {icon}
        </Button>
      </Hint>
    );
  return (
    <span data-slot="report-neighbours" className="flex shrink-0 items-center">
      {step(prev, PREV_REPORT, NO_PREV, PREV_KEY, <ChevronUpIcon aria-hidden="true" />)}
      {step(next, NEXT_REPORT, NO_NEXT, NEXT_KEY, <ChevronDownIcon aria-hidden="true" />)}
    </span>
  );
}

/** The title, ‹ › right after it (map cand-4), then the meta line. No «отчёт критика» line: the title, the rail's group
 * and «Подробнее» → «Агент» say whose report it is; the id restated the title in pipeline words, and the path's copy
 * is the rail's menu item and a fact behind «Подробнее» (craft-5). */
function Identity({ item, prev, next, hrefOf, now }: { item: RailItem; prev: string | null; next: string | null; hrefOf: (id: string) => string; now: number }) {
  const l = item.launch;
  return (
    <header className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-start gap-2">
        <h2 id="report-title" className="m-0 min-w-0 title-lg break-words">
          {item.description}
        </h2>
        <Neighbours prev={prev} next={next} hrefOf={hrefOf} />
      </div>
      {l && <MetaLine launch={l} />}
      {item.final && (
        <p data-slot="report-meta" title={mskDateTime(item.final)} className="m-0 text-muted-foreground tabular-nums">
          {writtenText(mskTime(item.final, now))}
        </p>
      )}
    </header>
  );
}

/** One muted line of what produced the report — agent · model · duration · tokens (the split in the title): the
 * facts the user reads once, kept beside the identity instead of as rows ahead of the outcome. A critic's word is
 * left out: its title and the rail's group say it, «Подробнее» → «Агент» names it; a part the record lacks is left out here and
 * reads «не записано» under «Подробнее». No part, no line. Each «·» is a box of its own whose spaces `pre` keeps: a
 * flex item drops the spaces at its start (craft-2: «claude-opus-5-5· 9 мин»). */
function MetaLine({ launch: l }: { launch: Launch }) {
  const spend = l.spend ? tokens(l.spend) : null;
  const parts: { key: string; node: ReactNode }[] = reportKind(l) === "critic" ? [] : [{ key: "agent", node: <span title={l.agent ?? undefined}>{l.kind}</span> }];
  if (l.model) parts.push({ key: "model", node: <span className="font-mono text-xs">{l.model}</span> });
  // how long it took, «за 9 мин» — never a bare «9 мин» (craft-2)
  if (l.seconds) parts.push({ key: "duration", node: <span title="длительность запуска">{launchTook(l.seconds)}</span> });
  if (spend) parts.push({ key: "tokens", node: <span title={spend.title}>{spend.compact}</span> });
  if (!parts.length) return null;
  return (
    <p data-slot="report-meta" className="m-0 flex min-w-0 flex-wrap items-baseline text-muted-foreground tabular-nums">
      {parts.flatMap((p, i) => [
        ...(i > 0
          ? [
              <span key={`${p.key}-sep`} data-slot="meta-sep" aria-hidden="true" className="whitespace-pre">
                {" · "}
              </span>,
            ]
          : []),
        <span key={p.key} className="whitespace-nowrap">
          {p.node}
        </span>,
      ])}
    </p>
  );
}

const Muted = ({ children }: { children: ReactNode }) => <span className="text-muted-foreground">{children}</span>;
const at = (iso: string | null, now: number) => (iso ? <span title={mskDateTime(iso)}>{mskTime(iso, now)}</span> : <NotRecorded />);

function Running({ item, now }: { item: RailItem; now: number }) {
  const r = item.running;
  const state = launchState({ running: true, startedAt: r?.startedAt }, now);
  const facts: Fact[] = [
    { label: "Состояние", outcome: true, value: <StatusDot state={{ tone: state.tone, label: state.label }} /> },
    { label: "Агент", value: <AgentValue kind={item.kind} agent={r?.agent ?? null} /> },
    { label: "Этап", value: item.stage ? stageOf(item.stage).full : <NotRecorded /> },
    { label: "Начало", value: at(r?.startedAt ?? null, now) },
    { label: "Последняя запись в транскрипт", value: r?.lastAt ? <span title={mskDateTime(r.lastAt)}>{ago(r.lastAt, now)}</span> : <NotRecorded /> },
  ];
  return (
    <>
      <FactList facts={facts} foldKey="report" label="Запуск агента" />
      <p data-slot="report-running" role="status" className="m-0 max-w-measure text-muted-foreground">
        {RUNNING_NOTE}
      </p>
    </>
  );
}

function AgentValue({ kind, agent }: { kind: string; agent: string | null }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span>{kind}</span>
      {agent && agent !== kind && <span className="font-mono text-xs text-muted-foreground">{agent}</span>}
    </span>
  );
}

/** «Осталось»: the findings still standing after the run's decisions, each severity with its dot (craft-1). The row
 * stands only while any does: with none, «Исправлено» carries the whole outcome (craft-4). */
function StandingLine({ findings }: { findings: readonly Finding[] }) {
  const counts = severityCounts(findings.filter(isStanding));
  return (
    <span data-slot="report-standing" className="inline-flex flex-wrap items-center gap-x-3 tabular-nums">
      {counts.map((c) => (
        <span key={c.severity} className="inline-flex items-center gap-1.5">
          <Dot tone={SEVERITY[c.severity].tone} />
          {num(c.n)} {SEVERITY[c.severity].compact}
        </span>
      ))}
    </span>
  );
}

/** «Исправлено»: «20 из 30 находок · не исправляются 10 кандидатов» — what was fixed of all the report found, then what
 * the run decided not to fix, each decision named (craft-8), and how many of those are critical or major (craft-29): with «Осталось» the rows add up to the report, and no
 * «30 из 30» reads as all fixed (p3-assess craft-2). The total links to «Находки» filtered to this report, only when
 * that list shows the same number (Conventions 7: a critic's ideas are findings there too). */
function FixedLine({ run, launch, findings, linkable }: { run: LoadedRun; launch: Launch; findings: readonly Finding[]; linkable: boolean }) {
  const navigate = useNavigate();
  const { fixed, other, unfixedSevere } = outcomeOf(findings);
  return (
    <span data-slot="report-fixed" className="tabular-nums">
      {num(fixed)} из{" "}
      <CountLink count={findings.length} suffix={genitive(findings.length, NOUNS.finding)} linkable={linkable} href={runPath(run.key, { view: "findings" })} onOpen={() => openFindings(run.key, { report: [launch.id] }, navigate)} />
      {other.length > 0 && ` · ${unfixedText({ other, unfixedSevere })}`}
    </span>
  );
}

function Finished({ run, launch: l, item, tab, onTab, now, withState }: { run: LoadedRun; launch: Launch; item: RailItem; tab: string | null; onTab: (tab: string) => void; now: number; withState: boolean }) {
  const kind = reportKind(l);
  const findings = reportFindings(run.findings, l.id);
  const all = run.findings.filter((f) => f.launch === l.id).length;
  // the state alone: how long the launch took is on the identity's line
  const state = launchState({ running: false, reportMissing: l.reportMissing }, now);
  const verdicts = kind === "critic" ? verdictCounts(l) : null;
  const result = kind === "implement" ? resultOf(l) : null;
  const scored = run.surfaces.filter((s) => s.scores.some((sc) => sc.launch === l.id));
  const hrefOf = (launch: string) => (run.launches.some((x) => x.id === launch) ? runPath(run.key, { view: "reports", report: launch }) : null);

  // ── the outcome: what the report says, the only rows open by default ───────────────────────────
  const facts: Fact[] = withState ? [{ label: "Состояние", outcome: true, value: <StatusDot state={{ tone: state.tone, label: state.label }} form="full" /> }] : [];
  if (kind === "implement") facts.push({ label: "Итог", outcome: true, value: result ? <span className="font-mono text-xs">{result}</span> : <NotRecorded /> });
  if (verdicts) facts.push({ label: SECTION_LABELS.VERDICT, outcome: true, value: <span className="tabular-nums">{verdictText(verdicts)}</span> });
  if (findings.length > 0) {
    if (findings.some(isStanding)) facts.push({ label: labelOf(OUTCOME_WORDS.standing), glossary: STANDING_GLOSSARY, outcome: true, value: <StandingLine findings={findings} /> });
    facts.push({ label: labelOf(OUTCOME_WORDS.fixed), glossary: DECIDED_GLOSSARY, outcome: true, value: <FixedLine run={run} launch={l} findings={findings} linkable={all === findings.length} /> });
  } else if (kind === "critic" && !verdicts) facts.push({ label: SECTION_LABELS.FINDINGS, outcome: true, value: <Muted>0 — критик не нашёл нарушений</Muted> });
  // a report of one surface its title names («craft accounts») shows the series alone: the key would say it twice (ux 2)
  const named = scored.length === 1 && item.description.split(/\s+/).includes(scored[0].key);
  if (scored.length)
    facts.push({
      label: "Баллы раздела",
      glossary: scoresGlossary(run.bar),
      outcome: true,
      value: (
        <span className="flex flex-col gap-1">
          {scored.map((s) => (
            <span key={s.key} data-slot="report-scores" className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              {!named && <span className="font-mono text-xs">{s.key}</span>}
              <SurfaceScores scores={s.scores} hrefOf={hrefOf} current={l.id} bar={{ of: run.bar }} />
            </span>
          ))}
        </span>
      ),
    });

  // ── «Подробнее»: how the launch ran ────────────────────────────────────────────────────────────
  const more: Fact[] = [{ label: "Агент", value: <AgentValue kind={l.kind} agent={l.agent} /> }];
  const lens = l.sections.LENS?.value?.trim();
  if (lens) {
    // cand-7: the lens's words are the critic's own; the label explains each one it holds — «Критик», never fsloop's
    // «линза» (craft-10); the toolbar's «Агент» names the same words after «критик» (improve-2)
    const glossary = lensGlossary(lens);
    more.push({ label: CRITIC_LABEL, glossary: glossary.length ? glossary : undefined, value: <span className="font-mono text-xs">{lens}</span> });
  }
  more.push({ label: "Этап", value: stageOf(l.stage).full });
  if (l.unit) more.push({ label: "Юнит", value: <ObjectLink run={run} kind="unit" id={l.unit} /> });
  more.push({ label: "Начало", value: at(l.startedAt, now) });
  // the identity's line holds model, duration and tokens; one the record lacks is said here, never guessed
  if (!l.model) more.push({ label: "Модель", value: <NotRecorded /> });
  if (l.seconds === null) more.push({ label: "Длительность", value: <NotRecorded /> });
  if (!l.spend) more.push({ label: "Токены", value: <NotRecorded /> });
  if (l.spend)
    more.push(
      { label: "Вход", value: <span className="tabular-nums">{count(l.spend.input, NOUNS.token)}</span> },
      { label: "Выход", value: <span className="tabular-nums">{count(l.spend.output, NOUNS.token)}</span> },
      { label: "Запись в кэш", value: <span className="tabular-nums">{count(l.spend.cacheWrite, NOUNS.token)}</span> },
      { label: "Чтение кэша", value: <span className="tabular-nums">{count(l.spend.cacheRead, NOUNS.token)}</span> },
    );
  const noColumn = <NotRecorded cause="в записи запуска нет этой колонки" />;
  more.push({ label: "Первый запрос", value: l.boot !== undefined ? <span className="tabular-nums">{count(l.boot, NOUNS.token)}</span> : noColumn });
  const kids = l.children ? tokens(l.children) : null;
  more.push({
    label: "Дочерние запуски",
    value: l.children && kids ? (
      <span title={kids.title} className="tabular-nums">
        {count(l.children.launches, NOUNS.launch)}
        {l.children.launches > 0 && ` · ${kids.compact}`}
      </span>
    ) : (
      noColumn
    ),
  });
  more.push({ label: "Id агента", value: l.agentId ? <span className="font-mono text-xs break-all">{l.agentId}</span> : <NotRecorded cause="запись запуска его не называет" /> });
  more.push({ label: "Транскрипт", value: l.transcript ? <span className="font-mono text-xs break-all">{l.transcript}</span> : <NotRecorded cause="запись запуска не называет файл" /> });
  // the path the identity's copy button held (craft-5): read and selected here, copied from the rail's menu
  if (l.report) more.push({ label: SECTION_LABELS.FILE, value: <span className="font-mono text-xs break-all">{reportPath(run.dir, l.report)}</span> });

  // The frames of the report's surface; a report without one shows the frames its findings cite.
  const names = item.surfaces.length ? [...new Set(run.surfaces.filter((s) => item.surfaces.includes(s.key)).flatMap((s) => s.frames))] : [...new Set(findings.flatMap((f) => f.frames))];
  const frames: Frame[] = names.map((name) => ({ src: frameSrc(run.key, name), name }));
  const framesTitle = `Кадры ${item.surfaces.length ? `раздела ${item.surfaces.join(", ")}` : "из находок отчёта"}`;
  const error = l.reportMissing ? run.errors.find((e) => e.file === l.report || e.file === l.id) : null;
  // a craft report the surface had an earlier one for: «Сравнение» (u6 shape, cand-3)
  const earlierId = kind === "critic" ? earlierReport(run.surfaces, l.id) : null;
  const earlier = earlierId ? (run.launches.find((x) => x.id === earlierId) ?? null) : null;
  const tabs = reportTabs(l, findings.length, frames.length, { compare: earlier !== null });

  return (
    <>
      <FactList facts={facts} more={more} foldKey="report" label="Запуск агента" />
      {l.reportMissing ? (
        <PartFailed what={`Отчёт ${basename(l.report ?? l.id)}`} cause={error?.cause ?? NOT_RECORDED} />
      ) : (
        <Sections run={run} launch={l} parts={tabs} findings={findings} earlier={earlier} frames={frames} framesTitle={framesTitle} tab={tab} onTab={onTab} now={now} />
      )}
    </>
  );
}

interface SectionsProps {
  run: LoadedRun;
  launch: Launch;
  /** Every part a report of its kind may hold (`reportTabs`), the empty ones too. */
  parts: ReportTab[];
  findings: Finding[];
  earlier: Launch | null;
  frames: Frame[];
  framesTitle: string;
  tab: string | null;
  onTab: (tab: string) => void;
  now: number;
}

/** The parts as tabs. The strip sticks to the reader's top on the page's ground while its panel scrolls under it, so
 * another part is one click away at any depth; its height is the tab list's own, fixed. The strip and its «Ещё N» are
 * the first line of the wrapping section, the open panel the next (p2-assess craft-1): the list starts at half the
 * reader, so the panel's full basis cannot join its line, then grows over what «Ещё N» leaves. A strip wider than the reader
 * folds its tabs from the right into «Ещё N» — the shared tabs' own overflow (`CountTabs` → overflow; craft-1): the
 * open tab and «Файл отчёта» stay, every label in the strip stays whole. A report whose only part is its file draws no
 * one-tab strip (cand-5): the file reads under the facts. The strip holds the parts with something in them as the report
 * opens (`shownParts`, craft-5) and keeps that set while it stays open: a part that empties reads «0» in place, one that
 * fills joins at the next opening (Strict 1). An address naming a part it does not hold opens the first. */
function Sections({ run, launch: l, parts, findings, earlier, frames, framesTitle, tab, onTab, now }: SectionsProps) {
  const [held] = useState(() => new Set(shownParts(l, parts).map((t) => t.id)));
  const tabs = parts.filter((t) => held.has(t.id));
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];
  const body = (t: ReportTab) => <Body run={run} launch={l} tab={t} alone={tabs.length === 1} findings={findings} earlier={earlier} frames={frames} framesTitle={framesTitle} now={now} />;
  const unparsed = l.unparsed.length > 0 && (
    <p data-slot="report-unparsed" className="m-0 flex items-center gap-1.5 text-muted-foreground">
      <Dot tone="neutral" />
      {unparsedText(l.unparsed.length, { inline: tabs.length === 1 })}
    </p>
  );
  if (tabs.length === 1)
    return (
      <>
        {unparsed}
        <section data-slot="report-sections" aria-label={active.label} className="flex min-w-0 flex-col">
          {body(active)}
        </section>
      </>
    );
  return (
    <>
      {unparsed}
      <section data-slot="report-sections" aria-label={SECTIONS_LABEL} className="flex min-w-0 flex-wrap items-start">
        <CountTabs
          sticky
          value={active.id}
          onValueChange={onTab}
          label={SECTIONS_LABEL}
          overflow={SECTIONS_OVERFLOW}
          tabs={tabs.map((t) => ({ value: t.id, label: t.label, count: uncounted(t.id) ? null : t.count }))}
        >
          {tabs.map((t) => (
            <CountTabsContent key={t.id} value={t.id} className="min-w-0 basis-full pt-4">
              {body(t)}
            </CountTabsContent>
          ))}
        </CountTabs>
      </section>
    </>
  );
}

interface BodyProps {
  run: LoadedRun;
  launch: Launch;
  tab: ReportTab;
  findings: Finding[];
  earlier: Launch | null;
  frames: Frame[];
  framesTitle: string;
  now: number;
  /** The report's one part, drawn with no strip over it. */
  alone: boolean;
}

function Body({ run, launch: l, tab, alone, findings, earlier, frames, framesTitle, now }: BodyProps) {
  const body: TabBody = tab.body;
  const resolve = resolverFor(run);
  if (body.kind === "file") return <FileBody run={run} launch={l} alone={alone} />;
  if (body.kind === "frames")
    return (
      <section aria-labelledby="report-frames" className="flex flex-col gap-1.5">
        <h3 id="report-frames" className="m-0 text-xs font-normal text-muted-foreground">
          {framesTitle}
        </h3>
        <FrameStrip frames={frames} limit={16} />
      </section>
    );
  if (body.kind === "compare") return earlier ? <CompareBody run={run} launch={l} earlier={earlier} findings={findings} now={now} /> : null;
  // cand-7: a critic's part says what it holds before what it holds — also when the critic wrote nothing into it
  const lead = body.kind === "items" && reportKind(l) === "critic" ? SECTION_LEADS[body.section] : undefined;
  // a design check's conventions, in the run's order: the ones its CONVENTIONS lines are
  const conventions = body.kind === "items" && body.section === "CONVENTIONS" ? run.conventions.filter((c) => c.launch === l.id) : null;
  const leadLine = lead ? <Lead>{lead}</Lead> : null;
  if (tab.count === 0)
    return (
      <div className="flex flex-col gap-2">
        {leadLine}
        <p className="m-0 text-muted-foreground">{emptyTabText(reportKind(l))}</p>
      </div>
    );
  if (body.kind === "findings") return <FindingsBody run={run} report={l.id} findings={findings} now={now} />;
  if (body.kind === "parts")
    return (
      <div className="flex max-w-measure flex-col gap-4">
        {body.parts.map((p) => (
          <section key={p.key} aria-label={p.label} className="flex flex-col gap-1">
            <h3 className="m-0 text-xs font-normal text-muted-foreground">{p.label}</h3>
            {p.items.length === 0 ? (
              <Muted>—</Muted>
            ) : p.mono ? (
              <ul role="list" className="m-0 flex list-none flex-col gap-0.5 p-0">
                {p.items.map((x, i) => (
                  <li key={i} className="font-mono text-xs break-all">
                    {x}
                  </li>
                ))}
              </ul>
            ) : (
              p.items.map((x, i) => <RunningText key={i} text={x} resolve={resolve} renderLink={routerLink} />)
            )}
          </section>
        ))}
      </div>
    );
  return (
    <div className="flex max-w-measure flex-col gap-3">
      {leadLine}
      {body.value && <RunningText text={body.value} resolve={resolve} renderLink={routerLink} />}
      {body.items.length > 0 &&
        (conventions ? (
          // gap 8 (f15): a design check's line leads with its convention's ordinal in the run — a link to its address
          // in «Соглашения», in the fixed box that view gives it
          <ol role="list" data-slot="section-items" className="m-0 flex list-none flex-col gap-2 p-0">
            {body.items.map((x, i) => {
              const c = conventions.find((own) => own.text === x);
              return (
                <li key={i} className="flex min-w-0 items-baseline gap-2">
                  <span className="min-w-count shrink-0 text-right text-muted-foreground tabular-nums">
                    {c ? (
                      <Link to={runPath(run.key, { view: "conventions", convention: String(c.n) })} aria-label={conventionLinkLabel(c.n)} className={LINK_CLASS}>
                        {c.n}
                      </Link>
                    ) : (
                      i + 1
                    )}
                  </span>
                  <RunningText text={x} resolve={resolve} renderLink={routerLink} measure={false} className="min-w-0 flex-1" />
                </li>
              );
            })}
          </ol>
        ) : (
          <ol data-slot="section-items" className="m-0 flex list-decimal flex-col gap-2 pl-6 marker:text-muted-foreground marker:tabular-nums">
            {body.items.map((x, i) => (
              <li key={i} className="pl-1">
                <RunningText text={x} resolve={resolve} renderLink={routerLink} measure={false} />
              </li>
            ))}
          </ol>
        ))}
      {body.section === "CONVENTIONS" && (
        <p className="m-0">
          <Link to={runPath(run.key, { view: "conventions" })} className={LINK_CLASS}>
            {ALL_CONVENTIONS}
          </Link>
        </p>
      )}
    </div>
  );
}

/** What a part holds, one muted line at the top of its panel. */
const Lead = ({ children }: { children: ReactNode }) => (
  <p data-slot="section-lead" className="m-0 max-w-measure text-muted-foreground">
    {children}
  </p>
);

/** «Сравнение» (u6 shape, cand-3): this craft report against the one that scored the surface before it — each part
 * counted then and now, then the findings new, repeated and not repeated, as the run recorded them — each group the
 * shared rows that expand in place (`@/finding` → ExpandingFindings), as «Находки» of the same reader (craft-3). */
function CompareBody({ run, launch: l, earlier, findings, now }: { run: LoadedRun; launch: Launch; earlier: Launch; findings: Finding[]; now: number }) {
  const before = reportFindings(run.findings, earlier.id);
  const { fresh, kept, gone } = compareFindings(before, findings);
  const counts = partCounts(reportTabs(earlier, before.length), reportTabs(l, findings.length));
  // `label` names each list for a screen reader as a phrase of its own
  const groups: { key: string; title: string; label: string; rows: Finding[] }[] = [
    { key: "new", title: "Новые", label: "Новые находки", rows: fresh },
    { key: "kept", title: "Повторились", label: "Находки, которые повторились", rows: kept },
    { key: "gone", title: "Не повторились", label: "Находки, которые не повторились", rows: gone },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Lead>
        С отчётом <ObjectLink run={run} kind="report" id={earlier.id} /> — {stageOf(earlier.stage).full}. Повторилась — находка, которую прогон записал дубликатом или повтором прежней.
      </Lead>
      <p data-slot="compare-counts" className="m-0 max-w-measure tabular-nums">
        {counts}
      </p>
      {groups.map((g) => (
        <section key={g.key} data-slot="compare-group" aria-label={g.title} className="flex min-w-0 flex-col gap-1">
          <h3 className="m-0 text-xs font-normal text-muted-foreground">
            {g.title} — {count(g.rows.length, NOUNS.finding)}
          </h3>
          {g.rows.length > 0 && <ExpandingFindings run={run} items={g.rows} label={g.label} now={now} slot={`compare-${g.key}`} report={l.id} />}
        </section>
      ))}
    </div>
  );
}

/** «Файл отчёта»: the report as written, read when the tab opens, through the running-text renderer — a markdown
 * table in its own box that scrolls sideways. While it is read, «Загрузка…» holds a region of a fixed height at the
 * panel's end, so the text lands below everything already shown (Strict 1, 2). */
function FileBody({ run, launch: l, alone }: { run: LoadedRun; launch: Launch; alone: boolean }) {
  if (!l.report) return <NotRecorded cause="запись запуска не называет файл отчёта" />;
  return <ReportFile run={run} file={basename(l.report)} pinned={alone} />;
}

/** The headings a long file opens with as its outline: the top level it uses, when it has three or more. The file's own
 * title — the one `#` it opens on — is no part of it: the reader's title stands right above (craft-38). */
function outlineOf(text: string): { text: string; index: number }[] {
  const blocks = parseBlocks(text);
  const heads = blocks.flatMap((b) => (b.kind === "h" ? [b] : []));
  const titled = blocks[0] === heads[0] && heads[0]?.depth === 1 && heads.filter((h) => h.depth === 1).length === 1;
  const parts = heads.map((h, index) => ({ ...h, index })).slice(titled ? 1 : 0);
  const top = Math.min(...parts.map((h) => h.level));
  const outline = parts.filter((h) => h.level === top).map((h) => ({ text: h.text.replace(/`/g, ""), index: h.index }));
  return outline.length >= 3 ? outline : [];
}

/** Where a heading the outline brings into view stands: under the 40 px sticky strip of the report's parts, 8 px clear. */
const UNDER_STRIP = 48;

/** A report's file, its outline first. `pinned` — a file read with no parts strip over it (the run's final report, a
 * report that is its file alone): the outline sticks to the reader's top in the strip's place, so another part is one
 * click away at any depth (craft-39); past four lines it scrolls inside. */
function ReportFile({ run, file, pinned }: { run: LoadedRun; file: string; pinned: boolean }) {
  const r = useReportText(run.key, file, run.version);
  const box = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const text = r.status === "ready" ? r.text : null;
  // drawn and outlined once per text and run, never on a tick of the clock: a run's final report reaches 487 kB and
  // 10 000 cells (craft-42)
  const outline = useMemo(() => (text === null ? [] : outlineOf(text)), [text]);
  const written = useMemo(() => text !== null && <RunningText text={text} resolve={resolverFor(run)} renderLink={routerLink} measure="prose" />, [text, run]);
  if (r.status === "loading")
    return (
      <div data-slot="report-file-loading" className="h-48">
        <Loading />
      </div>
    );
  // a read that failed may pass on the next try (a file being written): «Повторить» reads it again (p1-review cand-6)
  if (r.status === "error") return <PartFailed what={`Отчёт ${file}`} cause={r.cause} onRetry={r.retry} />;
  // the heading comes to the top of the reader's own scroller, right under what is pinned there — the outline's own
  // height, or the parts strip's 40 px —; nothing above the reader moves (`@/ui` → revealIn; Strict 1, craft-1). It
  // takes the focus, so the next Tab goes on from it (WCAG 2.4.3, craft-40)
  const go = (index: number) => {
    const heading = box.current?.querySelectorAll<HTMLElement>("h3, h4")[index];
    const scroller = box.current?.closest<HTMLElement>("[data-slot=report-reader-scroll]");
    if (!heading || !scroller) return;
    heading.setAttribute("tabindex", "-1");
    revealIn(scroller, heading, { gap: pinned && nav.current ? nav.current.getBoundingClientRect().height + REVEAL_GAP : UNDER_STRIP });
  };
  // no heading over it: its links are the headings right below, and a screen reader hears the region's name (distill)
  const list = (
    <ol role="list" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      {outline.map((h) => (
        <li key={h.index}>
          <LinkButton className="text-sm" onClick={() => go(h.index)}>
            {h.text}
          </LinkButton>
        </li>
      ))}
    </ol>
  );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {outline.length > 0 && (
        <nav ref={nav} aria-label={OUTLINE_LABEL} data-slot="report-outline" className={cn(pinned && "sticky top-0 z-10 border-b border-rule bg-background")}>
          {pinned ? (
            <ScrollBox cue={["bottom"]} className="max-h-28 overflow-y-auto py-2">
              {list}
            </ScrollBox>
          ) : (
            list
          )}
        </nav>
      )}
      {/* a link Tab brings back into view clears the pinned outline, 64 px over the scroller's own padding */}
      <div ref={box} data-slot="report-file" className={cn("min-w-0", pinned && "[&_a]:scroll-mt-16")}>
        {written}
      </div>
    </div>
  );
}

/** No severity chosen: every row. */
const NO_SEVERITY = "";

/** «Находки»: a severity filter over the report's findings — the shared choice toggles, each severity with how many
 * findings of it the report holds; the tab above says the total (craft-12). They start unpressed, a press narrows the
 * rows and pressing the pressed one again clears it — no «все» (improve-10: clearing a choice adds no control), and no
 * line beside them: «5 из 30» is the pressed «critical 5» and the tab's «Находки 30» said again (distill, ux 2). The
 * choice is kept for the view in the browser (cand-3). Then the shared rows that expand in place into the article
 * (`@/finding` → ExpandingFindings: one Tab stop, ↑/↓, Enter; craft-3) — several may stay open, so the list reads like
 * «Находки» and the whole report scans in a screen (rules/ui → Tables 3) — critical first, the critic's order inside
 * each severity (Conventions 2). */
function FindingsBody({ run, report, findings, now }: { run: LoadedRun; report: string; findings: Finding[]; now: number }) {
  const [stored, setStored] = usePref<string>(SEVERITY_PREF, NO_SEVERITY);
  const counts = severityCounts(findings);
  // a severity this report has none of leaves every row here and stays chosen for the next report
  const severity = counts.find((c) => c.severity === stored)?.severity ?? null;
  const ordered = bySeverity(findings);
  const rows = severity === null ? ordered : ordered.filter((f) => (f.severity ?? "none") === severity);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {counts.length > 1 && (
        <ChoiceToggles
          label={SEVERITY_LABEL}
          value={severity}
          choices={counts.map((c) => ({ value: c.severity, label: `${SEVERITY[c.severity].compact} ${num(c.n)}` }))}
          onChoose={(chosen) => setStored(chosen === severity ? NO_SEVERITY : chosen)}
          className="h-7 min-w-0 flex-nowrap"
        />
      )}
      <ExpandingFindings run={run} items={rows} label={FINDINGS_LIST_LABEL} now={now} slot="report-findings" report={report} />
    </div>
  );
}
