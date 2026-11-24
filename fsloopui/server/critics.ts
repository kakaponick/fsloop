// fsloopUI's third write (surfaces/critics.md → CONTRACT; rules/ui → Scope): the operator's critics for a running run —
// which critic launches the run makes at each stage and how the craft critic runs its Assessments A and B — in the run
// folder's critics.json, which the orchestrator reads before each critic launch (run.md → Critics). Written by the one
// path of a run setting (run-settings.ts), the change checked whole — a lens a gate needs and one that never runs here
// refused —; read as the orchestrator reads it — a key it does not know is skipped, an entry with no time is the file's.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { abDefaultFrom, isLensKey, isMode, LENSES, lensOf, lockText, neverText, stageOf, type AssessmentChoice, type AssessmentKey, type CriticChoices, type CriticLocks, type LensChoice, type LensKey } from "../shared/critics.ts";
import { isModelWord, MODEL_WORDS, type ModelWord } from "../shared/models.ts";
import { objOf, readRunSetting, timeOf, writeRunSetting, type Refusal, type RunSetting } from "./run-settings.ts";

export const CRITICS_FILE = "critics.json";

const KEY_LIST = [...LENSES.map((l) => l.key), "A", "B"].join(", ");
const SHAPE = "нужен формат {version: 1, lenses: {…}, assessments: {…}}";
const modesOf = (key: AssessmentKey) => (key === "A" ? ["isolated", "inline"] : ["isolated", "inline", "off"]);
const isAssessment = (v: string): v is AssessmentKey => v === "A" || v === "B";

/** critics.json checked whole; throws the cause in the operator's words. */
function parseCritics(json: unknown, mtime: string): CriticChoices {
  const doc = objOf(json);
  const lenses = objOf(doc?.lenses);
  const assessments = objOf(doc?.assessments ?? {});
  if (doc?.version !== 1 || !lenses || !assessments) throw new Error(SHAPE);
  const out: CriticChoices = { lenses: {}, assessments: {} };
  for (const [key, entry] of Object.entries(lenses)) {
    if (!isLensKey(key)) continue;
    const e = objOf(entry) ?? {};
    if (e.run !== false && e.run !== null) throw new Error(`у ${key} значение ${String(e.run)} неизвестно`);
    out.lenses[key] = { run: e.run, at: timeOf(e.at, mtime) };
  }
  for (const [key, entry] of Object.entries(assessments)) {
    if (!isAssessment(key)) continue;
    const e = objOf(entry) ?? {};
    if (e.mode !== null && !(isMode(e.mode) && modesOf(key).includes(e.mode))) throw new Error(`у оценки ${key} режим ${String(e.mode)} невозможен`);
    if (e.model !== null && !isModelWord(e.model)) throw new Error(`у оценки ${key} модель ${String(e.model)} неизвестна`);
    out.assessments[key] = { mode: e.mode, model: e.model, at: timeOf(e.at, mtime) };
  }
  return out;
}

const CRITICS: RunSetting<CriticChoices> = { file: CRITICS_FILE, parse: parseCritics, doc: (critics) => ({ version: 1, ...critics }), closed: "критики не меняются", failed: "Критики не сохранились" };

/** The operator's critics for the run; `error` — critics.json is there and cannot be read: every critic stays on its
 * default until it is fixed. */
export function readCritics(runDir: string): { choices: CriticChoices; error: string | null } {
  const read = readRunSetting(runDir, CRITICS);
  return "error" in read ? { choices: { lenses: {}, assessments: {} }, error: read.error } : { choices: read.value ?? { lenses: {}, assessments: {} }, error: null };
}

type Change = { lenses: Partial<Record<LensKey, false | null>>; assessments: Partial<Record<AssessmentKey, { mode?: AssessmentChoice["mode"]; model?: ModelWord | null }>> };

const shown = (v: unknown) => (Array.isArray(v) ? JSON.stringify(v) : String(v));
const unknownValue = (v: unknown, key: string, allowed: readonly string[]): Refusal => ({ status: 400, error: `Значение ${shown(v)} для ${key} неизвестно: ${[...allowed, "null"].join(", ")}` });
const notObject = (v: unknown, key: string, shape: string): Refusal => ({ status: 400, error: `Значение ${shown(v)} для ${key} неизвестно: нужен объект ${shape}` });

/** The request's change checked whole: every key a setting, every value one it takes; then A off; then the locks. */
function changeOf(body: unknown, locks: CriticLocks): Change | Refusal {
  const b = objOf(body) ?? {};
  for (const member of ["lenses", "assessments"] as const) if (b[member] !== undefined && !objOf(b[member])) return notObject(b[member], member, "{…}");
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
    const e = objOf(entry);
    if (!e) return notObject(entry, key, "{mode, model}");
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

/** Sets what the request names, `at` the time of each; the rest keeps its choice. Answers with the whole file's choices. */
export function writeCritics(runDir: string, body: unknown, at: string, { key, locks }: { key: string; locks: CriticLocks }): { status: 200; answer: { critics: CriticChoices; at: string } } | Refusal {
  const saved = writeRunSetting(runDir, CRITICS, key, (prev) => {
    const change = changeOf(body, locks);
    if ("error" in change) return change as Refusal;
    const was = prev ?? { lenses: {}, assessments: {} };
    const next: CriticChoices = { lenses: { ...was.lenses }, assessments: { ...was.assessments } };
    for (const [k, run] of Object.entries(change.lenses) as [LensKey, false | null][]) next.lenses[k] = { run, at } satisfies LensChoice;
    for (const [k, e] of Object.entries(change.assessments) as [AssessmentKey, Change["assessments"][AssessmentKey]][]) {
      const old = was.assessments[k];
      next.assessments[k] = { mode: e?.mode !== undefined ? e.mode : (old?.mode ?? null), model: e?.model !== undefined ? e.model : (old?.model ?? null), at };
    }
    return { next };
  });
  return "error" in saved ? saved : { status: 200, answer: { critics: saved.value, at } };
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
