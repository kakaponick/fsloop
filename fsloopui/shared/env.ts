// The fsloop agent's environment on this machine (surfaces/env.md → STATUS, CONTRACT): the one state map of a
// dependency — value → word, full form, tone, rank (rules/ui → Conventions 1) — the six rows in their fixed order, the
// rules every surface of it reads, and the shapes the three routes serve. The server computes each state once
// (rules/ui → Conventions 3); the client reads it.
import { count, type Forms } from "./text.ts";
import type { StateEntry, Tone } from "./states.ts";

export type EnvState = "broken" | "missing" | "scriptMissing" | "noHooks" | "outdated" | "doubled" | "optional" | "scriptless" | "installed";

/** Worst first: `rank` orders the states, and the worst over places is the lowest. The amber states share a rank: a row
 * holds one of them, never two. */
export const ENV_STATE: Record<EnvState, StateEntry> = {
  broken: { compact: "сломан", full: "сломан — запуск находит его, но не может использовать", tone: "danger", rank: 0, meaning: "Найден, но запуск не может его использовать: ссылка никуда не ведёт, нет SKILL.md или нужного файла." },
  missing: { compact: "не установлен", full: "не установлен — fsloop без него не работает", tone: "danger", rank: 1, meaning: "Запуск fsloop его не находит, а он нужен." },
  scriptMissing: { compact: "сбой", full: "сбой — скрипта нет на месте, и на своих событиях хук завершается ошибкой", tone: "warning", rank: 2, meaning: "Файл настроек записывает хук, а его скрипта нет на месте: на своих событиях хук завершается ошибкой." },
  noHooks: { compact: "нет ни одного", full: "нет ни одного — сессии входа, которые сохранили прогоны, ничто не защищает", tone: "warning", rank: 2, meaning: "Ни в одном файле настроек нет хуков: сессии входа, которые сохранили прогоны, ничто не защищает." },
  outdated: { compact: "устарел", full: "устарел — работает, но есть версия новее", tone: "warning", rank: 2, meaning: "Работает, но вышла версия новее или копия в проекте старше копии в папке аккаунта." },
  // only that the copy is there is looked at: «устарел» is a comparison's word (f52)
  doubled: { compact: "задвоен", full: "задвоен — в проекте лежит ещё одна копия", tone: "warning", rank: 2, meaning: "Работает, но в проекте лежит ещё одна копия, а она там не нужна." },
  optional: { compact: "не установлен", full: "не установлен — необязателен: fsloop обходится без него", tone: "neutral", rank: 3, meaning: "Не установлен; fsloop обходится без него." },
  scriptless: { compact: "не проверены", full: "не проверены — fsloopUI проверяет только хуки, в команде которых есть путь к файлу скрипта", tone: "neutral", rank: 3, meaning: "Хуки записаны, но ни в одной команде нет пути к файлу скрипта, и проверить их fsloopUI не может." },
  installed: { compact: "установлен", full: "установлен — запуск находит его в каждом месте", tone: "success", rank: 4, meaning: "Каждый запуск находит его, проверки проходят, новее версии нет." },
};

/** Why a folder or a file the disk no longer holds did not read: the server's cause, and what the page reads to know
 * that reading it again gives nothing. */
export const GONE = { dir: "папки больше нет", file: "файла больше нет" } as const;

/** A file's text is read up to this many bytes; a longer one is cut (CONTRACT → Limits). */
export const TEXT_MAX = 256 * 1024;
/** A folder shows at most this many entries, then counts the rest. */
export const DIR_MAX = 500;

export type DepId ="fsloop" | "impeccable" | "mattpocock-skills" | "ui-sdk" | "ai-socket" | "hooks";

/** The status rows in a fixed order that a refresh never changes (Strict 1). */
export const DEPS: readonly { id: DepId; label: string }[] = [
  { id: "fsloop", label: "fsloop" },
  { id: "impeccable", label: "impeccable" },
  { id: "mattpocock-skills", label: "mattpocock-skills" },
  { id: "ui-sdk", label: "ui-sdk" },
  { id: "ai-socket", label: "ai-socket" },
  { id: "hooks", label: "Хуки настроек" },
];

export type SourceKind = "user" | "account" | "project" | "plugin";

/** A root the viewer reads, addressed by id only (`user`, `account:<name>`, `project:<name>`, `plugin:<name>`). */
export interface EnvSource {
  id: string;
  kind: SourceKind;
  /** «~/.claude», «fsloop», «mattpocock-skills 1.3.2». */
  label: string;
  /** The folder, `~`-relative where it lies under the home folder. */
  path: string;
  /** The server's own `CLAUDE_CONFIG_DIR`. */
  configEnv: boolean;
  /** The top folders the source shows that exist: the key its addresses start with, and the name the tree shows
   * («skills»; a project's «.claude/skills», whose key is `skills`; the fsloop repo's own `repo-skills`, shown «skills»). */
  folders: { key: string; label: string }[];
}

export interface EnvCheck {
  name: string;
  ok: boolean;
  cause: string | null;
  /** The reader's row that already shows this check's fact — the places, or the version — so «Проверки» leaves it out. */
  shownIn?: "places" | "version";
}

