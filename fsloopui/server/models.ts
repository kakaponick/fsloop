// fsloopUI's second write (surfaces/models.md → CONTRACT; rules/ui → Scope): the operator's model for each agent role of
// a running run, in the run folder's models.json, which the orchestrator reads before each launch (run.md → Models).
// A run setting is written by one path — the run still open, the file as it stands read whole (one that cannot be read
// is never written over: it may be a hand edit), the change checked whole, then written through a temp file and a
// rename — so a reader never meets half a file. The HTTP route re-reads the run after it (http.ts).
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultsFrom, isModelWord, isRoleKey, MODEL_WORDS, ROLES, type Choice, type Choices, type ModelWord, type RoleKey } from "../shared/models.ts";

export const MODELS_FILE = "models.json";

/** A refused change: the HTTP status and the reason in the operator's words. */
export interface Refusal {
  status: 400 | 409 | 500;
  error: string;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Whether run.json says the run is closed; a run with no readable record is not. */
export function isClosed(runDir: string): boolean {
  try {
    return (JSON.parse(readFileSync(join(runDir, "run.json"), "utf8")) as { closed?: unknown })?.closed === true;
  } catch {
    return false;
  }
}

/** A settings file of the run folder read whole: `null` when there is none, else the value `parse` makes of it; a file
 * that cannot be read or parsed is `{ error }` with the cause. */
export function readSettings<T>(runDir: string, file: string, parse: (json: unknown) => T): { value: T | null } | { error: string } {
  let text: string;
  try {
    text = readFileSync(join(runDir, file), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === "ENOENT") return { value: null };
    return { error: message(e) };
  }
  try {
    return { value: parse(JSON.parse(text)) };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Writes a settings file whole: a temp file beside it, then a rename over it. */
export function writeSettings(runDir: string, file: string, value: unknown) {
  const path = join(runDir, file);
  const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(temp, JSON.stringify(value, null, 2) + "\n");
    renameSync(temp, path);
  } catch (e) {
    rmSync(temp, { force: true });
    throw e;
  }
}

const ROLE_LIST = ROLES.map((r) => r.key).join(", ");
const MODEL_LIST = MODEL_WORDS.join(", ");
const SHAPE = "нужен формат {version: 1, roles: {…}}";

/** models.json's roles, checked whole; throws the cause in the operator's words. */
function parseModels(json: unknown): Choices {
  const doc = typeof json === "object" && json !== null ? (json as Record<string, unknown>) : null;
  const roles = doc?.roles;
  if (doc?.version !== 1 || typeof roles !== "object" || roles === null || Array.isArray(roles)) throw new Error(SHAPE);
  const out: Choices = {};
  for (const [role, entry] of Object.entries(roles)) {
    if (!isRoleKey(role)) throw new Error(`роль ${role} неизвестна`);
    const e = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
    if (e.model !== null && !isModelWord(e.model)) throw new Error(`у роли ${role} модель ${String(e.model)} неизвестна`);
    if (typeof e.at !== "string" || Number.isNaN(Date.parse(e.at))) throw new Error(`у роли ${role} нет времени выбора`);
    out[role] = { model: e.model, at: e.at };
  }
  return out;
}

/** The operator's choices for the run; `error` — models.json is there and cannot be read: every role stays on its
 * default until it is fixed. */
export function readModels(runDir: string): { choices: Choices; error: string | null } {
  const read = readSettings(runDir, MODELS_FILE, parseModels);
  return "error" in read ? { choices: {}, error: read.error } : { choices: read.value ?? {}, error: null };
}

/** The request's map checked whole: every key a role, every value a model or null. */
function changeOf(models: unknown): Partial<Record<RoleKey, ModelWord | null>> | Refusal {
  const entries = typeof models === "object" && models !== null && !Array.isArray(models) ? Object.entries(models) : [];
  if (!entries.length) return { status: 400, error: "Не выбрано ни одной роли" };
  const change: Partial<Record<RoleKey, ModelWord | null>> = {};
  for (const [role, model] of entries) {
    if (!isRoleKey(role)) return { status: 400, error: `Роль ${role} неизвестна: ${ROLE_LIST}` };
    if (model !== null && !isModelWord(model)) return { status: 400, error: `Модель ${String(model)} неизвестна: ${MODEL_LIST}` };
    change[role] = model;
  }
  return change;
}

/** Sets the roles the request names, `at` the time of each; the other roles keep theirs. Returns the whole roles map. */
export function writeModels(runDir: string, models: unknown, at: string, { key }: { key: string }): { status: 200; models: Choices; at: string } | Refusal {
  if (isClosed(runDir)) return { status: 409, error: `Прогон ${key} закрыт — модели не меняются` };
  const read = readSettings(runDir, MODELS_FILE, parseModels);
  if ("error" in read) return { status: 409, error: `${MODELS_FILE} не прочитан: ${read.error} — исправьте или удалите файл` };
  const change = changeOf(models);
  if ("error" in change) return change as Refusal;
  const next: Choices = { ...read.value };
  for (const [role, model] of Object.entries(change) as [RoleKey, ModelWord | null][]) next[role] = { model, at } satisfies Choice;
  try {
    writeSettings(runDir, MODELS_FILE, { version: 1, roles: next });
  } catch (e) {
    return { status: 500, error: `Модель не сохранилась: ${message(e)}` };
  }
  return { status: 200, models: next, at };
}

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
let defaults: Record<RoleKey, ModelWord | null> | null = null;

/** Each role's default model, read once from this repo's agent definitions and run.md → Models (never copied). */
export function agentDefaults(): Record<RoleKey, ModelWord | null> {
  if (defaults) return defaults;
  const text = (rel: string) => {
    try {
      return readFileSync(join(repo, rel), "utf8");
    } catch {
      return "";
    }
  };
  defaults = defaultsFrom(Object.fromEntries(ROLES.map(({ key }) => [key, text(`agents/${key}.md`)])), text("skills/fsloop/run.md"));
  return defaults;
}
