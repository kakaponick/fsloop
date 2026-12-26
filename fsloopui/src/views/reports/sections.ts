// The section-label map of «Отчёты» (surfaces/reading.md → ASSUMPTIONS; the design check: the one map this unit
// owns) and the words code builds for a report: the tab set of each agent kind with its counts, what each part of a
// critic's report holds, a lens in words, a report's outcome in words, the partly-parsed line, and a craft report set
// against the surface's earlier one (the fold of a strip too wide for its reader is the shared tabs' own). `reportTabs`
// lists every part a report of its kind may hold, in one order — the comparison counts them —, and `shownParts` leaves
// the empty ones out of the strip (p3-assess craft-5). Agent kinds, launch states and severity words come from
// shared/states.ts, never from here.
import { STANDING_STATES } from "../../../shared/left.ts";
import type { Finding, Launch, RunBar } from "../../../shared/model.ts";
import { agentKind, FINDING_STATUS, NOT_RECORDED, SEVERITY, STAGE_WORDS, type FindingStatus, type Severity } from "../../../shared/states.ts";
import { count, num, plural, type Forms } from "../../../shared/text.ts";
import { glossaryFrom, type GlossaryEntry } from "@/ui";
import { DONE_STATES } from "@/finding/facets.ts";

/** A value the report left empty: «—», «-», «none» or nothing. */
const NONE = /^(—|-|none)?$/i;
export const filled = (s: string | null | undefined): s is string => typeof s === "string" && !NONE.test(s.trim());

/** Russian names of report sections (PRODUCT.md → Glossary: «отчёт критика», «отчёт запуска»). */
export const SECTION_LABELS = {
  FINDINGS: "Находки",
  UNVERIFIED: "Не проверено",
  CANDIDATES: "Идеи",
  ORDER: "План правок",
  ASSUMPTIONS: "Допущения",
  JUDGED: "Решённые вопросы",
  VERDICT: "Вердикты",
  ROWS: "Строки паритета",
  CONVENTIONS: "Соглашения",
  SHAPE: "Форма раздела",
  RESULT: "Итог",
  FILES: "Файлы",
  TESTS: "Тесты",
  NOTES: "Заметки",
  PARITY: "Паритет",
  VERIFY: "Проверка кода",
  FRAMES: "Кадры",
  COMPARE: "Сравнение",
  FILE: "Файл отчёта",
} as const;

/** What each part of a critic's report holds, said at the top of its panel: the tab's word answers «what is this»,
 * the panel it opens the rest (ux 0, ux 1 — a compact string's other questions one step away). */
export const SECTION_LEADS: Readonly<Record<string, string>> = {
  UNVERIFIED: "Что критик не смог подтвердить по коду и кадрам — и чем это проверить.",
  CANDIDATES: "Улучшения, которых не требуют правила проекта: критик предлагает их отдельно от находок.",
  ORDER: "Очередь правок, которую предлагает критик: раздел интерфейса, команда impeccable (инструмента проверки интерфейса) и находки, которые она исправляет.",
  ASSUMPTIONS: "Вопросы, на которые критик ответил сам, без вас: ответ и откуда он взят.",
  JUDGED: "Решения исполнителей юнитов, которые прогон отдал на суд критика: принято — с правилом, которому решение отвечает, или стало находкой.",
  VERDICT: "Исправлена ли каждая находка прошлого прохода: resolved — да, partial — отчасти, unresolved — нет.",
  ROWS: "Поведение системы, которую проект переносит, строка за строкой: kept — перенесено, lost — потеряно, settled — решено иначе.",
  CONVENTIONS: "Одно решение на задачу, которую юниты решали бы каждый по-своему.",
  SHAPE: "Каким будет новый раздел интерфейса, до брифа его юнита: вопрос, путь пользователя, блоки, выбранный вариант.",
};

