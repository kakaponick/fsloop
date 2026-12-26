// The environment reader (surfaces/env.md → CONTRACT, STATUS), called directly against a temp home and projects
// folder written by the fixture builder as this machine measures them — junctions two hops deep, an older project copy
// of impeccable, a hook script that does not exist, a disabled plugin — plus the containment cases this file adds.
// Every read goes through the reader's io, so a spy proves what is never opened.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, lstatSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import * as childProcess from "node:child_process";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { ENV_ACCOUNT, ENV_PLANTED, linkDir, writeEnv } from "../fixtures/make.ts";
import { TEXT_MAX } from "../shared/env.ts";
import { CAUSE, createEnv, nodeIo, type EnvIo } from "./env.ts";

// Every way to start a process, watched: the reader starts none (CONTRACT → Limits; the engine's `--version` was
// measured to print the scripts' VERSION, which the reader already reads, so it is not run either).
vi.mock("node:child_process", async (original) => {
  const real = await original<typeof import("node:child_process")>();
  return { ...real, spawn: vi.fn(), spawnSync: vi.fn(), exec: vi.fn(), execSync: vi.fn(), execFile: vi.fn(), execFileSync: vi.fn(), fork: vi.fn() };
});

// Every folder listing, watched: one made outside the reader's io is recorded in `direct`, so the spy's `lists` can
// vouch for every listing the reader makes.
// Every lstat is recorded in `lstats`, so a test can count what a listing stats.
const fsWatch = vi.hoisted(() => ({ inIo: false, direct: [] as string[], lstats: [] as string[] }));
vi.mock("node:fs", async (original) => {
  const real = await original<typeof import("node:fs")>();
  const readdirSync = ((path: Parameters<typeof real.readdirSync>[0], options?: unknown) => {
    if (!fsWatch.inIo) fsWatch.direct.push(String(path));
    return (real.readdirSync as (p: unknown, o?: unknown) => unknown)(path, options);
  }) as typeof real.readdirSync;
  const lstatSync = ((path: Parameters<typeof real.lstatSync>[0], options?: unknown) => {
    fsWatch.lstats.push(String(path));
    return (real.lstatSync as (p: unknown, o?: unknown) => unknown)(path, options);
  }) as typeof real.lstatSync;
  return { ...real, readdirSync, lstatSync, default: { ...real, readdirSync, lstatSync } };
});

/** A file symlink, where this machine grants the privilege; false where it does not. */
function linkFile(target: string, path: string): boolean {
  try {
    symlinkSync(target, path, "file");
    return true;
  } catch {
    return false;
  }
}

/** A commit as git stores it loose: `objects/<2>/<38>`, deflated «commit <size>\0<body>» (git's object format). */
function looseCommit(repo: string, sha: string, parents: string[]) {
  const body = `tree ${"4b825dc642cb6eb9a060e54bf8d69288fbee4904"}\n${parents.map((p) => `parent ${p}\n`).join("")}author Fixture <fixture@example.invalid> 1795000000 +0000\ncommitter Fixture <fixture@example.invalid> 1795000000 +0000\n\nfixture commit\n`;
  const dir = join(repo, ".git", "objects", sha.slice(0, 2));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, sha.slice(2)), deflateSync(Buffer.from(`commit ${Buffer.byteLength(body)}\0${body}`)));
}
/** The repo's branch and origin's, as the fixture wrote them. */
const branchShas = (repo: string) => ["heads/main", "remotes/origin/main"].map((r) => readFileSync(join(repo, ".git", "refs", ...r.split("/")), "utf8").trim()) as [string, string];

