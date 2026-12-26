// The critics of a run (surfaces/critics.md → CONTRACT): the one map of the 13 critic launches the skill makes, by
// stage — their keys, words and LENS lines —, the craft critic's Assessments A and B with their modes, the locks
// `fsl.mjs build` computes into run.json → `critics`, and the facts the page shows for each: the launches so far,
// «applied from» (the first launch, or the first stage gated with no launch, after the operator's choice) and the
// mismatch (a launch after the choice that contradicts it). The server computes them once from the run folder (rules/ui
// → Conventions 3); the client reads them. The lens and assessment words are `shared/states.ts`'s; the locks' reasons
// live here, each the whole of a row's line 2 and the end of the server's refusal.
import type { ChildLaunches, Launch } from "./model.ts";
import { after, familyOf, MODEL_WORDS, type ModelWord } from "./models.ts";
import { ASSESSMENT_WORDS, LENS_WORDS } from "./states.ts";
import type { Spend } from "./text.ts";

/** The run's stages that launch critics, in the run's order (rules/ui → Strict 1: never re-sorted live). */
export const STAGES = [
  { key: "map", word: "карта", from: "карты", next: "со следующей карты", every: "каждая карта" },
  { key: "decompose", word: "декомпозиция", from: "декомпозиции", next: "со следующей декомпозиции", every: "каждая декомпозиция" },
  { key: "review", word: "ревью", from: "ревью", next: "со следующего ревью", every: "каждое ревью" },
  { key: "verdict", word: "проверка исправлений", from: "проверки исправлений", next: "со следующей проверки исправлений", every: "каждая проверка исправлений" },
  { key: "assess", word: "приёмка", from: "приёмки", next: "со следующей приёмки", every: "каждая приёмка" },
  { key: "integrate", word: "интеграция", from: "интеграции", next: "с интеграции", every: "интеграция" },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];
export const stageOf = (key: StageKey) => STAGES.find((s) => s.key === key) as (typeof STAGES)[number];

/** The 13 critic launches, by stage; `lens` is the LENS line the skill passes (`fsloop-critic`); the words are
 * `shared/states.ts`'s (LENS_WORDS). */
export const LENSES = [
  { key: "map.craft-assess", stage: "map", lens: "craft assess", ...LENS_WORDS["map.craft-assess"] },
  { key: "decompose.shape", stage: "decompose", lens: "shape", ...LENS_WORDS["decompose.shape"] },
  { key: "decompose.design", stage: "decompose", lens: "design", ...LENS_WORDS["decompose.design"] },
  { key: "review.code", stage: "review", lens: "code", ...LENS_WORDS["review.code"] },
  { key: "review.runtime", stage: "review", lens: "runtime", ...LENS_WORDS["review.runtime"] },
  { key: "review.craft", stage: "review", lens: "craft", ...LENS_WORDS["review.craft"] },
  { key: "review.parity", stage: "review", lens: "parity", ...LENS_WORDS["review.parity"] },
  { key: "verdict.craft-verdict", stage: "verdict", lens: "craft verdict", ...LENS_WORDS["verdict.craft-verdict"] },
  { key: "verdict.code-verdict", stage: "verdict", lens: "code verdict", ...LENS_WORDS["verdict.code-verdict"] },
  { key: "assess.craft-assess", stage: "assess", lens: "craft assess", ...LENS_WORDS["assess.craft-assess"] },
  { key: "assess.parity-assess", stage: "assess", lens: "parity assess", ...LENS_WORDS["assess.parity-assess"] },
  { key: "assess.improve", stage: "assess", lens: "improve", ...LENS_WORDS["assess.improve"] },
  { key: "integrate.craft-verdict", stage: "integrate", lens: "craft verdict", ...LENS_WORDS["integrate.craft-verdict"] },
] as const;
export type LensKey = (typeof LENSES)[number]["key"];
export const isLensKey = (v: unknown): v is LensKey => typeof v === "string" && LENSES.some((l) => l.key === v);
export const lensOf = (key: LensKey) => LENSES.find((l) => l.key === key) as (typeof LENSES)[number];

/** The craft critic's lens-4 launches, the ones that run Assessments A and B; the verdicts run no lens. */
export const AB_LENSES: readonly LensKey[] = ["map.craft-assess", "review.craft", "assess.craft-assess"];

export const ASSESSMENTS = [
  { key: "A", ...ASSESSMENT_WORDS.A },
  { key: "B", ...ASSESSMENT_WORDS.B },
] as const;
export type AssessmentKey = (typeof ASSESSMENTS)[number]["key"];

export const MODES = ["isolated", "inline", "off"] as const;
export type Mode = (typeof MODES)[number];
export const isMode = (v: unknown): v is Mode => typeof v === "string" && (MODES as readonly string[]).includes(v);
/** The modes an assessment can take: A never «off» — critique's score is A's (surfaces/critics.md → LAW 6). */
export const modesOf = (key: AssessmentKey): readonly Mode[] => (key === "A" ? ["isolated", "inline"] : MODES);