/** The words a critic's LENS line is made of («craft assess», «code verdict»), each with what it means. */
const LENS_WORDS: Readonly<Record<string, string>> = {
  craft: "интерфейс раздела: критика и аудит по кадру и коду",
  code: "код юнитов: бриф, правила проекта, архитектура",
  runtime: "система в работе: поведение кода по логам и выводу проверок",
  shape: "форма нового раздела интерфейса до брифа его юнита",
  design: "общие решения интерфейса для всех юнитов прохода",
  parity: "перенос поведения системы, которую проект заменяет",
  improve: "улучшения готового результата на пути пользователя",
  assess: "проверка как есть, без брифов и решений прогона",
  verdict: "исправлены ли находки прошлого прохода",
};

/** The glossary of a lens: each word it names that the map knows, in its order; a word it does not know is left
 * unexplained rather than guessed. */
export function lensGlossary(lens: string): GlossaryEntry[] {
  return [...new Set(lens.trim().split(/\s+/))].filter((w) => w in LENS_WORDS).map((w) => ({ value: w, meaning: LENS_WORDS[w] }));
}

/** The parts of a merged implementer section: «Файлы» holds CHANGED and CREATED, «Тесты» RED and GREEN. */
export const PART_LABELS: Record<string, string> = {
  CHANGED: "Изменены",
  CREATED: "Созданы",
  RED: "До правки — тест падает (RED)",
  GREEN: "После правки — тест проходит (GREEN)",
};

export type ReportKind = "critic" | "implement" | "other";

export const reportKind = (l: Pick<Launch, "agent">): ReportKind => (l.agent === "fsloop-critic" ? "critic" : l.agent === "fsloop-implement" ? "implement" : "other");

/** A critic's lens, the first word of its LENS line: «craft assess» → «craft»; null for a launch without one. */
export function lensOf(l: Pick<Launch, "sections">): string | null {
  const value = l.sections.LENS?.value?.trim();
  return value ? value.split(/\s+/)[0] : null;
}

export type TabBody =
  | { kind: "findings" }
  | { kind: "items"; section: string; value: string | null; items: string[] }
  | { kind: "parts"; parts: { key: string; label: string; items: string[]; mono: boolean }[] }
  | { kind: "frames" }
  | { kind: "compare" }
  | { kind: "file" };

export interface ReportTab {
  /** The `tab=` value: lower-case. */
  id: string;
  label: string;
  count: number;
  body: TabBody;
}

export const FILE_TAB = "file";
export const FINDINGS_TAB = "findings";
export const FRAMES_TAB = "frames";
export const COMPARE_TAB = "compare";

/** Sections that are facts of the reader, not tabs: the lens and the craft scores. */
const FACT_SECTIONS = new Set(["LENS", "AUDIT"]);
const CRITIC_BASE = ["UNVERIFIED", "CANDIDATES", "ORDER", "ASSUMPTIONS"] as const;
const LENS_SECTIONS = ["JUDGED", "VERDICT", "ROWS", "CONVENTIONS", "SHAPE"] as const;
/** The section a lens always writes, present or not, so the comparison counts it in both of its reports. */
const LENS_IMPLIES: readonly [RegExp, string][] = [
  [/verdict/, "VERDICT"],
  [/^design/, "CONVENTIONS"],
  [/^shape/, "SHAPE"],
  [/^parity/, "ROWS"],
];
const IMPLEMENT_KNOWN = new Set(["RESULT", "CHANGED", "CREATED", "RED", "GREEN", "NOTES", "PARITY", "VERIFY"]);

const itemsOf = (l: Launch, key: string): { value: string | null; items: string[] } => {
  const s = l.sections[key];
  return { value: filled(s?.value) ? s.value.trim() : null, items: (s?.items ?? []).filter(filled) };
};

function itemsTab(l: Launch, key: string, label?: string): ReportTab {
  const { value, items } = itemsOf(l, key);
  return { id: key.toLowerCase(), label: label ?? SECTION_LABELS[key as keyof typeof SECTION_LABELS] ?? key, count: items.length + (value ? 1 : 0), body: { kind: "items", section: key, value, items } };
}

