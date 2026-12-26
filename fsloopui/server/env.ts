// The fsloop agent's environment on this machine, read-only (surfaces/env.md → CONTRACT, STATUS): the sources — the
// user's ~/.claude, every account folder, every project holding runs, every enabled plugin — addressed by id only; a
// folder's entries and a file's text through a containment walk that follows a link only into the home folder or a
// project and never into the denied set; and the status of what fsloop needs. It spawns no process and writes nothing.
// Secrets: a refused name or realpath is never opened, settings files are parsed for their hooks and plugins alone,
// and every text that leaves is masked (mask.ts).
import { closeSync, existsSync, lstatSync, openSync, readdirSync, readlinkSync, readSync, realpathSync, statSync, type Dirent } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, resolve, sep } from "node:path";
import { inflateSync } from "node:zlib";
import { DEPS, DIR_MAX, GONE, TEXT_MAX, worstState, type DepId, type EnvCheck, type EnvDep, type EnvDir, type EnvEntry, type EnvFile, type EnvHook, type EnvPlace, type EnvSnapshot, type EnvSource, type EnvState, type SourceKind } from "../shared/env.ts";
import { plural } from "../shared/text.ts";
import { discover } from "./discover.ts";
import { maskSecrets } from "./mask.ts";

/** How the reader opens what it reads: a file's first bytes and a folder's entries. A test passes a spy. */
export interface EnvIo {
  read(path: string, max: number): Buffer;
  list(path: string): Dirent[];
}

export const nodeIo: EnvIo = {
  read(path, max) {
    const fd = openSync(path, "r");
    try {
      const buf = Buffer.alloc(max);
      let n = 0;
      for (;;) {
        const got = readSync(fd, buf, n, max - n, n);
        if (got === 0) break;
        n += got;
        if (n >= max) break;
      }
      return buf.subarray(0, n);
    } finally {
      closeSync(fd);
    }
  },
  // the one folder listing of the reader: every other goes through `io.list`
  list: (path) => readdirSync(path, { withFileTypes: true }),
};

export interface EnvOptions {
  /** The home folder: ~/.claude, the account folders and the denied set lie under it. */
  home: string;
  /** The server's own CLAUDE_CONFIG_DIR. */
  configDir?: string | null;
  /** The server's roots: the projects holding runs. */
  roots: string[];
  io?: EnvIo;
  now?: () => number;
}

export type EnvAnswer<T> = { status: 200; body: T } | { status: 400 | 403 | 404; body: { error: string; cause?: string } };

const SNIFF = 8 * 1024;
/** How far past the text cap a file is read, so a secret the cap cuts is still seen whole and masked: a PEM block of an
 * 8192-bit key is under 7 KB, a token under 1 KB. */
const READ_PAST = 16 * 1024;
/** How much of packed-refs the status reads: about 60 bytes a ref, so some 17,000 refs. */
const PACKED_REFS_MAX = 1024 * 1024;
const DEPTH_MAX = 12;
const HOPS_MAX = 4;
/** How many loose commits the walk from one branch tip to the other reads at most. */
const WALK_MAX = 200;
const BINARY_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".exe", ".dll", ".wasm", ".zip", ".woff2", ".pdf"]);

/** What clears a state that waits, where the server knows it (p1-review-critic-craft#craft-8): the reader's «Состояние»
 * carries it after the state. */
export const STEP = {
  installFsloop: "запустите `node install.mjs` в репозитории fsloop",
  ownFsloop: "уберите копии fsloop из проектов",
  installImpeccable: "установите навык impeccable",
  reinstall: "установите навык заново",
  settings: "исправьте файл настроек",
  installPlugin: "установите плагин",
  enablePlugin: "включите плагин в settings.json",
  updatePlugin: "обновите плагин",
  installUiSdk: "установите навык ui-sdk в проект",
} as const;

/** What updates impeccable in one scope of the skills store: `-g` the global lock (`~/.agents/.skill-lock.json`), `-p`
 * a project's `skills-lock.json` — per the store's own command reference (vercel-labs/skills `docs/commands.md`). */
const storeUpdate = (scope: "-g" | "-p"): string => `npx skills update ${scope} impeccable`;

/** impeccable behind its release, or project copies behind the account's. A skill is «навык» in every word the server
 * sends (p1-assess-craft-env#cand-6); a command the step names is inline code (p2-assess-craft-env#craft-3). The skill
 * the global lock records updates with `-g` (p3-review-critic-runtime#runtime-2). The project copies (p3 craft-6) update
 * with `-p` where every one of them is recorded in its project's lock; otherwise they are copied over from the account's
 * copy, `from` — «его» when the step has just updated it. */
function updateStep(skill: boolean, stored: boolean, copies: { locked: boolean; from: string } | null): string {
  const own = skill ? `обновите навык${stored ? ` командой \`${storeUpdate("-g")}\`` : ""}` : null;
  if (!copies) return own ?? "";
  if (copies.locked) return own ? `${own}, а копии в проектах — командой \`${storeUpdate("-p")}\` в каждом из них` : `обновите копии в проектах командой \`${storeUpdate("-p")}\` в каждом из них`;
  return own ? `${own} и скопируйте его поверх копий в проектах` : `скопируйте навык из \`${copies.from}\` поверх копий в проектах`;
}

/** A missing hook script: put it back, or drop its hook — «верните скрипт или уберите его хук из файла настроек». */
const scriptStep = (n: number): string => (n === 1 ? "верните скрипт или уберите его хук из файла настроек" : "верните скрипты или уберите их хуки из файлов настроек");

export const CAUSE = {
  settings: "в файлах настроек хранятся ключи и токены. Хуки из него — в строке «Хуки настроек»",
  journal: "в журналах и логах бывают ключи и переписка сессий",
  key: "это файл ключа",
  knownHosts: "это список доверенных хостов SSH",
  denied: "здесь хранятся переписка сессий агента или ключи",
  env: "в .env-файлах хранятся ключи и токены",
  dot: "ссылка ведёт к имени, начинающемуся с точки: под такими именами хранятся ключи, токены и переписка сессий агента",
  dotName: "имя начинается с точки: под такими именами хранятся ключи, токены и переписка сессий агента",
  outside: "ссылка ведёт за пределы просматриваемых папок",
  cycle: "ссылка ведёт в папку, которая её содержит",
  hops: `цепочка ссылок длиннее ${HOPS_MAX} шагов`,
} as const;

/** Why the disk did not give a file or a folder, in plain words: the error's own message carries the machine's path and
 * its code, so only a code no word stands for is named. */
function whyNot(e: unknown, what: "file" | "dir"): string {
  const code = (e as NodeJS.ErrnoException | null)?.code;
  if (code === "EACCES" || code === "EPERM") return "нет доступа";
  if (code === "ENOENT" || code === "ENOTDIR") return GONE[what];
  if (code === "EBUSY") return what === "file" ? "файл занят другой программой" : "папка занята другой программой";
  return `не открывается${code ? ` (${code})` : ""}`;
}

/** Why a file of this name is never read; null when it may be. A request's own segment never starts with «.», but a
 * link's target may be named so. */
export function refusedName(name: string): string | null {
  const n = name.toLowerCase();
  if (n === "settings.json" || n === "settings.local.json") return CAUSE.settings;
  if (n.startsWith(".env")) return CAUSE.env;
  if (n.endsWith(".jsonl") || n.endsWith(".log")) return CAUSE.journal;
  if (n.endsWith(".pem") || n.endsWith(".key") || n.endsWith(".p12") || n.startsWith("id_")) return CAUSE.key;
  if (n === "known_hosts") return CAUSE.knownHosts;
  return null;
}