/** A lens's latest choice: `false` — not launched; `null` — the skill's own condition. */
export interface LensChoice {
  run: false | null;
  at: string;
}
/** An assessment's latest choice: `mode` null is `isolated`, `model` null the default the agent file names. */
export interface AssessmentChoice {
  mode: Mode | null;
  model: ModelWord | null;
  at: string;
}
export interface CriticChoices {
  lenses: Partial<Record<LensKey, LensChoice>>;
  assessments: Partial<Record<AssessmentKey, AssessmentChoice>>;
}

/** Why a lens cannot be turned off (surfaces/critics.md → LAW), and why one never runs in this run. */
export const LOCK_REASONS = ["review-gate", "verdict-gate", "source", "next-pass", "carried", "bar"] as const;
export type LockReason = (typeof LOCK_REASONS)[number];
export const NEVER_REASONS = ["no-source", "no-passes", "no-next-pass", "stage-passed", "unasked"] as const;
/** `NEVER_REASONS` as `fsl.mjs` `criticLocks` writes them; the page infers none of its own (runtime-3). */
export type NeverReason = (typeof NEVER_REASONS)[number];
/** run.json → `critics`, written by `fsl.mjs build` from the rules its gates check. */
export interface CriticLocks {
  locked: Partial<Record<LensKey, LockReason>>;
  never: Partial<Record<LensKey, NeverReason>>;
}

/** Why a lens stays on: a rule of the run, true of a closed one too (design-5) — never what the run does next. A reason
 * two lenses share names each one's own check, so no two rows say one sentence (critics craft-3). */
export function lockText(reason: LockReason, key: LensKey): string {
  if (reason === "review-gate") return "без отчёта критика кода ревью не пройти";
  if (reason === "verdict-gate") return `без проверки исправлений ${key === "verdict.craft-verdict" ? "дизайна" : "кода"} этап не пройти`;
  if (reason === "source") return key === "assess.parity-assess" ? "без слепой сверки со старой системой приёмку не пройти" : "без сверки со старой системой ревью не пройти";
  if (reason === "next-pass") return "когда находки закрыты, новый проход строится из улучшений";
  if (reason === "carried") return "проход 2 доделывает находки прохода 1 и на приёмке ищет улучшения";
  return "цель прогона меряется баллами слепого критика дизайна";
}

/** Why a lens never runs here; a passed stage is named only off its row, which stands under its heading (ux 2). */
export function neverText(reason: NeverReason, stage?: StageKey): string {
  if (reason === "no-source") return "прогон ничего не переносит из старой системы";
  if (reason === "no-passes") return "в прогоне нет проходов — приёмки не будет";
  if (reason === "no-next-pass") return "это последний проход — новый не строится";
  if (reason === "unasked") return "ни одна приёмка прогона его не ждёт";
  return stage ? `этап «${stageOf(stage).word}» в этом прогоне пройден` : "этап в этом прогоне пройден";
}

/** The assessments' default model as `agents/fsloop-critic.md` lens 4 names it: «sub-agent with `model: sonnet`». */
export function abDefaultFrom(agent: string): ModelWord | null {
  const model = /sub-agent with `model: ([a-z]+)`/.exec(agent)?.[1];
  return MODEL_WORDS.find((w) => w === model) ?? null;
}

/** A recorded launch, as much of it as the critics read. */
export type CriticLaunch = Pick<Launch, "id" | "stage" | "agent" | "description" | "name" | "startedAt" | "sections"> & { children?: ChildLaunches & { models?: string[] } };

const stepOf = (stage: string): string | null => (stage === "integrate" ? "integrate" : (/^p\d+-(\w+)$/.exec(stage)?.[1] ?? null));
export const passOf = (stage: string): number | null => Number(/^p(\d+)-/.exec(stage)?.[1]) || null;