/** A section's whole list: its value split at commas (CHANGED: a, b), then its items. */
const listOf = (l: Launch, key: string): string[] => {
  const { value, items } = itemsOf(l, key);
  return [...(value ? value.split(/,\s*/).filter(filled) : []), ...items];
};

function partsTab(l: Launch, id: string, label: string, keys: readonly string[], mono: boolean): ReportTab {
  const parts = keys.map((key) => ({ key, label: PART_LABELS[key] ?? key, items: mono ? listOf(l, key) : [itemsOf(l, key).value, ...itemsOf(l, key).items].filter(filled), mono }));
  return { id, label, count: parts.reduce((n, p) => n + p.items.length, 0), body: { kind: "parts", parts } };
}

/** The findings of a run by launch, built once per findings list: the rail asks twice per row (p1-review cand-13). */
const BY_LAUNCH = new WeakMap<readonly object[], Map<string, object[]>>();

/** A report's findings: what its critic or implementer reported — its CANDIDATES lines, which the run also lists as
 * findings, stay under «Идеи вне прогона». */
export function reportFindings<F extends Pick<Finding, "launch" | "source">>(findings: readonly F[], launch: string): F[] {
  let index = BY_LAUNCH.get(findings) as Map<string, F[]> | undefined;
  if (!index) {
    const own = new Map<string, F[]>();
    for (const f of findings) if (f.launch && f.source !== "candidate") own.set(f.launch, [...(own.get(f.launch) ?? []), f]);
    BY_LAUNCH.set(findings, own);
    index = own;
  }
  return index.get(launch) ?? [];
}

const fileTab: ReportTab = { id: FILE_TAB, label: SECTION_LABELS.FILE, count: 1, body: { kind: "file" } };

/** Every part of a report, fixed per agent kind, the empty ones too, «Кадры» then «Файл отчёта» last; `findings` — the
 * report's own (`reportFindings`); `frames` — the frames of its surface, or those its findings cite; `compare` — a craft critic whose surface an earlier report scored gets «Сравнение» before them. A running
 * launch has no tabs. */
export function reportTabs(l: Launch, findings: number, frames = 0, { compare = false }: { compare?: boolean } = {}): ReportTab[] {
  const findingsTab = (): ReportTab => ({ id: FINDINGS_TAB, label: SECTION_LABELS.FINDINGS, count: findings, body: { kind: "findings" } });
  const framed: ReportTab[] = frames > 0 ? [{ id: FRAMES_TAB, label: SECTION_LABELS.FRAMES, count: frames, body: { kind: "frames" } }] : [];
  const kind = reportKind(l);
  const present = Object.keys(l.sections).filter((k) => !FACT_SECTIONS.has(k));
  if (kind === "critic") {
    const lens = l.sections.LENS?.value?.trim() ?? "";
    const extras = LENS_SECTIONS.filter((k) => present.includes(k) || LENS_IMPLIES.some(([re, s]) => s === k && re.test(lens)));
    const known = new Set<string>([...CRITIC_BASE, ...LENS_SECTIONS]);
    const others = present.filter((k) => !known.has(k));
    const compared: ReportTab[] = compare ? [{ id: COMPARE_TAB, label: SECTION_LABELS.COMPARE, count: 0, body: { kind: "compare" } }] : [];
    return [findingsTab(), ...CRITIC_BASE.map((k) => itemsTab(l, k)), ...extras.map((k) => itemsTab(l, k)), ...others.map((k) => itemsTab(l, k)), ...compared, ...framed, fileTab];
  }
  if (kind === "implement") {
    const others = present.filter((k) => !IMPLEMENT_KNOWN.has(k));
    return [
      itemsTab(l, "RESULT"),
      partsTab(l, "files", SECTION_LABELS.FILES, ["CHANGED", "CREATED"], true),
      partsTab(l, "tests", SECTION_LABELS.TESTS, ["RED", "GREEN"], false),
      itemsTab(l, "NOTES"),
      findingsTab(),
      itemsTab(l, "PARITY"),
      itemsTab(l, "VERIFY"),
      ...others.map((k) => itemsTab(l, k)),
      ...framed,
      fileTab,
    ];
  }
  return [...present.map((k) => itemsTab(l, k)), ...(findings ? [findingsTab()] : []), ...framed, fileTab];
}

