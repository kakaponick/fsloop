// Every string of the run's two settings dialogs, «Модели агентов» and «Критики прогона» (rules/ui → Copy 3–4). What
// the shell says of them too — their titles, the nouns it counts them by — is in words.ts. Each function is tested
// against a literal.
import type { AssessmentKey, LensKey, Mode } from "../../shared/critics.ts";
import { familyOf, MODEL_WORDS, type RoleKey, type RoleModels } from "../../shared/models.ts";
import { count, mskTime, num, tokens, type Forms, type Spend } from "../../shared/text.ts";
import { ROLE_FORMS, SETTING_FORMS } from "./words.ts";

// ── the agents' models (surfaces/models.md) ─────────────────────────────────────────────────────

/** A setting at its default — a role's model, a lens, an assessment's mode or model. */
export const BY_DEFAULT = "по умолчанию";

const RUN_FORMS: Forms = ["запуск", "запуска", "запусков"];

/** What the pencil square says on line 2 of both dialogs' descriptions, after the square itself: a row's line 2 at rest
 * says what the setting does, so the default is told once here, not on every row (critics craft-2). */
export const OWN_LEGEND = "— ваш выбор, без него — по умолчанию";
/** The square's name to a screen reader, before the legend. */
export const OWN_MARK = "квадрат";

/** The description's line 1, over the legend (craft-15): that a choice needs no saving and when it acts — a launch
 * already running is named on its own row (ux 2); why nothing changes on a closed run. */
export const MODELS_DESCRIPTION = "Выбор сохраняется сразу и действует со следующего запуска роли";
export const MODELS_CLOSED = "Прогон закрыт — модели больше не меняются";

/** A settings file that cannot be read (models craft-3; p3 design check — the fix is never what gets cut): what failed
 * and what the run does meanwhile on line 1; the cause on line 2, giving way to the fix, which keeps its width. On a
 * closed run nothing goes on: the rows show the defaults, so line 1 says the choice is unknown, and only a mended file
 * would show it (craft-29). */
export interface Unread {
  lead: string;
  cause: string;
  ask: string;
}
const unread = (file: string, meanwhile: string, cause: string, closed: boolean): Unread => ({
  lead: `${file} в папке прогона не прочитан — ${closed ? "ваш выбор неизвестен" : meanwhile}`,
  cause,
  ask: closed ? "исправьте файл" : "исправьте или удалите файл",
});
const modelsUnread: SettingsWords["unread"] = (cause, closed) => unread("models.json", "запуски идут на моделях по умолчанию", cause, closed);
/** The reset's reason while the file cannot be read (models craft-4: a reason per cause). */
const unreadReset = (file: string): string => `${file} не прочитан — исправьте или удалите его: без файла всё по умолчанию`;
export const MODELS_UNREAD_RESET = unreadReset("models.json");

/** A settings dialog's words for what holds its settings, per cause (agent-settings.tsx → `settingsCauses`): its own
 * line, a closed run, a file that cannot be read, and a reset with nothing to change. */
export interface SettingsWords {
  description: string;
  closed: string;
  unread: (cause: string, closed: boolean) => Unread;
  unreadReset: string;
  blocked: string;
}

