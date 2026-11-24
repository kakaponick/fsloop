// fsloopUI's third write (surfaces/critics.md → CONTRACT; rules/ui → Scope): the operator's critics for a running run —
// which critic launches the run makes at each stage and how the craft critic runs its Assessments A and B — in the run
// folder's critics.json, which the orchestrator reads before each critic launch (run.md → Critics). Written by the one
// path of a run setting (models.ts): the run still open, the file read whole and never written over when it cannot be
// read, the change checked whole — a lens a gate needs and one that never runs here refused —, then written through a
// temp file and a rename. The HTTP route re-reads the run after it (http.ts).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { abDefaultFrom, isLensKey, isMode, LENSES, lensOf, lockText, neverText, stageOf, type AssessmentChoice, type AssessmentKey, type CriticChoices, type CriticLocks, type LensChoice, type LensKey } from "../shared/critics.ts";
import { isModelWord, MODEL_WORDS, type ModelWord } from "../shared/models.ts";
import { isClosed, readSettings, writeSettings, type Refusal } from "./models.ts";

export const CRITICS_FILE = "critics.json";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const objOf = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

const KEY_LIST = [...LENSES.map((l) => l.key), "A", "B"].join(", ");
const SHAPE = "нужен формат {version: 1, lenses: {…}, assessments: {…}}";
const modesOf = (key: AssessmentKey) => (key === "A" ? ["isolated", "inline"] : ["isolated", "inline", "off"]);
const isAssessment = (v: string): v is AssessmentKey => v === "A" || v === "B";
const validTime = (at: unknown): at is string => typeof at === "string" && !Number.isNaN(Date.parse(at));

/** critics.json checked whole; throws the cause in the operator's words. */
function parseCritics(json: unknown): CriticChoices {
  const doc = objOf(json);
  const lenses = objOf(doc?.lenses);
  const assessments = objOf(doc?.assessments ?? {});
  if (doc?.version !== 1 || !lenses || !assessments) throw new Error(SHAPE);
  const out: CriticChoices = { lenses: {}, assessments: {} };
  for (const [key, entry] of Object.entries(lenses)) {
    if (!isLensKey(key)) throw new Error(`настройка ${key} неизвестна`);
    const e = objOf(entry) ?? {};
    if (e.run !== false && e.run !== null) throw new Error(`у ${key} значение ${String(e.run)} неизвестно`);
    if (!validTime(e.at)) throw new Error(`у ${key} нет времени выбора`);
    out.lenses[key] = { run: e.run, at: e.at };
  }
  for (const [key, entry] of Object.entries(assessments)) {
    if (!isAssessment(key)) throw new Error(`оценка ${key} неизвестна`);
    const e = objOf(entry) ?? {};
    if (e.mode !== null && !(isMode(e.mode) && modesOf(key).includes(e.mode))) throw new Error(`у оценки ${key} режим ${String(e.mode)} невозможен`);
    if (e.model !== null && !isModelWord(e.model)) throw new Error(`у оценки ${key} модель ${String(e.model)} неизвестна`);
    if (!validTime(e.at)) throw new Error(`у оценки ${key} нет времени выбора`);
    out.assessments[key] = { mode: e.mode, model: e.model, at: e.at };
  }
  return out;
}

/** The operator's critics for the run; `error` — critics.json is there and cannot be read: every critic stays on its
 * default until it is fixed. */
export function readCritics(runDir: string): { choices: CriticChoices; error: string | null } {
  const read = readSettings(runDir, CRITICS_FILE, parseCritics);
  return "error" in read ? { choices: { lenses: {}, assessments: {} }, error: read.error } : { choices: read.value ?? { lenses: {}, assessments: {} }, error: null };
}

type Change = { lenses: Partial<Record<LensKey, false | null>>; assessments: Partial<Record<AssessmentKey, { mode?: AssessmentChoice["mode"]; model?: ModelWord | null }>> };

const unknownValue = (v: unknown, key: string, allowed: readonly string[]): Refusal => ({ status: 400, error: `Значение ${String(v)} для ${key} неизвестно: ${[...allowed, "null"].join(", ")}` });