/** The parts the strip shows of a report as it opens (p3-assess craft-5, ux 2): the ones that hold something, and the
 * ones that count nothing — the file, the comparison. An implementer's «Итог» of one word is left out too: it is the
 * report's first fact, and a part that says only «done» again would be the one the report opens on. */
export function shownParts(l: Launch, tabs: readonly ReportTab[]): ReportTab[] {
  const said = (t: ReportTab) => reportKind(l) === "implement" && t.body.kind === "items" && t.body.section === "RESULT" && t.body.items.length === 0;
  return tabs.filter((t) => uncounted(t.id) || (t.count > 0 && !said(t)));
}

/** The body of a part that emptied while its report was open. */
export function emptyTabText(kind: ReportKind): string {
  return kind === "critic" ? "Критик ничего сюда не записал." : kind === "implement" ? "Исполнитель ничего сюда не записал." : "Запуск ничего сюда не записал.";
}

/** A tab that carries no count: the file is one, the comparison is not a count of anything. */
export const uncounted = (id: string): boolean => id === FILE_TAB || id === COMPARE_TAB;

// ── a craft report against the surface's earlier one (u6 shape, cand-3) ────────────────────────

type Linked = Pick<Finding, "id" | "duplicateOf" | "repeatedBy">;

/** The findings of two reports on one surface, matched only by the run's own record: a later finding the run wrote
 * as a duplicate of an earlier one, or an earlier finding the run says a later one repeated. Nothing is matched by
 * its wording — two critics word one defect differently, and a guess would be a false state. */
export function compareFindings<F extends Linked>(earlier: readonly F[], later: readonly F[]): { fresh: F[]; kept: F[]; gone: F[] } {
  const before = new Set(earlier.map((f) => f.id));
  const repeated = new Map(earlier.flatMap((f) => (f.repeatedBy ? [[f.repeatedBy, f.id] as const] : [])));
  const matched = new Set<string>();
  const kept: F[] = [];
  const fresh: F[] = [];
  for (const f of later) {
    const was = f.duplicateOf && before.has(f.duplicateOf) ? f.duplicateOf : repeated.get(f.id);
    if (was) {
      kept.push(f);
      matched.add(was);
    } else fresh.push(f);
  }
  return { fresh, kept, gone: earlier.filter((f) => !matched.has(f.id)) };
}

/** «Находки 18 → 3 · Не проверено 1 → 1 · …»: the later report's parts that hold writing, each counted in both. */
export function partCounts(earlier: readonly ReportTab[], later: readonly ReportTab[]): string {
  const counted = (t: ReportTab) => t.body.kind === "findings" || t.body.kind === "items" || t.body.kind === "parts";
  const before = new Map(earlier.filter(counted).map((t) => [t.id, t.count]));
  return later
    .filter(counted)
    .map((t) => `${t.label} ${num(before.get(t.id) ?? 0)} → ${num(t.count)}`)
    .join(" · ");
}

// ── outcome words ────────────────────────────────────────────────────────────────────────────

export interface SeverityCount {
  severity: Severity;
  n: number;
}

/** A finding's severity rank from the one map (rules/ui → Conventions 1) — the rank «Находки» sorts by too. */
const rankOf = (severity: Severity | null | undefined): number => SEVERITY[severity ?? "none"].rank;