/** What each role does, its row's line 2 at rest (critics craft-2: one form at rest across the family). */
export const ROLE_DOES: Record<RoleKey, string> = {
  "fsloop-implement": "пишет код юнитов по брифам",
  "fsloop-critic": "проверяет брифы, юниты и проходы",
  "fsloop-debug": "чинит красные тесты и проверки",
  Explore: "обходит код проекта до плана",
  "spike-researcher": "изучает внешний сервис до работы",
  "prod-check": "смотрит выкладку, логи и ошибки после отправки",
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

/** Launches with their noun — an option's second part in the role's list, «opus — 16 запусков» (models craft-4), a
 * lens's after what it does; none — nothing (improve-4). */
export const launchCount = (n: number | undefined): string | undefined => (n ? count(n, RUN_FORMS) : undefined);

const RUN_PICKS = "как выберет прогон";
/** The default option's second part: the role's default model or the one the run picks for a launch (run.md → Models) —
 * what a model chosen here overrides (craft-21); no model named, the run's pick alone. A `fast` run picks none: every
 * launch goes on its family (fast.md → What is off). */
export const defaultDetail = (model: string | null, fast: boolean): string => (model === null ? RUN_PICKS : fast ? model : `${model} или ${RUN_PICKS}`);

/** What a row changed to `chosen` would return to: «по умолчанию opus» (models craft-3); null — the agent names no
 * model, or the choice equals it: «■ opus» beside «по умолчанию opus» reads as a contradiction (craft-18). */
export const defaultModel = (model: string | null, chosen: string | null): string | null => (model && chosen && chosen !== model ? `${BY_DEFAULT} ${model}` : null);

/** A choice no launch of the role has started on yet. */
export const PENDING = "со следующего запуска";
/** The same of a return to the default, the one time a row says the word: the value alone does not tell it from rest. */
export const DEFAULT_PENDING = `${BY_DEFAULT} ${PENDING}`;

/** What became of a choice on a closed run that no launch and no stage followed: the run closed first, as the
 * description says (models craft-1). */
export const NOT_ACTED = "выбор не успел подействовать";
/** On a closed run a launch did follow the choice, but its record holds no model: neither applied nor missed. */
export const MODEL_UNRECORDED = "модель запуска после выбора не записана";

/** A setup role whose stage the run passed while the dialog was open: its row stands till the dialog closes. */
export const SETUP_PASSED = "этап «настройка проекта» пройден — роль больше не запускается";

/** The pencil square's meaning, as its title and to a screen reader (craft-1). */
export const OWN_CHOICE = "ваш выбор";

/** A launch's name in its role's own row: the role word goes, the row says it — «u4 · исполнитель» → «u4»; a name
 * that is the word alone («карта») stays. */
export function inRoleRow(name: string, word: string): string {
  const parts = name.split(" · ").filter((part) => part !== word);
  return parts.length ? parts.join(" · ") : name;
}

/** The role's launches running now: «запуск u4 работает», «запуск u4 и ещё 2 работают»; one that was running when the
 * choice was made, which it does not reach, «… уже работает». */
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
 * so that launch is the run's to answer for, told in its session (craft-7) — «о нём», the launch the line names (p3
 * models craft-5). It follows the line as fixed words that keep their width, the phrase that says where after it
 * (run-session.tsx, improve-14, improve-6). */
export const TELL_THE_RUN = "сообщите о нём";

/** The mismatch, the chosen model being the trigger's: «на opus ушёл запуск «» + «u14» + «»», then `TELL_THE_RUN` —
 * what happened first, so a long launch name takes the cut (craft-17); the name in quotes, so its own « · » never reads
 * as the line's. */
export const missedLaunch = (family: string): AroundLaunch => ({ before: `на ${family} ушёл запуск «`, after: "»" });

export const RESET_ALL = "Вернуть все по умолчанию";
/** The reset armed in place, by what a dialog counts: «Вернуть 1 роль по умолчанию?». */
const resetAsk = (n: number, noun: Forms): string => `Вернуть ${count(n, noun)} ${BY_DEFAULT}?`;
/** The armed question as a screen reader hears it, the button's label having changed in silence (models craft-7). */
export const resetArmed = (ask: string): string => `${ask} Нажмите ещё раз`;
export const modelsResetAsk = (n: number): string => resetAsk(n, ROLE_FORMS);
/** The reset's reason while it changes nothing (ui → Blocked action), in both dialogs. Of what can still change: a choice
 * on a locked lens, or on one that launches no more, may stand on screen beside it. */
export const RESET_ALL_BLOCKED = "Менять нечего — всё, что ещё можно изменить, по умолчанию";
export const MODELS_SETTINGS: SettingsWords = { description: MODELS_DESCRIPTION, closed: MODELS_CLOSED, unread: modelsUnread, unreadReset: MODELS_UNREAD_RESET, blocked: RESET_ALL_BLOCKED };

/** The failed save's toast title, naming what did not save (models craft-2; ≤ 60 characters): «Модель не сохранилась:
 * исполнитель», the reset's «Модели не сохранились: 3 роли»; its cause without the server's own repeat of it. */
