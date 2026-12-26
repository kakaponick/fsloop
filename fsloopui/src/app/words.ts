// Every string the shell builds from a run's facts (rules/ui → Copy 3–4): the sidebar's rows, groups and band, the run
// page's lead and facts, the frame's messages, the tab title. State words and their tones come from the shared maps;
// numbers, times and spans from shared/text.ts. Each function is tested against a literal.
import { LIVENESS, livenessOf, type LivenessValue } from "../../shared/liveness.ts";
import type { Outcome, Pass, RunCard, RunSpend } from "../../shared/model.ts";
import { LAUNCH_STATE, NOT_RECORDED, PASS_OUTCOME, stageOf, UNIT_STATE, type PassOutcome, type Tone } from "../../shared/states.ts";
import { addSpend, ago, count, genitive, mskDateTime, mskTime, NOUNS, num, plural, tokens, type Forms } from "../../shared/text.ts";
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
/** The views the tab strip has no room for: their menu, and the noun of its button, «Ещё 2 раздела прогона» (craft-10). */
export const OTHER_VIEWS = "Другие разделы прогона";
export const RUN_VIEW_FORMS: Forms = ["раздел прогона", "раздела прогона", "разделов прогона"];

/** The band button's count after «Прогоны · », below 980 px: «2 ждут вас» (after its amber dot), else «70» — how
 * many runs the list holds; `RUNS` alone before the list is read. */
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

/** An open row's state when nothing waits: «ревью · проход 1 из 3 · 12/25 юнитов» — committed of all —, and the stage's
 * word alone, which gives way on the 20 rem line so the pass and the count stand whole (p3-assess craft-1). */
function stageUnits(card: Pick<RunCard, "stage" | "N" | "units" | "unitsTotal">): { text: string; word: string } {
  const parts = stageHead(card);
  if (card.unitsTotal) parts.push(`${num(card.units.committed ?? 0)}/${num(card.unitsTotal)} ${genitive(card.unitsTotal, NOUNS.unit)}`);
  return { text: parts.join(" · "), word: parts[0] };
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
  /** The cause whole, as the opened list and the title say it. */
  text: string;
  /** What the closed line says in its place: a finding's id cut to its end, so what failed stands on the line
   * (p3-assess craft-3); or the why alone, where the lead above already names what it stopped (`ux 2`). */
  line?: string;
  /** The line cuts an id: «показать» opens the whole. */
  opens?: true;
}

/** Why something ended or stopped, when the record holds no cause: the one phrase, last on its line (p4 design check —
 * a cause that is not on record; rules/ui → Conventions 4). */
export const NO_REASON = "причина не записана";

/** A problem that opens on a finding's id: the launch gives way, the finding's own part stays — «…#code-2 has no
 * decision row». */