/** A report's findings by severity, by the map's rank — critical first —, only the severities present. */
export function severityCounts(findings: readonly Pick<Finding, "severity">[]): SeverityCount[] {
  const order = (Object.keys(SEVERITY) as Severity[]).sort((a, b) => rankOf(a) - rankOf(b));
  return order.map((severity) => ({ severity, n: findings.filter((f) => (f.severity ?? "none") === severity).length })).filter((c) => c.n > 0);
}

/** A report's findings as they are reviewed (rules/ui → Conventions 2): by the map's rank — critical, major, minor,
 * then those with no severity — the critic's own order inside each. */
export function bySeverity<F extends Pick<Finding, "severity">>(findings: readonly F[]): F[] {
  return findings.map((f, i) => ({ f, i })).sort((a, b) => rankOf(a.f.severity) - rankOf(b.f.severity) || a.i - b.i).map((x) => x.f);
}

/** «2 critical · 5 major · 3 minor» — the severity words as the shared map writes them. */
export const severityText = (counts: readonly SeverityCount[]): string => counts.map((c) => `${num(c.n)} ${SEVERITY[c.severity].compact}`).join(" · ");

export const VERDICT_WORDS = ["resolved", "partial", "unresolved"] as const;
export type VerdictWord = (typeof VERDICT_WORDS)[number];

/** A verdict launch's outcome, counted from the verdicts the model parsed with fsl.mjs's grammar (code-9); a line it
 * left unparsed counts nowhere. Null for another report. */
export function verdictCounts(l: Pick<Launch, "sections" | "verdicts">): Record<VerdictWord, number> | null {
  const lens = l.sections.LENS?.value ?? "";
  // The critic's format writes `VERDICT:` in every report, empty outside a verdict launch: only its lens or a
  // section that holds something makes a report a verdict (rules/ui → Conventions 4: no false state).
  const verdict = l.sections.VERDICT;
  const held = Boolean(verdict && (verdict.items.length || (verdict.value.trim() && !/^(—|-|none|нет)\.?$/i.test(verdict.value.trim()))));
  if (!held && !/verdict/.test(lens)) return null;
  const out: Record<VerdictWord, number> = { resolved: 0, partial: 0, unresolved: 0 };
  for (const v of l.verdicts) out[v.result]++;
  return out;
}

// ── what the run's decisions did with a report's findings (craft-1, craft-8) ────────────────────

/** A finding still standing: no decision yet, left open for the operator, or taken to fix and not yet fixed — the one
 * rule the run page's lead and «Находки» read too. */
export const STANDING: readonly FindingStatus[] = STANDING_STATES;
export const isStanding = (f: Pick<Finding, "effectiveStatus">): boolean => STANDING.includes(f.effectiveStatus);
export const isFixed = (f: Pick<Finding, "effectiveStatus">): boolean => DONE_STATES.includes(f.effectiveStatus);

/** The run's other decisions, the ones that neither leave a finding standing nor fix it, in the map's order: the
 * ideas it keeps, then what it closes unfixed. Each is named wherever the outcome is counted (craft-8). */
const OTHER = ["candidate", "duplicate", "declined", "dropped"] as const satisfies readonly FindingStatus[];
type Other = (typeof OTHER)[number];
const OTHER_FORMS: Record<Other, Forms> = {
  candidate: ["кандидат", "кандидата", "кандидатов"],
  duplicate: ["дубликат", "дубликата", "дубликатов"],
  declined: ["отклонена", "отклонены", "отклонено"],
  dropped: ["отброшена", "отброшены", "отброшено"],
};

/** The outcome's words, the one place each is defined (code-27): the reader's labels, the rail's line and the
 * overview's columns read them. */
export const OUTCOME_WORDS = { standing: "осталось", fixed: "исправлено" } as const;
/** What leads the decisions that fix nothing — kept as ideas, duplicates, declined, dropped —, agreed with their
 * count: «не исправляются 10 кандидатов» (craft-6: the map's own «прогон её не исправляет»). */
const UNFIXED: Forms = ["не исправляется", "не исправляются", "не исправляются"];
/** A word as a label or a column's head: «Осталось». */
export const labelOf = (word: string): string => word[0].toUpperCase() + word.slice(1);

