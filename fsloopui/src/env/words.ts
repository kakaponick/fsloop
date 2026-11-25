// «Окружение агента»'s own words (common.md → Design conventions «Where a view keeps its words»). The states' words
// are the shared map's (`shared/env.ts`); everything else the page says is here, built once and tested.
import { DIR_MAX, ENV_STATE, type EnvSource, type EnvState, type SourceKind } from "../../shared/env.ts";
import { count, plural, type Forms } from "../../shared/text.ts";
import type { GlossaryEntry } from "../ui/tooltip.tsx";

export const ENV_TITLE = "Окружение агента";
/** PartFailed's «<Что> не прочитано: …», neuter. */
export const ENV_WHAT = "Окружение";
export const TREE_LABEL = "Папки окружения";
export const STATUS_LABEL = "Что нужно fsloop";
/** The status line that folds the rows «установлен» while something waits (p1-assess-craft-env#cand-5). */
export const INSTALLED_ROW = "Установлены";
/** What the status bar counts: the tree's top rows (p1-assess-craft-env#craft-8). */
export const NOUN_ROOT: Forms = ["корневая папка", "корневые папки", "корневых папок"];
/** What a node chosen in the wide tree announces: the reader now holds it (p1-assess-craft-env#craft-11). */
export const opened = (name: string): string => `Открыто: ${name}`;

/** A root's kind in one word that reads alone (p2-assess-craft-env#craft-2): every config folder — `~/.claude` too — is
 * an account's, so «пользователь» beside «аккаунт» asks no «чем они отличаются?». */
const KIND_WORD: Record<SourceKind, string> = { user: "аккаунт", account: "аккаунт", project: "проект", plugin: "плагин" };
/** The same kind, said whole in the root's title. */
const KIND_TITLE: Record<SourceKind, string> = { user: "папка аккаунта Claude Code по умолчанию", account: "папка другого аккаунта Claude Code", project: "проект", plugin: "плагин" };

/** Each root's kind as the tree shows it, on every root: said once over a group, «admin · проекты» read as admin's
 * projects (craft-2). The server's own account adds «CLAUDE_CONFIG_DIR». */
export function rootKinds(sources: readonly Pick<EnvSource, "kind" | "configEnv">[]): string[] {
  return sources.map((s) => [KIND_WORD[s.kind], s.configEnv ? "CLAUDE_CONFIG_DIR" : null].filter(Boolean).join(", "));
}

export const LINK_OUTSIDE = "ведёт за пределы просматриваемых папок";
export const LINK_BROKEN = "ссылка никуда не ведёт";
export const NO_FOLDERS = "Здесь нет папок skills, agents, hooks";
/** A root's title: where it lies and what it is; the server's own account says why it is named so. */
export const sourceTitle = (s: Pick<EnvSource, "kind" | "configEnv" | "path">): string =>
  `${s.path} — ${s.configEnv ? "папка аккаунта, с которой запущен этот сервер (его CLAUDE_CONFIG_DIR)" : KIND_TITLE[s.kind]}`;
export const EMPTY_FOLDER = "Папка пуста";
export const PICK_NODE = "Выберите папку или файл в дереве";

/** What the tree announces as a folder opens, closes, loads or fails to load; null — nothing (code-41). */
export function treeAnnouncement(type: string, label: string): string | null {
  const said: Record<string, string> = { expanded: `${label}: открыта`, collapsed: `${label}: закрыта`, loading: `${label}: загрузка…`, "load-failed": `Папка ${label} не прочитана — откройте ещё раз` };
  return said[type] ?? null;
}

/** A branch that did not load: «Папка не прочитана: <причина>»; expanding it again retries. */
export const folderFailed = (cause: string): string => `Папка не прочитана: ${cause}`;
const ENTRY: Forms = ["запись", "записи", "записей"];
/** Entries past the folder's cap, the server's own: «и ещё 1322 записи — показаны первые 500». */
export const moreEntries = (n: number): string => `и ещё ${count(n, ENTRY)} — показаны первые ${DIR_MAX}`;
/** A folder's dot entries: «3 записи — имя начинается с точки». */
export const hiddenText = (n: number): string => `${count(n, ENTRY)} — имя начинается с точки`;
/** Values the server masked: «2 — похожи на ключи и токены», on a folder «… в SKILL.md». */
export const maskedText = (n: number, file?: string): string => `${n}${file ? ` в ${file}` : ""} — похожи на ключи и токены`;

/** A size as a person reads it: «640 Б», «12 КБ», «1,1 МБ», «19 МБ». */
export function bytes(n: number): string {
  const units = ["Б", "КБ", "МБ", "ГБ"];
  let v = n;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  const shown = u === 0 || v >= 10 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString().replace(".", ",");
  return `${shown} ${units[u]}`;
}

export const binaryText = (size: number): string => `Двоичный файл, ${bytes(size)} — не показывается`;
export const truncatedText = (shown: number, size: number): string => `Показаны первые ${bytes(shown)} из ${bytes(size)}`;
export const refusedText = (name: string, cause: string): string => `${name} не показывается: ${cause}`;