export const modelSaveFailed = (words: readonly string[]): string => (words.length === 1 ? `Модель не сохранилась: ${words[0]}` : `Модели не сохранились: ${count(words.length, ROLE_FORMS)}`);
export const modelFailedCause = (cause: string): string => cause.replace(/^Модель не сохранилась:\s*/, "") || "сервер не ответил";

// ── the run's critics (surfaces/critics.md) ─────────────────────────────────────────────────────

/** The description's line 1 (craft-3), as the models': the headings already say the stages and A/B, a critic already
 * running stands on its own row; why nothing changes on a closed run. */
export const CRITICS_DESCRIPTION = "Выбор сохраняется сразу и действует со следующего запуска критика";
export const CRITICS_CLOSED = "Прогон закрыт — критики больше не меняются";
const criticsUnread: SettingsWords["unread"] = (cause, closed) => unread("critics.json", "критики запускаются по умолчанию", cause, closed);
export const CRITICS_UNREAD_RESET = unreadReset("critics.json");

/** A lens's two values: the skill's own condition — «запускать» — and off; a lens a gate needs shows «обязателен» as
 * text in their place, its reason on line 2 (craft-1). A lens that never runs here has no row (improve-5). */
export const LENS_RUN = "запускать";
export const LENS_OFF = "не запускать";
export const LENS_LOCKED = "обязателен";

/** The reset armed in place (ui → Destructive action, inside a modal): what it discards, «Вернуть 2 настройки по
 * умолчанию?» (craft-10). */
export const criticsResetAsk = (n: number): string => resetAsk(n, SETTING_FORMS);

/** Each lens, in one place (craft-1): what it does — its row's line 2 at rest, «проверяет серверную часть юнитов» —
 * and what a run goes without once it is off, after «со следующего ревью — » (ux 1: what changes): «без …», true of a
 * run still going and of a closed one alike (design-5). Impeccable's scores are «баллы» (design-18). */
export const LENS_DOES: Record<LensKey, { does: string; lost: string }> = {
  "map.craft-assess": { does: "ставит дизайну баллы до изменений прогона", lost: "без баллов и находок по исходному дизайну" },
  "decompose.shape": { does: "предлагает структуру новой поверхности для брифа", lost: "без структуры новой поверхности в брифе" },
  "decompose.design": { does: "сверяет между собой брифы с интерфейсом", lost: "без сверки брифов с интерфейсом между собой" },
  "review.code": { does: "проверяет код юнитов", lost: "без проверки кода юнитов" },
  "review.runtime": { does: "проверяет серверную часть юнитов", lost: "без проверки серверной части юнитов" },
  "review.craft": { does: "проверяет дизайн юнитов по кадрам", lost: "без проверки дизайна юнитов" },
  "review.parity": { does: "сверяет юниты со старой системой", lost: "без сверки юнитов со старой системой" },
  "verdict.craft-verdict": { does: "проверяет, что правка дизайна закрыла находку", lost: "без проверки исправлений дизайна" },
  "verdict.code-verdict": { does: "проверяет, что правка кода закрыла находку", lost: "без проверки исправлений кода" },
  "assess.craft-assess": { does: "ставит дизайну прохода баллы, не зная брифов", lost: "без баллов за дизайн прохода" },
  "assess.parity-assess": { does: "сверяет перенос, не зная брифов", lost: "без слепой сверки переноса" },
  "assess.improve": { does: "ищет, что улучшить вокруг цели прогона", lost: "без новых улучшений" },
  "integrate.craft-verdict": { does: "сверяет изменения слияния с кадрами страниц", lost: "без сверки изменений слияния с кадрами" },
};

/** Applied, the stage being the heading the row stands under and «выключен» its trigger (craft-2): «с прохода 2 · 10:42
 * МСК»; Integrate has no pass — «с 10:42 МСК». */
export const offSince = (pass: number | null, at: string, now: number): string => (pass === null ? `с ${mskTime(at, now)}` : `с прохода ${num(pass)} · ${mskTime(at, now)}`);

/** From when a choice acts, then what the run goes without, when anything: the one form of both kinds of setting. */
export const withLost = (from: string, lost: string | null): string => (lost ? `${from} — ${lost}` : from);

/** A lens turned off, pending or applied: from when, then what is lost (p3 craft-2) — last, so a cut takes it first:
 * «со следующего ревью — без проверки кода юнитов», «с прохода 1 · 07:00 МСК — без сверки брифов с интерфейсом между
 * собой». */