/** What «осталось» counts, on the reader's label (ux 0; ui → Glossary). */
export const STANDING_GLOSSARY: readonly GlossaryEntry[] = [{ value: OUTCOME_WORDS.standing, meaning: "без решения, открытые и в исправлении: прогон их ещё не закрыл" }];
/** The decisions the «Исправлено» row names — it counts the fixed and the closed, then what the run does not fix —, each
 * with the map's meaning (cold-read: «исправлено» against «в исправлении»). */
export const DECIDED_GLOSSARY: readonly GlossaryEntry[] = glossaryFrom(FINDING_STATUS, [...DONE_STATES, ...OTHER]);

export interface OtherCount {
  status: Other;
  n: number;
}

export interface Outcome {
  /** The severities still standing, critical first. */
  standing: SeverityCount[];
  fixed: number;
  /** The other decisions, each with its count, only those present. */
  other: OtherCount[];
  /** The critical and major among those other decisions, critical first. */
  unfixedSevere: SeverityCount[];
}

/** Every finding in exactly one of the three: standing, fixed, or decided otherwise. */
export function outcomeOf(findings: readonly Pick<Finding, "severity" | "effectiveStatus">[]): Outcome {
  return {
    standing: severityCounts(findings.filter(isStanding)),
    fixed: findings.filter(isFixed).length,
    other: OTHER.map((status) => ({ status, n: findings.filter((f) => f.effectiveStatus === status).length })).filter((c) => c.n > 0),
    unfixedSevere: severityCounts(findings.filter((f) => OTHER.some((status) => status === f.effectiveStatus))).filter((c) => c.severity === "critical" || c.severity === "major"),
  };
}

/** «9 кандидатов · 1 дубликат». */
export const otherText = (other: readonly OtherCount[]): string => other.map((c) => count(c.n, OTHER_FORMS[c.status])).join(" · ");

/** What the run decided not to fix: «не исправляются 9 кандидатов, 1 дубликат» — the decisions under the one verb,
 * joined by commas —, then how many of them are critical or major, where any is: «…, из них 5 critical» (craft-29);
 * the severity alone of a single one. */
export function unfixedText({ other, unfixedSevere }: Pick<Outcome, "other" | "unfixedSevere">): string {
  const n = other.reduce((sum, c) => sum + c.n, 0);
  const severe = n === 1 ? unfixedSevere.map((c) => SEVERITY[c.severity].compact).join("") : unfixedSevere.map((c) => severityText([c])).join(" и ");
  return [`${plural(n, UNFIXED)} ${other.map((c) => count(c.n, OTHER_FORMS[c.status])).join(", ")}`, ...(severe ? [n === 1 ? severe : `из них ${severe}`] : [])].join(", ");
}

/** A report's outcome in one line (the rail, the narrow view's picker): «осталось 1 critical · 2 major · исправлено 15
 * · 5 кандидатов» — what stands, then what was decided, each part only where it holds any. With nothing standing the
 * line opens on what was decided: the empty margin beside it says the rest (craft-3). */
export function outcomeText(findings: readonly Pick<Finding, "severity" | "effectiveStatus">[]): string {
  const o = outcomeOf(findings);
  return [
    ...(o.standing.length ? [`${OUTCOME_WORDS.standing} ${severityText(o.standing)}`] : []),
    ...(o.fixed ? [`${OUTCOME_WORDS.fixed} ${num(o.fixed)}`] : []),
    ...(o.other.length ? [otherText(o.other)] : []),
  ].join(" · ");
}

// ── the scores and the bar they are read against (code-48) ─────────────────────────────────────

export const SCORE_WORDS = { audit: "аудит", critique: "критика" } as const;
export type ScoreScale = keyof typeof SCORE_WORDS;
export const BAR_WORD = "планка";

