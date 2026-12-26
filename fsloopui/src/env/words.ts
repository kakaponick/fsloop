// «Окружение агента»'s own words (common.md → Design conventions «Where a view keeps its words»). The states' words
// are the shared map's (`shared/env.ts`); everything else the page says is here, built once and tested.
import { DIR_MAX, ENV_STATE, type EnvPlace, type EnvSource, type EnvState, type SourceKind } from "../../shared/env.ts";
import { count, type Forms } from "../../shared/text.ts";
import type { GlossaryEntry } from "../ui/tooltip.tsx";

export const ENV_TITLE = "Окружение агента";
/** PartFailed's «<Что> не прочитано: …», neuter. */
export const ENV_WHAT = "Окружение";
export const TREE_LABEL = "Папки окружения";
/** The `data-slot` of the box the tree scrolls in: the page draws it, the tree brings its open row into its view. */
export const TREE_SCROLL = "env-tree-scroll";
export const STATUS_LABEL = "Что нужно fsloop";
/** The status line that folds the rows «установлен» while something waits (p1-assess-craft-env#cand-5). */
export const INSTALLED_ROW = "Установлены";
/** The status bar's noun; the bar says no count, the tree shows its roots. */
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

/** What the row of a folder that did not read says after its name: its cause is whole in the row's title, and the reader
 * the same press opens holds it with «Повторить» (p4-review-critic-craft-2#craft-26). */
export const UNREAD = "не прочитана";
/** What the tree announces as a folder opens, closes, loads or fails to load; null — nothing (code-41). */
export function treeAnnouncement(type: string, label: string): string | null {
  const said: Record<string, string> = { expanded: `${label}: открыта`, collapsed: `${label}: закрыта`, loading: `${label}: загрузка…`, "load-failed": `Папка ${label} ${UNREAD}` };
  return said[type] ?? null;
}

/** A branch that did not load, whole in its row's title: «Папка не прочитана: <причина>». */
export const folderFailed = (cause: string): string => `Папка ${UNREAD}: ${cause}`;
/** What the reader could not read, as `PartFailed` starts its sentence: «Папка agents», «Файл hook.mjs», the name alone
 * where the read failed before it was known which it is. */
export const unreadWhat = (folder: boolean | null, name: string): { what: string; gender: "m" | "f" } =>
  folder === null ? { what: name, gender: "m" } : folder ? { what: `Папка ${name}`, gender: "f" } : { what: `Файл ${name}`, gender: "m" };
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
  /** In the state's place where the row is the step alone: a part that works, its state the status row's. */
  step: "Что сделать",
  places: "Где его находит запуск",
  /** Over a check's own name, which says what should be: «~/bin/socket есть». */
  checks: "Проверки не пройдены",
  path: "Путь",
  link: "Ссылка ведёт в",
  version: "Версия",
  program: "Программа",
  recorded: "Версия записана в",
  contents: "В папке",
  size: "Размер",
  modified: "Изменён",
  hidden: "Не показаны",
  masked: "Скрыто значений",
} as const;

/** «Программа»'s glossary, behind «Подробнее» (p2-assess-craft-env#craft-1, p4-review-critic-craft-2#craft-22; PRODUCT.md
 * → Glossary «программа»). */
export const PROGRAM_GLOSSARY: readonly GlossaryEntry[] = [{ value: "программа", meaning: "команда impeccable, которую запускает навык, со своей версией" }];

/** «Состояние» of a dependency's copy: the meaning its full form gives after the state word — the word itself stands in
 * the status row above, or in «Установлены» (p2-assess-craft-env#craft-5, `ux 2`). */
export const stateMeaning = (state: EnvState): string => ENV_STATE[state].full.slice(ENV_STATE[state].compact.length).replace(/^ — /, "");

/** A step as a status row says it, one line of plain text: its code marks dropped. */
export const plainStep = (step: string): string => step.replaceAll("`", "");

/** A place reached through links: «через 2 ссылки». */
export const hops = (n: number): string => `через ${count(n, ["ссылку", "ссылки", "ссылок"])}`;