/** Where a launch starts — an account × a project — and what it finds there. */
export interface EnvPlace {
  /** «hangar, max-auto, tga, tgtrigger» — places that find the same copy are one. */
  who: string;
  /** The copy found, as a display path; null when none. */
  path: string | null;
  /** Each link hop from the place to the copy, display paths. */
  chain: string[];
  version: string | null;
  /** The version of the program an impeccable copy's scripts run, a scale of its own beside the skill's `version`. */
  program?: string | null;
  state: EnvState;
}

export interface EnvDep {
  id: DepId;
  state: EnvState;
  /** «0.1.16», «навык 4.7.0, вышла 4.10.0», «коммит a606d6d · есть неотправленные коммиты». */
  version: string | null;
  /** Why the state is not «установлен», naming where; how many hooks could not be checked. */
  cause: string | null;
  /** What the operator does to make it «установлен», where the server knows it: «обновите навык командой
   * `npx skills update -g impeccable` и скопируйте его поверх копий в проектах». */
  step: string | null;
  /** Where the version is recorded (a display path). */
  recordedIn: string | null;
  /** The tree address of the copy the row opens: `<source>:<path>`, or `hooks` for the registry. */
  at: string | null;
  places: EnvPlace[];
  checks: EnvCheck[];
}

/** One hook a settings file registers: its event, matcher and the script its command runs — nothing else of the file. */
export interface EnvHook {
  settings: string;
  event: string;
  matcher: string | null;
  script: string;
  exists: boolean;
  /** The script's tree address when it lies under a source. */
  at: string | null;
}

export interface EnvSnapshot {
  readAt: string;
  sources: EnvSource[];
  deps: EnvDep[];
  hooks: EnvHook[];
}

export interface EnvEntry {
  name: string;
  kind: "dir" | "file" | "link";
  /** A link's final target, as a display path. */
  target: string | null;
  /** Each hop of a link, display paths: two for the account's fsloop. */
  chain: string[];
  /** What a followed link leads to. */
  targetKind: "dir" | "file" | null;
  /** A link the viewer follows: under the home folder or a project, outside the denied set. */
  followed: boolean;
  /** A link whose target does not exist. */
  broken: boolean;
  size: number | null;
  mtime: string | null;
  /** Why the file is never read, or the link never followed («в файлах настроек хранятся ключи и токены. …»). */
  refused?: string;
}

export interface EnvDir {
  entries: EnvEntry[];
  /** Entries whose name starts with «.»: counted, never listed. */
  hiddenDot: number;
  /** Entries past the cap. */
  more: number;
}

export interface EnvFile {
  /** The text, masked; null for a binary file. */
  text: string | null;
  size: number;
  mtime: string;
  /** How many values were masked. */
  masked: number;
  truncated: boolean;
  binary: boolean;
}

/** The worst state over places; no place at all — nothing found — is «не установлен». */
export function worstState(states: readonly EnvState[]): EnvState {
  if (!states.length) return "missing";
  return states.reduce((a, b) => (ENV_STATE[b].rank < ENV_STATE[a].rank ? b : a));
}

const WAITS: readonly Tone[] = ["danger", "warning"];
/** A row that waits on the operator, as the foot row counts it (p1-assess-craft-shell#craft-4: a number has its noun). */
const PROBLEM: Forms = ["проблема", "проблемы", "проблем"];

/** A state that waits on the operator: red or amber. */
export const waits = (state: EnvState): boolean => WAITS.includes(ENV_STATE[state].tone);

/** The sidebar foot row's dot and fact: the rows that wait on the operator, red over amber; none — no dot, no fact. */
export function attention(deps: readonly Pick<EnvDep, "state">[]): { count: number; tone: Tone | null; text: string } {
  const waiting = deps.filter((d) => waits(d.state));
  if (!waiting.length) return { count: 0, tone: null, text: "" };
  const tone = waiting.some((d) => ENV_STATE[d.state].tone === "danger") ? "danger" : "warning";
  return { count: waiting.length, tone, text: count(waiting.length, PROBLEM) };
}

/** A status row's value: «state · version · cause», cause last so truncation cuts only it. */
export const depLine = (dep: Pick<EnvDep, "state" | "version" | "cause">): string => [ENV_STATE[dep.state].compact, dep.version, dep.cause].filter(Boolean).join(" · ");

/** The status rows that fold into one «Установлены» line (p1-assess-craft-env#cand-5): while a row waits on the
 * operator, the rows «установлен», in the rows' order — two or more, since one folded row says no less as itself.
 * Nothing waits: none, every row stands. A folded row's version is the reader's to say, no longer the status line's. */
export function statusFold(deps: readonly Pick<EnvDep, "id" | "state">[]): DepId[] {
  if (!deps.some((d) => waits(d.state))) return [];
  const installed = DEPS.filter(({ id }) => deps.find((d) => d.id === id)?.state === "installed").map(({ id }) => id);
  return installed.length > 1 ? installed : [];
}

/** Where `/env` with no address leads: the first row not «установлен» that waits on the operator, else fsloop's copy. */
export function envHome(deps: readonly Pick<EnvDep, "id" | "state" | "at">[]): string | null {
  const first = deps.find((d) => d.at && waits(d.state));
  return first?.at ?? deps.find((d) => d.id === "fsloop")?.at ?? null;
}
