// Every string the shell builds from a run's facts (rules/ui → Copy 3–4): the sidebar's rows, groups and band, the run
// page's lead and facts, the frame's messages, the tab title. State words and their tones come from the shared maps;
// numbers, times and spans from shared/text.ts. Each function is tested against a literal.
import { LIVENESS, livenessOf, type LivenessValue } from "../../shared/liveness.ts";
import type { Outcome, Pass, RunCard, RunSpend } from "../../shared/model.ts";
import type { AssessmentKey, CriticsFact, LensKey, Mode } from "../../shared/critics.ts";
import { familyOf, MODEL_WORDS, type ModelsFact, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { LAUNCH_STATE, NOT_RECORDED, PASS_OUTCOME, stageOf, UNIT_STATE, type PassOutcome, type Tone } from "../../shared/states.ts";
import { addSpend, ago, count, genitive, mskDateTime, mskTime, NOUNS, num, plural, tokens, type Forms, type Spend } from "../../shared/text.ts";
import { glossaryFrom, type GlossaryEntry } from "../ui/tooltip.tsx";
import { waits, type Group } from "./held.ts";

export const PRODUCT = "fsloopUI";

/** Why a folder without run.json shows no state (rules/ui → Conventions 4). */
export const NO_RECORD = "в папке нет run.json";
export const NO_RECORD_TEXT = `${NOT_RECORDED}: ${NO_RECORD}`;
/** A run whose folder is gone, held in its place until the strip is clicked. */
export const VANISHED = "папки больше нет";
/** A run that changed since the operator last opened it (rules/ui → Conventions 9): the edge mark, and its name. */
export const NEW_MARK = "новое";
export const NEW_MARK_TITLE = "прогон изменился с тех пор, как вы его открывали";

const iso = (ms: number) => new Date(ms).toISOString();

/** «до 3 проходов», «до 1 юнита». */
export const upTo = (n: number, forms: Forms): string => `до ${num(n)} ${genitive(n, forms)}`;

/** The sidebar's groups, in their order (held.ts → GROUPS). */
export const GROUP_LABEL: Record<Group, string> = {
  waiting: "Ждут вас",
  open: "Открытые",
  closed: "Закрытые",
  unrecorded: "Без записи прогона",
};

/** «ждёт вас», «ждут вас»: the verb after a count of runs that wait on the operator. */
export const waitingVerb = (n: number): string => plural(n, ["ждёт вас", "ждут вас", "ждут вас"]);

/** The runs as a whole: the sidebar's landmark and list, the band's popover, and the band's button before the list is
 * read. */
export const RUNS = "Прогоны";
/** The run list as a part that failed to load: «Список прогонов не прочитан: …». */
export const RUN_LIST = "Список прогонов";
/** The run page's names for a reader: its fact list, its tab strip, the region of the chosen view. */
export const RUN_FACTS = "Прогон";
export const RUN_VIEWS = "Разделы прогона";
export const RUN_VIEW = "Раздел прогона";

/** The band's button below 980 px: what waits on the operator, else how many runs the list holds; `RUNS` alone before
 * the list is read. */
export const bandLabel = (total: number, waiting: number): string => `${RUNS} · ${bandCount(total, waiting)}`;
/** The band button's count after «Прогоны · »: «2 ждут вас» (after its amber dot), else «70». */
export const bandCount = (total: number, waiting: number): string => (waiting ? `${num(waiting)} ${waitingVerb(waiting)}` : num(total));

export interface SettingsPart {
  text: string;
  /** An identifier as fsloop wrote it: set in mono (rules/ui → Copy 1). */
  mono: boolean;
}

type SettingsFacts = Pick<RunCard, "mode" | "N" | "K" | "models" | "mirror">;

/** The run's settings, each a part: mode · до N проходов · до K юнитов сразу · models · зеркало .spike. */
export function settingsParts(card: SettingsFacts): SettingsPart[] {
  const parts: SettingsPart[] = [];
  if (card.mode) parts.push({ text: card.mode, mono: true });
  if (card.N) parts.push({ text: upTo(card.N, NOUNS.pass), mono: false });
  if (card.K) parts.push({ text: `${upTo(card.K, NOUNS.unit)} сразу`, mono: false });
  for (const m of card.models) parts.push({ text: m, mono: true });
  if (card.mirror) parts.push({ text: "зеркало .spike", mono: false });
  return parts;
}

/** The settings whole, for a row's title: «worktree · до 4 проходов · до 3 юнитов сразу · зеркало .spike · агенты на
 * claude-opus-5-5, claude-sonnet-5-5» — the models last, named as what the run's agents went on (shell craft-1). */
export function settingsLine(card: SettingsFacts): string {
  const own = settingsParts({ ...card, models: [] }).map((p) => p.text);
  return joined(...own, card.models.length ? `агенты прогона на ${card.models.join(", ")}` : "");
}

/** The settings on a sidebar row: «worktree · до 6 юнитов сразу · .spike» — K keeps its meaning, a cap of units at
 * once (craft-verdict-1, craft-5). The pass cap is line 2's «проход 2 из 4» and the title's, and so are the models —
 * the same on nearly every run (`settingsLine`); so the line fits the 20 rem sidebar whole at the widest real settings. */
export function settingsCompact(card: SettingsFacts): string {
  return joined(card.mode ?? "", card.K ? `${upTo(card.K, NOUNS.unit)} сразу` : "", card.mirror ? ".spike" : "");
}

type StageFacts = Pick<RunCard, "recorded" | "closed" | "stage" | "stageLabel" | "N" | "step" | "since">;

function stageHead(card: Pick<RunCard, "stage" | "N">): string[] {
  const s = stageOf(card.stage);
  const parts = [s.compact];
  if (s.pass !== null) parts.push(card.N ? `проход ${num(s.pass)} из ${num(card.N)}` : `проход ${num(s.pass)}`);
  return parts;
}

/** «приёмка · проход 2 из 3 · с 15.11 21:41 МСК · <step>» — the step last, so a cut takes only it; a closed run's
 * «прогон закрыт». */
export function stageLine(card: StageFacts, now: number): string {
  if (!card.recorded) return NO_RECORD_TEXT;
  if (card.closed) return card.stageLabel;
  const parts = stageHead(card);
  if (card.since) parts.push(`с ${mskTime(card.since, now)}`);
  if (card.step) parts.push(card.step);
  return parts.join(" · ");
}

/** The stage's word alone, for the tab title. */
export function stageWord(card: Pick<RunCard, "recorded" | "closed" | "stage" | "stageLabel">): string {
  if (!card.recorded) return NOT_RECORDED;
  if (card.closed) return card.stageLabel;
  return stageOf(card.stage).compact;
}

const IN_WORK = ["implement", "verify", "debug", "land"] as const;

/** «2 из 20 юнитов закоммичено · 3 в работе»; «юнитов ещё нет». */
export function unitsLine(units: RunCard["units"], total: number): string {
  if (!total) return "юнитов ещё нет";
  const done = units.committed ?? 0;
  const busy = IN_WORK.reduce((n, s) => n + (units[s] ?? 0), 0);
  const verb = done % 10 === 1 && done % 100 !== 11 ? "закоммичен" : "закоммичено";
  const head = `${num(done)} из ${num(total)} ${genitive(total, NOUNS.unit)} ${verb}`;
  return busy ? `${head} · ${num(busy)} в работе` : head;
}

/** An open row's state when nothing waits: «ревью · проход 1 из 3 · 12/25 юнитов» — committed of all. */
function stageUnits(card: Pick<RunCard, "stage" | "N" | "units" | "unitsTotal">): string {
  const parts = stageHead(card);
  if (card.unitsTotal) parts.push(`${num(card.units.committed ?? 0)}/${num(card.unitsTotal)} ${genitive(card.unitsTotal, NOUNS.unit)}`);
  return parts.join(" · ");
}

/** Why «Коммиты» reads «не записано» while units are committed: fsloopUI reads the run's record, never git (j40). */
export const NO_COMMITS = "в записи прогона нет коммитов";

/** The run's commits for «Подробнее»: «31 коммит», «31 коммит · отправлены» once a closed run pushed them — the lead
 * names only commits not pushed (shell craft-1, craft-2); a record without them while units are committed reads «не
 * записано» with its cause — never «0 коммитов» beside committed units (improve-11 (1), design-7); no list at all,
 * «не записано». `recorded` false draws the not-recorded dot. */
export function commitsLine(card: Pick<RunCard, "commits" | "units" | "outcome">): { recorded: boolean; text: string } {
  if ((card.units.committed ?? 0) > 0 && !card.commits) return { recorded: false, text: `${NOT_RECORDED}: ${NO_COMMITS}` };
  if (card.commits === null) return { recorded: false, text: NOT_RECORDED };
  return { recorded: true, text: joined(count(card.commits, NOUNS.commit), card.outcome?.pushed ? "отправлены" : "") };
}

/** «98 запусков агента · 1 работает»: every launch, then the running ones. */
export function launchesLine(total: number, running: number): string {
  const head = count(total, NOUNS.launch);
  if (!running) return head;
  return `${head} · ${num(running)} ${plural(running, [LAUNCH_STATE.running.compact, "работают", "работают"])}`;
}

/** What a failed stage check is called on every face — row, lead, glossary (craft-3: fsloop's own word stays out). */
export const STAGE_CHECK_FAILED = "проверка этапа не пройдена";

const blockedUnit = (id: string) => `юнит ${id} ${UNIT_STATE.blocked.compact}`;
const blockedCount = (n: number) => `${count(n, NOUNS.unit)} ${plural(n, [UNIT_STATE.blocked.compact, "заблокированы", "заблокированы"])}`;

/** What waits on the operator, each in a few words: «проверка этапа не пройдена», «юнит u7 заблокирован». */
function waitParts(card: Pick<RunCard, "redGate" | "blocked">): string[] {
  const parts: string[] = [];
  if (card.redGate) parts.push(STAGE_CHECK_FAILED);
  if (card.blocked.length === 1) parts.push(blockedUnit(card.blocked[0].id));
  else if (card.blocked.length > 1) parts.push(blockedCount(card.blocked.length));
  return parts;
}

/** What waits on the operator in a few words: «проверка этапа не пройдена · юнит u7 заблокирован»; null when nothing
 * waits. */
export function waitsShort(card: Pick<RunCard, "redGate" | "blocked">): string | null {
  return waits(card) ? waitParts(card).join(" · ") : null;
}

/** What waits on a sidebar row, whole on its 20 rem line (craft-2): the failed check, then the blocked unit by its id —
 * «проверка этапа не пройдена · и юнит u23» — or how many, «… · и 2 юнита»; a wait alone reads as `waitsShort`, whose
 * whole is the line's title. */
export function waitsCompact(card: Pick<RunCard, "redGate" | "blocked">): string | null {
  if (!card.redGate || !card.blocked.length) return waitsShort(card);
  const units = card.blocked.length === 1 ? `юнит ${card.blocked[0].id}` : count(card.blocked.length, NOUNS.unit);
  return `${STAGE_CHECK_FAILED} · и ${units}`;
}

/** One cause of «Ждёт вас», one to a row: each problem of the failed stage check as fsloop wrote it, each blocked
 * unit with why, then each setting of the operator's that a launch contradicted. */
export interface WaitCause {
  kind: "gate" | "blocked" | "setting";
  text: string;
}

/** The operator's settings a launch contradicted, on an open run, each named by the control that opens its dialog at
 * the tab strip's end (craft-3): «Модели агентов: 1 роль не на выбранной модели», «Критики прогона: 1 настройка не
 * сработала» (craft-5). An unread file is its dialog's own failure, and a closed run asks nothing. */
function settingAlerts(card: Pick<RunCard, "closed" | "agentModels" | "critics">): string[] {
  if (card.closed) return [];
  const alerts: string[] = [];
  if (card.agentModels.missed && !card.agentModels.error) alerts.push(`${MODELS_LABEL}: ${modelsRow(card.agentModels).text}`);
  if (card.critics.missed && !card.critics.error) alerts.push(`${CRITICS_TITLE}: ${criticsRow(card.critics).text}`);
  return alerts;
}

/** The same alerts folded into one compact fact for «Этап»'s second line (verdict craft-2): «2 настройки не сработали»
 * — a role's model is one setting — whose dialogs name them; null when none. */
function settingAlert(card: Pick<RunCard, "closed" | "agentModels" | "critics">): string | null {
  if (card.closed) return null;
  const n = (card.agentModels.error ? 0 : card.agentModels.missed) + (card.critics.error ? 0 : card.critics.missed);
  return n ? `${count(n, SETTING_FORMS)} ${plural(n, ["не сработала", "не сработали", "не сработали"])}` : null;
}

export function waitCauses(card: Pick<RunCard, "redGate" | "blocked">): WaitCause[] {
  const causes: WaitCause[] = [];
  if (card.redGate) {
    if (card.redGate.problems.length) for (const p of card.redGate.problems) causes.push({ kind: "gate", text: p });
    else causes.push({ kind: "gate", text: STAGE_CHECK_FAILED });
  }
  for (const b of card.blocked) causes.push({ kind: "blocked", text: b.why ? `${blockedUnit(b.id)}: ${b.why}` : blockedUnit(b.id) });
  return causes;
}

/** The glossary on «Ждут вас» (ui → Glossary: what the value is). */
export const WAITS_GLOSSARY: readonly GlossaryEntry[] = [
  { value: STAGE_CHECK_FAILED, meaning: "следующий этап не начнётся без вашего решения" },
  { value: UNIT_STATE.blocked.compact, meaning: UNIT_STATE.blocked.meaning },
];

/** The liveness words a reader may not know, in the map's order (ui → Glossary). */
export const LIVENESS_TERMS = ["working", "quiet", "silent"] as const;

/** The liveness words in the liveness map's own meanings: the glossary on «Активность». */
export const LIVENESS_GLOSSARY: readonly GlossaryEntry[] = glossaryFrom(LIVENESS, LIVENESS_TERMS);

/** What a settings row's words mean, for the words a new reader cannot read alone (cand-8; ui → Glossary). */
const MODE_MEANING: Record<string, string> = {
  init: "прогон, который настраивает fsloop в проекте",
  inline: "прогон работает прямо в рабочей копии проекта, без копий для юнитов",
  worktree: "прогон работает в своей копии репозитория, каждый юнит — в своей",
};
const PASS_MEANING = "один круг этапов прогона: работа, ревью, исправление, приёмка";
const MIRROR_MEANING = "общая папка исследований проекта видна в копии каждого юнита";

/** The glossary on «Открытые», in the row's order: the liveness words an open row shows, the edge mark a changed row
 * wears (code-8), then the words of its settings line — the modes and the mirror (craft-5). */
export const OPEN_GLOSSARY: readonly GlossaryEntry[] = [
  ...LIVENESS_GLOSSARY,
  { value: "серая полоса слева", meaning: NEW_MARK_TITLE },
  ...Object.entries(MODE_MEANING).map(([value, meaning]) => ({ value, meaning })),
  { value: ".spike", meaning: MIRROR_MEANING },
];

/** A run's liveness while the connection is lost: nothing is known past the data's time. */
export const LOST_LIVENESS = "нет связи";

/** A run's liveness as the shell shows it, at the shell's «now» — the data's time while the connection is lost, so
 * nothing ages — and, while lost, neutral and «нет связи» instead of a state the stream cannot confirm (rules/ui →
 * Conventions 4, Live data 4–5). */
export function livenessShown(card: Pick<RunCard, "lastWriteAt" | "closed">, now: number, lost: boolean): LivenessValue & { lost: boolean } {
  const live = livenessOf(card.lastWriteAt, now, { closed: card.closed === true });
  if (!lost || live.state === "closed") return { ...live, lost: false };
  return { ...live, tone: "neutral", label: LOST_LIVENESS, lost: true };
}

/** «данные от 19:41 МСК»: the time the shown data was read. */
export const dataFromText = (at: number, now: number): string => `данные от ${mskTime(iso(at), now)}`;

/** A closed run's verdict: «цель достигнута · коммиты отправлены», green only for a met goal. */
export function outcomeLine(outcome: Outcome | null): { tone: Tone; text: string } {
  if (!outcome) return { tone: "neutral", text: NOT_RECORDED };
  const parts: string[] = [];
  if (outcome.goalMet !== null) parts.push(outcome.goalMet ? "цель достигнута" : "цель не достигнута");
  parts.push(outcome.pushed ? "коммиты отправлены" : "коммиты не отправлены");
  return { tone: outcome.goalMet ? "success" : "neutral", text: parts.join(" · ") };
}

/** The run page's lead fact (surfaces/shell.md → LEADS; ux 9): «Ждёт вас» while something waits — its value the
 * first wait in plain words, its second line what is asked of the operator and where, after its first cause
 * (craft-verdict-1); else «Итог» for a closed run, its second line the fixed facts first — what is left, the push only
 * when it was not made, how long ago it closed, the МСК moment in the title — and why a goal was not met last, so a
 * cut takes only the why (craft-4, shell craft-2, craft-verdict-2, craft-verdict-3); else «Этап», its second line since
 * when, the settings that did not take as one amber fact, the step. */
export const WAITS_LABEL = "Ждёт вас";
/** Where the operator acts on what a run asks: one phrase, from this one constant (p3 design check — «What the operator
 * must do is never what gets cut»; PRODUCT.md → Glossary «сессия прогона»). */
export const IN_RUN_SESSION = "в сессии прогона";
/** What «Ждёт вас» asks and where: fsloopUI writes no answer, the run takes it in its own session (shell craft-2). */
export const WAITS_ASK = `решите ${IN_RUN_SESSION}`;
/** The push not made, compact on a line it shares — the lead's, a closed row's — and whole in its title. */
const NOT_PUSHED = { text: "не отправлены", title: "коммиты не отправлены" } as const;

/** A part of the lead's second line: a toned part wears its dot; `left` is the count of what was left, a link to it. */
export interface LeadPart {
  text: string;
  tone?: Tone;
  title?: string;
  left?: true;
}

export interface RunLead {
  label: string;
  value: string;
  tone: Tone | null;
  /** The second line, part by part; empty when it has nothing to say. */
  line: LeadPart[];
  causes: WaitCause[] | null;
}

/** The lead's second line whole, for its title. */
export const leadText = (lead: Pick<RunLead, "line">): string => lead.line.map((p) => p.text).join(" · ");

/** «осталось 14 находок major+»: what a closed run left standing, in the word of the units' «major+» column — critical
 * and major, as the findings view filters them; so the closed lead's fixed facts stand whole in the 28 rem facts column
 * (craft-verdict-3). */
export const leftText = (n: number): string => `осталось ${count(n, NOUNS.finding)} major+`;

/** Why a closed run's goal was not met, from its record: the run's own words (run.json → outcome.goal.line), else the
 * last pass's outcome (its why, as fsloop wrote it, in the title); null when the record says neither — the line then
 * ends on when the run closed (improve-8). */
function whyNotMet(card: Pick<RunCard, "passes" | "goalWhy">): LeadPart | null {
  const last = card.passes.at(-1);
  if (card.goalWhy) return { text: card.goalWhy, title: card.goalWhy };
  if (last) return { text: passWord(last.outcome), title: `Проход ${num(last.pass)} — ${passWord(last.outcome)}${last.why ? `. ${last.why}` : ""}` };
  return null;
}

export function runLead(card: RunCard, now: number, { left = null }: { left?: number | null } = {}): RunLead {
  if (!card.recorded) return { label: "Этап", value: NOT_RECORDED, tone: "neutral", line: [{ text: NO_RECORD }], causes: null };
  if (card.closed) {
    const o = card.outcome;
    const at = card.updatedAt ?? card.lastWriteAt;
    const value = !o ? NOT_RECORDED : o.goalMet === null ? outcomeLine(o).text : o.goalMet ? "цель достигнута" : "цель не достигнута";
    const unmet = o?.goalMet === false;
    const why = unmet ? whyNotMet(card) : null;
    // craft-verdict-2/3 · the moment shares the line: its age, «закрыт 8 д назад», the МСК moment in its title
    const line: LeadPart[] = [
      ...(unmet && left ? [{ text: leftText(left), title: `осталось ${count(left, NOUNS.finding)} major и выше`, left: true as const }] : []),
      ...(o && o.goalMet !== null && !o.pushed ? [{ ...NOT_PUSHED }] : []),
      ...(at ? [{ text: `закрыт ${ago(at, now)}`, title: `закрыт ${mskDateTime(at)}` }] : []),
      ...(why ? [why] : []),
    ];
    return { label: "Итог", value, tone: outcomeLine(o).tone, line, causes: null };
  }
  if (waits(card)) {
    const causes = [...waitCauses(card), ...settingAlerts(card).map((text): WaitCause => ({ kind: "setting", text }))];
    return { label: WAITS_LABEL, value: waitParts(card)[0], tone: "warning", line: [{ text: WAITS_ASK }], causes };
  }
  const alert = settingAlert(card);
  const line: LeadPart[] = [...(card.since ? [{ text: `с ${mskTime(card.since, now)}` }] : []), ...(alert ? [{ text: alert, tone: "warning" as const }] : []), ...(card.step ? [{ text: card.step }] : [])];
  return { label: "Этап", value: stageHead(card).join(" · "), tone: null, line, causes: null };
}

/** A line of a row: what it shows, and its whole for the title. */
export interface RowText {
  text: string;
  title: string;
}

/** A run's row in the sidebar (surfaces/shell.md → BLOCKS): the margin dot's tone; the fact at L1's right — the
 * liveness, or a closed run's age since close with its МСК moment for the title; L2, loud (ink-1) when it is what
 * waits; L3, the settings, only in the open groups' 60 px rows. The lines come from the row's group, never from a live
 * change of the run, so a held row keeps its height (rules/ui → Strict 1). `label` names the link. */
export interface RowFace {
  tone: Tone;
  fact: string | null;
  factTitle: string | null;
  second: RowText;
  loud: boolean;
  third: RowText | null;
  label: string;
}

const joined = (...parts: string[]) => parts.filter(Boolean).join(" · ");

/** A closed run's verdict on its row: the goal, then «не отправлены» only when the commits were not — pushed is what
 * nearly every run is —, so the goal's start after it stays on the 20 rem line; the whole verdict, «коммиты не
 * отправлены», is the row's title and name. */
function verdictShort(outcome: Outcome | null): string {
  if (!outcome || outcome.goalMet === null) return outcomeLine(outcome).text;
  return joined(outcome.goalMet ? "цель достигнута" : "цель не достигнута", outcome.pushed ? "" : NOT_PUSHED.text);
}

export function runRow(card: RunCard, group: Group, now: number, { lost = false, gone = false } = {}): RowFace {
  const tall = group === "waiting" || group === "open";
  const settings = { text: settingsCompact(card), title: settingsLine(card) };
  const name = `${card.project} · ${card.id}`;
  // craft-4 · a closed run's 44 px row tells which run it is: its verdict, then the start of its goal, cut at the line's
  // end; the mode, the same down the list, and the rest of its settings are the title's. craft-7 · the name a screen
  // reader hears in place of the lines carries the settings and the goal too.
  const goal = tall ? "" : (card.goal ?? "");
  const face = (tone: Tone, fact: string | null, factTitle: string | null, state: string, loud: boolean, named = state, whole = state): RowFace => ({
    tone: gone ? "neutral" : tone,
    fact: gone ? VANISHED : fact,
    factTitle: gone ? null : factTitle,
    second: tall ? { text: state, title: whole } : { text: joined(state, goal), title: [joined(whole, settings.title), goal].filter(Boolean).join("\n") },
    loud: tall && loud,
    third: tall ? settings : null,
    label: joined(name, gone ? VANISHED : (factTitle ?? fact ?? ""), named, settings.title, goal),
  });
  if (!card.recorded) return face("neutral", null, null, NO_RECORD, false, NO_RECORD_TEXT);
  if (card.closed) {
    const verdict = outcomeLine(card.outcome);
    const at = card.updatedAt ?? card.lastWriteAt;
    return face(verdict.tone, at ? ago(at, now) : null, at ? `закрыт ${mskTime(at, now)}` : null, verdictShort(card.outcome), false, verdict.text, verdict.text);
  }
  const live = livenessShown(card, now, lost);
  const wait = waitsShort(card);
  // «12/25 юнитов» on the row, «12 из 25 юнитов закоммичено · 1 в работе» in its title
  const stage = stageUnits(card);
  const whole = card.unitsTotal ? joined(stageHead(card).join(" · "), unitsLine(card.units, card.unitsTotal)) : stage;
  return face(wait ? "warning" : live.tone, live.label, null, waitsCompact(card) ?? stage, wait !== null, wait ?? stage, wait ?? whole);
}

/** The sidebar's search: the fields it looks in, named in its placeholder (table #12). */
export const SEARCH_PLACEHOLDER = "Проект, id, цель";

/** Whether a run answers the sidebar's search: every word of it in the project, the id or the goal, case aside. */
export function runMatches(card: Pick<RunCard, "project" | "id" | "goal">, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [card.project, card.id, card.goal ?? ""].join("\n").toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** The glossary on the run page's «Зеркало .spike» row, the one place that page names the mirror. */
export const MIRROR_GLOSSARY: readonly GlossaryEntry[] = [{ value: "зеркало .spike", meaning: MIRROR_MEANING }];

/** The glossary on «Настройки»: the mode, «проход» and the mirror — only what the row shows, in its order. */
export function settingsGlossary(card: SettingsFacts): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  if (card.mode && MODE_MEANING[card.mode]) entries.push({ value: card.mode, meaning: MODE_MEANING[card.mode] });
  if (card.N) entries.push({ value: NOUNS.pass[0], meaning: PASS_MEANING });
  if (card.mirror) entries.push({ value: "зеркало .spike", meaning: MIRROR_MEANING });
  return entries;
}

/** The run's tokens for «Подробнее»: its agent launches and its own sessions (the orchestrator) in one compact total,
 * the split in the title, in the words of the facts beside it (p1-decompose-u3-shape cand-2); null when the record
 * holds none. */
export function spendLine(spend: RunSpend | null): { text: string; title: string } | null {
  if (!spend) return null;
  const total = spend.orchestrator ? addSpend(spend.launches, spend.orchestrator) : spend.launches;
  const all = tokens(total);
  const own = spend.orchestrator ? `сессии прогона ${tokens(spend.orchestrator).compact}` : "сессии прогона не записаны";
  return { text: all.compact, title: `запуски агентов ${tokens(spend.launches).compact} · ${own}\n${all.title}` };
}

/** The outcome words of a pass, explained on «Проходы» (ui → Glossary). */
export const PASSES_GLOSSARY: readonly GlossaryEntry[] = (["next", "converged", "cap", "stalled"] as const).map((k) => ({ value: PASS_OUTCOME[k].compact, meaning: PASS_OUTCOME[k].meaning }));

const passWord = (outcome: string): string => (outcome in PASS_OUTCOME ? PASS_OUTCOME[outcome as PassOutcome].compact : outcome);

const NO_PASS = "ни один проход ещё не закончен";

/** The finished passes in one line — «проход 1 — следующий проход · проход 2 — нечего исправлять» — and in the title
 * each with the findings it took into the next and why (p1-decompose-design-check cand-1). An outcome the map lacks
 * reads as written. */
export function passesLine(passes: readonly Pass[]): { text: string; title: string } {
  if (!passes.length) return { text: NO_PASS, title: NO_PASS };
  return {
    text: passes.map((p) => `${NOUNS.pass[0]} ${num(p.pass)} — ${passWord(p.outcome)}`).join(" · "),
    title: passes.map((p) => `Проход ${num(p.pass)} — ${passWord(p.outcome)}${p.taken ? `: ${count(p.taken, NOUNS.finding)} в исправление` : ""}${p.why ? `. ${p.why}` : ""}`).join("\n"),
  };
}

/** What a click on «Ждёт вас»'s line does: it shows every cause whole. */
export const SHOW = "показать";

/** «ещё 2 · показать»: the causes past «Ждёт вас»'s first line, and what a click does (craft-9). */
export const waitsMoreText = (n: number): string => `ещё ${num(n)} · ${SHOW}`;

/** The goal as its own lines, each trimmed, blank ones dropped: a clamp shows its first lines, never its numbered
 * points run together. */
export const goalLines = (goal: string): string =>
  goal
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

/** The browser tab: «fsloopUI · admin · a5b5ec85 · приёмка», «● » first when the hidden tab missed a change. */
export const tabTitle = ({ project, id, stage }: { project: string; id: string; stage: string }, changed: boolean): string =>
  `${changed ? "● " : ""}${PRODUCT} · ${project} · ${id} · ${stage}`;

const rootsText = (roots: readonly string[]) => (roots.length ? roots.join(", ") : "корне проектов");

/** The open run's folder is gone (rules/ui → Conventions 13): the page-level message's title, then why and what is
 * left to do. */
export const runNotFound = (id: string, roots: readonly string[]): { title: string; text: string } => ({
  title: `Прогон ${id} не найден`,
  text: `Его папки больше нет в ${rootsText(roots)}. Откройте другой прогон из списка прогонов.`,
});

/** No runs under the root (rules/ui → Conventions 15). */
export const emptyRootText = (roots: readonly string[]): string => `В ${rootsText(roots)} нет прогонов fsloop. Новый появится здесь сам, когда fsloop создаст его папку.`;

/** The lost connection (rules/ui → Live data 5); compact — «Нет связи» alone — for the sidebar head's slot, where the
 * whole is its title and name (craft-6). */
export function lostText(at: number | null, now: number, { compact = false } = {}): string {
  if (compact) return "Нет связи";
  const head = `Нет связи с сервером ${PRODUCT}`;
  return at === null ? head : `${head} · ${dataFromText(at, now)}`;
}

/** The run as a part that failed to read: «Прогон 077e72d5 не прочитан: …». */
export const runPart = (id: string): string => `Прогон ${id}`;
/** What the run page's clamp holds, for its controls' names: «Развернуть цель прогона». */
export const GOAL_WHAT = "цель прогона";

/** The status bar's data age: «обновлено 5 мин назад». */
export const dataAgeText = (at: number, now: number): string => `обновлено ${ago(iso(at), now)}`;

/** The sidebar's list when the root holds no run: the page says which root and what comes next. */
export const NO_RUNS = "Прогонов пока нет";

// ── the agents' models (surfaces/models.md) ─────────────────────────────────────────────────────

export const MODELS_LABEL = "Модели агентов";
/** A setting at its default — a role's model, a lens, an assessment's mode or model. */
export const BY_DEFAULT = "по умолчанию";

const ROLE_FORMS: Forms = ["роль", "роли", "ролей"];
const RUN_FORMS: Forms = ["запуск", "запуска", "запусков"];

/** The header row's value (surfaces/models.md → LEADS): «все по умолчанию», «2 роли не по умолчанию», or — amber —
 * «1 роль не на выбранной модели»; its title names each choice: «fsloop-implement — sonnet; fsloop-debug — haiku». */
export function modelsRow(fact: ModelsFact): { text: string; tone: Tone | null; title: string } {
  const title = fact.chosen.length ? fact.chosen.map((c) => `${c.role} — ${c.model}`).join("; ") : "все роли — по умолчанию";
  return { ...settingsSummary(fact.chosen.length, fact.missed, ROLE_FORMS, ["не на выбранной модели", "не на выбранной модели", "не на выбранной модели"]), title };
}

/** A settings dialog's fact row (agent-settings.tsx → SettingsFact): «все по умолчанию», «2 роли не по умолчанию», or —
 * amber — what a launch contradicted, «1 настройка не сработала». */
export function settingsSummary(changed: number, missed: number, noun: Forms, missedWords: Forms): { text: string; tone: Tone | null } {
  if (missed) return { text: `${count(missed, noun)} ${plural(missed, missedWords)}`, tone: "warning" };
  if (changed) return { text: `${count(changed, noun)} не по умолчанию`, tone: null };
  return { text: "все по умолчанию", tone: null };
}

/** What the pencil square says in both dialogs' descriptions, after the square itself: line 2 at rest says what a
 * setting does, so the default is told once here, not on every row (critics craft-2). */
export const OWN_LEGEND = "— ваш выбор, без него — по умолчанию.";
/** The square's name to a screen reader, before the legend. */
export const OWN_MARK = "квадрат";

/** The dialog's description after the legend: when a choice acts and that a running launch keeps its model; why
 * nothing changes on a closed run. */
export const MODELS_DESCRIPTION = "Выбор сохраняется сразу и действует со следующего запуска роли; уже идущий запуск закончит на прежней модели";
export const MODELS_CLOSED = "Прогон закрыт — модели больше не меняются";

/** A settings file that cannot be read (models craft-3; p3 design check — the fix is never what gets cut): what failed
 * on line 1; the cause on line 2, giving way to the fix, which keeps its width. */
export interface Unread {
  lead: string;
  cause: string;
  ask: string;
}
const unread = (file: string, what: string, cause: string): Unread => ({ lead: `${file} в папке прогона не прочитан — ${what} не меняются`, cause, ask: "исправьте или удалите файл" });
export const modelsUnread = (cause: string): Unread => unread("models.json", "модели", cause);
/** The reset's reason while the file cannot be read (models craft-4: a reason per cause). */
const unreadReset = (file: string): string => `${file} не прочитан — исправьте или удалите его: без файла всё по умолчанию`;
export const MODELS_UNREAD_RESET = unreadReset("models.json");

/** What each role does, its row's line 2 at rest (critics craft-2: one form at rest across the family). */
export const ROLE_DOES: Record<RoleKey, string> = {
  "fsloop-implement": "пишет код юнитов по брифам",
  "fsloop-critic": "проверяет брифы, юниты и проходы",
  "fsloop-debug": "чинит красные тесты и проверки",
  Explore: "обходит код проекта до плана",
  "spike-researcher": "изучает внешний сервис до работы",
  "cold-read": "читает новые тексты глазами новичка",
  "prod-check": "проверяет продакшен после отправки",
  "fsloop-shots": "находит, как снимать кадры страниц",
  "shots-proof": "проверяет, те ли страницы на кадрах",
};

/** A role's launches on another model than the one its row shows — the run chose another for them: «1 запуск на opus»,
 * «4 запуска: 3 на sonnet, 1 на haiku»; null when every launch went on it (the open list counts them, ux 2). */
export function otherLaunches(r: Pick<RoleModels, "launches" | "byModel">, shown: string | null): string | null {
  const by = MODEL_WORDS.filter((w) => w !== shown && r.byModel[w]).map((w) => [w, r.byModel[w] as number] as const);
  const unknown = r.launches - MODEL_WORDS.reduce((sum, w) => sum + (r.byModel[w] ?? 0), 0);
  const parts = [...by.map(([w, n]) => [n, `на ${w}`] as const), ...(unknown ? [[unknown, "на другой модели"] as const] : [])];
  if (!parts.length) return null;
  const total = parts.reduce((sum, [n]) => sum + n, 0);
  return parts.length === 1 ? `${count(total, RUN_FORMS)} ${parts[0][1]}` : `${count(total, RUN_FORMS)}: ${parts.map(([n, on]) => `${num(n)} ${on}`).join(", ")}`;
}

/** The default option's second part: the model the role's agent names, or — none named — the run's own choice. */
export const defaultDetail = (model: string | null): string => model ?? "как выберет прогон";

/** A choice no launch of the role has started on yet. */
export const PENDING = "со следующего запуска";

/** The pencil square's meaning, as its title and to a screen reader (craft-1). */
export const OWN_CHOICE = "ваш выбор";

/** «по умолчанию» before what follows on a row at its default: «по умолчанию · 1 запуск на opus», «по умолчанию со
 * следующего запуска». */
export const atDefault = (rest: string | null, sep = " · "): string => (rest ? `${BY_DEFAULT}${sep}${rest}` : BY_DEFAULT);

/** A launch's name in its role's own row: the role word goes, the row says it — «u4 · исполнитель» → «u4»; a name
 * that is the word alone («карта») stays. */
export function inRoleRow(name: string, word: string): string {
  const parts = name.split(" · ").filter((part) => part !== word);
  return parts.length ? parts.join(" · ") : name;
}

/** The role's launches running now: «запуск u4 работает», «запуск u4 и ещё 2 работают»; already running when the
 * choice was made — the description says they keep their model —, «… уже работает». */
export const runningOn = (names: readonly string[], { already = true } = {}): string => {
  const verb = `${already ? "уже " : ""}${names.length === 1 ? "работает" : "работают"}`;
  return names.length === 1 ? `запуск ${names[0]} ${verb}` : `запуск ${names[0]} и ещё ${num(names.length - 1)} ${verb}`;
};

/** The words around a launch's name in a line, the name being the link to its report. */
export interface AroundLaunch {
  before: string;
  after: string;
}

/** What the operator does about a launch that went against a choice: the run reads its settings before each launch,
 * so that launch is the run's to answer for, told in its session (craft-7). It follows the line as fixed words that
 * keep their width (`AskAfter`, improve-14). */
export const TELL_THE_RUN = `сообщите ${IN_RUN_SESSION}`;

/** The mismatch, the chosen model being the trigger's: «запуск «» + «u14» + «» ушёл на opus», then `TELL_THE_RUN` —
 * the name in quotes, so its own « · » never reads as the line's. */
export const missedLaunch = (family: string): AroundLaunch => ({ before: "запуск «", after: `» ушёл на ${family}` });

export const RESET_ALL = "Вернуть все по умолчанию";
/** The reset armed in place, by what a dialog counts: «Вернуть 1 роль по умолчанию?». */
const resetAsk = (n: number, noun: Forms): string => `Вернуть ${count(n, noun)} ${BY_DEFAULT}?`;
export const modelsResetAsk = (n: number): string => resetAsk(n, ROLE_FORMS);
/** The reset's reason while it cannot run (ui → Blocked action). */
export const RESET_ALL_BLOCKED = "Все роли уже по умолчанию — менять нечего";

/** The failed save's toast title, naming what did not save (models craft-2; ≤ 60 characters): «Модель не сохранилась:
 * исполнитель», the reset's «Модели не сохранились: 3 роли»; its cause without the server's own repeat of it. */
export const modelSaveFailed = (words: readonly string[]): string => (words.length === 1 ? `Модель не сохранилась: ${words[0]}` : `Модели не сохранились: ${count(words.length, ROLE_FORMS)}`);
export const modelFailedCause = (cause: string): string => cause.replace(/^Модель не сохранилась:\s*/, "") || "сервер не ответил";

// ── the run's critics (surfaces/critics.md) ─────────────────────────────────────────────────────

export const CRITICS_TITLE = "Критики прогона";

const SETTING_FORMS: Forms = ["настройка", "настройки", "настроек"];

/** The fact row's value: «все по умолчанию», «2 настройки не по умолчанию», or — amber — «1 настройка не сработала»;
 * its title names what differs. */
export function criticsRow(fact: CriticsFact): { text: string; tone: Tone | null; title: string } {
  const title = fact.changed ? `не по умолчанию: ${count(fact.changed, SETTING_FORMS)}${fact.missed ? `; не сработали: ${num(fact.missed)}` : ""}` : "все критики — по умолчанию";
  return { ...settingsSummary(fact.changed, fact.missed, SETTING_FORMS, ["не сработала", "не сработали", "не сработали"]), title };
}

/** The dialog's description after the legend (craft-3): when a choice acts and that a running critic keeps its setup —
 * the headings already say the stages and A/B; why nothing changes on a closed run. */
export const CRITICS_DESCRIPTION = "Выбор сохраняется сразу и действует со следующего запуска критика; критик, который уже работает, закончит по прежней настройке";
export const CRITICS_CLOSED = "Прогон закрыт — критики больше не меняются";
export const criticsUnread = (cause: string): Unread => unread("critics.json", "критики", cause);
export const CRITICS_UNREAD_RESET = unreadReset("critics.json");

/** A lens's two values: the skill's own condition — «запускать» — and off; a lens a gate needs shows «обязателен» as
 * text in their place, its reason on line 2 (craft-1). A lens that never runs here has no row (improve-5). */
export const LENS_RUN = "запускать";
export const LENS_OFF = "не запускать";
export const LENS_LOCKED = "обязателен";

/** A lens's launches in the run, after what it does: «2 запуска»; none — nothing (improve-4). */
export const lensLaunches = (n: number): string | null => (n ? count(n, RUN_FORMS) : null);

/** The reset armed in place (ui → Destructive action, inside a modal): what it discards, «Вернуть 2 настройки по
 * умолчанию?» (craft-10). */
export const criticsResetAsk = (n: number): string => resetAsk(n, SETTING_FORMS);

/** Each lens, in one place (craft-1): what it does — its row's line 2 at rest, «проверяет серверную часть юнитов» —
 * and what turning it off leaves undone, after «со следующего ревью — » (ux 1: what changes). */
export const LENS_DOES: Record<LensKey, { does: string; lost: string }> = {
  "map.craft-assess": { does: "снимает и оценивает поверхности до правок", lost: "у поверхностей не будет базовых находок" },
  "decompose.shape": { does: "предлагает структуру новой поверхности для брифа", lost: "новая поверхность пойдёт в бриф без формы" },
  "decompose.design": { does: "сверяет между собой брифы с интерфейсом", lost: "брифы с интерфейсом не сверят между собой" },
  "review.code": { does: "проверяет код юнитов", lost: "код юнитов никто не проверит" },
  "review.runtime": { does: "проверяет серверную часть юнитов", lost: "серверную часть юнитов никто не проверит" },
  "review.craft": { does: "проверяет дизайн юнитов по кадрам", lost: "дизайн юнитов никто не проверит" },
  "review.parity": { does: "сверяет юниты со старой системой", lost: "перенос из старой системы никто не сверит" },
  "verdict.craft-verdict": { does: "проверяет, что правка дизайна закрыла находку", lost: "исправления дизайна никто не проверит" },
  "verdict.code-verdict": { does: "проверяет, что правка кода закрыла находку", lost: "исправления кода никто не проверит" },
  "assess.craft-assess": { does: "ставит дизайну прохода баллы, не зная брифов", lost: "итог прохода останется без баллов дизайна" },
  "assess.parity-assess": { does: "сверяет перенос, не зная брифов", lost: "перенос никто не сверит вслепую" },
  "assess.improve": { does: "ищет улучшения для следующего прохода", lost: "следующий проход не получит улучшений" },
  "integrate.craft-verdict": { does: "проверяет дизайн после слияния юнитов", lost: "изменения слияния никто не проверит" },
};

/** Applied, the stage being the heading the row stands under and «выключен» its trigger (craft-2): «с прохода 2 · 10:42
 * МСК»; Integrate has no pass — «с 10:42 МСК». */
export const offSince = (pass: number | null, at: string, now: number): string => (pass === null ? `с ${mskTime(at, now)}` : `с прохода ${num(pass)} · ${mskTime(at, now)}`);

/** The mismatch of a lens turned off, in the models' one frame (`missedLaunch`, verdict craft-5): «запуск «» + the
 * launch + «» всё равно прошёл», then `TELL_THE_RUN`. */
export const lensMissed: AroundLaunch = { before: "запуск «", after: "» всё равно прошёл" };

/** Applied: «с запуска » + the launch + « · 10:42 МСК» — the choice itself is the trigger's beside it (ux 2). */
export const sinceLaunch = (startedAt: string | null, now: number): AroundLaunch => ({
  before: "с запуска ",
  after: startedAt ? ` · ${mskTime(startedAt, now)}` : "",
});

// The craft critic's Assessments A and B — «разборы», never «оценки», the operator's verdict (craft-5).

export const AB_GROUP = "Разборы A и B критика дизайна";
const ASSESSMENT_FORMS: Forms = ["разбор", "разбора", "разборов"];
/** The group's spend fact: «в этом прогоне 15 разборов · 4,2 млн токенов». */
export const abSpend = (n: number, spend: Spend): string => (n ? `в этом прогоне ${count(n, ASSESSMENT_FORMS)} · ${tokens(spend).compact}` : "в этом прогоне разборов не было");

/** The two selects' fields, in their names only: the triggers show the values alone (craft-7). */
export const MODE_LABEL = "Запуск";
export const MODEL_LABEL = "Модель";
export const MODE_WORD: Record<Mode, string> = { isolated: "отдельным агентом", inline: "в контексте критика", off: LENS_OFF };
/** In context, the assessment runs on the critic's own model: its value, as text, in the model's box. */
export const inlineModel = (model: string | null): string => `как у критика · ${model ?? BY_DEFAULT}`;
/** In context: what the report says of it — DEGRADED with its meaning (cand-3) — and where the model is changed. */
export const INLINE_LINE = "отчёт помечается DEGRADED — разбор без независимого взгляда; модель — в «Модели агентов»";
export const AB_PENDING = "со следующего запуска критика дизайна";

/** What each of the design critic's reviews does, its row's line 2 at rest (craft-1), in the lenses' plain words. */
export const AB_DOES: Record<AssessmentKey, string> = {
  A: "ставит интерфейсу баллы по правилам дизайна",
  B: "ищет дефекты автопроверкой и по кадрам страниц",
};

const WITH_AGENTS: Forms = ["отдельным агентом", "отдельными агентами", "отдельными агентами"];
/** The A/B mismatch in the models' one frame (`missedLaunch`, verdict craft-5), around the launch whose recorded
 * sub-agents contradict the mode or the model chosen — the choice itself is the triggers' beside it (ux 2) —, then
 * `TELL_THE_RUN`. */
export function abMissed(m: { reason: "mode" | "model"; children: number; models: string[] }): AroundLaunch {
  if (m.reason === "model") return { before: "запуск «", after: `» вёл разбор на ${[...new Set(m.models.map((id) => familyOf(id) ?? id))].join(", ")}` };
  return { before: "запуск «", after: `» ушёл ${m.children ? `с ${count(m.children, WITH_AGENTS)}` : "без отдельных агентов"}` };
}

export const RESET_ALL_CRITICS_BLOCKED = "Всё уже по умолчанию — менять нечего";

/** The failed save's toast title, naming what did not save (≤ 60 characters): «Настройка не сохранилась: Дизайн
 * вслепую», the reset's «Критики не сохранились: 3 настройки»; its cause without the server's own repeat of it. */
export const criticsSaveFailed = (words: readonly string[]): string => (words.length === 1 ? `Настройка не сохранилась: ${words[0]}` : `Критики не сохранились: ${count(words.length, SETTING_FORMS)}`);
export const criticsFailedCause = (cause: string): string => cause.replace(/^Критики не сохранились:\s*/, "") || "сервер не ответил";