/** Inside a config folder, by realpath: what sessions, histories and caches live in. */
const CONFIG_DENIED = ["projects", "sessions", "session-env", "shell-snapshots", "paste-cache", "file-history", "todos", "ide", "socket", "backups", "telemetry", join("plugins", "data")];
const CONFIG_FOLDERS = ["skills", "agents", "hooks"] as const;
const PROJECT_FOLDERS = ["skills", "agents", "hooks", "rules"] as const;
const REPO_FOLDERS = ["skills", "agents", "hooks"] as const;

const win = process.platform === "win32";
const fold = (p: string) => (win ? p.toLowerCase() : p);
/** `child` is `parent` or lies under it. */
const under = (child: string, parent: string) => fold(child) === fold(parent) || fold(child).startsWith(fold(parent).endsWith(sep) ? fold(parent) : fold(parent) + sep);
const realOf = (p: string): string | null => {
  try {
    return realpathSync(p);
  } catch {
    return null;
  }
};
const isDir = (p: string) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};
/** A link's own target as written: a junction's comes back with `\\?\` on Windows. */
const linkTarget = (p: string) => readlinkSync(p).replace(/^\\\\\?\\/, "");

/** A source as the reader holds it: its folders by key, with their paths. */
interface Source extends Omit<EnvSource, "folders"> {
  root: string;
  /** A plugin's config folder, whose installed_plugins.json names it: its installPath may lie there, outside home. */
  config?: string;
  folders: Map<string, { label: string; path: string }>;
}

type Refusal = { status: 400 | 403 | 404; body: { error: string; cause?: string } };
const refuse = (status: 400 | 403 | 404, error: string, cause?: string): Refusal => ({ status, body: cause ? { error, cause } : { error } });

/** What a link leads to: its hops, its realpath, and whether the walk follows it. */
interface Link {
  chain: string[];
  real: string | null;
  followed: boolean;
  broken: boolean;
  cause: string | null;
}

