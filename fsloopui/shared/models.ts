// The models of a run's agents (surfaces/models.md → CONTRACT): the one map of the eight fsloop agent roles — their
// words, their defaults, a recorded model id → its family word — and the facts the page shows for each role: its
// launches by model, «applied from» (the first launch of the role that started after the operator's choice) and the
// mismatch (the role's latest launch since the choice, while it went on another model). The server computes them once
// from the run folder (rules/ui → Conventions 3); the client reads them. The roles' words live in `shared/states.ts`
// (`ROLE_WORDS`), beside the launch names that carry four of them.
import { ROLE_WORDS } from "./states.ts";

export const MODEL_WORDS = ["opus", "sonnet", "haiku", "fable"] as const;
export type ModelWord = (typeof MODEL_WORDS)[number];
export const isModelWord = (v: unknown): v is ModelWord => typeof v === "string" && (MODEL_WORDS as readonly string[]).includes(v);

/** The roles in a fixed order, by how often a role launches; never re-sorted live (rules/ui → Strict 1). The key is the
 * agent type exactly as launched, `Explore` included. The cold read is no role here: it always runs on its own model,
 * so a choice would change nothing (j118). */
const ROLE_KEYS = ["fsloop-implement", "fsloop-critic", "fsloop-debug", "Explore", "spike-researcher", "prod-check", "fsloop-shots", "shots-proof"] as const;
export const ROLES = ROLE_KEYS.map((key) => ({ key, word: ROLE_WORDS[key] }));
export type RoleKey = (typeof ROLE_KEYS)[number];
export const isRoleKey = (v: unknown): v is RoleKey => typeof v === "string" && ROLES.some((r) => r.key === v);

/** The roles that launch only at «настройка проекта» (init.md): past that stage they no longer launch in the run. */
export const SETUP_ROLES: readonly RoleKey[] = ["fsloop-shots", "shots-proof"];
export const SETUP_STAGE = "init";

/** The `model:` of an agent definition's frontmatter; null when it names none. */
export function frontmatterModel(text: string): ModelWord | null {
  const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  const model = /^model:\s*(\S+)\s*$/m.exec(head)?.[1];
  return isModelWord(model) ? model : null;
}

/** Map's model as run.md → Models names it: «`sonnet` for reading (Map)». */
export function mapModel(runMd: string): ModelWord | null {
  const model = /`([a-z]+)` for reading \(Map\)/.exec(runMd)?.[1];
  return isModelWord(model) ? model : null;
}

/** The family of a fast run, by common.md's `Fast:` line: `fable` or `opus` (skills/fsloop/fast.md → The session). Null —
 * no such line, or a word it may not hold: the agents' own defaults stand. */
export const fastFamily = (line: string | null): ModelWord | null => (line === "fable" || line === "opus" ? line : null);

export type Defaults = Partial<Record<RoleKey, ModelWord | null>>;

/** Each role's default: its agent's frontmatter (`agents/<key>.md`, by key), `Explore`'s from run.md → Models. */
export function defaultsFrom(agents: Readonly<Record<string, string | undefined>>, runMd: string): Record<RoleKey, ModelWord | null> {
  return Object.fromEntries(ROLES.map(({ key }) => [key, key === "Explore" ? mapModel(runMd) : frontmatterModel(agents[key] ?? "")])) as Record<RoleKey, ModelWord | null>;
}

/** A recorded model id → its family word by the word it holds: `claude-sonnet-5-5` ↔ sonnet; an id with none, null. */
export function familyOf(id: string | null): ModelWord | null {
  if (!id) return null;
  return MODEL_WORDS.find((w) => new RegExp(`(^|-)${w}(-|$)`).test(id)) ?? null;
}

/** The operator's latest choice for a role: a model, or null — back to the default — with when it was made. */
export interface Choice {
  model: ModelWord | null;
  at: string;
}
export type Choices = Partial<Record<RoleKey, Choice>>;

/** A recorded launch of a role, as the page names it. */
export interface RoleLaunch {
  id: string;
  name: string;
  model: string | null;
  startedAt: string | null;
}