/** «12 файлов, 3 папки». */
export function contentsText(files: number, folders: number): string {
  const parts = [folders ? count(folders, ["папка", "папки", "папок"]) : null, files ? count(files, ["файл", "файла", "файлов"]) : null].filter(Boolean);
  return parts.length ? parts.join(", ") : EMPTY_FOLDER.toLowerCase();
}

export const HOOKS_TITLE = "Хуки настроек";
export const SCRIPT_MISSING = "не найден";
/** A hook taken out of its settings file while the registry stands open: the word of the step that asks for it. */
export const HOOK_GONE = "убран";
export const NOUN_HOOK: Forms = ["хук", "хука", "хуков"];
/** The events that run round a tool: their matcher names tools; any other event's names its own condition. */
const TOOL_EVENT = /ToolUse|^Permission/;
/** A hook row's second line: «PostToolUse · инструменты Edit|Write», «SessionStart · только startup», or, with no
 * matcher, the event alone — «Stop» has no tools for «любой инструмент» to name. */
export const hookEvents = (events: readonly string[], matcher: string | null): string =>
  [events.join(", "), matcher && `${events.every((e) => TOOL_EVENT.test(e)) ? "инструменты" : "только"} ${matcher}`].filter(Boolean).join(" · ");
/** p1-assess-craft-env#cand-7: says these hooks are the settings files', not the tree's `hooks` folders. */
export const HOOKS_CAPTION = "Скрипты, которые Claude Code запускает на событиях агента, — по файлам настроек, где они записаны, а не по папкам hooks";
/** No hook registered: what stays unprotected, the command that sets fsloop's own hook and the file it goes to
 * (p3-assess-craft-env#craft-3; install.mjs writes it there). Running text, its command and paths as code. */
export const NO_HOOKS =
  "Ни в одном файле настроек нет хуков, и команда агента может случайно скопировать или удалить сессии входа в сервисы, которые прогоны сохранили в `.claude/fsloop/spike` проекта. " +
  "Запустите `node install.mjs` в репозитории fsloop: он запишет хук, который это запрещает, в `~/.claude/settings.json`.";

/** What a copy takes: «Скопировать путь», «… команду», «… путь, куда ведёт ссылка», «… адрес в fsloopUI». */
export const COPY = { path: "путь", command: "команду", target: "путь, куда ведёт ссылка", address: "адрес в fsloopUI" } as const;
/** A code span that is a place on disk, not a command. */
export const isPath = (code: string): boolean => /^[~./<]/.test(code);

/** The narrow tree's trigger: the open path, «~/.claude / skills / impeccable». */
export function openPath(at: string | null, sources: readonly EnvSource[]): string {
  if (at === null) return TREE_LABEL;
  if (at === "hooks") return HOOKS_TITLE;
  const r = resolveAt(at, sources);
  return r ? [r.source.label, r.folder, ...r.rest].join(" / ") : at;
}
/** The trigger's whole name: what it opens, then the path it shows. */
export const openName = (at: string | null, sources: readonly EnvSource[]): string => (at === null ? TREE_LABEL : `${TREE_LABEL}: ${openPath(at, sources)}`);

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

/** `displayPath` back: the address of a path on disk; null where no source's folder holds it. */
export function addressOf(path: string, sources: readonly EnvSource[]): string | null {
  for (const s of sources)
    for (const f of s.folders) {
      const top = `${s.path}/${f.label}`;
      if (path === top || path.startsWith(`${top}/`)) return `${s.id}:${f.key}${path.slice(top.length)}`;
    }
  return null;
}

/** Where the server folds the projects that hold a copy at the same place in each: «<проект>/.claude/skills/impeccable». */
const ANY_PROJECT = "<проект>";
/** The projects of such a folded place, each with its own copy's address; none — the place is one copy, at its path. */
export function projectCopies(place: Pick<EnvPlace, "who" | "path">, sources: readonly EnvSource[]): { name: string; at: string | null }[] {
  const { who, path } = place;
  if (!path?.startsWith(ANY_PROJECT)) return [];
  return who.split(", ").map((name) => {
    const project = sources.find((s) => s.kind === "project" && s.label === name);
    return { name, at: project ? addressOf(path.replace(ANY_PROJECT, project.path), sources) : null };
  });
}