export const offLine = (key: LensKey, from: string): string => withLost(from, LENS_DOES[key].lost);

/** The mismatch of a lens turned off, in the models' one frame (`missedLaunch`, verdict craft-5): «всё равно прошёл
 * запуск «» + the launch + «»», then `TELL_THE_RUN`. */
export const lensMissed: AroundLaunch = { before: "всё равно прошёл запуск «", after: "»" };

/** Applied: «с запуска » + the launch + « · 10:42 МСК» — the choice itself is the trigger's beside it (ux 2). */
export const sinceLaunch = (startedAt: string | null, now: number): AroundLaunch => ({
  before: "с запуска ",
  after: startedAt ? ` · ${mskTime(startedAt, now)}` : "",
});

// The craft critic's Assessments A and B — «разборы», never «оценки», the operator's verdict (craft-5).

export const AB_GROUP = "разборы A и B критика дизайна";
const ASSESSMENT_FORMS: Forms = ["разбор", "разбора", "разборов"];
/** The group's fact (critics craft-2): the critics whose launches run A and B, by their rows' words — «у критиков
 * «исходный дизайн», «дизайн» · 15 разборов · 4,2 млн токенов» — or, none left, why the choice below changes nothing:
 * `off` — the operator turned them off —, else their stages have passed; then the reviews' spend in the run. `n` counts
 * the sub-agents on record: at 0 nothing is said of it — a review in the critic's own context starts none (craft-3). */
export function abFact({ on, off, n, spend }: { on: readonly string[]; off: boolean; n: number; spend: Spend }): string {
  const who = `${on.length === 1 ? "у критика" : "у критиков"} ${on.map((word) => `«${word}»`).join(", ")}`;
  const none = `${off ? "критики с разборами выключены" : "этапы с разборами пройдены"} — выбор ничего не меняет`;
  return [on.length ? who : none, ...(n ? [count(n, ASSESSMENT_FORMS), tokens(spend).compact] : [])].join(" · ");
}

/** The two selects' fields, in their names only: the triggers show the values alone (craft-7). */
export const MODE_LABEL = "Запуск";
export const MODEL_LABEL = "Модель";
export const MODE_WORD: Record<Mode, string> = { isolated: "отдельным агентом", inline: "в контексте критика", off: LENS_OFF };
/** In context, the assessment runs on the critic's own model: its value, as text, in the model's box — whose it is
 * alone where no model is on record for the critic (critics craft-4). */
export const inlineModel = (model: string | null): string => (model ? `как у критика · ${model}` : "как у критика");
export const AB_PENDING = "со следующего запуска критика дизайна";
/** What the run goes without in each mode but the default, after from when (`withLost`, craft-26); in context, what the
 * report calls it too (cand-3). */
export const AB_LOST: Record<Mode, string | null> = { isolated: null, inline: "без независимого взгляда, отчёт помечается DEGRADED", off: "без автопроверки и кадров" };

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
  if (m.reason === "model") return { before: `на ${[...new Set(m.models.map((id) => familyOf(id) ?? id))].join(", ")} шёл разбор в запуске «`, after: "»" };
  return { before: `${m.children ? `с ${count(m.children, WITH_AGENTS)}` : "без отдельных агентов"} ушёл запуск «`, after: "»" };
}

export const CRITICS_SETTINGS: SettingsWords = { description: CRITICS_DESCRIPTION, closed: CRITICS_CLOSED, unread: criticsUnread, unreadReset: CRITICS_UNREAD_RESET, blocked: RESET_ALL_BLOCKED };

/** The failed save's toast title, naming what did not save (≤ 60 characters): «Настройка не сохранилась: дизайн
 * вслепую», the reset's «Критики не сохранились: 3 настройки»; its cause without the server's own repeat of it. */
export const criticsSaveFailed = (words: readonly string[]): string => (words.length === 1 ? `Настройка не сохранилась: ${words[0]}` : `Критики не сохранились: ${count(words.length, SETTING_FORMS)}`);
export const criticsFailedCause = (cause: string): string => cause.replace(/^Критики не сохранились:\s*/, "") || "сервер не ответил";