const LEADING_ID = /^[^\s#]+(?=#\S)/;

/** The operator's settings a launch contradicted, on an open run, each named by the control that opens its dialog at
 * the tab strip's end (craft-3): «Модели агентов: 1 роль не на выбранной модели», «Критики прогона: 1 настройка не
 * сработала» (craft-5). An unread file is its dialog's own failure, and a closed run asks nothing. */
function settingAlerts(card: Pick<RunCard, "closed" | "agentModels" | "critics">): string[] {
  if (card.closed) return [];
  const alerts: string[] = [];
  if (card.agentModels.missed && !card.agentModels.error) alerts.push(`${MODELS_LABEL}: ${missedText(card.agentModels.missed, ROLE_FORMS, NOT_ON_CHOSEN)}`);
  if (card.critics.missed && !card.critics.error) alerts.push(`${CRITICS_TITLE}: ${missedText(card.critics.missed, SETTING_FORMS, DID_NOT_WORK)}`);
  return alerts;
}

/** The run's settings dialogs. */
export type SettingsKind = "models" | "critics";

/** The same alerts folded into one compact fact for «Этап»'s second line (verdict craft-2): «2 настройки не сработали»
 * — a role's model is one setting. It opens the dialog that holds them, the first where both do, and its title says how
 * many each holds (craft-21); null when none. */
function settingAlert(card: Pick<RunCard, "closed" | "agentModels" | "critics">): LeadPart | null {
  if (card.closed) return null;
  const models = card.agentModels.error ? 0 : card.agentModels.missed;
  const n = models + (card.critics.error ? 0 : card.critics.missed);
  return n ? { text: missedText(n, SETTING_FORMS, DID_NOT_WORK), tone: "warning", title: settingAlerts(card).join(" · "), opens: models ? "models" : "critics" } : null;
}

export function waitCauses(card: Pick<RunCard, "redGate" | "blocked">): WaitCause[] {
  const causes: WaitCause[] = [];
  if (card.redGate) {
    for (const p of card.redGate.problems) causes.push({ kind: "gate", text: p, ...(LEADING_ID.test(p) ? { line: p.replace(LEADING_ID, "…"), opens: true as const } : {}) });
    if (!causes.length) causes.push({ kind: "gate", text: `${STAGE_CHECK_FAILED}: ${NO_REASON}`, line: NO_REASON });
  }
  // a lone blocked unit is the lead's own value: its line is the why
  const named = !card.redGate && card.blocked.length === 1;
  for (const b of card.blocked) causes.push({ kind: "blocked", text: b.why ? `${blockedUnit(b.id)}: ${b.why}` : blockedUnit(b.id), ...(named ? { line: b.why ?? NO_REASON } : {}) });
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

/** Whether the goal was met, in words; a record that does not say so says that — the push never stands in for it
 * (craft-15; rules/ui → Conventions 4). */
const goalWord = ({ goalMet }: Outcome): string => (goalMet === null ? "итог не записан" : goalMet ? "цель достигнута" : "цель не достигнута");
/** The push. Not made, it is said whole in the lead, where «осталось 3 находки major+» stands before it and a bare «не
 * отправлены» would read as the findings' (craft-7), and short on a closed row, whose title and name say it whole. */
const pushWord = ({ pushed }: Outcome): string => (pushed ? "коммиты отправлены" : "коммиты не отправлены");
const NOT_PUSHED_ROW = "не отправлены";

/** A closed run's verdict: «цель достигнута · коммиты отправлены», green only for a met goal. */
export function outcomeLine(outcome: Outcome | null): { tone: Tone; text: string } {
  if (!outcome) return { tone: "neutral", text: NOT_RECORDED };
  return { tone: outcome.goalMet ? "success" : "neutral", text: `${goalWord(outcome)} · ${pushWord(outcome)}` };
}

/** The run page's lead fact (surfaces/shell.md → LEADS; ux 9): «Ждёт вас» while something waits — its value the
 * first wait in plain words, its second line what is asked of the operator and where, after its first cause
 * (craft-verdict-1); else «Итог» for a closed run, its second line the fixed facts first — what is left, the push only
 * when it was not made, a production check that is not ok, how long ago it closed, the МСК moment in the title — and
 * any other why a goal was not met last, so a cut takes the why or the age, never a fact (craft-4, shell craft-2,
 * craft-verdict-2, craft-verdict-3, craft-1); else «Этап», its second line since
 * when, the settings that did not take as one amber fact, the step. */
export const WAITS_LABEL = "Ждёт вас";
/** Where the operator acts on what a run asks: one phrase, from this one constant (p3 design check — «What the operator
 * must do is never what gets cut»; PRODUCT.md → Glossary «сессия прогона»). */
export const IN_RUN_SESSION = "в сессии прогона";
/** An ask whole, for the titles that hold a line's full text: «решите в сессии прогона». On the line the phrase is a
 * part of its own after the verb (run-session.tsx). */
export const inRunSession = (ask: string): string => `${ask} ${IN_RUN_SESSION}`;
/** What a click on the phrase copies, in its title and its toast; and the phrase's name as a control (improve-6). */
export const SESSION_ID = "id сессии прогона";
export const COPY_SESSION = `${IN_RUN_SESSION}: скопировать её id`;
/** What «Ждёт вас» asks, `IN_RUN_SESSION` after it: fsloopUI writes no answer, the run takes it in its own session
 * (shell craft-2). */
export const WAITS_ASK = "решите";

/** A part of the lead's second line: a toned part wears its dot; `left` is the count of what was left, a link to it. */
export interface LeadPart {
  text: string;
  tone?: Tone;
  title?: string;
  left?: true;
  /** The settings dialog the part opens. */
  opens?: SettingsKind;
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

/** The production check after the push, when it is not «ok» (design-15): the words speak of the check — a check nobody
 * could make fails too —, its line as written in the title. */
const DEPLOY_CHECK: Record<string, string> = { failed: "проверка выкладки не пройдена", degraded: "выкладка проверена не вся" };

const heldText = (n: number): string => `отправку коммитов ${plural(n, ["остановила", "остановили", "остановили"])} ${count(n, NOUNS.finding)}`;

/** What only the run once read tells the lead: how many critical and major findings it left standing, and which of the
 * findings that held its push are not among them. Absent before it is read. */
export interface LeadRead {
  left?: number | null;
  heldApart?: readonly string[] | null;
}

/** Why a closed run's goal was not met, from its record (improve-1), the first that stands: the run's own words
 * (run.json → outcome.goal.line); the findings that held the push — those among what is left are the reason the line
 * already counts, so only the others are named (design-4); a production check that is not ok; the last pass's outcome,
 * its why in the title. No cause on record reads «причина не записана» (craft-4), unless the line counts what is left —
 * or the run is not read yet, when that is not known. */
function whyNotMet(card: Pick<RunCard, "passes" | "goalWhy" | "outcome">, { left = null, heldApart = null }: LeadRead): LeadPart | null {
  if (card.goalWhy) return { text: card.goalWhy, title: card.goalWhy };
  if (card.outcome?.held.length) {
    if (!heldApart?.length) return null;
    const text = heldText(heldApart.length);
    return { text, title: `${text}: ${heldApart.join(", ")}` };
  }
  const deploy = card.outcome?.deploy;
  const check = deploy && DEPLOY_CHECK[deploy.verdict];
  if (check) return { text: check, tone: "warning", title: deploy.line ? `${check}: ${deploy.line}` : check };
  const last = card.passes.at(-1);
  if (last) return { text: passWord(last.outcome), title: `Проход ${num(last.pass)} — ${passWord(last.outcome)}${last.why ? `. ${last.why}` : ""}` };
  return left === 0 ? { text: NO_REASON } : null;
}

export function runLead(card: RunCard, now: number, read: LeadRead = {}): RunLead {
  const left = read.left ?? null;
  if (!card.recorded) return { label: "Этап", value: NOT_RECORDED, tone: "neutral", line: [{ text: NO_RECORD }], causes: null };
  if (card.closed) {
    const o = card.outcome;
    const at = card.updatedAt ?? card.lastWriteAt;
    const value = !o || o.goalMet === null ? NOT_RECORDED : goalWord(o);
    const unmet = o?.goalMet === false;
    const why = unmet ? whyNotMet(card, read) : null;
    // craft-1 · the production check, the one why with a tone, is a few fixed words and asks for a look: it stands before
    // the age, so a cut takes the age, which the title and the sidebar's row say too; every other why comes last
    const check = why?.tone ? why : null;
    // craft-verdict-2/3 · the moment shares the line: its age, «закрыт 8 д назад», the МСК moment in its title
    const line: LeadPart[] = [
      ...(unmet && left ? [{ text: leftText(left), title: `осталось ${count(left, NOUNS.finding)} major и выше`, left: true as const }] : []),
      ...(o && (o.goalMet === null || !o.pushed) ? [{ text: pushWord(o) }] : []),
      ...(check ? [check] : []),
      ...(at ? [{ text: `закрыт ${ago(at, now)}`, title: `закрыт ${mskDateTime(at)}` }] : []),
      ...(why && !check ? [why] : []),
    ];
    return { label: "Итог", value, tone: outcomeLine(o).tone, line, causes: null };
  }
  if (waits(card)) {
    const causes = [...waitCauses(card), ...settingAlerts(card).map((text): WaitCause => ({ kind: "setting", text }))];
    return { label: WAITS_LABEL, value: waitParts(card)[0], tone: "warning", line: [{ text: inRunSession(WAITS_ASK) }], causes };
  }
  const alert = settingAlert(card);
  const line: LeadPart[] = [...(card.since ? [{ text: `с ${mskTime(card.since, now)}` }] : []), ...(alert ? [alert] : []), ...(card.step ? [{ text: card.step }] : [])];
  return { label: "Этап", value: stageHead(card).join(" · "), tone: null, line, causes: null };
}

/** A line of a row: what it shows, and its whole for the title. `word` — the start of `text` that gives way when the
 * line is short, what follows it keeping its width. */
export interface RowText {
  text: string;
  title: string;
  word?: string;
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

/** A closed run's verdict on its row: only what sets it apart, so the 20 rem line is the goal's. A goal met and pushed is
 * what nearly every run is, and its green dot says it (craft-13); any other verdict stands, «не отправлены» after the
 * goal's word; `alone`, with no goal after it, every one does. The whole verdict is the row's title and name. */
function verdictShort(outcome: Outcome | null, alone: boolean): string {
  if (!outcome) return outcomeLine(outcome).text;
  if (outcome.pushed) return outcome.goalMet && !alone ? "" : goalWord(outcome);
  return joined(goalWord(outcome), NOT_PUSHED_ROW);
}

/** What stands before a goal's first word: a list number, a markdown mark. A bare number counts as one only before a
 * capitalised word, «2 Этап 3 плана» — else it is a quantity of the goal's own, «3 бага», «2 PR». */
const LIST_MARK = /^(?:(?:#{1,6}|>|[-*+]|\d{1,2}[.)])\s+|\d{1,2}\s+(?=\p{Lu}\p{Ll}))/u;
/** Marks round its first words, **bold** or `code`: the words stay. */
const ROUND_MARK = /^(\*\*|__|`+|\*|_)(.+?)\1/;

/** The goal from its first word, for a line that has room for its start alone (craft-13); every other word as written. */
function goalStart(goal: string): string {
  const next = goal.trim().replace(LIST_MARK, "").replace(ROUND_MARK, "$2");
  return next === goal ? goal : goalStart(next);
}

export function runRow(card: RunCard, group: Group, now: number, { lost = false, gone = false } = {}): RowFace {
  const tall = group === "waiting" || group === "open";
  const settings = { text: settingsCompact(card), title: settingsLine(card) };
  const name = `${card.project} · ${card.id}`;
  // craft-4 · a closed run's 44 px row tells which run it is: its verdict, then the start of its goal, cut at the line's
  // end; the mode, the same down the list, and the rest of its settings are the title's. craft-7 · the name a screen
  // reader hears in place of the lines carries the settings and the goal too. craft-11 · a taller row says its goal in
  // the same two places, its lines as they are: the search matches it, and two runs of one project differ by it.
  const goal = card.goal ?? "";
  const face = (tone: Tone, fact: string | null, factTitle: string | null, state: string, loud: boolean, named = state, whole = state): RowFace => ({
    tone: gone ? "neutral" : tone,
    fact: gone ? VANISHED : fact,
    factTitle: gone ? null : factTitle,
    second: { text: tall ? state : joined(state, goalStart(goal)), title: [tall ? whole : joined(whole, settings.title), goal].filter(Boolean).join("\n") },
    loud: tall && loud,
    third: tall ? settings : null,
    label: joined(name, gone ? VANISHED : (factTitle ?? fact ?? ""), named, settings.title, goal),
  });
  if (!card.recorded) return face("neutral", null, null, NO_RECORD, false, NO_RECORD_TEXT);
  if (card.closed) {
    const verdict = outcomeLine(card.outcome);
    const at = card.updatedAt ?? card.lastWriteAt;
    return face(verdict.tone, at ? ago(at, now) : null, at ? `закрыт ${mskDateTime(at)}` : null, verdictShort(card.outcome, tall || !goal), false, verdict.text, verdict.text);
  }
  const live = livenessShown(card, now, lost);
  const wait = waitsShort(card);
  // «12/25 юнитов» on the row, «12 из 25 юнитов закоммичено · 1 в работе» in its title
  const stage = stageUnits(card);
  const whole = card.unitsTotal ? joined(stageHead(card).join(" · "), unitsLine(card.units, card.unitsTotal)) : stage.text;
  const row = face(wait ? "warning" : live.tone, live.label, null, waitsCompact(card) ?? stage.text, wait !== null, wait ?? stage.text, wait ?? whole);
  return tall && !wait ? { ...row, second: { ...row.second, word: stage.word } } : row;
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

// ── the settings dialogs, as the lead and the tab strip name them (their own words: settings-words.ts) ─────────────

export const MODELS_LABEL = "Модели агентов";
export const CRITICS_TITLE = "Критики прогона";

export const ROLE_FORMS: Forms = ["роль", "роли", "ролей"];
export const SETTING_FORMS: Forms = ["настройка", "настройки", "настроек"];

/** What a launch contradicted, in a «Ждёт вас» cause (code-11: its one reader): «1 роль не на выбранной модели»,
 * «2 настройки не сработали». */
const missedText = (missed: number, noun: Forms, words: Forms): string => `${count(missed, noun)} ${plural(missed, words)}`;
const NOT_ON_CHOSEN: Forms = ["не на выбранной модели", "не на выбранной модели", "не на выбранной модели"];
const DID_NOT_WORK: Forms = ["не сработала", "не сработали", "не сработали"];