/** impeccable's «отлично» band, 90 % of a scale and up (its critique and audit rating bands: 36–40, 18–20; a scale
 * renormalised for n/a heuristics is read off the same share): the bar of a run that records none of its own. */
const EXCELLENT = 0.9;

/** The floor a score of `which` out of `max` is judged against: the run's own bar, scaled to `max` when the score's
 * scale differs from the bar's, else impeccable's «отлично» band. */
export function scoreBar(bar: RunBar | null, which: ScoreScale, max: number): number {
  const own = bar?.[which];
  if (!own) return Math.ceil(max * EXCELLENT);
  return own.max === max ? own.min : Math.ceil((max * own.min) / own.max);
}

/** Whether a score of `which` is under its bar. */
export const underBar = (which: ScoreScale, value: number | null, max: number | null, bar: RunBar | null): boolean => value !== null && max !== null && max > 0 && value < scoreBar(bar, which, max);

/** The bar's two floors on impeccable's whole scales, the words the lead and the glossary say. */
const floors = (bar: RunBar | null) => ({ audit: scoreBar(bar, "audit", 20), critique: scoreBar(bar, "critique", 40) });

/** What the scores are (improve-12 (3), design-13; ui → Glossary): whose scale each is — impeccable, said once to be
 * the tool that checks the interface (craft-3) —, the bar — the run's own, or impeccable's «отлично» where the run
 * records none: one word, «планка», in the lead, the headings and here —, the arrow of a series, the critics who give
 * them. The scores are «баллы»: «оценка» is the operator's own word (p3-assess craft-1). Read once per set — on the
 * reader's «Баллы раздела» label and the overview lead's «Баллы». */
export function scoresGlossary(bar: RunBar | null): GlossaryEntry[] {
  const f = floors(bar);
  const whose = bar ? "цель, которую записал прогон" : "нижняя граница «отлично» у impeccable";
  return [
    { value: SCORE_WORDS.audit, meaning: "техническая проверка интерфейса инструментом impeccable, из 20" },
    { value: SCORE_WORDS.critique, meaning: "удобство интерфейса по 10 эвристикам impeccable, из 40" },
    { value: BAR_WORD, meaning: `${whose}: ${SCORE_WORDS.audit} от ${f.audit}, ${SCORE_WORDS.critique} от ${f.critique}` },
    { value: "8 → 9", meaning: "как баллы раздела менялись за прогон, по порядку этапов" },
    ...lensGlossary("craft"),
  ];
}

// ── the overview's words (code-27: here, never in its component) ──────────────────────────────

export const SPEND_TITLE = "Расход токенов";
export const SPEND_NONE = "в записях запусков прогона нет токенов";
export const SURFACE_NOUN: Forms = ["раздел", "раздела", "разделов"];
/** The overview with no surface scored, one sentence: why — on an open run the scores are still to come (craft-44) —, then
 * the way on, the run's final report first where it has one (craft-28): its words before the link to it, the link's
 * own, the words after. */
export function overviewEmpty({ closed, final }: { closed: boolean; final: boolean }): readonly [before: string, link: string, after: string] {
  const why = closed ? "Критики дизайна не ставили баллов разделам интерфейса в этом прогоне" : "Баллов разделам интерфейса пока нет";
  const pick = "выберите отчёт в списке отчётов.";
  return final ? [`${why} — откройте `, "итоговый отчёт прогона", ` или ${pick}`] : [`${why} — ${pick}`, "", ""];
}
/** An agent whose kind word is a stage's word too: «карта» is the stage's sum, «агент карты» the agent's (craft-31). */
const SPEND_AGENT: Readonly<Record<string, string>> = { [STAGE_WORDS.map]: "агент карты", [STAGE_WORDS.spike]: "агент разведки" };
/** The kinds the shared map names; any other is an agent's own name, as written. */
const NAMED_KINDS: ReadonlySet<string> = new Set([NOT_RECORDED, ...["fsloop-critic", "fsloop-implement", "spike-researcher", "fsloop-map"].map((agent) => agentKind({ agent, description: null }))]);
/** A «По агентам» row's label; `written` — the agent's own name, which reads in mono (craft-36). */
export const spendAgent = (kind: string): { label: string; written: boolean } => ({ label: SPEND_AGENT[kind] ?? kind, written: !NAMED_KINDS.has(kind) });
export const OVERVIEW_LIST = "Разделы интерфейса";

