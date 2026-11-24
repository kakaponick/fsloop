// fsloopUI's second write (surfaces/models.md → CONTRACT; rules/ui → Scope): the operator's model for each agent role of
// a running run, in the run folder's models.json, which the orchestrator reads before each launch (run.md → Models).
// Written by the one path of a run setting (run-settings.ts); read as the orchestrator reads it — a role it does not
// know is skipped, an entry with no time is the file's.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultsFrom, isModelWord, isRoleKey, MODEL_WORDS, ROLES, type Choice, type Choices, type ModelWord, type RoleKey } from "../shared/models.ts";
import { objOf, readRunSetting, timeOf, writeRunSetting, type Refusal, type RunSetting } from "./run-settings.ts";

export const MODELS_FILE = "models.json";

const ROLE_LIST = ROLES.map((r) => r.key).join(", ");
const MODEL_LIST = MODEL_WORDS.join(", ");
const SHAPE = "нужен формат {version: 1, roles: {…}}";

/** models.json's roles, checked whole; throws the cause in the operator's words. */
function parseModels(json: unknown, mtime: string): Choices {
  const doc = objOf(json);
  const roles = objOf(doc?.roles);
  if (doc?.version !== 1 || !roles) throw new Error(SHAPE);
  const out: Choices = {};
  for (const [role, entry] of Object.entries(roles)) {
    if (!isRoleKey(role)) continue;
    const e = objOf(entry) ?? {};
    if (e.model !== null && !isModelWord(e.model)) throw new Error(`у роли ${role} модель ${String(e.model)} неизвестна`);
    out[role] = { model: e.model, at: timeOf(e.at, mtime) };
  }
  return out;
}

const MODELS: RunSetting<Choices> = { file: MODELS_FILE, parse: parseModels, doc: (roles) => ({ version: 1, roles }), closed: "модели не меняются", failed: "Модель не сохранилась" };

/** The operator's choices for the run; `error` — models.json is there and cannot be read: every role stays on its
 * default until it is fixed. */
export function readModels(runDir: string): { choices: Choices; error: string | null } {
  const read = readRunSetting(runDir, MODELS);
  return "error" in read ? { choices: {}, error: read.error } : { choices: read.value ?? {}, error: null };
}

/** The request's map checked whole: every key a role, every value a model or null. */
function changeOf(models: unknown): Partial<Record<RoleKey, ModelWord | null>> | Refusal {
  const entries = Object.entries(objOf(models) ?? {});
  if (!entries.length) return { status: 400, error: "Не выбрано ни одной роли" };
  const change: Partial<Record<RoleKey, ModelWord | null>> = {};
  for (const [role, model] of entries) {
    if (!isRoleKey(role)) return { status: 400, error: `Роль ${role} неизвестна: ${ROLE_LIST}` };
    if (model !== null && !isModelWord(model)) return { status: 400, error: `Модель ${String(model)} неизвестна: ${MODEL_LIST}` };
    change[role] = model;
  }
  return change;
}

/** Sets the roles the request names, `at` the time of each; the other roles keep theirs. Answers with the whole roles map. */
export function writeModels(runDir: string, models: unknown, at: string, { key }: { key: string }): { status: 200; answer: { models: Choices; at: string } } | Refusal {
  const saved = writeRunSetting(runDir, MODELS, key, (prev) => {
    const change = changeOf(models);
    if ("error" in change) return change as Refusal;
    const next: Choices = { ...prev };
    for (const [role, model] of Object.entries(change) as [RoleKey, ModelWord | null][]) next[role] = { model, at } satisfies Choice;
    return { next };
  });
  return "error" in saved ? saved : { status: 200, answer: { models: saved.value, at } };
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