/** The LENS line a report opened with, or what its description says when the report is not parsed yet. */
function lensLine(l: Pick<CriticLaunch, "description" | "sections" | "stage">): string | null {
  const said = l.sections?.LENS?.value;
  if (said) return said.replace(/`/g, "").trim().toLowerCase();
  const d = (l.description ?? "").trim().toLowerCase();
  if (/^critic /.test(d)) return d.slice("critic ".length);
  if (/\bshape$/.test(d)) return "shape";
  if (d === "design check") return "design";
  if (/^craft /.test(d)) return stepOf(l.stage) === "review" ? "craft" : "craft assess";
  return null;
}

/** A critic launch → its key: by its LENS and the stage it was saved under — a shape saved under p1-units is still
 * Decompose's, a baseline taken in a later pass's map still Map's. */
export function lensKeyOf(l: Pick<CriticLaunch, "agent" | "description" | "sections" | "stage">): LensKey | null {
  if (l.agent !== "fsloop-critic") return null;
  const lens = lensLine(l);
  const step = stepOf(l.stage);
  if (!lens) return null;
  if (lens === "craft verdict") return step === "integrate" ? "integrate.craft-verdict" : "verdict.craft-verdict";
  if (lens === "craft assess") return step === "assess" ? "assess.craft-assess" : "map.craft-assess";
  return LENSES.find((x) => x.lens === lens)?.key ?? null;
}

/** A launch named on the page. */
export interface NamedLaunch {
  id: string;
  name: string;
  startedAt: string | null;
}

export type Applied = ({ kind: "launch" } & NamedLaunch) | { kind: "stage"; stage: string; at: string };

export interface LensRow {
  key: LensKey;
  stage: StageKey;
  word: string;
  lens: string;
  locked: LockReason | null;
  never: NeverReason | null;
  choice: LensChoice | null;
  /** This lens's recorded launches in the run. */
  launches: number;
  /** The stages of its kind gated with no launch of it since it was turned off. */
  skipped: number;
  /** Its launches running now: each keeps the setup it started with. */
  running: { name: string; startedAt: string | null }[];
  applied: Applied | null;
  /** The latest launch of a lens turned off that started after the choice. */
  missed: (NamedLaunch & { stage: string }) | null;
}

export interface AssessmentRow {
  key: AssessmentKey;
  choice: AssessmentChoice | null;
  /** The first lens-4 launch after the choice whose recorded sub-agents do not contradict it. */
  applied: NamedLaunch | null;
  /** The latest lens-4 launch after the choice whose recorded sub-agents contradict it: their count (the mode) or
   * their models. */
  missed: (NamedLaunch & { reason: "mode" | "model"; children: number; models: string[] }) | null;
}

export interface RunCritics {
  lenses: LensRow[];
  assessments: AssessmentRow[];
  /** The assessments' default model: a fast run's family, else the one `agents/fsloop-critic.md` names. */
  abDefault: ModelWord | null;
  /** The sub-agents the craft critic's lens-4 launches started in this run, and their tokens. */
  spend: { assessments: number; tokens: Spend };
  /** critics.json could not be read: the defaults stand and nothing is written over it. */
  error: string | null;
}

const named = ({ id, name, startedAt }: NamedLaunch): NamedLaunch => ({ id, name, startedAt });
const byStart = <T extends { startedAt: string | null }>(xs: readonly T[]) => [...xs].sort((a, b) => Date.parse(a.startedAt ?? "") - Date.parse(b.startedAt ?? ""));
const modeOf = (c: AssessmentChoice | null | undefined): Mode => c?.mode ?? "isolated";

/** What one lens-4 launch's recorded sub-agents say against the A/B choices: none known → nothing. */
function abMiss(key: AssessmentKey, l: CriticLaunch, choices: CriticChoices["assessments"], abDefault: ModelWord | null): "mode" | "model" | null {
  const c = l.children;
  if (!c) return null;
  const isolated = (["A", "B"] as const).filter((k) => modeOf(choices[k]) === "isolated");
  const mine = modeOf(choices[key]) === "isolated";
  if (mine && c.launches === 0) return "mode";
  if (!isolated.length && c.launches > 0) return "mode";
  if (!mine || !c.models?.length) return null;
  const allowed = new Set(isolated.map((k) => choices[k]?.model ?? abDefault));
  if (allowed.has(null)) return null;
  return c.models.some((m) => !allowed.has(familyOf(m))) ? "model" : null;
}

export function runCritics({
  choices,
  locks,
  launches,
  running,
  stages,
  abDefault,
  error,
  now = null,
}: {
  choices: CriticChoices;
  locks: CriticLocks | null;
  launches: readonly CriticLaunch[];
  running: readonly { agent: string | null; description: string | null; name: string; startedAt: string | null }[];
  stages: readonly { stage: string; green: boolean | null; at: string | null }[];
  abDefault: ModelWord | null;
  error: string | null;
  /** run.json → `now`: a running launch belongs to the stage the run is in. */
  now?: { stage: string | null } | null;
}): RunCritics {
  const stageNow = now?.stage ?? "";
  const keyed = byStart(launches).map((l) => ({ l, key: lensKeyOf(l) }));
  const lenses = LENSES.map(({ key, stage, word, lens }): LensRow => {
    const mine = keyed.filter((x) => x.key === key).map((x) => x.l);
    const choice = choices.lenses[key] ?? null;
    const since = choice ? mine.filter((l) => after(l, choice.at)) : [];
    const gated = choice ? stages.filter((s) => s.green === true && s.at !== null && stepOf(s.stage) === stage && Date.parse(s.at) > Date.parse(choice.at) && !mine.some((l) => l.stage === s.stage)) : [];
    const off = choice?.run === false;
    const applied: Applied | null = off ? (gated[0] ? { kind: "stage", stage: gated[0].stage, at: gated[0].at as string } : null) : since[0] ? { kind: "launch", ...named(since[0]) } : null;
    // the models' rule (verdict cand-1): a mismatch while the latest launch or gated stage goes against the choice
    const latest = off ? since.at(-1) : undefined;
    const wrong = latest && !gated.some((s) => Date.parse(s.at as string) > Date.parse(latest.startedAt ?? "")) ? latest : undefined;
    return {
      key,
      stage,
      word,
      lens,
      locked: locks?.locked[key] ?? null,
      never: locks?.never[key] ?? null,
      choice,
      launches: mine.length,
      skipped: off ? gated.length : 0,
      running: running.filter((r) => r.agent === "fsloop-critic" && lensKeyOf({ agent: r.agent, description: r.description, sections: {}, stage: stageNow }) === key).map((r) => ({ name: r.name, startedAt: r.startedAt })),
      applied,
      missed: wrong ? { ...named(wrong), stage: wrong.stage } : null,
    };
  });

  const craft = keyed.filter((x) => x.key !== null && AB_LENSES.includes(x.key)).map((x) => x.l);
  const assessments = ASSESSMENTS.map(({ key }): AssessmentRow => {
    const choice = choices.assessments[key] ?? null;
    const since = (choice ? craft.filter((l) => after(l, choice.at)) : []).map((l) => ({ l, reason: abMiss(key, l, choices.assessments, abDefault) }));
    // the models' rule (verdict cand-1): a mismatch while the latest launch whose sub-agents are known goes against the
    // choice; applied from the first launch since the choice that went as chosen, never one that contradicts it
    const last = since.filter((x) => x.l.children).at(-1);
    const wrong = last?.reason ? last : undefined;
    const first = since.find((x) => !x.reason)?.l;
    return {
      key,
      choice,
      applied: first ? named(first) : null,
      missed: wrong ? { ...named(wrong.l), reason: wrong.reason as "mode" | "model", children: wrong.l.children?.launches ?? 0, models: wrong.l.children?.models ?? [] } : null,
    };
  });

  const tokens: Spend = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
  let count = 0;
  for (const l of craft) {
    if (!l.children) continue;
    count += l.children.launches;
    for (const k of Object.keys(tokens) as (keyof Spend)[]) tokens[k] += l.children[k];
  }
  return { lenses, assessments, abDefault, spend: { assessments: count, tokens }, error };
}

/** Whether an assessment's choice differs from its default. */
export const abChanged = (c: AssessmentChoice | null): boolean => Boolean(c && (c.mode !== null || c.model !== null));

/** The lenses the run can still launch — the rows «Критики прогона» opens with (improve-5, improve-6): one that never
 * runs here has no control and no effect. */
export const launchedLenses = <R extends Pick<LensRow, "never">>(lenses: readonly R[]): R[] => lenses.filter((r) => !r.never);

/** What «Вернуть все по умолчанию» changes (improve-15): a lens turned off that the operator may still turn on — never
 * a locked one's stale «off», nor one that never runs —, and an assessment off its default. */
export function resetKeys(lenses: readonly Pick<LensRow, "key" | "locked" | "never" | "choice">[], assessments: readonly Pick<AssessmentRow, "key" | "choice">[]): (LensKey | AssessmentKey)[] {
  return [...lenses.filter((r) => r.choice?.run === false && !r.locked && !r.never).map((r) => r.key), ...assessments.filter((a) => abChanged(a.choice)).map((a) => a.key)];
}

/** What the run page's «Критики» row says (surfaces/critics.md → LEADS): the settings off their default, those a
 * launch contradicted, the read failure. Carried by the run's card, so the row stands before the run is read. */
export interface CriticsFact {
  changed: number;
  missed: number;
  error: string | null;
}

export const criticsFact = (c: RunCritics): CriticsFact => ({
  changed: c.lenses.filter((r) => r.choice?.run === false).length + c.assessments.filter((a) => abChanged(a.choice)).length,
  missed: c.lenses.filter((r) => r.missed).length + c.assessments.filter((a) => a.missed).length,
  error: c.error,
});

/** The locks as the rows carry them, for the write's refusals (server/record.ts → `parseCriticLocks` reads them from
 * run.json). */
export const locksOf = (c: RunCritics): CriticLocks => ({
  locked: Object.fromEntries(c.lenses.flatMap((r) => (r.locked ? [[r.key, r.locked]] : []))),
  never: Object.fromEntries(c.lenses.flatMap((r) => (r.never ? [[r.key, r.never]] : []))),
});