/** The lead's parts: the glossary term, the bar by its one word, «планка», whoever set it — the glossary on «Баллы» says
 * whose (craft-3) —, then the separator and the jump to the spend (improve-12 (2–4)), which go together where the spend
 * stands beside the list. Each scale is its column's words («Аудит из 20»), so the lead names the floors alone
 * (cand-6). The list of reports is a rail in a wide view and a picker in a narrow one: the copy names no side. */
export function overviewLead(bar: RunBar | null): readonly [string, string, string, string] {
  const f = floors(bar);
  return ["Баллы", ` против планки: ${SCORE_WORDS.audit} от ${f.audit}, ${SCORE_WORDS.critique} от ${f.critique}`, " · ", SPEND_TITLE];
}

/** The two groups' headings: what leads, and the rest — each its set and nothing more. The order inside a group
 * (`rankSurfaces`) is the columns' own, so the heading says none (p3 craft-3, craft-33). `below` — the leading group of a closed run with nothing standing, whose list has
 * no «Осталось» column: the heading says once what every row's «0» did (p3-assess craft-4). */
export const GROUP_WORDS = {
  attention: "Ниже планки или остались critical и major",
  below: "Ниже планки, critical и major не осталось",
  settled: "Не ниже планки, critical и major не осталось",
} as const;

/** The columns' words, once over the list: each cell repeats none of them (ux 2). «Осталось» names what it counts —
 * critical and major, the groups' measure (craft-11); each score names its scale (cand-6). What the run decided is the
 * report's, one click away, and the rail's line beside it (craft-2). */
export const COLUMN_WORDS = { surface: "Раздел", open: `${labelOf(OUTCOME_WORDS.standing)} critical и major`, audit: "Аудит из 20", critique: "Критика из 40" } as const;

/** «35 resolved · 5 partial» — a zero is left out (craft-32); «без вердиктов» where the report holds none. */
export const verdictText = (c: Record<VerdictWord, number>): string =>
  VERDICT_WORDS.filter((w) => c[w] > 0)
    .map((w) => `${num(c[w])} ${w}`)
    .join(" · ") || "без вердиктов";

/** An implementer's RESULT as written: «done», «partial», «blocked». */
export const resultOf = (l: Pick<Launch, "sections">): string | null => (filled(l.sections.RESULT?.value) ? l.sections.RESULT.value.trim() : null);

/** «3 строки не разобраны — они на вкладке «Файл отчёта»»; `inline` — a report whose file is its only part, shown
 * under the line with no strip: «… — они в тексте отчёта ниже». */
export function unparsedText(n: number, { inline = false }: { inline?: boolean } = {}): string {
  const lines = count(n, ["строка", "строки", "строк"]);
  const verb = plural(n, ["не разобрана", "не разобраны", "не разобраны"]);
  return `${lines} ${verb} — ${n === 1 ? "она" : "они"} ${inline ? "в тексте отчёта ниже" : `на вкладке «${SECTION_LABELS.FILE}»`}`;
}

/** The run's own final report, `report.md`: its title in the rail, the picker and the reader (improve-3). */
export const FINAL_REPORT_TITLE = "Итоговый отчёт прогона";
/** When it was written, as its line says it: «записан 8 д назад», «записан 16.11 14:43 МСК». */
export const writtenText = (when: string): string => `записан ${when}`;

/** What the reader says in a running launch's place. */
export const RUNNING_NOTE = "Отчёт появится, когда запуск закончит: его части и находки прогон разберёт из файла отчёта.";