/** The request's change checked whole: every key a setting, every value one it takes; then A off; then the locks. */
function changeOf(body: unknown, locks: CriticLocks): Change | Refusal {
  const b = objOf(body) ?? {};
  const lenses = Object.entries(objOf(b.lenses) ?? {});
  const assessments = Object.entries(objOf(b.assessments) ?? {});
  if (!lenses.length && !assessments.length) return { status: 400, error: "Не выбрано ни одной настройки" };
  const change: Change = { lenses: {}, assessments: {} };
  for (const [key, run] of lenses) {
    if (!isLensKey(key)) return { status: 400, error: `Настройка ${key} неизвестна: ${KEY_LIST}` };
    if (run !== false && run !== null) return unknownValue(run, key, ["false"]);
    change.lenses[key] = run;
  }
  for (const [key, entry] of assessments) {
    if (!isAssessment(key)) return { status: 400, error: `Настройка ${key} неизвестна: ${KEY_LIST}` };
    const e = objOf(entry) ?? {};
    const extra = Object.keys(e).find((k) => k !== "mode" && k !== "model");
    if (extra !== undefined) return { status: 400, error: `Настройка ${key}.${extra} неизвестна: ${key}.mode, ${key}.model` };
    if (key === "A" && e.mode === "off") return { status: 400, error: "Оценку A нельзя выключить: без неё нет баллов critique" };
    if ("mode" in e && e.mode !== null && !(isMode(e.mode) && modesOf(key).includes(e.mode))) return unknownValue(e.mode, `${key}.mode`, modesOf(key));
    if ("model" in e && e.model !== null && !isModelWord(e.model)) return unknownValue(e.model, `${key}.model`, MODEL_WORDS);
    change.assessments[key] = e as Change["assessments"][AssessmentKey];
  }
  for (const [key, run] of Object.entries(change.lenses) as [LensKey, false | null][]) {
    if (run !== false) continue;
    const { word, stage } = lensOf(key);
    const locked = locks.locked[key];
    if (locked) return { status: 409, error: `${word} на этапе «${stageOf(stage).word}» обязателен: ${lockText(locked)}` };
    const never = locks.never[key];
    if (never) return { status: 409, error: `${word} в этом прогоне не запускается: ${neverText(never, stage)}` };
  }
  return change;
}

/** Sets what the request names, `at` the time of each; the rest keeps its choice. Returns the whole file's choices. */
export function writeCritics(runDir: string, body: unknown, at: string, { key, locks }: { key: string; locks: CriticLocks }): { status: 200; critics: CriticChoices; at: string } | Refusal {
  if (isClosed(runDir)) return { status: 409, error: `Прогон ${key} закрыт — критики не меняются` };
  const read = readSettings(runDir, CRITICS_FILE, parseCritics);
  if ("error" in read) return { status: 409, error: `${CRITICS_FILE} не прочитан: ${read.error} — исправьте или удалите файл` };
  const change = changeOf(body, locks);
  if ("error" in change) return change as Refusal;
  const prev = read.value ?? { lenses: {}, assessments: {} };
  const next: CriticChoices = { lenses: { ...prev.lenses }, assessments: { ...prev.assessments } };
  for (const [k, run] of Object.entries(change.lenses) as [LensKey, false | null][]) next.lenses[k] = { run, at } satisfies LensChoice;
  for (const [k, e] of Object.entries(change.assessments) as [AssessmentKey, Change["assessments"][AssessmentKey]][]) {
    const was = prev.assessments[k];
    next.assessments[k] = { mode: e?.mode !== undefined ? e.mode : (was?.mode ?? null), model: e?.model !== undefined ? e.model : (was?.model ?? null), at };
  }
  try {
    writeSettings(runDir, CRITICS_FILE, { version: 1, ...next });
  } catch (e) {
    return { status: 500, error: `Критики не сохранились: ${message(e)}` };
  }
  return { status: 200, critics: next, at };
}

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
let ab: ModelWord | null | undefined;

/** The assessments' default model, read once from this repo's `agents/fsloop-critic.md` (never copied). */
export function abDefault(): ModelWord | null {
  if (ab !== undefined) return ab;
  try {
    ab = abDefaultFrom(readFileSync(join(repo, "agents", "fsloop-critic.md"), "utf8"));
  } catch {
    ab = null;
  }
  return ab;
}