export interface RoleModels {
  key: RoleKey;
  word: string;
  /** The model the role launches on with no choice: a fast run's family, else the agent's own; null when its definition
   * names none. */
  default: ModelWord | null;
  choice: Choice | null;
  /** The role's recorded launches in the run. */
  launches: number;
  /** Those of them by family word; an id with no family word is counted in `launches` only. */
  byModel: Partial<Record<ModelWord, number>>;
  /** The role's launches running now: each keeps the model it started on. */
  running: { name: string; startedAt: string | null }[];
  /** The first launch of the role that started after the choice on the chosen family — after a choice of the default,
   * the first at all. */
  applied: RoleLaunch | null;
  /** The role's latest launch since an explicit choice, when it went on another model; a later complying launch clears
   * it, and one with no model recorded says nothing. */
  missed: (RoleLaunch & { family: ModelWord }) | null;
}

export interface RunModels {
  roles: RoleModels[];
  /** models.json could not be read: the defaults stand and nothing is written over it. */
  error: string | null;
  /** A fast run's family: every role's default, and the run picks no other model for a launch. Absent on any other run. */
  fast?: ModelWord;
}

/** Whether a launch started after a choice made `at`: one with no start recorded did not. */
export const after = (l: { startedAt: string | null }, at: string) => l.startedAt !== null && Date.parse(l.startedAt) > Date.parse(at);
const own = ({ id, name, model, startedAt }: RoleLaunch): RoleLaunch => ({ id, name, model, startedAt });

export function roleModels({
  defaults,
  choices,
  launches,
  running,
  error,
  fast = null,
}: {
  defaults: Defaults;
  choices: Choices;
  launches: readonly (RoleLaunch & { agent: string | null })[];
  running: readonly { agent: string | null; name: string; startedAt: string | null }[];
  error: string | null;
  /** A fast run's family (`fastFamily`), over the agents' defaults. */
  fast?: ModelWord | null;
}): RunModels {
  const roles = ROLES.map(({ key, word }): RoleModels => {
    const mine = launches.filter((l) => l.agent === key).sort((a, b) => Date.parse(a.startedAt ?? "") - Date.parse(b.startedAt ?? ""));
    const byModel: Partial<Record<ModelWord, number>> = {};
    for (const l of mine) {
      const family = familyOf(l.model);
      if (family) byModel[family] = (byModel[family] ?? 0) + 1;
    }
    const choice = choices[key] ?? null;
    const since = choice ? mine.filter((l) => after(l, choice.at)) : [];
    const latest = since.filter((l) => familyOf(l.model) !== null).at(-1);
    const wrong = choice?.model && latest && familyOf(latest.model) !== choice.model ? latest : undefined;
    // a model chosen applies from the first launch on it; back to the default, from the first launch at all
    const first = choice?.model ? since.find((l) => familyOf(l.model) === choice.model) : since[0];
    return {
      key,
      word,
      default: fast ?? defaults[key] ?? null,
      choice,
      launches: mine.length,
      byModel,
      running: running.filter((r) => r.agent === key).map((r) => ({ name: r.name, startedAt: r.startedAt })),
      applied: first ? own(first) : null,
      missed: wrong ? { ...own(wrong), family: familyOf(wrong.model) as ModelWord } : null,
    };
  });
  return { roles, error, ...(fast ? { fast } : {}) };
}

/** What the run page's header row says of the models (surfaces/models.md → LEADS): the roles chosen off their
 * default, the roles whose launch went on another model, the read failure. Carried by the run's card, so the row
 * stands before the run is read. */
export interface ModelsFact {
  chosen: { role: RoleKey; model: ModelWord }[];
  missed: number;
  error: string | null;
}

export const modelsFact = (m: RunModels): ModelsFact => ({
  chosen: m.roles.flatMap((r) => (r.choice?.model ? [{ role: r.key, model: r.choice.model }] : [])),
  missed: m.roles.filter((r) => r.missed).length,
  error: m.error,
});