export function createEnv({ home, configDir = null, roots, io = nodeIo, now = Date.now }: EnvOptions) {
  const homeReal = realOf(home) ?? resolve(home);
  const display = (p: string): string => {
    const abs = resolve(p);
    for (const base of [resolve(home), homeReal]) if (under(abs, base)) return `~${abs.slice(base.length)}`.replace(/\\/g, "/");
    return abs.replace(/\\/g, "/");
  };

  /** The names in the home folder, through the reader's io; none when it cannot be listed. */
  const homeNames = (): string[] => {
    try {
      return io.list(home).map((d) => d.name);
    } catch {
      return [];
    }
  };

  /** ~/.claude, every ~/.claude_* folder, and the server's own config folder. */
  const configFolders = (): string[] => {
    const out: string[] = [];
    const add = (p: string) => {
      const real = realOf(p);
      if (real && isDir(real) && !out.some((o) => fold(realOf(o) ?? o) === fold(real))) out.push(resolve(p));
    };
    add(join(home, ".claude"));
    const names = homeNames()
      .filter((n) => n.startsWith(".claude_"))
      .sort();
    for (const n of names) if (existsSync(join(home, n, "settings.json"))) add(join(home, n));
    if (configDir) add(configDir);
    return out;
  };

  /** The denied set, by realpath: the secret store, SSH, and each config folder's own root, credentials and session
   * folders. */
  const deniedSet = () => {
    const exact: string[] = [];
    const prefix: string[] = [];
    for (const p of [join(home, ".secrets"), join(home, ".ssh")]) prefix.push(realOf(p) ?? resolve(p));
    const configs = homeNames()
      .filter((n) => n === ".claude" || n.startsWith(".claude_"))
      .map((n) => join(home, n));
    if (configDir) configs.push(configDir);
    for (const c of configs) {
      const real = realOf(c) ?? resolve(c);
      exact.push(real, join(real, "history.jsonl"), join(real, ".credentials.json"));
      for (const d of CONFIG_DENIED) prefix.push(join(real, d));
    }
    return { exact, prefix };
  };
  let denied = deniedSet();
  const isDenied = (real: string) =>
    denied.exact.some((e) => fold(e) === fold(real)) || denied.prefix.some((p) => under(real, p)) || (fold(dirname(real)) === fold(homeReal) && basename(real).startsWith(".claude.json"));

  const projectRoots = () => roots.map((r) => realOf(r) ?? resolve(r));
  let rootsReal = projectRoots();
  const inReach = (real: string) => under(real, homeReal) || rootsReal.some((r) => under(real, r));

  /** A small file the reader parses — only the files CONTRACT names: its JSON, null when it is absent, and why it was
   * not read when it exists and fails. The cause never quotes the file: a parse error's message carries a piece of it. */
  const readJsonOf = (path: string): { value: unknown; failed: string | null } => {
    let text: string;
    try {
      text = io.read(path, TEXT_MAX).toString("utf8");
    } catch (e) {
      const code = (e as NodeJS.ErrnoException | null)?.code;
      if (code === "ENOENT" || code === "ENOTDIR") return { value: null, failed: null };
      return { value: null, failed: whyNot(e, "file") };
    }
    try {
      return { value: JSON.parse(text), failed: null };
    } catch {
      return { value: null, failed: "в нём ошибка синтаксиса JSON" };
    }
  };
  const readJson = (path: string): unknown => readJsonOf(path).value;

  function readSources(): Source[] {
    const out: Source[] = [];
    const configReal = configDir ? realOf(configDir) : null;
    const foldersOf = (keys: readonly string[], at: (k: string) => string, label: (k: string) => string, prefix = "") =>
      keys.flatMap((k) => (isDir(at(k)) ? [[`${prefix}${k}`, { label: label(k), path: at(k) }] as const] : []));
    const used = new Set<string>();
    for (const c of configFolders()) {
      const user = fold(resolve(c)) === fold(resolve(home, ".claude"));
      const raw = basename(c).replace(/^\.claude_?/, "") || basename(c);
      let name = raw.replace(/[:/\\]/g, "-");
      for (let k = 2; used.has(name); k++) name = `${raw}-${k}`;
      used.add(name);
      out.push({
        id: user ? "user" : `account:${name}`,
        kind: user ? "user" : "account",
        label: display(c),
        path: display(c),
        configEnv: configReal !== null && fold(realOf(c) ?? c) === fold(configReal),
        root: c,
        folders: new Map(foldersOf(CONFIG_FOLDERS, (k) => join(c, k), (k) => k)),
      });
    }
    const seen = new Set<string>();
    for (const run of discover(roots)) {
      if (seen.has(fold(run.projectDir))) continue;
      seen.add(fold(run.projectDir));
      const p = run.projectDir;
      const repo = existsSync(join(p, "skills", "fsloop", "SKILL.md"));
      out.push({
        id: `project:${run.project.replace(/[:/\\]/g, "~")}`,
        kind: "project",
        label: run.project,
        path: display(p),
        configEnv: false,
        root: p,
        folders: new Map([
          ...foldersOf(PROJECT_FOLDERS, (k) => join(p, ".claude", k), (k) => `.claude/${k}`),
          ...(repo ? foldersOf(REPO_FOLDERS, (k) => join(p, k), (k) => k, "repo-") : []),
        ]),
      });
    }
    for (const plugin of enabledPlugins()) {
      const skills = join(plugin.installPath, "skills");
      out.push({ id: `plugin:${plugin.name}`, kind: "plugin", label: plugin.version ? `${plugin.name} ${plugin.version}` : plugin.name, path: display(plugin.installPath), configEnv: false, root: plugin.installPath, config: plugin.config, folders: new Map(isDir(skills) ? [["skills", { label: "skills", path: skills }]] : []) });
    }
    return out;
  }

  interface Plugin {
    name: string;
    key: string;
    version: string | null;
    sha: string | null;
    installPath: string;
    enabled: boolean;
    /** The config folder whose settings name it. */
    config: string;
  }

  /** Every plugin an installed_plugins.json names with an installPath on disk, and whether its config's settings enable
   * it. Only the name, version, commit and path are taken from the file, and only `enabledPlugins` from the settings. */
  function plugins(): Plugin[] {
    const out: Plugin[] = [];
    for (const c of configFolders()) {
      const installed = readJson(join(c, "plugins", "installed_plugins.json")) as { plugins?: Record<string, { installPath?: unknown; version?: unknown; gitCommitSha?: unknown }[]> } | null;
      const settings = readJson(join(c, "settings.json")) as { enabledPlugins?: Record<string, unknown> } | null;
      const enabled = settings?.enabledPlugins ?? {};
      for (const [key, entries] of Object.entries(installed?.plugins ?? {})) {
        const e = Array.isArray(entries) ? entries[0] : null;
        if (!e || typeof e.installPath !== "string" || !isDir(e.installPath)) continue;
        out.push({ name: key.split("@")[0], key, version: typeof e.version === "string" ? e.version : null, sha: typeof e.gitCommitSha === "string" ? e.gitCommitSha : null, installPath: e.installPath, enabled: enabled[key] === true, config: c });
      }
    }
    return out;
  }

  const enabledPlugins = (): Plugin[] => {
    const by = new Map<string, Plugin>();
    for (const p of plugins()) if (p.enabled && !by.has(p.name)) by.set(p.name, p);
    return [...by.values()];
  };

  let sources: Source[] = readSources();

  /** The dot folders a source lives in, by realpath: each config folder, each project's .claude, and ~/.agents, where
   * skills are installed. Below them, and anywhere else, a name starting with «.» is never reached. */
  const dotRootsOf = (): string[] =>
    [join(home, ".agents"), ...sources.flatMap((s) => (s.kind === "user" || s.kind === "account" ? [s.root] : s.kind === "project" ? [join(s.root, ".claude")] : []))].map((p) => realOf(p) ?? resolve(p));
  let dotRoots = dotRootsOf();
  /** No segment of `real` below the root it lies in starts with «.». */
  const dotFree = (real: string): boolean => {
    const bases = [...dotRoots, homeReal, ...rootsReal].filter((b) => under(real, b));
    if (!bases.length) return true;
    const base = bases.reduce((a, b) => (b.length > a.length ? b : a));
    return !real
      .slice(base.length)
      .split(/[\\/]/)
      .some((s) => s.startsWith("."));
  };

  /** The hops of a link and where it leads; `visited` holds the realpaths the walk passed, so a cycle stops there. */
  function follow(path: string, visited: readonly string[]): Link {
    const chain: string[] = [];
    let cur = path;
    for (let i = 0; i <= HOPS_MAX; i++) {
      let st;
      try {
        st = lstatSync(cur);
      } catch {
        break;
      }
      if (!st.isSymbolicLink()) break;
      const t = linkTarget(cur);
      cur = isAbsolute(t) ? t : resolve(dirname(cur), t);
      chain.push(cur);
    }
    const real = realOf(path);
    const shown = chain.map(display);
    if (!real) return { chain: shown, real: null, followed: false, broken: true, cause: null };
    if (chain.length > HOPS_MAX) return { chain: shown, real, followed: false, broken: false, cause: CAUSE.hops };
    if (visited.some((v) => under(v, real))) return { chain: shown, real, followed: false, broken: false, cause: CAUSE.cycle };
    if (!inReach(real)) return { chain: shown, real, followed: false, broken: false, cause: CAUSE.outside };
    if (!dotFree(real)) return { chain: shown, real, followed: false, broken: false, cause: CAUSE.dot };
    if (isDenied(real)) return { chain: shown, real, followed: false, broken: false, cause: CAUSE.denied };
    return { chain: shown, real, followed: true, broken: false, cause: null };
  }

  /** `<source>:<path>` → the source and the path's segments, each checked before anything is touched. A malformed
   * address is 400; a well-formed one through a dot name is refused as CONTRACT refuses a file, 403 with its cause. */
  function parse(at: string, what: "dir" | "file"): { source: Source; segs: string[] } | Refusal {
    const m = /^(user):([\s\S]*)$/.exec(at) ?? /^(account|project|plugin):([^:/\\]+):([\s\S]*)$/.exec(at);
    if (!m) return refuse(400, "Недопустимый адрес", "адрес — источник и путь в нём: user:skills/<имя>");
    const id = m[1] === "user" ? "user" : `${m[1]}:${m[2]}`;
    const rel = m[1] === "user" ? m[2] : m[3];
    const segs = rel.split("/");
    if (segs.length > DEPTH_MAX) return refuse(400, "Недопустимый адрес", `путь глубже ${DEPTH_MAX} папок`);
    for (const s of segs) {
      if (s === "" || s === "." || s === "..") return refuse(400, "Недопустимый адрес", "в пути пустая часть, «.» или «..»");
      if (/[\\:\0]/.test(s)) return refuse(400, "Недопустимый адрес", "в имени «\\», «:» или нулевой символ");
    }
    if (segs.some((s) => s.startsWith("."))) return refuse(403, what === "file" ? "Файл не показывается" : "Папка не показывается", CAUSE.dotName);
    const source = sources.find((s) => s.id === id);
    if (!source) return refuse(404, `Источник ${id} не найден`);
    return { source, segs };
  }

  /** The realpath a path inside a source leads to, walked a segment at a time; every link checked on the way. */
  function walk(source: Source, segs: string[], what: "dir" | "file"): { path: string; visited: string[] } | Refusal {
    const folder = source.folders.get(segs[0]);
    if (!folder) return refuse(404, `Папка ${segs[0]} не найдена`);
    const start = realOf(folder.path);
    if (!start) return refuse(404, `Папка ${segs[0]} не найдена`);
    // the source's own folder may itself be a link (a junction ~/.claude/skills, a plugin's installPath): it is held to
    // the reach a link is, or to its own config folder, which the server was told of — a plugin's, the one that names it
    const own = source.kind === "user" || source.kind === "account" ? realOf(source.root) : source.config ? realOf(source.config) : null;
    if (!inReach(start) && !(own && under(start, own))) return refuse(403, "Папка не показывается", CAUSE.outside);
    if (isDenied(start)) return refuse(403, "Папка не показывается", CAUSE.denied);
    if (!dotFree(start)) return refuse(403, "Папка не показывается", CAUSE.dot);
    let cur = start;
    const visited = [cur];
    for (let i = 1; i < segs.length; i++) {
      const last = i === segs.length - 1;
      const noun = last && what === "file" ? "Файл" : "Папка";
      const p = join(cur, segs[i]);
      const named = refusedName(segs[i]);
      if (named) return refuse(403, `${noun} не показывается`, named);
      let st;
      try {
        st = lstatSync(p);
      } catch {
        return refuse(404, noun === "Файл" ? `Файл ${segs[i]} не найден` : `Папка ${segs[i]} не найдена`);
      }
      if (st.isSymbolicLink()) {
        const link = follow(p, visited);
        if (link.broken) return refuse(404, noun === "Файл" ? `Файл ${segs[i]} не найден` : `Папка ${segs[i]} не найдена`, "ссылка никуда не ведёт");
        if (!link.followed || !link.real) return refuse(403, `${noun} не показывается`, link.cause ?? CAUSE.outside);
        cur = link.real;
      } else cur = p;
      if (isDenied(cur)) return refuse(403, `${noun} не показывается`, CAUSE.denied);
      if (!last) visited.push(cur);
    }
    return { path: cur, visited };
  }

  function entryOf(dir: string, d: Dirent, visited: readonly string[]): EnvEntry {
    const p = join(dir, d.name);
    let st;
    try {
      st = lstatSync(p);
    } catch {
      return { name: d.name, kind: "file", target: null, chain: [], targetKind: null, followed: false, broken: true, size: null, mtime: null };
    }
    const mtime = st.mtime.toISOString();
    if (st.isSymbolicLink()) {
      const link = follow(p, visited);
      const targetKind = link.followed && link.real ? (isDir(link.real) ? "dir" : "file") : null;
      const target = link.chain.length ? link.chain[link.chain.length - 1] : null;
      const refused = link.cause ?? (targetKind === "file" ? refusedName(basename(link.real ?? "")) : null);
      return { name: d.name, kind: "link", target, chain: link.chain, targetKind, followed: link.followed && !(targetKind === "file" && refused), broken: link.broken, size: null, mtime, ...(refused ? { refused } : {}) };
    }
    if (st.isDirectory()) {
      const refused = isDenied(p) ? CAUSE.denied : null;
      return { name: d.name, kind: "dir", target: null, chain: [], targetKind: null, followed: false, broken: false, size: null, mtime, ...(refused ? { refused } : {}) };
    }
    const refused = refusedName(d.name);
    return { name: d.name, kind: "file", target: null, chain: [], targetKind: null, followed: false, broken: false, size: st.size, mtime, ...(refused ? { refused } : {}) };
  }

  const opensAsDir = (e: EnvEntry) => e.kind === "dir" || e.targetKind === "dir";

  function dir(at: string): EnvAnswer<EnvDir> {
    const parsed = parse(at, "dir");
    if ("status" in parsed) return parsed;
    const walked = walk(parsed.source, parsed.segs, "dir");
    if ("status" in walked) return walked;
    const name = parsed.segs[parsed.segs.length - 1];
    if (!isDir(walked.path)) return refuse(400, `${name} — не папка`);
    let all: Dirent[];
    try {
      all = io.list(walked.path);
    } catch (e) {
      return refuse(404, `Папка ${name} не прочитана`, whyNot(e, "dir"));
    }
    const visited = [...walked.visited, walked.path];
    const shown = all.filter((d) => !d.name.startsWith("."));
    // a link sorts by its target's kind, so each link is read before the sort — links are few; every other entry sorts
    // by its Dirent and is stat'ed only when it is among the shown
    const links = new Map(shown.filter((d) => d.isSymbolicLink()).map((d) => [d.name, entryOf(walked.path, d, visited)]));
    const opens = (d: Dirent) => {
      const link = links.get(d.name);
      return d.isDirectory() || (link !== undefined && opensAsDir(link));
    };
    const entries = shown
      .sort((a, b) => Number(opens(b)) - Number(opens(a)) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
      .slice(0, DIR_MAX)
      .map((d) => links.get(d.name) ?? entryOf(walked.path, d, visited));
    return { status: 200, body: { entries, hiddenDot: all.length - shown.length, more: Math.max(0, shown.length - DIR_MAX) } };
  }

  /** The first byte at or before `at` that starts a UTF-8 character. */
  const charStart = (bytes: Buffer, at: number) => {
    let i = Math.min(at, bytes.length);
    while (i > 0 && i < bytes.length && (bytes[i] & 0xc0) === 0x80) i--;
    return i;
  };

  function file(at: string): EnvAnswer<EnvFile> {
    const parsed = parse(at, "file");
    if ("status" in parsed) return parsed;
    if (parsed.segs.length < 2) return refuse(400, "Недопустимый адрес", "адрес называет папку, а не файл");
    const walked = walk(parsed.source, parsed.segs, "file");
    if ("status" in walked) return walked;
    const name = parsed.segs[parsed.segs.length - 1];
    const real = walked.path;
    const named = refusedName(basename(real));
    if (named) return refuse(403, "Файл не показывается", named);
    let st;
    try {
      st = statSync(real);
    } catch {
      return refuse(404, `Файл ${name} не найден`);
    }
    if (!st.isFile()) return refuse(400, `${name} — не файл`);
    const base = { size: st.size, mtime: st.mtime.toISOString(), masked: 0, truncated: false };
    if (BINARY_EXT.has(extname(real).toLowerCase()) || BINARY_EXT.has(extname(name).toLowerCase())) return { status: 200, body: { ...base, text: null, binary: true } };
    let bytes: Buffer;
    try {
      bytes = io.read(real, Math.min(st.size, TEXT_MAX + READ_PAST));
    } catch (e) {
      return refuse(404, `Файл ${name} не прочитан`, whyNot(e, "file"));
    }
    if (bytes.subarray(0, SNIFF).includes(0)) return { status: 200, body: { ...base, text: null, binary: true } };
    // masked past the cap, then cut at it: a secret the cap cuts leaves as its mask, never as a prefix (cand-2)
    const decoder = new TextDecoder("utf-8");
    const whole = decoder.decode(bytes);
    const truncated = st.size > TEXT_MAX;
    const { text, masked } = maskSecrets(whole, truncated ? decoder.decode(bytes.subarray(0, charStart(bytes, TEXT_MAX))).length : whole.length);
    return { status: 200, body: { ...base, text, masked, truncated, binary: false } };
  }

  // ── STATUS ────────────────────────────────────────────────────────────────────────────────────

  const isFile = (p: string) => {
    try {
      return statSync(p).isFile();
    } catch {
      return false;
    }
  };
  const same = (a: string | null, b: string | null) => a !== null && b !== null && fold(a) === fold(b);
  /** The text of a small file the checks read — a SKILL.md's head, a VERSION — or null. */
  const readText = (path: string, max = 4096): string | null => {
    try {
      return io.read(path, max).toString("utf8");
    } catch {
      return null;
    }
  };
  /** A SKILL.md's frontmatter `name` and `version` (a version may sit under `metadata:`). */
  const skillHead = (dir: string): { name: string | null; version: string | null } | null => {
    const text = readText(join(dir, "SKILL.md"));
    if (text === null) return null;
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
    return { name: /^name:\s*["']?([^"'\r\n]+?)["']?\s*$/m.exec(head)?.[1] ?? null, version: /^\s*version:\s*["']?([\w.+-]+)/m.exec(head)?.[1] ?? null };
  };
  const word = (text: string | null) => (text && /^[\w.+-]{1,32}$/.test(text.trim()) ? text.trim() : null);

  /** a newer than b, by their dotted numbers. */
  function newer(a: string, b: string): boolean {
    const pa = a.split(/[.+-]/).map((x) => Number.parseInt(x, 10));
    const pb = b.split(/[.+-]/).map((x) => Number.parseInt(x, 10));
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = Number.isNaN(pa[i]) ? 0 : (pa[i] ?? 0);
      const y = Number.isNaN(pb[i]) ? 0 : (pb[i] ?? 0);
      if (x !== y) return x > y;
    }
    return false;
  }

  /** A commit's parents, read from its loose object; null when the object is not loose (packed, or absent). */
  function parentsOf(common: string, sha: string): string[] | null {
    try {
      const text = inflateSync(io.read(join(common, "objects", sha.slice(0, 2), sha.slice(2)), 64 * 1024)).toString("utf8");
      if (!text.startsWith("commit ")) return null;
      const head = text.slice(text.indexOf("\0") + 1).split("\n\n")[0];
      return [...head.matchAll(/^parent ([0-9a-f]{40})$/gm)].map((m) => m[1]);
    } catch {
      return null;
    }
  }

  /** `from`'s history holds `to`, walked through loose commits only, at most WALK_MAX of them. */
  function reaches(common: string, from: string, to: string): boolean {
    const seen = new Set<string>();
    const queue = [from];
    while (queue.length && seen.size < WALK_MAX) {
      const sha = queue.shift() as string;
      if (seen.has(sha)) continue;
      seen.add(sha);
      const parents = parentsOf(common, sha);
      if (!parents) continue;
      if (parents.includes(to)) return true;
      queue.push(...parents);
    }
    return false;
  }

  /** The repo's HEAD and where origin's branch stands from it, from .git's own files — no git process. */
  function gitHead(root: string): { sha: string; origin: "same" | "ahead" | "behind" | "apart" | null } | null {
    let gitDir = join(root, ".git");
    if (isFile(gitDir)) {
      const to = /^gitdir:\s*(.+)$/m.exec(readText(gitDir) ?? "")?.[1]?.trim();
      if (!to) return null;
      gitDir = resolve(root, to);
    }
    const common = isFile(join(gitDir, "commondir")) ? resolve(gitDir, (readText(join(gitDir, "commondir")) ?? ".").trim()) : gitDir;
    const head = (readText(join(gitDir, "HEAD")) ?? "").trim();
    const refOf = (ref: string): string | null => {
      const loose = (readText(join(common, ...ref.split("/")), 128) ?? "").trim();
      if (/^[0-9a-f]{40}$/.test(loose)) return loose;
      const packed = readText(join(common, "packed-refs"), PACKED_REFS_MAX) ?? "";
      return new RegExp(`^([0-9a-f]{40}) ${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m").exec(packed)?.[1] ?? null;
    };
    const ref = /^ref:\s*(\S+)$/.exec(head)?.[1] ?? null;
    const sha = ref ? refOf(ref) : /^[0-9a-f]{40}$/.test(head) ? head : null;
    if (!sha) return null;
    const origin = ref?.startsWith("refs/heads/") ? refOf(`refs/remotes/origin/${ref.slice("refs/heads/".length)}`) : null;
    return { sha, origin: origin === null ? null : origin === sha ? "same" : reaches(common, sha, origin) ? "ahead" : reaches(common, origin, sha) ? "behind" : "apart" };
  }

  /** Where the branch stands against origin's, as the fsloop row says it; nothing when they are one commit. */
  const ORIGIN_WORD = { ahead: "есть неотправленные коммиты", behind: "отстаёт от origin", apart: "расходится с origin" } as const;

  interface Hook extends EnvHook {
    onFailure: string | null;
    /** The settings file's realpath: an account's settings.json may be a link to ~/.claude's. */
    owner: string;
  }

  /** A settings file that exists but could not be read: its display path, why, and its realpath. */
  interface Unread {
    settings: string;
    cause: string;
    real: string;
  }

  const SCRIPT = /(?:"[^"]*?\.(?:mjs|cjs|js|ts|py|ps1|cmd|bat|exe|sh)"|'[^']*?\.(?:mjs|cjs|js|ts|py|ps1|cmd|bat|exe|sh)'|[^\s"']+\.(?:mjs|cjs|js|ts|py|ps1|cmd|bat|exe|sh))(?=[\s"']|$)/g;
  const PROJECT_DIR = /^(?:\$\{?CLAUDE_PROJECT_DIR\}?|%CLAUDE_PROJECT_DIR%)/;

  /** The hooks each settings file registers: event, matcher and the script path a command runs — nothing else; how many
   * are registered in all, the ones that name no script file among them; and the settings files that exist but could not
   * be read, with why. */
  function readHooks(): { hooks: Hook[]; registered: number; unread: Unread[] } {
    let registered = 0;
    const unread: Unread[] = [];
    const files: { path: string; owner: string; project: string | null }[] = [];
    for (const s of sources)
      if (s.kind === "user" || s.kind === "account") for (const n of ["settings.json", "settings.local.json"]) files.push({ path: join(s.root, n), owner: s.root, project: null });
    for (const s of sources) if (s.kind === "project") for (const n of ["settings.json", "settings.local.json"]) files.push({ path: join(s.root, ".claude", n), owner: s.root, project: s.root });
    const projectsAll = sources.filter((s) => s.kind === "project").map((s) => s.root);
    const done = new Set<string>();
    const out: Hook[] = [];
    for (const f of files) {
      const real = realOf(f.path);
      if (!real || done.has(fold(real))) continue;
      done.add(fold(real));
      const read = readJsonOf(f.path);
      if (read.failed) unread.push({ settings: display(f.path), cause: read.failed, real });
      const settings = read.value as { hooks?: Record<string, unknown> } | null;
      for (const [event, groups] of Object.entries(settings?.hooks ?? {})) {
        if (!Array.isArray(groups)) continue;
        for (const g of groups as { matcher?: unknown; hooks?: unknown }[]) {
          const matcher = typeof g?.matcher === "string" && g.matcher !== "" ? g.matcher : null;
          for (const h of Array.isArray(g?.hooks) ? (g.hooks as { command?: unknown; onFailure?: unknown }[]) : []) {
            registered++;
            const command = typeof h?.command === "string" ? h.command.replace(/\\+/g, "/") : "";
            for (const token of command.match(SCRIPT) ?? []) {
              const raw = token.replace(/^["']|["']$/g, "");
              if (!/[/]/.test(raw)) continue;
              const expand = (dir: string) => resolve(raw.replace(PROJECT_DIR, dir.replace(/\\/g, "/")).replace(/^(?:~|\$\{?HOME\}?|%USERPROFILE%)(?=\/)/, home.replace(/\\/g, "/")));
              const perProject = PROJECT_DIR.test(raw);
              const paths = perProject ? (f.project ? [expand(f.project)] : projectsAll.map(expand)) : [expand("")];
              const shownPath = perProject && !f.project ? raw : display(paths[0]);
              const exists = paths.length > 0 && paths.every(isFile);
              const hook: Hook = { settings: display(f.path), event, matcher, script: shownPath, exists, at: exists && paths.length === 1 ? addressOf(paths[0]) : null, onFailure: typeof h?.onFailure === "string" ? h.onFailure : null, owner: real };
              if (!out.some((o) => o.settings === hook.settings && o.event === event && o.matcher === matcher && o.script === hook.script)) out.push(hook);
            }
          }
        }
      }
    }
    return { hooks: out, registered, unread };
  }

  /** A file's tree address, when it lies in a source's folder and its path has no dot segment. */
  function addressOf(path: string): string | null {
    for (const s of sources)
      for (const [key, f] of s.folders) {
        if (!under(path, f.path) || fold(path) === fold(f.path)) continue;
        const rel = path.slice(resolve(f.path).length + 1).split(/[\\/]/);
        if (rel.some((seg) => seg.startsWith("."))) continue;
        return `${s.id}:${[key, ...rel].join("/")}`;
      }
    return null;
  }

  const configs = () => sources.filter((s) => s.kind === "user" || s.kind === "account");
  const projectSources = () => sources.filter((s) => s.kind === "project");
  const check = (name: string, ok: boolean, cause: string | null = null): EnvCheck => ({ name, ok, cause: ok ? null : cause });
  /** One check over every config folder: ok when each passes; the cause names those that fail. */
  const overConfigs = (name: string, fails: string[], what: string): EnvCheck => check(name, fails.length === 0, `${fails.join(", ")}: ${what}`);
  const inProjects = (n: number) => `в ${n} ${plural(n, ["проекте", "проектах", "проектах"])}`;

  /** Places that find the same copy in the same state are one: their names joined. A place may carry `folded`, the path
   * its line shows when it joins others — «<проект>/.claude/skills/impeccable» for each project's own copy. */
  function grouped(places: (EnvPlace & { key: string; folded?: string })[]): EnvPlace[] {
    const by = new Map<string, EnvPlace & { key: string; folded?: string; names: string[] }>();
    for (const p of places) {
      const k = `${p.key}|${p.state}`;
      const g = by.get(k);
      if (g) {
        if (!g.names.includes(p.who)) g.names.push(p.who);
      } else by.set(k, { ...p, names: [p.who] });
    }
    return [...by.values()].map((g) => ({ who: g.names.join(", "), path: g.names.length > 1 && g.folded ? g.folded : g.path, chain: g.chain, version: g.version, ...(g.program ? { program: g.program } : {}), state: g.state }));
  }

  const link = (p: string) => (existsSync(p) || isLinkAt(p) ? follow(p, []) : null);
  function isLinkAt(p: string) {
    try {
      return lstatSync(p).isSymbolicLink();
    } catch {
      return false;
    }
  }

  function fsloopDep(hooks: Hook[], unread: Unread[]): EnvDep {
    const repo = projectSources().find((s) => s.folders.has("repo-skills")) ?? null;
    const repoReal = (k: string) => (repo ? realOf(join(repo.root, k)) : null);
    const places: (EnvPlace & { key: string })[] = [];
    const fails = { skill: [] as string[], agents: [] as string[], hooks: [] as string[], guard: [] as string[], guardUnread: [] as string[] };
    /** The first problem met, and the step that clears it. */
    let cause: { text: string; step: string } | null = null;
    for (const c of configs()) {
      const skill = join(c.root, "skills", "fsloop");
      const l = link(skill);
      const real = realOf(skill);
      const head = real ? skillHead(real) : null;
      const why = !real ? "нет skills/fsloop" : !head ? "нет SKILL.md в skills/fsloop" : head.name !== "fsloop" ? "skills/fsloop — не навык fsloop" : repo && !same(real, repoReal(join("skills", "fsloop"))) ? "skills/fsloop не ведёт в репозиторий" : null;
      if (why) fails.skill.push(c.label);
      const agents = !repo || same(realOf(join(c.root, "agents", "fsloop")), repoReal("agents"));
      const hooksOk = !repo || same(realOf(join(c.root, "hooks", "fsloop")), repoReal("hooks"));
      const own = ["settings.json", "settings.local.json"].map((n) => realOf(join(c.root, n)));
      const guard = hooks.some((h) => own.some((o) => same(o, h.owner)) && h.event === "PreToolUse" && /spike-guard\.mjs$/.test(h.script) && h.onFailure === "block");
      // a settings file of this account that could not be read hides its hooks: the guard is unknown, not absent
      const unreadOwn = guard ? null : (unread.find((u) => own.some((o) => same(o, u.real))) ?? null);
      if (!agents) fails.agents.push(c.label);
      if (!hooksOk) fails.hooks.push(c.label);
      if (!guard) (unreadOwn ? fails.guardUnread : fails.guard).push(c.label);
      const state: EnvState = !real ? "missing" : why || !agents || !hooksOk || !guard ? "broken" : "installed";
      const install = (text: string) => ({ text: `${c.label}: ${text}`, step: STEP.installFsloop });
      cause ??= why
        ? install(why)
        : !agents
          ? install("agents/fsloop не ведёт в репозиторий")
          : !hooksOk
            ? install("hooks/fsloop не ведёт в репозиторий")
            : unreadOwn
              ? { text: `${unreadOwn.settings} не прочитан: ${unreadOwn.cause}`, step: STEP.settings }
              : !guard
                ? install("spike-guard не зарегистрирован на PreToolUse с onFailure: block")
                : null;
      // one place per account: each reaches the repo by its own chain of links
      places.push({ key: c.root, who: c.label, path: real ? display(real) : null, chain: l?.chain ?? [], version: null, state });
    }
    const own = repo ? projectSources().filter((p) => p !== repo && (existsSync(join(p.root, ".claude", "skills", "fsloop")) || existsSync(join(p.root, ".claude", "agents", "fsloop")))) : [];
    for (const p of own) places.push({ key: `own:${p.root}`, who: p.label, path: display(join(p.root, ".claude", "skills", "fsloop")), chain: [], version: null, state: "outdated" });
    const state = worstState(places.map((p) => p.state));
    const head = repo ? gitHead(repo.root) : null;
    const at = repo ? `${repo.id}:repo-skills/fsloop` : sources.find((s) => s.kind === "user")?.folders.has("skills") && existsSync(join(home, ".claude", "skills", "fsloop")) ? "user:skills/fsloop" : null;
    return {
      id: "fsloop",
      state,
      version: head ? [`коммит ${head.sha.slice(0, 7)}`, head.origin && head.origin !== "same" ? ORIGIN_WORD[head.origin] : null].filter(Boolean).join(" · ") : null,
      cause: state === "installed" ? null : (cause?.text ?? (own.length ? `${inProjects(own.length)} своя копия` : null)),
      step: state === "installed" ? null : cause ? cause.step : own.length ? STEP.ownFsloop : null,
      recordedIn: head && repo ? display(join(repo.root, ".git")) : null,
      at,
      places: grouped(places),
      checks: [
        overConfigs("skills/fsloop ведёт в репозиторий", fails.skill, "не ведёт"),
        overConfigs("agents/fsloop ведёт в agents/ репозитория", fails.agents, "не ведёт"),
        overConfigs("hooks/fsloop ведёт в hooks/ репозитория", fails.hooks, "не ведёт"),
        check(
          "хук fsloop spike-guard стоит на PreToolUse и при сбое блокирует (onFailure: block)",
          fails.guard.length + fails.guardUnread.length === 0,
          [fails.guard.length ? `${fails.guard.join(", ")}: не зарегистрирован` : null, fails.guardUnread.length ? `${fails.guardUnread.join(", ")}: файл настроек не прочитан` : null].filter(Boolean).join("; "),
        ),
        { ...check("в проектах нет своей копии fsloop", own.length === 0, `${inProjects(own.length)}: ${own.map((p) => p.label).join(", ")}`), shownIn: "places" },
      ],
    };
  }

  /** A copy's scripts/VERSION is the version of its program, the `impeccable` command its scripts run: «программа 0.1.16».
   * The skill's own version is another scale, «навык 4.7.0»; each says which it is (p1-assess-craft-env#craft-5). */
  const programWord = (version: string | null) => (version ? `программа ${version}` : null);
  /** A place's copy on both scales, each in its own field: the reader's place line says the skill's, the program's waits
   * behind «Подробнее» (p4-review-critic-craft-2#craft-22). */
  const copyVersions = (copy: { skill: string | null; version: string | null }) => ({ version: copy.skill ? `навык ${copy.skill}` : null, program: copy.version });

  /** One copy of impeccable: its realpath, versions and what a launch needs of it. */
  function impeccableCopy(dir: string) {
    const real = realOf(dir);
    if (!real) return null;
    const head = skillHead(real);
    const version = word(readText(join(real, "scripts", "VERSION"), 64));
    const launcher = isFile(join(real, "scripts", "impeccable"));
    const broken = !head || head.name !== "impeccable" ? "нет SKILL.md" : !launcher ? "нет scripts/impeccable" : !version ? "нет scripts/VERSION" : null;
    return { real, skill: head?.version ?? null, version, broken };
  }

  function impeccableDep(): EnvDep {
    const userCopy = configs()
      .map((c) => ({ c, copy: impeccableCopy(join(c.root, "skills", "impeccable")) }))
      .find((x) => x.copy);
    const places: (EnvPlace & { key: string; folded?: string })[] = [];
    const old: { label: string; version: string; locked: boolean }[] = [];
    let broken: string | null = null;
    const latest = word(((readJson(join(home, ".impeccable", "update-check.json")) as { latestVersion?: unknown } | null)?.latestVersion as string | undefined) ?? null);
    /** A copy whose skill is behind the release is «устарел» wherever a launch finds it (p2-assess-craft-env#craft-1). */
    const behindLatest = (copy: { skill: string | null }) => copy.skill !== null && latest !== null && newer(latest, copy.skill);
    const projects = projectSources();
    for (const p of projects.length ? projects : [null]) {
      const own = p ? impeccableCopy(join(p.root, ".claude", "skills", "impeccable")) : null;
      if (own && p) {
        const behind = own.version !== null && userCopy?.copy?.version != null && newer(userCopy.copy.version, own.version);
        if (behind) {
          const lock = readJson(join(p.root, "skills-lock.json")) as { skills?: Record<string, unknown> } | null;
          old.push({ label: p.label, version: own.version ?? "", locked: Boolean(lock?.skills && "impeccable" in lock.skills) });
        }
        if (own.broken) broken ??= `${p.label}: ${own.broken}`;
        // each project holds its own copy at the same place in it: copies at one version fold into one line, which names
        // that place once, «<проект>/.claude/skills/impeccable» (p1-verdict-critic-craft-verdict-2#craft-3)
        places.push({
          key: `project:${own.skill ?? ""}|${own.version ?? ""}`,
          who: p.label,
          path: display(join(p.root, ".claude", "skills", "impeccable")),
          folded: "<проект>/.claude/skills/impeccable",
          chain: [],
          ...copyVersions(own),
          state: own.broken ? "broken" : behind || behindLatest(own) ? "outdated" : "installed",
        });
        continue;
      }
      for (const c of configs()) {
        const path = join(c.root, "skills", "impeccable");
        const copy = impeccableCopy(path);
        if (!copy) {
          places.push({ key: `none:${c.root}`, who: p?.label ?? c.label, path: null, chain: [], version: null, state: "missing" });
          continue;
        }
        if (copy.broken) broken ??= `${c.label}: ${copy.broken}`;
        places.push({ key: copy.real, who: p?.label ?? c.label, path: display(userCopy?.c === c ? path : join(userCopy?.c.root ?? c.root, "skills", "impeccable")), chain: link(join(userCopy?.c.root ?? c.root, "skills", "impeccable"))?.chain ?? [], ...copyVersions(copy), state: copy.broken ? "broken" : behindLatest(copy) ? "outdated" : "installed" });
      }
    }
    const skill = userCopy?.copy?.skill ?? null;
    const behindRelease = skill !== null && latest !== null && newer(latest, skill);
    const engineVersion = userCopy?.copy?.version ?? null;
    const engine = engineVersion !== null && [join(home, ".impeccable", "bin", engineVersion, "impeccable.exe"), join(home, ".impeccable", "bin", engineVersion, "impeccable")].some(isFile);
    let state = worstState(places.map((p) => p.state));
    if (state === "installed" && behindRelease) state = "outdated";
    const lock = readJson(join(home, ".agents", ".skill-lock.json")) as { skills?: Record<string, unknown> } | null;
    const stored = Boolean(lock?.skills && "impeccable" in lock.skills);
    const userAt = userCopy ? (userCopy.c.kind === "user" ? "user" : userCopy.c.id) : null;
    return {
      id: "impeccable",
      state,
      // the skill's version and the engine's are two scales: each says which it is
      version: skill ? `навык ${skill}${behindRelease ? `, вышла ${latest}` : ""}` : programWord(engineVersion),
      // the copies' program version is the reader's, behind «Подробнее»: no second scale here (p2-verdict-critic-craft-verdict#craft-4)
      cause: broken ?? (old.length ? `${inProjects(old.length)} копия старее` : state === "missing" ? "ни один запуск его не находит" : null),
      step: state === "installed" ? null : broken ? STEP.reinstall : state === "missing" ? STEP.installImpeccable : behindRelease || old.length ? updateStep(behindRelease, stored, old.length && userCopy ? { locked: old.every((o) => o.locked), from: display(join(userCopy.c.root, "skills", "impeccable")) } : null) : null,
      recordedIn: stored ? display(join(home, ".agents", ".skill-lock.json")) : null,
      at: userAt ? `${userAt}:skills/impeccable` : null,
      places: grouped(places).sort((a, b) => Number(b.state !== "installed") - Number(a.state !== "installed")),
      checks: [
        check("scripts/impeccable и scripts/VERSION на месте", !broken, broken),
        engineVersion ? { name: `программа ${engineVersion} скачана`, ok: true, cause: engine ? null : "программа скачается при первом запуске" } : check("программа", false, "нет scripts/VERSION"),
        { ...check(`версия навыка не ниже вышедшей${latest ? ` (${latest})` : ""}`, !behindRelease, `установлена ${skill}`), shownIn: "version" },
        { ...check(`в проектах нет копии с программой старше ${engineVersion ?? "своей"}`, old.length === 0, old.map((o) => `${o.label} ${o.version}`).join(", ")), shownIn: "places" },
      ],
    };
  }

  const MATTPOCOCK_NEEDS = ["code-review", "codebase-design", "diagnosing-bugs", "tdd"];

  function mattpocockDep(): EnvDep {
    const all = plugins().filter((p) => p.name === "mattpocock-skills");
    const places: (EnvPlace & { key: string })[] = [];
    let cause: string | null = null;
    let step: string | null = null;
    let version: string | null = null;
    let recordedIn: string | null = null;
    const checks: EnvCheck[] = [];
    for (const c of configs()) {
      const p = all.find((x) => x.config === c.root) ?? all.find((x) => x.config === resolve(home, ".claude")) ?? null;
      if (!p) {
        places.push({ key: `none:${c.root}`, who: c.label, path: null, chain: [], version: null, state: "missing" });
        cause ??= `${c.label}: не установлен`;
        step ??= STEP.installPlugin;
        continue;
      }
      const settingsPath = join(c.root, "settings.json");
      const settings = readJsonOf(settingsPath);
      if (settings.failed) {
        places.push({ key: `unread:${c.root}`, who: c.label, path: display(p.installPath), chain: [], version: p.version, state: "broken" });
        cause ??= `${display(settingsPath)} не прочитан: ${settings.failed}`;
        step ??= STEP.settings;
        continue;
      }
      const enabled = (settings.value as { enabledPlugins?: Record<string, unknown> } | null)?.enabledPlugins?.[p.key] === true;
      if (!enabled) {
        places.push({ key: `off:${c.root}`, who: c.label, path: display(p.installPath), chain: [], version: p.version, state: "missing" });
        cause ??= `выключен в ${display(join(c.root, "settings.json"))}`;
        step ??= STEP.enablePlugin;
        continue;
      }
      const manifest = readJson(join(p.installPath, ".claude-plugin", "plugin.json")) as { version?: unknown; skills?: unknown } | null;
      const listed = Array.isArray(manifest?.skills) ? (manifest.skills as unknown[]).filter((s): s is string => typeof s === "string") : [];
      const lacking = MATTPOCOCK_NEEDS.filter((n) => {
        const path = listed.find((s) => basename(s) === n);
        return !path || !isFile(join(p.installPath, path, "SKILL.md")) || (n === "codebase-design" && !isFile(join(p.installPath, path, "DEEPENING.md")));
      });
      version ??= word(typeof manifest?.version === "string" ? manifest.version : null) ?? p.version;
      recordedIn ??= display(join(p.config, "plugins", "installed_plugins.json"));
      if (lacking.length) {
        cause ??= `нет навыка ${lacking.join(", ")}`;
        step ??= STEP.updatePlugin;
      }
      if (!checks.length) checks.push(check(`plugin.json называет ${MATTPOCOCK_NEEDS.join(", ")}`, lacking.length === 0, `нет ${lacking.join(", ")}`));
      places.push({ key: p.installPath, who: c.label, path: display(p.installPath), chain: [], version, state: lacking.length ? "broken" : "installed" });
    }
    const state = worstState(places.map((p) => p.state));
    const source = sources.find((s) => s.id === "plugin:mattpocock-skills");
    return { id: "mattpocock-skills", state, version, cause: state === "installed" ? null : cause, step: state === "installed" ? null : step, recordedIn, at: source?.folders.has("skills") ? `${source.id}:skills` : null, places: grouped(places), checks: [check("включён в настройках каждого аккаунта", !places.some((p) => p.state === "missing"), cause), ...checks] };
  }

  /** The installed @ui-sdk/react under a project, at its root or one folder down. */
  function uiSdkVersion(root: string): string | null {
    const at = (dir: string) => word(((readJson(join(dir, "node_modules", "@ui-sdk", "react", "package.json")) as { version?: unknown } | null)?.version as string | undefined) ?? null);
    const direct = at(root);
    if (direct) return direct;
    let subs: string[] = [];
    try {
      subs = io
        .list(root)
        .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "node_modules")
        .map((d) => d.name)
        .sort();
    } catch {}
    for (const s of subs) {
      const v = at(join(root, s));
      if (v) return v;
    }
    return null;
  }

  function uiSdkDep(): EnvDep {
    const needing = projectSources().filter((p) => {
      const rules = join(p.root, ".claude", "rules");
      let names: Dirent[] = [];
      try {
        names = io.list(rules);
      } catch {}
      return names.some((d) => d.isFile() && d.name.endsWith(".md") && !d.name.startsWith(".") && (readText(join(rules, d.name), 64 * 1024) ?? "").includes("ui-sdk"));
    });
    if (!needing.length) return { id: "ui-sdk", state: "optional", version: null, cause: "ни один проект не называет его в .claude/rules", step: null, recordedIn: null, at: null, places: [], checks: [] };
    const places: (EnvPlace & { key: string })[] = [];
    let cause: string | null = null;
    let version: string | null = null;
    let lockedIn: string | null = null;
    for (const p of needing) {
      const dir = join(p.root, ".claude", "skills", "ui-sdk");
      const head = skillHead(dir);
      const lock = readJson(join(p.root, "skills-lock.json")) as { skills?: Record<string, unknown> } | null;
      const locked = Boolean(lock?.skills && "ui-sdk" in lock.skills);
      const ok = head?.name === "ui-sdk";
      if (!ok) cause ??= `${p.label}: правила называют ui-sdk, а .claude/skills/ui-sdk нет`;
      else if (!locked) cause ??= `${p.label}: нет записи в skills-lock.json`;
      if (locked) lockedIn ??= display(join(p.root, "skills-lock.json"));
      const v = uiSdkVersion(p.root);
      version ??= v;
      places.push({ key: p.root, who: p.label, path: display(dir), chain: [], version: v, state: ok ? "installed" : "broken" });
    }
    const state = worstState(places.map((p) => p.state));
    const first = needing.find((p) => existsSync(join(p.root, ".claude", "skills", "ui-sdk"))) ?? null;
    return {
      id: "ui-sdk",
      state,
      version,
      cause: state === "installed" ? null : cause,
      step: state === "broken" ? STEP.installUiSdk : null,
      recordedIn: lockedIn,
      at: first ? `${first.id}:skills/ui-sdk` : null,
      places: grouped(places),
      checks: [check(".claude/skills/ui-sdk/SKILL.md есть в каждом проекте, чьи правила его называют", state !== "broken", cause), check("записан в skills-lock.json", lockedIn !== null, "нет записи")],
    };
  }

  function aiSocketDep(): EnvDep {
    const found = configs().filter((c) => skillHead(join(c.root, "skills", "ai-socket"))?.name === "ai-socket");
    const bin = ["socket", "socket.exe", "socket.cmd"].some((n) => isFile(join(home, "bin", n)));
    if (!found.length) return { id: "ai-socket", state: "optional", version: null, cause: "fsloop обходится без него", step: null, recordedIn: null, at: null, places: [], checks: [] };
    const state: EnvState = bin ? "installed" : "broken";
    const first = found[0];
    return {
      id: "ai-socket",
      state,
      version: "версия не записана",
      cause: bin ? null : "нет ~/bin/socket",
      step: null,
      recordedIn: null,
      at: `${first.kind === "user" ? "user" : first.id}:skills/ai-socket`,
      places: grouped(found.map((c) => ({ key: realOf(join(c.root, "skills", "ai-socket")) ?? c.root, who: c.label, path: display(join(c.root, "skills", "ai-socket")), chain: link(join(c.root, "skills", "ai-socket"))?.chain ?? [], version: null, state }))),
      checks: [check("~/bin/socket есть", bin, "нет файла")],
    };
  }

  /** «Хуки настроек»: a settings file that cannot be read hides its hooks, so it is «сломан» and named first; a
   * registered script that is gone is «сбой», the state that says the hook fails on its events; hooks of which none
   * names a script file are «не проверены», counted, their commands never quoted; no hook in any file is «нет ни
   * одного», never «установлен» (rules/ui → Conventions 4), with the command that sets fsloop's own. */
  function hooksDep(hooks: Hook[], registered: number, unread: Unread[]): EnvDep {
    const missing = [...new Set(hooks.filter((h) => !h.exists).map((h) => h.script))];
    const bySettings = [...new Set(hooks.map((h) => h.settings))];
    const n = missing.length;
    const unreadCause = unread.length ? `${unread[0].settings} не прочитан: ${unread[0].cause}` : null;
    const state: EnvState = unread.length ? "broken" : n ? "scriptMissing" : hooks.length ? "installed" : registered ? "scriptless" : "noHooks";
    return {
      id: "hooks",
      state,
      version: null,
      cause: unreadCause ?? (n ? `${n} ${plural(n, ["скрипт не найден", "скрипта не найдены", "скриптов не найдены"])}` : state === "scriptless" ? `${registered} ${plural(registered, ["хук", "хука", "хуков"])} без пути к файлу скрипта` : null),
      step: unread.length ? STEP.settings : n ? scriptStep(n) : state === "noHooks" ? STEP.installFsloop : null,
      recordedIn: null,
      at: "hooks",
      places: [
        ...unread.map((u): EnvPlace => ({ who: u.settings, path: u.settings, chain: [], version: null, state: "broken" })),
        ...bySettings.map((s): EnvPlace => {
          const lost = hooks.filter((h) => h.settings === s && !h.exists);
          return { who: s, path: s, chain: [], version: null, state: lost.length ? "scriptMissing" : "installed" };
        }),
      ],
      checks: [
        ...unread.map((u) => check(`${u.settings}: прочитан`, false, u.cause)),
        ...bySettings.map((s) => {
          const lost = [...new Set(hooks.filter((h) => h.settings === s && !h.exists).map((h) => h.script))];
          return { ...check(`${s}: каждый скрипт на месте`, lost.length === 0, `не найден ${lost.join(", ")}`), shownIn: "places" as const };
        }),
      ],
    };
  }

  function snapshot(): EnvSnapshot {
    denied = deniedSet();
    rootsReal = projectRoots();
    sources = readSources();
    dotRoots = dotRootsOf();
    const { hooks, registered, unread } = readHooks();
    const byId: Record<DepId, () => EnvDep> = { fsloop: () => fsloopDep(hooks, unread), impeccable: impeccableDep, "mattpocock-skills": mattpocockDep, "ui-sdk": uiSdkDep, "ai-socket": aiSocketDep, hooks: () => hooksDep(hooks, registered, unread) };
    return {
      readAt: new Date(now()).toISOString(),
      sources: sources.map(({ id, kind, label, path, configEnv, folders }) => ({ id, kind: kind as SourceKind, label, path, configEnv, folders: [...folders].map(([key, f]) => ({ key, label: f.label })) })),
      deps: DEPS.map((d) => byId[d.id]()),
      // what a settings file gives leaves the server as these six fields, nothing else of it
      hooks: hooks.map((h): EnvHook => ({ settings: h.settings, event: h.event, matcher: h.matcher, script: h.script, exists: h.exists, at: h.at })),
    };
  }

  return { snapshot, dir, file };
}

export type EnvReader = ReturnType<typeof createEnv>;