/** The reader's facts, in the order they stand. */
export const FACT = {
  state: "Состояние",
  places: "Где находит запуск",
  checks: "Проверки",
  path: "Путь",
  link: "Ссылка ведёт в",
  version: "Версия",
  recorded: "Версия записана в",
  contents: "В папке",
  size: "Размер",
  modified: "Изменён",
  hidden: "Не показаны",
  masked: "Скрыто значений",
} as const;

/** «Где находит запуск»'s glossary where a place says its program's version (p2-assess-craft-env#craft-1; PRODUCT.md →
 * Glossary «программа»). */
export const PROGRAM_GLOSSARY: readonly GlossaryEntry[] = [{ value: "программа", meaning: "команда impeccable, которую запускает навык, со своей версией" }];

/** «Состояние» of a dependency's copy: the meaning its full form gives after the state word — the word itself stands in
 * the status row above, or in «Установлены» (p2-assess-craft-env#craft-5, `ux 2`). */
export const stateMeaning = (state: EnvState): string => ENV_STATE[state].full.slice(ENV_STATE[state].compact.length).replace(/^ — /, "");

/** A place reached through links: «через 2 ссылки». */
export const hops = (n: number): string => `через ${count(n, ["ссылку", "ссылки", "ссылок"])}`;

const PASSED: Forms = ["пройдена", "пройдены", "пройдены"];
/** «Проверки» when none to list failed: «все 5 пройдены», «1 пройдена»; «2 из 4 пройдены» where the failed ones are
 * shown by the rows that hold their fact. */
export const checksPassed = (passed: number, total: number): string =>
  passed < total ? `${passed} из ${total} ${plural(passed, PASSED)}` : total === 1 ? count(1, PASSED) : `все ${count(total, PASSED)}`;
/** «12 файлов, 3 папки». */
export function contentsText(files: number, folders: number): string {
  const parts = [folders ? count(folders, ["папка", "папки", "папок"]) : null, files ? count(files, ["файл", "файла", "файлов"]) : null].filter(Boolean);
  return parts.length ? parts.join(", ") : EMPTY_FOLDER.toLowerCase();
}

export const HOOKS_TITLE = "Хуки настроек";
export const SCRIPT_FOUND = "есть";
export const SCRIPT_MISSING = "не найден";
export const NOUN_HOOK: Forms = ["хук", "хука", "хуков"];
/** A hook row's second line: «PostToolUse · инструменты Edit|Write», or «Stop · любой инструмент» with no matcher. */
export const hookEvents = (events: readonly string[], matcher: string | null): string => `${events.join(", ")} · ${matcher ? `инструменты ${matcher}` : "любой инструмент"}`;
/** p1-assess-craft-env#cand-7: says these hooks are the settings files', not the tree's `hooks` folders. */
export const HOOKS_CAPTION = "Скрипты, которые Claude Code запускает на событиях агента, — по файлам настроек, где они записаны, а не по папкам hooks";
export const NO_HOOKS = "Ни один файл настроек не записывает хуков: fsloop без своего spike-guard не защищает .claude/fsloop/spike";

/** The row menu's words: «Скопировать путь», «… путь, куда ведёт ссылка», «… адрес в fsloopUI». */
export const COPY = { path: "путь", target: "путь, куда ведёт ссылка", address: "адрес в fsloopUI" } as const;

/** The narrow tree's trigger: the open path, «~/.claude / skills / impeccable». */
export function openPath(at: string | null, sources: readonly EnvSource[]): string {
  if (at === null) return TREE_LABEL;
  if (at === "hooks") return HOOKS_TITLE;
  const r = resolveAt(at, sources);
  return r ? [r.source.label, r.folder, ...r.rest].join(" / ") : at;
}

/** An address's source, the name its top folder shows («skills» for the repo's `repo-skills`) and the rest of its
 * path; null for the registry, a malformed address or a source the snapshot lacks. */
export function resolveAt(at: string, sources: readonly EnvSource[]): { source: EnvSource; folder: string; rest: string[] } | null {
  const parsed = splitAt(at);
  const source = parsed && sources.find((s) => s.id === parsed.source);
  if (!parsed || !source) return null;
  const [key, ...rest] = parsed.rel;
  return { source, folder: source.folders.find((f) => f.key === key)?.label ?? key, rest };
}

/** An address's source id and its path's segments; null for the registry or a malformed one. */
export function splitAt(at: string): { source: string; rel: string[] } | null {
  const m = /^(user):(.+)$/.exec(at) ?? /^(account|project|plugin):([^:/]+):(.+)$/.exec(at);
  if (!m) return null;
  return m[1] === "user" ? { source: "user", rel: m[2].split("/") } : { source: `${m[1]}:${m[2]}`, rel: m[3].split("/") };
}

/** A node's display path on disk: the source's folder, its folder's own name and the rest. */
export function displayPath(at: string, sources: readonly EnvSource[]): string | null {
  const r = resolveAt(at, sources);
  return r ? [r.source.path, r.folder, ...r.rest].join("/") : null;
}