const NOW = Date.parse("2026-11-24T10:30:00Z");
const temp = mkdtempSync(join(tmpdir(), "fsloopui-env-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
const home = join(temp, "home");
const projects = join(temp, "dev");
const made = writeEnv({ home, projects, now: NOW });
const claude = join(home, ".claude");
// the repo's branch is a commit ahead of origin's, as this machine's is (loose objects, as git writes a new commit)
{
  const [local, origin] = branchShas(made.repo);
  looseCommit(made.repo, local, [origin]);
}

// containment: a link out of the roots, a cycle, a link into the denied set, a link to nothing
mkdirSync(join(temp, "elsewhere"));
writeFileSync(join(temp, "elsewhere", "x.md"), "outside the roots");
linkDir(join(temp, "elsewhere"), join(claude, "skills", "outside"));
linkDir(join(claude, "skills"), join(claude, "skills", "loop"));
linkDir(join(claude, "projects"), join(claude, "skills", "sessions-link"));
mkdirSync(join(temp, "gone"));
linkDir(join(temp, "gone"), join(claude, "skills", "dead"));
rmSync(join(temp, "gone"), { recursive: true });
// the caps
const many = join(claude, "agents", "many");
mkdirSync(many);
for (let i = 0; i < 503; i++) writeFileSync(join(many, `agent-${String(i).padStart(3, "0")}.md`), "a");
writeFileSync(join(many, ".hidden-a"), "a");
writeFileSync(join(many, ".hidden-b"), "b");
const hooks = join(claude, "hooks");
writeFileSync(join(hooks, "big.md"), "line of text\n".repeat(Math.ceil((300 * 1024) / 13)).slice(0, 300 * 1024));
writeFileSync(join(hooks, "blob.bin"), Buffer.concat([Buffer.from("head"), Buffer.alloc(4), Buffer.from("tail")]));
writeFileSync(join(hooks, "pic.png"), "not really a png, never read");
// a token the 256 KB cap cuts: it starts 10 bytes before the cap (p1-review-critic-code#cand-2)
const CUT_TOKEN = `ghp_${"c".repeat(36)}`;
writeFileSync(join(hooks, "cut.md"), `${"x\n".repeat((TEXT_MAX - 10) / 2)}${CUT_TOKEN}\n${"y\n".repeat(1024)}`);
// refused by name, each holding a planted value
const REFUSED = ["settings.json", "app.log", "key.pem", "id_ed25519", "known_hosts", "events.jsonl"];
for (const name of REFUSED) writeFileSync(join(hooks, name), `TOKEN=${ENV_PLANTED.settingsEnv}\n`);
// links to what is never read (code-1): a config root's .credentials.json, a project's .env, a dot folder and a file in it
const PLANTED_AWS = `planted-aws-${"w".repeat(12)}`;
mkdirSync(join(home, ".aws"));
writeFileSync(join(home, ".aws", "credentials"), `[default]\naws_secret_access_key = ${PLANTED_AWS}\n`);
linkDir(join(home, ".aws"), join(claude, "skills", "aws"));
const notes = join(claude, "skills", "notes");
const fileLinks = [
  linkFile(join(claude, ".credentials.json"), join(notes, "creds.md")),
  linkFile(join(projects, "shop", ".claude", "skills", "impeccable", ".env"), join(notes, "shop-env.md")),
  linkFile(join(home, ".aws", "credentials"), join(notes, "aws.md")),
].every(Boolean);

const reads: string[] = [];
const lists: string[] = [];
const io: EnvIo = {
  read: (path, max) => {
    reads.push(path);
    return nodeIo.read(path, max);
  },
  list: (path) => {
    lists.push(path);
    fsWatch.inIo = true;
    try {
      return nodeIo.list(path);
    } finally {
      fsWatch.inIo = false;
    }
  },
};
const env = createEnv({ home, configDir: join(home, ENV_ACCOUNT), roots: [projects], io });
const touched = () => [...reads, ...lists].map((p) => p.replace(/\\/g, "/"));
beforeEach(() => {
  reads.length = 0;
  lists.length = 0;
});

describe("containment — a request names a source by id and a path inside it, never anything else", () => {
  const DEEP = `user:skills/${Array.from({ length: 13 }, (_, i) => `d${i}`).join("/")}`;
  test.each([
    ["..", "user:skills/../settings.json"],
    ["a dot segment", "user:skills/./notes"],
    ["a backslash", "user:skills/notes\\..\\..\\settings.json"],
    ["a colon", "user:skills/C:/Windows"],
    ["NUL", "user:skills/notes\u0000/README.md"],
    ["an empty segment", "user:skills//notes"],
    ["depth 13", DEEP],
  ])("%s is refused before anything is read", (_, at) => {
    expect(env.dir(at).status).toBe(400);
    expect(env.file(at).status).toBe(400);
    expect(touched()).toEqual([]);
  });

  test("p1-assess-own#1: a dot-named address is refused as CONTRACT says — 403 with its cause — and nothing is touched", () => {
    for (const at of ["user:hooks/.env", "user:.credentials.json", "user:skills/.trash/old/SKILL.md", "account:work:skills/.cache/x.md"])
      expect(env.file(at)).toEqual({ status: 403, body: { error: "Файл не показывается", cause: CAUSE.dotName } });
    expect(env.dir("user:skills/.trash")).toEqual({ status: 403, body: { error: "Папка не показывается", cause: CAUSE.dotName } });
    expect(touched()).toEqual([]);
  });

  test("p1-review-critic-code#cand-3: a source folder that is itself a link out of reach is refused, never listed or read", () => {
    const dir = mkdtempSync(join(temp, "variant-"));
    const made = writeEnv({ home: join(dir, "home"), projects: join(dir, "dev"), now: NOW });
    const outside = join(dir, "outside-skills");
    mkdirSync(outside);
    writeFileSync(join(outside, "x.md"), "outside the roots");
    rmSync(join(made.claude, "skills"), { recursive: true, force: true });
    linkDir(outside, join(made.claude, "skills"));
    const seen: string[] = [];
    const spy: EnvIo = { read: (p, max) => (seen.push(p), nodeIo.read(p, max)), list: (p) => (seen.push(p), nodeIo.list(p)) };
    const reader = createEnv({ home: made.home, configDir: null, roots: [made.projects], io: spy });
    seen.length = 0;
    expect(reader.dir("user:skills")).toEqual({ status: 403, body: { error: "Папка не показывается", cause: CAUSE.outside } });
    expect(reader.file("user:skills/x.md")).toEqual({ status: 403, body: { error: "Папка не показывается", cause: CAUSE.outside } });
    expect(seen.filter((p) => p.includes("outside-skills"))).toEqual([]);
  });

  test("a config folder's own root and its other folders are no source folder", () => {
    for (const at of ["user:settings.json", "user:projects/-dev-fsloop/session.jsonl", "user:", "account:work:settings.json", "nobody:x:skills"]) {
      expect([400, 404]).toContain(env.file(at).status);
      expect([400, 404]).toContain(env.dir(at).status);
    }
    expect(touched()).toEqual([]);
  });

  test("a link out of the roots is listed, never followed", () => {
    const res = env.dir("user:skills/outside");
    expect(res).toEqual({ status: 403, body: { error: "Папка не показывается", cause: "ссылка ведёт за пределы просматриваемых папок" } });
    expect(env.file("user:skills/outside/x.md").status).toBe(403);
    expect(touched().some((p) => p.includes("/elsewhere"))).toBe(false);
  });

  test("a cycle stops at the first repeated folder", () => {
    expect(env.dir("user:skills/loop")).toEqual({ status: 403, body: { error: "Папка не показывается", cause: "ссылка ведёт в папку, которая её содержит" } });
  });

  test("a link into the denied set is refused after its realpath, and nothing under it is read", () => {
    expect(env.dir("user:skills/sessions-link").status).toBe(403);
    expect(env.file("user:skills/sessions-link/-dev-fsloop/session.jsonl").status).toBe(403);
    expect(touched().some((p) => p.includes("/projects"))).toBe(false);
  });
});

describe("containment — a link never reaches a name the viewer does not read", () => {
  test.skipIf(!fileLinks).each([
    ["a config root's .credentials.json", "user:skills/notes/creds.md"],
    ["a project's .env", "user:skills/notes/shop-env.md"],
    ["a file in a dot folder", "user:skills/notes/aws.md"],
  ])("a file link to %s is refused with 403 and never opened", (_, at) => {
    expect(env.file(at).status).toBe(403);
    expect(reads).toEqual([]);
  });

  test("a link to a dot folder is refused, and so is a file under it: neither listed nor read", () => {
    expect(env.dir("user:skills/aws").status).toBe(403);
    expect(env.file("user:skills/aws/credentials").status).toBe(403);
    expect(touched()).toEqual([]);
  });

  test("a listing shows each such link unfollowed, with why", () => {
    const skills = env.dir("user:skills");
    if (skills.status !== 200) throw new Error(`dir: ${skills.status}`);
    expect(skills.body.entries.find((e) => e.name === "aws")).toMatchObject({ kind: "link", followed: false, refused: expect.any(String) });
    if (fileLinks) {
      const res = env.dir("user:skills/notes");
      if (res.status !== 200) throw new Error(`dir: ${res.status}`);
      for (const name of ["creds.md", "shop-env.md", "aws.md"]) expect(res.body.entries.find((e) => e.name === name)).toMatchObject({ kind: "link", followed: false, refused: expect.any(String) });
    }
    expect(reads).toEqual([]);
  });

  test("a junction into ~/.agents, where skills are installed, is still followed", () => {
    expect(env.dir("user:skills/impeccable").status).toBe(200);
    expect(env.file("user:skills/impeccable/SKILL.md").status).toBe(200);
  });

  test("every folder listing goes through io.list", () => {
    fsWatch.direct.length = 0;
    env.snapshot();
    const norm = (p: string) => p.replace(/\\/g, "/").toLowerCase();
    // the config folders and the denied set are found by listing the home folder; ui-sdk's version by listing a project
    expect(lists.map(norm)).toEqual(expect.arrayContaining([norm(home), norm(join(projects, "fsloop"))]));
    expect(fsWatch.direct.map(norm).filter((p) => p.startsWith(norm(home)) || p === norm(join(projects, "fsloop")))).toEqual([]);
  });
});

describe("p2-verdict-critic-code-verdict#code-verdict-3: a plugin of a config folder outside the home folder", () => {
  test("its installPath under that config folder is read; one outside both is still refused", () => {
    const dir = mkdtempSync(join(temp, "outside-config-"));
    const made = writeEnv({ home: join(dir, "home"), projects: join(dir, "dev"), now: NOW });
    const config = join(dir, "config");
    const inside = join(config, "plugins", "cache", "made-up", "probe-inside", "1.0.0");
    const outside = join(dir, "elsewhere", "probe-outside");
    for (const p of [inside, outside]) {
      mkdirSync(join(p, "skills", "made-up"), { recursive: true });
      writeFileSync(join(p, "skills", "made-up", "SKILL.md"), "---\nname: made-up\n---\n\nA made-up skill.\n");
    }
    const plugins = { "probe-inside@made-up": [{ installPath: inside, version: "1.0.0" }], "probe-outside@made-up": [{ installPath: outside, version: "1.0.0" }] };
    writeFileSync(join(config, "plugins", "installed_plugins.json"), JSON.stringify({ version: 2, plugins }));
    writeFileSync(join(config, "settings.json"), JSON.stringify({ enabledPlugins: { "probe-inside@made-up": true, "probe-outside@made-up": true } }));
    const reader = createEnv({ home: made.home, configDir: config, roots: [made.projects] });
    expect(reader.dir("plugin:probe-inside:skills").status).toBe(200);
    expect(reader.file("plugin:probe-inside:skills/made-up/SKILL.md").status).toBe(200);
    expect(reader.dir("plugin:probe-outside:skills")).toEqual({ status: 403, body: { error: "Папка не показывается", cause: CAUSE.outside } });
  });
});

describe("dir — a folder's entries, links shown as links", () => {
  test("~/.claude/skills: every link with its target, followed or not, the broken one marked", () => {
    const res = env.dir("user:skills");
    expect(res.status).toBe(200);
    if (res.status !== 200) return;
    const by = Object.fromEntries(res.body.entries.map((e) => [e.name, e]));
    expect(by.impeccable).toMatchObject({ kind: "link", target: "~/.agents/skills/impeccable", targetKind: "dir", followed: true, broken: false });
    expect(by.outside).toMatchObject({ kind: "link", followed: false, broken: false });
    expect(by.dead).toMatchObject({ kind: "link", followed: false, broken: true });
    expect(by.loop).toMatchObject({ kind: "link", followed: false });
    expect(by["sessions-link"]).toMatchObject({ kind: "link", followed: false });
    expect(by.notes).toMatchObject({ kind: "dir" });
    expect(by[".trash"]).toBeUndefined();
    expect(res.body.hiddenDot).toBe(1);
    expect(res.body.more).toBe(0);
  });

  test("the account's fsloop is two hops deep, each hop named, and it opens", () => {
    const res = env.dir("account:work:skills");
    if (res.status !== 200) throw new Error(`dir: ${res.status}`);
    const fsloop = res.body.entries.find((e) => e.name === "fsloop");
    expect(fsloop).toMatchObject({ kind: "link", followed: true, targetKind: "dir" });
    expect(fsloop?.chain).toEqual(["~/.claude/skills/fsloop", projects.replace(/\\/g, "/") + "/fsloop/skills/fsloop"]);
    const file = env.file("account:work:skills/fsloop/SKILL.md");
    expect(file.status).toBe(200);
    if (file.status === 200) expect(file.body.text).toContain("name: fsloop");
  });

  test("a folder past 500 entries shows 500 and counts the rest; dot entries only counted", () => {
    const res = env.dir("user:agents/many");
    if (res.status !== 200) throw new Error(`dir: ${res.status}`);
    expect(res.body.entries).toHaveLength(500);
    expect(res.body.more).toBe(3);
    expect(res.body.hiddenDot).toBe(2);
  });

  test("p1-review-critic-runtime#cand-3: a folder past 500 entries stats only the 500 it shows", () => {
    fsWatch.lstats.length = 0;
    expect(env.dir("user:agents/many").status).toBe(200);
    const inside = `${many.replace(/\\/g, "/").toLowerCase()}/`;
    expect(fsWatch.lstats.filter((p) => p.replace(/\\/g, "/").toLowerCase().startsWith(inside)).length).toBeLessThanOrEqual(500);
  });

  test("a refused file is listed with its reason, and listing reads none of them", () => {
    const res = env.dir("user:hooks");
    if (res.status !== 200) throw new Error(`dir: ${res.status}`);
    const settings = res.body.entries.find((e) => e.name === "settings.json");
    expect(settings?.refused).toBe("в файлах настроек хранятся ключи и токены. Хуки из него — в строке «Хуки настроек»");
    for (const name of REFUSED) expect(res.body.entries.find((e) => e.name === name)?.refused).toBeTruthy();
    expect(reads).toEqual([]);
  });

  test("a missing folder is a 404 that names it", () => {
    expect(env.dir("user:skills/none")).toEqual({ status: 404, body: { error: "Папка none не найдена" } });
  });
});

describe("file — a file's text, masked, capped, never a refused one", () => {
  test.each(REFUSED)("%s is refused and never opened", (name) => {
    const res = env.file(`user:hooks/${name}`);
    expect(res.status).toBe(403);
    if (res.status === 403) expect(res.body.error).toBe("Файл не показывается");
    expect(reads).toEqual([]);
  });

  test("a markdown file reads masked, with the count; a reference stays", () => {
    const res = env.file("user:skills/notes/README.md");
    if (res.status !== 200) throw new Error(`file: ${res.status}`);
    expect(res.body.text).not.toContain(ENV_PLANTED.skAnt);
    expect(res.body.text).not.toContain(ENV_PLANTED.ghp);
    expect(res.body.text).toContain("ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY");
    expect(res.body).toMatchObject({ masked: 2, truncated: false, binary: false });
  });

  test("a file over 256 KB reads its first 256 KB, truncated", () => {
    const res = env.file("user:hooks/big.md");
    if (res.status !== 200) throw new Error(`file: ${res.status}`);
    expect(res.body).toMatchObject({ size: 300 * 1024, truncated: true, binary: false });
    expect(Buffer.byteLength(res.body.text ?? "")).toBeLessThanOrEqual(256 * 1024);
  });

  test("p1-review-critic-code#cand-2: a token the cap cuts is masked whole, no prefix of it shown", () => {
    const res = env.file("user:hooks/cut.md");
    if (res.status !== 200) throw new Error(`file: ${res.status}`);
    expect(res.body).toMatchObject({ truncated: true, masked: 1 });
    expect(res.body.text).not.toContain("ghp_");
    expect(res.body.text?.endsWith("••••••")).toBe(true);
  });

  test("a NUL in the first 8 KB is binary; a binary extension is never opened", () => {
    expect(env.file("user:hooks/blob.bin")).toMatchObject({ status: 200, body: { binary: true, text: null, size: 12 } });
    reads.length = 0;
    expect(env.file("user:hooks/pic.png")).toMatchObject({ status: 200, body: { binary: true, text: null } });
    expect(reads).toEqual([]);
  });

  test("a missing file is a 404 that names it", () => {
    expect(env.file("user:hooks/none.md")).toEqual({ status: 404, body: { error: "Файл none.md не найден" } });
  });
});

describe("u29: why a read failed, in plain words — no code where the words say it, no path of the machine", () => {
  /** What the disk answers with, as node words it. */
  const refusal = (code: string) => Object.assign(new Error(`${code}: made-up refusal, open 'C:\\made-up\\place'`), { code });
  const failing = (code: string) => {
    const no = () => {
      throw refusal(code);
    };
    return createEnv({ home, configDir: null, roots: [projects], io: { read: no, list: no } });
  };
  test.each([
    ["EACCES", "нет доступа", "нет доступа"],
    ["EPERM", "нет доступа", "нет доступа"],
    ["ENOENT", "папки больше нет", "файла больше нет"],
    ["EBUSY", "папка занята другой программой", "файл занят другой программой"],
    ["EIO", "не открывается (EIO)", "не открывается (EIO)"],
  ])("%s: a folder — «%s», a file — «%s»", (code, folder, file) => {
    const reader = failing(code);
    reader.snapshot();
    expect(reader.dir("user:agents")).toEqual({ status: 404, body: { error: "Папка agents не прочитана", cause: folder } });
    expect(reader.file("user:agents/reviewer.md")).toEqual({ status: 404, body: { error: "Файл reviewer.md не прочитан", cause: file } });
  });
  test("a settings file with no access: the hooks row says so in the same words", () => {
    const hooksRow = failing("EACCES").snapshot().deps.find((d) => d.id === "hooks");
    expect(hooksRow).toMatchObject({ state: "broken", cause: "~/.claude/settings.json не прочитан: нет доступа" });
  });
});

describe("snapshot — the sources and STATUS's states on the measured shapes", () => {
  const snap = env.snapshot();
  const dep = (id: string) => snap.deps.find((d) => d.id === id);
  const P = projects.replace(/\\/g, "/");

  test("the sources: ~/.claude, the account as CLAUDE_CONFIG_DIR, the five projects, the one enabled plugin", () => {
    expect(snap.sources.map((s) => [s.id, s.kind, s.label, s.configEnv])).toEqual([
      ["user", "user", "~/.claude", false],
      ["account:work", "account", "~/.claude_work", true],
      ["project:admin", "project", "admin", false],
      ["project:bots", "project", "bots", false],
      ["project:fsloop", "project", "fsloop", false],
      ["project:shop", "project", "shop", false],
      ["project:trigger", "project", "trigger", false],
      ["plugin:mattpocock-skills", "plugin", "mattpocock-skills 1.3.2", false],
    ]);
    expect(snap.sources.find((s) => s.id === "user")?.folders).toEqual([
      { key: "skills", label: "skills" },
      { key: "agents", label: "agents" },
      { key: "hooks", label: "hooks" },
    ]);
    expect(snap.sources.find((s) => s.id === "project:fsloop")?.folders).toEqual([
      { key: "skills", label: ".claude/skills" },
      { key: "rules", label: ".claude/rules" },
      { key: "repo-skills", label: "skills" },
      { key: "repo-agents", label: "agents" },
      { key: "repo-hooks", label: "hooks" },
    ]);
  });

  test("the six rows in their order: 4 green, impeccable and the settings' hooks amber", () => {
    expect(snap.deps.map((d) => [d.id, d.state])).toEqual([
      ["fsloop", "installed"],
      ["impeccable", "outdated"],
      ["mattpocock-skills", "installed"],
      ["ui-sdk", "installed"],
      ["ai-socket", "installed"],
      ["hooks", "scriptMissing"],
    ]);
  });

  test("fsloop resolves to the repo from ~/.claude and, two hops deep, from the account", () => {
    const d = dep("fsloop");
    expect(d).toMatchObject({ at: "project:fsloop:repo-skills/fsloop", version: "коммит a606d6d · есть неотправленные коммиты", cause: null, step: null });
    expect(d?.places).toEqual([
      { who: "~/.claude", path: `${P}/fsloop/skills/fsloop`, chain: [`${P}/fsloop/skills/fsloop`], version: null, state: "installed" },
      { who: "~/.claude_work", path: `${P}/fsloop/skills/fsloop`, chain: ["~/.claude/skills/fsloop", `${P}/fsloop/skills/fsloop`], version: null, state: "installed" },
    ]);
    expect(d?.checks.every((c) => c.ok)).toBe(true);
  });

  test("impeccable: behind its release, and four projects load an older copy of their own — one line, each project's copy at the same place in it", () => {
    const d = dep("impeccable");
    // p1-assess-craft-env#craft-5, cand-6: each version names its scale in plain words — «навык», «программа»
    expect(d).toMatchObject({ at: "user:skills/impeccable", version: "навык 4.7.0, вышла 4.10.0", cause: "в 4 проектах копия старее", recordedIn: "~/.agents/.skill-lock.json" });
    // p1-verdict-critic-craft-verdict-2#craft-3: the copies that lie at the same place in their projects, at one version, fold into one line
    expect(d?.places).toEqual([
      { who: "admin, bots, shop, trigger", path: "<проект>/.claude/skills/impeccable", chain: [], version: "навык 4.5.0", program: "0.1.14", state: "outdated" },
      { who: "fsloop", path: "~/.claude/skills/impeccable", chain: ["~/.agents/skills/impeccable"], version: "навык 4.7.0", program: "0.1.16", state: "outdated" },
    ]);
    expect(d?.checks).toContainEqual({ name: "программа 0.1.16 скачана", ok: true, cause: null });
  });

  test("p2-assess-craft-env#craft-1: each place says both scales, and the copy a launch finds behind the release (4.7.0 of 4.10.0) is «устарел», not «установлен»", () => {
    const d = dep("impeccable");
    // p4-review-critic-craft-2#craft-22: each scale in its own field, so the place line may say the skill's alone
    expect(d?.places.map((p) => [p.who, p.version, p.program, p.state])).toEqual([
      ["admin, bots, shop, trigger", "навык 4.5.0", "0.1.14", "outdated"],
      ["fsloop", "навык 4.7.0", "0.1.16", "outdated"],
    ]);
  });

  test("p2-assess-craft-env#craft-3, p3-review-critic-runtime#runtime-2, p3-review-critic-craft#craft-6: the step names the command that updates the skill in the global store it is recorded in, and how the project copies follow — no project lock records them, so they are copied over from it", () => {
    expect(dep("impeccable")?.step).toBe("обновите навык командой `npx skills update -g impeccable` и скопируйте его поверх копий в проектах");
  });

  test("p2-verdict-critic-craft-verdict#craft-4: the status line says only that four projects keep an older copy (p4-review-critic-craft-2#craft-24: what is wrong, not that there is a copy) — no second version scale; the copy's program stays its place's", () => {
    const d = dep("impeccable");
    expect(d?.cause).toBe("в 4 проектах копия старее");
    expect(d?.cause).not.toMatch(/программ/);
    expect(d?.places.find((p) => p.who === "admin, bots, shop, trigger")?.program).toBe("0.1.14");
  });

  test("p1-assess-craft-env#cand-6: one word for a skill, «навык», in every word the server sends", () => {
    expect(JSON.stringify(snap)).not.toMatch(/скил|движ/);
  });

  test("p1-review-critic-craft#craft-5, craft-8: impeccable's failed checks name the row that shows their fact, and the copy carries the step that clears it", () => {
    const d = dep("impeccable");
    expect(d?.step).toBe("обновите навык командой `npx skills update -g impeccable` и скопируйте его поверх копий в проектах");
    expect(d?.checks.map((c) => [c.ok, c.shownIn ?? null])).toEqual([
      [true, null],
      [true, null],
      [false, "version"],
      [false, "places"],
    ]);
  });

  test("the settings' hooks: each file's check is shown by the registry's rows, and the step says what clears a missing script", () => {
    const d = dep("hooks");
    expect(d?.step).toBe("верните скрипт или уберите его хук из файла настроек");
    expect(d?.checks.length).toBeGreaterThan(1);
    expect(d?.checks.every((c) => c.shownIn === "places")).toBe(true);
  });

  test("a dependency in place has no step", () => {
    expect(snap.deps.filter((d) => d.step).map((d) => d.id)).toEqual(["impeccable", "hooks"]);
  });

  test("mattpocock-skills, ui-sdk and ai-socket, each where a launch finds it", () => {
    expect(dep("mattpocock-skills")).toMatchObject({ state: "installed", version: "1.3.2", at: "plugin:mattpocock-skills:skills" });
    expect(dep("ui-sdk")).toMatchObject({ state: "installed", version: "0.1.0-beta.16", at: "project:fsloop:skills/ui-sdk" });
    expect(dep("ai-socket")).toMatchObject({ state: "installed", version: "версия не записана", at: "user:skills/ai-socket" });
  });

  test("the settings' hooks: one script that does not exist, on two events", () => {
    expect(dep("hooks")).toMatchObject({ state: "scriptMissing", cause: "1 скрипт не найден", at: "hooks" });
    const missing = snap.hooks.filter((h) => !h.exists);
    expect(missing).toEqual([
      { settings: "~/.claude/settings.local.json", event: "PostToolUse", matcher: "Edit|Write", script: "~/.claude/skills/impeccable/scripts/hook.mjs", exists: false, at: null },
      { settings: "~/.claude/settings.local.json", event: "Stop", matcher: null, script: "~/.claude/skills/impeccable/scripts/hook.mjs", exists: false, at: null },
    ]);
    expect(snap.hooks).toContainEqual({ settings: "~/.claude/settings.json", event: "PreToolUse", matcher: "Bash|PowerShell", script: "~/.claude/hooks/fsloop/spike-guard.mjs", exists: true, at: "user:hooks/fsloop/spike-guard.mjs" });
    expect(snap.hooks).toContainEqual({ settings: `${P}/shop/.claude/settings.json`, event: "Stop", matcher: null, script: `${P}/shop/.claude/hooks/review-gate.mjs`, exists: true, at: "project:shop:hooks/review-gate.mjs" });
    // a program on the PATH is no script; the script it runs is
    expect(snap.hooks.some((h) => h.script.endsWith("powershell.exe"))).toBe(false);
    expect(snap.hooks).toContainEqual(expect.objectContaining({ event: "Notification", script: "~/.claude/hooks/notify.ps1" }));
  });

  test("a settings file gives its hooks and nothing else; the files that hold secrets are never opened", () => {
    reads.length = 0;
    const text = JSON.stringify(env.snapshot());
    for (const value of Object.values(ENV_PLANTED)) expect(text).not.toContain(value);
    const opened = touched();
    for (const never of ["/.credentials.json", "/.claude.json", "/.secrets", "/.ssh", "/projects/", "/history.jsonl", "/plugins/data", "/.env", "/.aws"]) expect(opened.filter((p) => p.includes(never))).toEqual([]);
    expect(text).not.toContain(PLANTED_AWS);
  });
});

describe("snapshot — the other states", () => {
  /** A fresh environment, changed by `change` before it is read; `.snap` is the whole snapshot. */
  function variant(change: (paths: ReturnType<typeof writeEnv>) => void) {
    const dir = mkdtempSync(join(temp, "variant-"));
    const made = writeEnv({ home: join(dir, "home"), projects: join(dir, "dev"), now: NOW });
    change(made);
    const snap = createEnv({ home: made.home, configDir: null, roots: [made.projects] }).snapshot();
    return Object.assign((id: string) => snap.deps.find((d) => d.id === id), { snap });
  }

  test("an unparsable settings.json: the hooks and mattpocock rows name the file and why it was not read, and nothing of it leaves", () => {
    const planted = `planted-broken-settings-${"b".repeat(12)}`;
    const dep = variant(({ claude }) => writeFileSync(join(claude, "settings.json"), `{"env": {"API_TOKEN": "${planted}"`));
    const cause = "~/.claude/settings.json не прочитан: в нём ошибка синтаксиса JSON";
    expect(dep("hooks")).toMatchObject({ state: "broken", cause, step: "исправьте файл настроек" });
    expect(dep("mattpocock-skills")).toMatchObject({ state: "broken", cause, step: "исправьте файл настроек" });
    // p1-verdict-critic-craft-verdict-2#cand-6: the guard's hooks are unknown, not absent
    expect(dep("fsloop")).toMatchObject({ state: "broken", cause, step: "исправьте файл настроек" });
    const guard = dep("fsloop")?.checks.find((c) => c.name.includes("spike-guard"));
    // the account's settings.json is a link to ~/.claude's where the machine allows a file link, so it may be unread too
    expect(guard).toMatchObject({ ok: false, cause: expect.stringMatching(/^~\/\.claude(, ~\/\.claude_work)?: файл настроек не прочитан$/) });
    expect(JSON.stringify(dep.snap)).not.toContain(planted);
  });

  test("p1-verdict-critic-code-verdict-2#cand-7: a branch found only in packed-refs past 256 KB still reads its commit", () => {
    const dep = variant(({ repo }) => {
      const [local] = branchShas(repo);
      rmSync(join(repo, ".git", "refs", "heads", "main"));
      const tags = Array.from({ length: 6000 }, (_, i) => `${"0".repeat(40)} refs/tags/t${String(i).padStart(5, "0")}`).join("\n");
      writeFileSync(join(repo, ".git", "packed-refs"), `# pack-refs with: peeled fully-peeled sorted\n${tags}\n${local} refs/heads/main\n`);
    });
    expect(dep("fsloop")?.version).toMatch(/^коммит a606d6d/);
  });

  test("a branch only behind origin does not read «есть неотправленные коммиты»", () => {
    const dep = variant(({ repo }) => {
      const [local, origin] = branchShas(repo);
      looseCommit(repo, origin, [local]);
    });
    expect(dep("fsloop")?.version).toBe("коммит a606d6d · отстаёт от origin");
  });

  test("a branch whose history does not reach origin's commit: «расходится с origin»", () => {
    const dep = variant(() => {});
    expect(dep("fsloop")?.version).toBe("коммит a606d6d · расходится с origin");
  });

  test("a repo without SKILL.md: fsloop «сломан», naming where", () => {
    const dep = variant(({ repo }) => rmSync(join(repo, "skills", "fsloop", "SKILL.md")));
    expect(dep("fsloop")).toMatchObject({ state: "broken", cause: "~/.claude: нет SKILL.md в skills/fsloop", step: "запустите `node install.mjs` в репозитории fsloop" });
  });

  test("craft-2#craft-24 · projects that keep a copy of fsloop of their own: the row says what is wrong — a copy that should not be there —, never an age nobody compared", () => {
    const dep = variant(({ projects }) => {
      for (const p of ["shop", "bots"]) mkdirSync(join(projects, p, ".claude", "skills", "fsloop"), { recursive: true });
    });
    expect(dep("fsloop")).toMatchObject({ state: "doubled", cause: "в 2 проектах лишняя копия", step: "уберите копии fsloop из проектов" });
    // the accounts' places stay as they are; each project's copy has the state of its own
    expect(dep("fsloop")?.places.map((p) => [p.who, p.state])).toEqual([["~/.claude", "installed"], ["~/.claude_work", "installed"], ["bots", "doubled"], ["shop", "doubled"]]);
  });

  test("mattpocock-skills disabled in the settings: «не установлен», red", () => {
    const dep = variant(({ claude }) => {
      const path = join(claude, "settings.json");
      const settings = JSON.parse(nodeIo.read(path, 1 << 20).toString("utf8"));
      settings.enabledPlugins["mattpocock-skills@mattpocock"] = false;
      writeFileSync(path, JSON.stringify(settings));
    });
    expect(dep("mattpocock-skills")).toMatchObject({ state: "missing", cause: "выключен в ~/.claude/settings.json", step: "включите плагин в settings.json" });
  });

  test("no ai-socket: «не установлен», necessary for nothing", () => {
    const dep = variant(({ claude }) => rmSync(join(claude, "skills", "ai-socket"), { recursive: true }));
    expect(dep("ai-socket")).toMatchObject({ state: "optional", at: null });
  });

  test("p3-review-critic-craft#craft-6: where each older project copy is recorded in its project's skills-lock.json, the step updates them there with the project scope", () => {
    const dep = variant(({ projects }) => {
      for (const p of ["admin", "bots", "shop", "trigger"]) writeFileSync(join(projects, p, "skills-lock.json"), JSON.stringify({ version: 1, skills: { impeccable: { source: "example/impeccable", sourceType: "github" } } }));
    });
    expect(dep("impeccable")?.step).toBe("обновите навык командой `npx skills update -g impeccable`, а копии в проектах — командой `npx skills update -p impeccable` в каждом из них");
  });

  test("p3-review-critic-craft#craft-6: the skill at its release and the project copies behind it, recorded in no project lock: the step names the copy they are copied from", () => {
    const dep = variant(({ home }) => writeFileSync(join(home, ".impeccable", "update-check.json"), JSON.stringify({ latestVersion: "4.7.0" })));
    expect(dep("impeccable")?.step).toBe("скопируйте навык из `~/.claude/skills/impeccable` поверх копий в проектах");
  });

  test("u29: no settings file registers a hook — «нет ни одного», never «установлен», with the command that sets fsloop's own", () => {
    const dep = variant(({ claude, account, projects }) => {
      const settings = [join(claude, "settings.json"), join(claude, "settings.local.json"), join(account, "settings.json"), ...readdirSync(projects).map((p) => join(projects, p, ".claude", "settings.json"))];
      for (const path of settings) writeFileSync(path, "{}");
    });
    expect(dep.snap.hooks).toEqual([]);
    expect(dep("hooks")).toMatchObject({ state: "noHooks", cause: null, step: "запустите `node install.mjs` в репозитории fsloop", at: "hooks", places: [], checks: [] });
  });

  /** Every settings file emptied, then `~/.claude/settings.local.json` alone registers these hooks. */
  const onlyHooks =
    (hooks: unknown[], more: (paths: ReturnType<typeof writeEnv>) => void = () => {}) =>
    (paths: ReturnType<typeof writeEnv>) => {
      const { claude, account, projects } = paths;
      for (const path of [join(claude, "settings.json"), join(account, "settings.json"), ...readdirSync(projects).map((p) => join(projects, p, ".claude", "settings.json"))]) writeFileSync(path, "{}");
      writeFileSync(join(claude, "settings.local.json"), JSON.stringify({ hooks: { PreToolUse: [{ matcher: "Bash", hooks }] } }));
      more(paths);
    };

  test("p4-review-critic-runtime#runtime-1: hooks are registered and none names a script file — never «нет ни одного»: the row counts them, and no command leaves the server", () => {
    const dep = variant(
      onlyHooks([
        { type: "command", command: "npx made-up-lint --staged" },
        { type: "command", command: "node made-up-guard.mjs" },
        { type: "prompt", prompt: "made-up question to the model" },
      ]),
    );
    expect(dep("hooks")).toMatchObject({ state: "scriptless", cause: "3 хука без пути к файлу скрипта", step: null, at: "hooks", places: [], checks: [] });
    expect(dep.snap.hooks).toEqual([]);
    expect(JSON.stringify(dep.snap)).not.toMatch(/made-up-lint|made-up-guard|made-up question/);
  });

  test("p4-review-critic-runtime#runtime-1: a `.py` and a `.cmd` script are scripts: listed, and checked on the disk", () => {
    const hooks = [
      { type: "command", command: "python ~/.claude/hooks/made-up.py" },
      { type: "command", command: "~/.claude/hooks/made-up.cmd --quiet" },
    ];
    const both = ({ claude }: ReturnType<typeof writeEnv>) => {
      for (const name of ["made-up.py", "made-up.cmd"]) writeFileSync(join(claude, "hooks", name), "# made up\n");
    };
    const inPlace = variant(onlyHooks(hooks, both));
    expect(inPlace("hooks")).toMatchObject({ state: "installed", cause: null });
    expect(inPlace.snap.hooks.map((h) => [h.script, h.exists, h.at])).toEqual([
      ["~/.claude/hooks/made-up.py", true, "user:hooks/made-up.py"],
      ["~/.claude/hooks/made-up.cmd", true, "user:hooks/made-up.cmd"],
    ]);
    expect(variant(onlyHooks(hooks))("hooks")).toMatchObject({ state: "scriptMissing", cause: "2 скрипта не найдены" });
  });

  test("every hook script in place: «Хуки настроек» «установлен»", () => {
    const dep = variant(({ claude }) => rmSync(join(claude, "settings.local.json")));
    expect(dep("hooks")).toMatchObject({ state: "installed", cause: null });
  });
});

/** Every file under a folder, with its mtime, links not followed. */
function mtimes(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const s = lstatSync(p);
      if (s.isDirectory() && !s.isSymbolicLink()) walk(p);
      out.push(`${p} ${s.mtimeMs}`);
    }
  };
  walk(dir);
  return out;
}

describe("read-only", () => {
  test("a snapshot and every read leave every file and folder as it was", () => {
    const before = [...mtimes(home), ...mtimes(projects)];
    env.snapshot();
    env.dir("user:skills");
    env.file("user:skills/impeccable/SKILL.md");
    expect([...mtimes(home), ...mtimes(projects)]).toEqual(before);
  });

  test("a snapshot starts no process", () => {
    env.snapshot();
    for (const fn of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"] as const) expect(vi.mocked(childProcess[fn])).not.toHaveBeenCalled();
  });
});
