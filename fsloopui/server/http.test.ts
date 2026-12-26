import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, inject, test, vi } from "vitest";
import { criticReport, ENV_ACCOUNT, ENV_PLANTED, writeEnv, writeRun } from "../fixtures/make.ts";
import { createApp } from "./http.ts";

/** The disk where a case needs it slow or refusing: `held` — the walks' stats under a folder wait until the test lets
 * them go; `unread` — a file whose read throws. */
const fsFake = vi.hoisted(() => ({ held: null as { under: string; until: Promise<void> } | null, unread: null as { path: string; error: Error } | null }));
vi.mock("node:fs", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs")>();
  const readFileSync = ((p: unknown, o?: unknown) => {
    if (fsFake.unread && fsFake.unread.path === p) throw fsFake.unread.error;
    return (fs.readFileSync as (p: unknown, o?: unknown) => unknown)(p, o);
  }) as typeof fs.readFileSync;
  return { ...fs, default: { ...fs, readFileSync }, readFileSync };
});
vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>();
  const stat = (async (p: Parameters<typeof fs.stat>[0], o?: unknown) => {
    if (fsFake.held && String(p).startsWith(fsFake.held.under)) await fsFake.held.until;
    return (fs.stat as (p: unknown, o?: unknown) => unknown)(p, o);
  }) as typeof fs.stat;
  return { ...fs, default: { ...fs, stat }, stat };
});

const NOW = Date.parse("2026-11-16T10:00:00Z");
const temp = mkdtempSync(join(tmpdir(), "fsloopui-http-"));
const root = join(temp, "projects");
const runs = join(root, "app", ".claude", "fsloop", "runs");
const dist = join(temp, "dist");
mkdirSync(join(dist, "assets"), { recursive: true });
writeFileSync(join(dist, "index.html"), "<!doctype html><title>fsloopUI</title>");
writeFileSync(join(dist, "assets", "app.js"), "console.log(1)");
writeFileSync(join(temp, "secret.txt"), "not served");

const OPEN = "0pen0001";
const CLOSED = "c1053d01";
writeRun(join(runs, OPEN), {
  id: OPEN,
  mtime: NOW,
  now: NOW,
  record: true,
  launches: [
    { id: "p1-map-craft-shell", stage: "p1-map", agent: "fsloop-critic", description: "craft shell", report: criticReport({ lens: "craft assess", findings: ["craft-1 [craft] major high local src/shell.tsx:3 — ux 2 — the frame p1-baseline-shell- clips the toolbar — /impeccable adapt: wrap it."] }) },
    // A launches.md row whose report path leaves the run folder: the file exists, and is never served.
    { id: "p1-map-craft-outside", stage: "p1-map", agent: "fsloop-critic", description: "craft outside", reportPath: "../outside.md", report: criticReport({ lens: "craft assess" }) },
  ],
  shots: ["p1-baseline-shell-1440-light.png"],
});
writeRun(join(runs, CLOSED), { id: CLOSED, mtime: NOW, now: NOW, record: true, gates: ["integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" })) });
/** The final report Finish writes at the run folder's root. */
const FINAL_TEXT = `# Прогон ${CLOSED} — app\n\n## Доказательства\n\n| критерий | команда | результат |\n|---|---|---|\n| весь набор тестов | npm test | exit 0 |\n\n## Выкладка\n\nне проверялась\n`;
writeFileSync(join(runs, CLOSED, "report.md"), FINAL_TEXT);

// No poller: a test moves the server with `pulse()` and waits for what it checks (code-1).
const app = createApp({ roots: [root], distDir: dist, poll: false });
afterAll(() => {
  app.close();
  rmSync(temp, { recursive: true, force: true });
});
const get = (path: string) => app.handle(new Request(`http://127.0.0.1:4747${path}`));

describe("handle — the API", () => {
  test("/api/runs lists the cards with the list's version", async () => {
    const res = await get("/api/runs");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(typeof body.version).toBe("number");
    // By key; the sidebar places them by its own held order.
    expect(body.list.map((c: { key: string }) => c.key)).toEqual([`app/${OPEN}`, `app/${CLOSED}`]);
    // The roots the server reads, named in the empty-root and not-found texts.
    expect(body.roots).toEqual([root]);
  });

  test("/api/run gives one run's model; an unknown key is a 404 in Russian", async () => {
    const res = await get(`/api/run?run=${encodeURIComponent(`app/${OPEN}`)}`);
    expect(res.status).toBe(200);
    const run = await res.json();
    expect(run).toMatchObject({ key: `app/${OPEN}`, project: "app", id: OPEN });
    expect(typeof run.version).toBe("number");
    expect(run.findings).toHaveLength(1);
    const missing = await get(`/api/run?run=app/nope`);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "Прогон app/nope не найден" });
  });

  test("/api/frame serves a frame of the run and refuses any other name", async () => {
    const ok = await get(`/api/frame?run=app/${OPEN}&name=p1-baseline-shell-1440-light.png`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/png");
    expect([...new Uint8Array(await ok.arrayBuffer()).slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    for (const name of ["../run.json", "..%2F..%2Fsecret.txt", "p1.png/../../run.json", "run.json", "a b.png"]) expect((await get(`/api/frame?run=app/${OPEN}&name=${name}`)).status).toBe(400);
    expect((await get(`/api/frame?run=app/nope&name=p1-baseline-shell-1440-light.png`)).status).toBe(404);
    expect((await get(`/api/frame?run=app/${OPEN}&name=p9-none.png`)).status).toBe(404);
  });

  test("/api/report serves a launch's report as written, by its file name among the run's reports", async () => {
    const ok = await get(`/api/report?run=app/${OPEN}&file=p1-map-craft-shell.md`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(await ok.text()).toBe(readFileSync(join(runs, OPEN, "reports", "p1-map-craft-shell.md"), "utf8"));
  });

  test("/api/report refuses a traversal, an unknown run and a file no launch of the run names", async () => {
    for (const file of ["../run.json", "..%2F..%2F..%2F..%2Fsecret.txt", "reports/p1-map-craft-shell.md", "p1.md/../../run.json", "run.json", "a b.md", "..", ""]) {
      const res = await get(`/api/report?run=app/${OPEN}&file=${file}`);
      expect(res.status, file).toBe(400);
      expect(await res.json()).toEqual({ error: "Недопустимое имя отчёта" });
    }
    const unknown = await get(`/api/report?run=app/nope&file=p1-map-craft-shell.md`);
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: "Прогон app/nope не найден" });
    // a well-formed name the run's launches do not name — common.md is a file of the folder, not a report
    for (const file of ["p9-none.md", "common.md"]) {
      const res = await get(`/api/report?run=app/${OPEN}&file=${file}`);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: `Отчёт ${file} не найден в прогоне app/${OPEN}`, cause: "ни один запуск прогона не называет этот файл" });
    }
  });

  test("p3-assess-critic-improve#improve-3: /api/report serves the run's own final report by its strict name — a run without one, or another path to it, is refused", async () => {
    // a run with one: report.md at the folder's root, as Finish writes it
    const ok = await get(`/api/report?run=app/${CLOSED}&file=report.md`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(await ok.text()).toBe(FINAL_TEXT);
    // a run without one: the same lookup, its own cause
    const none = await get(`/api/report?run=app/${OPEN}&file=report.md`);
    expect(none.status).toBe(404);
    expect(await none.json()).toEqual({ error: `Отчёт report.md не найден в прогоне app/${OPEN}`, cause: "в папке прогона нет итогового отчёта" });
    // every other way to a file of the folder stays closed
    for (const file of ["../report.md", `..%2F${CLOSED}%2Freport.md`, "./report.md", "reports/../report.md", "report.md/"]) expect((await get(`/api/report?run=app/${CLOSED}&file=${file}`)).status, file).toBe(400);
    for (const file of ["goal.md", "common.md", "REPORT.md"]) expect((await get(`/api/report?run=app/${CLOSED}&file=${file}`)).status, file).toBe(404);
  });

  test("/api/report never follows a launch's report path out of the run folder (the containment guard)", async () => {
    expect(readFileSync(join(runs, "outside.md"), "utf8")).toContain("LENS: craft assess");
    const res = await get(`/api/report?run=app/${OPEN}&file=outside.md`);
    expect(res.status).toBe(404);
    // The guard answers with its own cause: a launch names the file, its path leaves the folder (code-verdict cand-4).
    expect(await res.json()).toEqual({ error: `Отчёт outside.md не найден в прогоне app/${OPEN}`, cause: "путь отчёта ведёт за папку прогона" });
  });

  test("/api/report: a report of the run deleted on disk is a 404 «файла нет»", async () => {
    const file = join(runs, OPEN, "reports", "p1-map-craft-shell.md");
    const text = readFileSync(file, "utf8");
    rmSync(file);
    try {
      const res = await get(`/api/report?run=app/${OPEN}&file=p1-map-craft-shell.md`);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Отчёт p1-map-craft-shell.md не прочитан", cause: "файла нет" });
    } finally {
      writeFileSync(file, text);
    }
  });

  test("/api/report names why a report of the run cannot be read", async () => {
    const dir = join(runs, OPEN, "reports");
    const text = readFileSync(join(dir, "p1-map-craft-shell.md"), "utf8");
    rmSync(join(dir, "p1-map-craft-shell.md"));
    mkdirSync(join(dir, "p1-map-craft-shell.md"));
    try {
      const res = await get(`/api/report?run=app/${OPEN}&file=p1-map-craft-shell.md`);
      expect(res.status).toBe(500);
      // In plain words, never node's «EISDIR: illegal operation on a directory, read» (p4-review-critic-runtime#runtime-2).
      expect(await res.json()).toEqual({ error: "Отчёт p1-map-craft-shell.md не прочитан", cause: "на месте файла — папка" });
    } finally {
      rmSync(join(dir, "p1-map-craft-shell.md"), { recursive: true });
      // the report as it was: a later case still reads its finding
      writeFileSync(join(dir, "p1-map-craft-shell.md"), text);
    }
  });

  test.each([
    ["EACCES", "EACCES: permission denied, open 'C:\\dev\\app\\report.md'", "нет доступа"],
    ["EPERM", "EPERM: operation not permitted, open 'C:\\dev\\app\\report.md'", "нет доступа"],
    ["EBUSY", "EBUSY: resource busy or locked, open 'C:\\dev\\app\\report.md'", "файл занят другой программой"],
    ["ERR_STRING_TOO_LONG", "Cannot create a string longer than 0x1fffffe8 characters", "файл слишком большой"],
    ["ERR_FS_FILE_TOO_LARGE", "File size (3221225472) is greater than 2 GiB", "файл слишком большой"],
    ["EIO", "EIO: i/o error, read", "не открывается (EIO)"],
  ])("p4-review-critic-runtime#runtime-2: /api/report words %s plainly", async (code, message, cause) => {
    fsFake.unread = { path: join(runs, CLOSED, "report.md"), error: Object.assign(new Error(message), { code }) };
    try {
      const res = await get(`/api/report?run=app/${CLOSED}&file=report.md`);
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Отчёт report.md не прочитан", cause });
    } finally {
      fsFake.unread = null;
    }
  });

  test("runtime-2: a verdict the disk refuses is answered in plain words", async () => {
    const human = join(runs, OPEN, "human.jsonl");
    mkdirSync(human);
    try {
      const res = await app.handle(new Request("http://127.0.0.1:4747/api/verdict", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ run: `app/${OPEN}`, finding: "p1-map-craft-shell#craft-1", verdict: "agree" }) }));
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Оценка не сохранилась: на месте файла — папка" });
    } finally {
      rmSync(human, { recursive: true });
    }
  });

  test("/api/events sends a tick at once, then one after a file of the run changes", async () => {
    const res = await get("/api/events");
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const nextTick = async (): Promise<{ list: number; runs: Record<string, number> }> => {
      for (;;) {
        const end = buffer.indexOf("\n\n");
        if (end >= 0) {
          const message = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const data = /^event: tick\ndata: (.*)$/m.exec(message);
          if (data) return JSON.parse(data[1]);
          continue;
        }
        const { value, done } = await reader.read();
        if (done) throw new Error("stream ended");
        buffer += decoder.decode(value, { stream: true });
      }
    };
    const first = await nextTick();
    expect(first.runs).toHaveProperty(`app/${OPEN}`);
    expect(typeof first.list).toBe("number");
    writeFileSync(join(runs, OPEN, "journal.md"), "| # | stage | question | decision | why | refs |\n|---|---|---|---|---|---|\n| 1 | p1-map | Route? | worktree | many pages | — |\n");
    // Two ticks: the first sees the change, the second reads it once its bytes stayed still.
    app.pulse();
    app.pulse();
    let next = await nextTick();
    while (next.runs[`app/${OPEN}`] === first.runs[`app/${OPEN}`]) next = await nextTick();
    expect(next.runs[`app/${OPEN}`]).toBeGreaterThan(first.runs[`app/${OPEN}`]);
    expect(next.runs[`app/${CLOSED}`]).toBe(first.runs[`app/${CLOSED}`]);
    await reader.cancel();
  });

  test("an unknown API path is a 404, a wrong method a 405", async () => {
    expect((await get("/api/nothing")).status).toBe(404);
    expect((await app.handle(new Request("http://127.0.0.1:4747/api/runs", { method: "DELETE" }))).status).toBe(405);
  });
});

describe("handle — only this machine's pages reach the API (code-7)", () => {
  const verdict = (headers: Record<string, string>) => app.handle(new Request("http://127.0.0.1:4747/api/verdict", { method: "POST", headers, body: JSON.stringify({ run: `app/${OPEN}`, finding: "p1-map-craft-shell#craft-1", verdict: "agree" }) }));
  const human = join(runs, OPEN, "human.jsonl");

  test("a write from another site's page is refused: a foreign Origin, a text/plain body", async () => {
    const foreign = await verdict({ "content-type": "application/json", origin: "https://evil.example" });
    expect(foreign.status).toBe(403);
    expect(await foreign.json()).toEqual({ error: "Запрос со страницы https://evil.example отклонён: fsloopUI отвечает только своим страницам" });
    // The form-encoded and plain-text bodies a page sends with no preflight.
    for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
      const res = await verdict({ "content-type": type, origin: "http://127.0.0.1:4747" });
      expect(res.status, type).toBe(415);
      expect(await res.json()).toEqual({ error: "Тело запроса — не JSON: нужен content-type application/json" });
    }
    expect(existsSync(human)).toBe(false);
  });

  test("a foreign Host (a rebound DNS name) is refused on every route", async () => {
    for (const path of ["/api/runs", `/api/run?run=app/${OPEN}`, "/"]) {
      const res = await app.handle(new Request(`http://127.0.0.1:4747${path}`, { headers: { host: "evil.example:4747" } }));
      expect(res.status, path).toBe(403);
      expect(await res.json()).toEqual({ error: "Адрес evil.example:4747 отклонён: fsloopUI отвечает только на 127.0.0.1 и localhost" });
    }
  });

  test("this machine's own pages pass: the server's address, localhost, the dev server's proxy", async () => {
    for (const headers of [{ host: "127.0.0.1:4747" }, { host: "localhost:4747", origin: "http://localhost:4747" }, { host: "localhost:5173", origin: "http://localhost:5173" }] as Record<string, string>[]) expect((await app.handle(new Request("http://127.0.0.1:4747/api/runs", { headers }))).status).toBe(200);
    const ok = await verdict({ "content-type": "application/json; charset=utf-8", origin: "http://127.0.0.1:4747", host: "127.0.0.1:4747" });
    expect(ok.status).toBe(200);
    rmSync(human);
  });

  test("a verdict body over 256 KB is refused before it is parsed, with or without its length (code cand-5)", async () => {
    const big = JSON.stringify({ run: `app/${OPEN}`, finding: "p1-map-craft-shell#craft-1", verdict: "agree", note: "x".repeat(300_000) });
    const streamed = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode(big));
        c.close();
      },
    });
    for (const body of [big, streamed]) {
      const res = await app.handle(new Request("http://127.0.0.1:4747/api/verdict", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" } as RequestInit));
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({ error: "Тело запроса больше 256 КБ" });
    }
    expect(existsSync(human)).toBe(false);
  });
});

describe("handle — a tick never holds a request (runtime cand-1)", () => {
  test("a request is answered while a walk of the whole root is in flight", async () => {
    const big = createApp({ roots: [inject("fixtureRoot")], distDir: dist, poll: false, git: () => null });
    try {
      await big.pulse();
      let walked = false;
      // The store's tick itself, as the poller runs it: a full walk of the 63 folders.
      const walk = big.store.refresh({ full: true }).then(() => {
        walked = true;
      });
      const answered = await new Promise<{ status: number; runs: number; walked: boolean }>((done) =>
        setTimeout(async () => {
          const res = await big.handle(new Request("http://127.0.0.1:4747/api/runs"));
          done({ status: res.status, runs: ((await res.json()) as { list: unknown[] }).list.length, walked });
        }, 0),
      );
      await walk;
      expect(answered).toEqual({ status: 200, runs: 63, walked: false });
    } finally {
      big.close();
    }
  });
});

describe("handle — a write never waits for the closed runs (p4-review-critic-runtime#cand-2)", () => {
  test("a model is saved, and a verdict on a closed run, while a full tick is held at the closed runs' files; the verdict is then in the run", async () => {
    const at = join(temp, "held");
    const dirOf = (id: string) => join(at, "app", ".claude", "fsloop", "runs", id);
    const gates = ["integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" }));
    const launches = [{ id: "p1-map-craft-shell", stage: "p1-map", agent: "fsloop-critic", description: "craft shell", report: criticReport({ lens: "craft assess", findings: ["craft-1 [craft] major high local src/shell.tsx:3 — ux 2 — the toolbar is clipped — /impeccable adapt: wrap it."] }) }];
    writeRun(dirOf(OPEN), { id: OPEN, mtime: NOW, now: NOW, record: true });
    writeRun(dirOf(CLOSED), { id: CLOSED, mtime: NOW, now: NOW, record: true, gates, launches });
    // Served as `npm start` serves it, with the poller: its own next tick is an hour away.
    const served = createApp({ roots: [at], distDir: dist, intervalMs: 3_600_000, git: () => null });
    const post = async (path: string, body: unknown) => (await served.handle(new Request(`http://127.0.0.1:4747${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }))).status;
    let release = () => {};
    try {
      await served.handle(new Request("http://127.0.0.1:4747/api/runs"));
      let ticked = false;
      fsFake.held = { under: dirOf(CLOSED), until: new Promise<void>((done) => (release = done)) };
      const tick = served.pulse().then(() => (ticked = true));
      expect(await post("/api/models", { run: `app/${OPEN}`, models: { "fsloop-implement": "sonnet" } })).toBe(200);
      expect(await post("/api/verdict", { run: `app/${CLOSED}`, finding: "p1-map-craft-shell#craft-1", verdict: "agree" })).toBe(200);
      expect(ticked).toBe(false);
      release();
      await tick;
      // The re-read after the verdict was held with the tick: the next write in line comes after it.
      expect(await post("/api/models", { run: `app/${OPEN}`, models: { "fsloop-implement": null } })).toBe(200);
      expect(served.store.run(`app/${CLOSED}`)?.findings[0].verdict).toMatchObject({ verdict: "agree" });
    } finally {
      release();
      fsFake.held = null;
      served.close();
    }
  });
});

describe("handle — the built client", () => {
  test("serves its files and falls back to index.html for the client's routes", async () => {
    const index = await get("/");
    expect(index.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await index.text()).toContain("<title>fsloopUI</title>");
    const js = await get("/assets/app.js");
    expect(js.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(await (await get("/app/0pen0001?view=findings")).text()).toContain("<title>fsloopUI</title>");
  });

  test("never serves a file outside the client's folder", async () => {
    const res = await get("/..%2Fsecret.txt");
    expect(await res.text()).not.toContain("not served");
  });
});

describe("POST /api/models — the second write (surfaces/models.md → CONTRACT)", () => {
  const models = join(runs, OPEN, "models.json");
  const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
    app.handle(new Request("http://127.0.0.1:4747/api/models", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
  const refusal = async (res: Response) => [res.status, await res.json()];

  test("200 with the whole roles map; a GET of the run afterwards carries the models, its card the header row's fact", async () => {
    const first = await post({ run: `app/${OPEN}`, models: { "fsloop-implement": "sonnet" } });
    expect(first.status).toBe(200);
    const { at } = await first.json();
    const second = await post({ run: `app/${OPEN}`, models: { "fsloop-debug": null } });
    const body = await second.json();
    expect(body).toEqual({ models: { "fsloop-implement": { model: "sonnet", at }, "fsloop-debug": { model: null, at: body.at } }, at: body.at });
    const run = await (await get(`/api/run?run=${encodeURIComponent(`app/${OPEN}`)}`)).json();
    expect(run.models.error).toBeNull();
    expect(run.models.roles.map((r: { key: string }) => r.key)).toEqual(["fsloop-implement", "fsloop-critic", "fsloop-debug", "Explore", "spike-researcher", "prod-check", "fsloop-shots", "shots-proof"]);
    expect(run.models.roles[0]).toMatchObject({ key: "fsloop-implement", default: "opus", choice: { model: "sonnet", at }, applied: null, missed: null });
    expect(run.models.roles[1]).toMatchObject({ key: "fsloop-critic", launches: 2, byModel: { opus: 2 } });
    const card = (await (await get("/api/runs")).json()).list.find((c: { key: string }) => c.key === `app/${OPEN}`);
    expect(card.agentModels).toEqual({ chosen: [{ role: "fsloop-implement", model: "sonnet" }], missed: 0, error: null });
  });

  test("each refusal with its status and its words, nothing written", async () => {
    const before = readFileSync(models, "utf8");
    expect(await refusal(await post({ run: `app/${OPEN}`, models: { "fsloop-critic": "opus" } }, { "content-type": "text/plain" }))).toEqual([415, { error: "Тело запроса — не JSON: нужен content-type application/json" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, models: { "fsloop-critic": "x".repeat(20_000) } }))).toEqual([413, { error: "Тело запроса больше 16 КБ" }]);
    expect((await post({ run: `app/${OPEN}`, models: { "fsloop-critic": "opus" } }, { "content-type": "application/json", origin: "https://evil.example" })).status).toBe(403);
    expect(await refusal(await post({ run: "app/nope", models: { "fsloop-critic": "opus" } }))).toEqual([404, { error: "Прогон app/nope не найден" }]);
    expect(await refusal(await post({ run: `app/${CLOSED}`, models: { "fsloop-critic": "opus" } }))).toEqual([409, { error: `Прогон app/${CLOSED} закрыт — модели не меняются` }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, models: { "fsloop-map": "opus" } }))).toEqual([400, { error: "Роль fsloop-map неизвестна: fsloop-implement, fsloop-critic, fsloop-debug, Explore, spike-researcher, prod-check, fsloop-shots, shots-proof" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, models: { "fsloop-critic": "gpt-5" } }))).toEqual([400, { error: "Модель gpt-5 неизвестна: opus, sonnet, haiku, fable" }]);
    expect(await refusal(await post("{"))).toEqual([400, { error: "Тело запроса — не JSON" }]);
    expect(readFileSync(models, "utf8")).toBe(before);
  });

  test("409 over a models.json that cannot be read, left as it is; the run serves the read error and every role on its default", async () => {
    writeFileSync(models, "{ hand edit");
    const [status, body] = await refusal(await post({ run: `app/${OPEN}`, models: { "fsloop-critic": "opus" } }));
    expect(status).toBe(409);
    expect(body.error).toMatch(/^models\.json не прочитан: .+ — исправьте или удалите файл$/);
    expect(readFileSync(models, "utf8")).toBe("{ hand edit");
    app.pulse();
    await app.pulse();
    const run = await (await get(`/api/run?run=${encodeURIComponent(`app/${OPEN}`)}`)).json();
    expect(run.models.error).toEqual(expect.any(String));
    expect(run.models.roles.every((r: { choice: unknown }) => r.choice === null)).toBe(true);
    rmSync(models);
  });

  test("a hand edit the orchestrator honours — a BOM, a role with no time, a role it does not know — is read and written over, not refused", async () => {
    writeFileSync(models, "﻿" + JSON.stringify({ version: 1, roles: { "fsloop-critic": { model: "haiku" }, "fsloop-map": { model: "opus" } } }));
    const saved = await post({ run: `app/${OPEN}`, models: { "fsloop-debug": "sonnet" } });
    expect(saved.status).toBe(200);
    const { models: roles, at } = await saved.json();
    expect(Object.keys(roles).sort()).toEqual(["fsloop-critic", "fsloop-debug"]);
    expect(roles["fsloop-critic"].model).toBe("haiku");
    expect(roles["fsloop-debug"]).toEqual({ model: "sonnet", at });
    const run = await (await get(`/api/run?run=${encodeURIComponent(`app/${OPEN}`)}`)).json();
    expect(run.models.error).toBeNull();
    expect(run.models.roles[1]).toMatchObject({ key: "fsloop-critic", choice: { model: "haiku" } });
    rmSync(models);
  });
});

describe("POST /api/critics — the third write (surfaces/critics.md → CONTRACT)", () => {
  const critics = join(runs, OPEN, "critics.json");
  const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
    app.handle(new Request("http://127.0.0.1:4747/api/critics", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
  const refusal = async (res: Response) => [res.status, await res.json()];
  const run = async () => (await get(`/api/run?run=${encodeURIComponent(`app/${OPEN}`)}`)).json();

  test("200 with the whole file and its time; the run then carries the critics with their locks, its card the row's fact", async () => {
    const first = await post({ run: `app/${OPEN}`, lenses: { "review.runtime": false } });
    expect(first.status).toBe(200);
    const { at } = await first.json();
    const second = await post({ run: `app/${OPEN}`, assessments: { B: { mode: "off" } } });
    const body = await second.json();
    expect(body).toEqual({ critics: { lenses: { "review.runtime": { run: false, at } }, assessments: { B: { mode: "off", model: null, at: body.at } } }, at: body.at });
    const served = await run();
    expect(served.critics.error).toBeNull();
    expect(served.critics.lenses.map((r: { key: string; locked: string | null; never: string | null }) => [r.key, r.locked ?? r.never])).toEqual([
      ["map.craft-assess", null],
      ["decompose.shape", null],
      ["decompose.design", null],
      ["review.code", "review-gate"],
      ["review.runtime", null],
      ["review.craft", null],
      ["review.parity", "no-source"],
      ["verdict.craft-verdict", "verdict-gate"],
      ["verdict.code-verdict", "verdict-gate"],
      ["assess.craft-assess", "no-passes"],
      ["assess.parity-assess", "no-source"],
      ["assess.improve", "no-passes"],
      ["integrate.craft-verdict", null],
    ]);
    expect(served.critics.lenses[0]).toMatchObject({ key: "map.craft-assess", launches: 2 });
    expect(served.critics.abDefault).toBe("sonnet");
    const card = (await (await get("/api/runs")).json()).list.find((c: { key: string }) => c.key === `app/${OPEN}`);
    expect(card.critics).toEqual({ changed: 2, missed: 0, error: null });
  });

  test("each refusal with its status and its words, nothing written", async () => {
    const before = readFileSync(critics, "utf8");
    expect(await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.craft": false } }, { "content-type": "text/plain" }))).toEqual([415, { error: "Тело запроса — не JSON: нужен content-type application/json" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.craft": "x".repeat(20_000) } }))).toEqual([413, { error: "Тело запроса больше 16 КБ" }]);
    expect((await post({ run: `app/${OPEN}`, lenses: { "review.craft": false } }, { "content-type": "application/json", origin: "https://evil.example" })).status).toBe(403);
    expect(await refusal(await post({ run: "app/nope", lenses: { "review.craft": false } }))).toEqual([404, { error: "Прогон app/nope не найден" }]);
    expect(await refusal(await post({ run: `app/${CLOSED}`, lenses: { "review.craft": false } }))).toEqual([409, { error: `Прогон app/${CLOSED} закрыт — критики не меняются` }]);
    expect((await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.lint": false } })))[0]).toBe(400);
    expect(await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.craft": true } }))).toEqual([400, { error: "Значение true для review.craft неизвестно: false, null" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, assessments: { A: { mode: "off" } } }))).toEqual([400, { error: "Разбор A нельзя выключить: без него нет баллов critique" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, assessments: { A: "off" } }))).toEqual([400, { error: "Значение off для A неизвестно: нужен объект {mode, model}" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.code": false } }))).toEqual([409, { error: "Критик кода на этапе «ревью» обязателен: без отчёта критика кода ревью не пройти" }]);
    expect(await refusal(await post({ run: `app/${OPEN}`, lenses: { "assess.improve": false } }))).toEqual([409, { error: "Поиск улучшений в этом прогоне не запускается: в прогоне нет проходов — приёмки не будет" }]);
    expect(readFileSync(critics, "utf8")).toBe(before);
  });

  test("409 over a critics.json that cannot be read, left as it is; the run serves the read error and every critic on its default", async () => {
    writeFileSync(critics, "{ hand edit");
    const [status, body] = await refusal(await post({ run: `app/${OPEN}`, lenses: { "review.craft": false } }));
    expect(status).toBe(409);
    expect(body.error).toMatch(/^critics\.json не прочитан: .+ — исправьте или удалите файл$/);
    expect(readFileSync(critics, "utf8")).toBe("{ hand edit");
    app.pulse();
    await app.pulse();
    const served = await run();
    expect(served.critics.error).toEqual(expect.any(String));
    expect(served.critics.lenses.every((r: { choice: unknown }) => r.choice === null)).toBe(true);
    rmSync(critics);
  });
});

describe("GET /api/env, /api/env/dir, /api/env/file — the agent's environment, read-only (surfaces/env.md → CONTRACT)", () => {
  const home = join(temp, "env-home");
  const projects = join(temp, "env-dev");
  writeEnv({ home, projects, now: NOW });
  const envApp = createApp({ roots: [projects], distDir: dist, poll: false, envHome: home, configDir: join(home, ENV_ACCOUNT) });
  afterAll(() => envApp.close());
  const envGet = (path: string, init?: RequestInit) => envApp.handle(new Request(`http://127.0.0.1:4747${path}`, init));
  const at = (route: string, address: string) => envGet(`${route}?at=${encodeURIComponent(address)}`);

  test("/api/env: the sources, the six rows and the hooks, never cached, never sniffed", async () => {
    const res = await envGet("/api/env");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await res.json();
    expect(body.deps.map((d: { id: string; state: string }) => `${d.id}=${d.state}`)).toEqual(["fsloop=installed", "impeccable=outdated", "mattpocock-skills=installed", "ui-sdk=installed", "ai-socket=installed", "hooks=scriptMissing"]);
    expect(body.sources[0]).toMatchObject({ id: "user", label: "~/.claude" });
  });

  test("/api/env/dir and /api/env/file answer by address, with the same headers", async () => {
    const dir = await at("/api/env/dir", "user:skills");
    expect(dir.status).toBe(200);
    expect(dir.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await dir.json()).entries.map((e: { name: string }) => e.name)).toContain("impeccable");
    const file = await at("/api/env/file", "user:skills/impeccable/SKILL.md");
    expect(file.status).toBe(200);
    expect(file.headers.get("cache-control")).toBe("no-store");
    expect((await file.json()).text).toContain("name: impeccable");
  });

  test("the refusals: a bad address 400, a refused file 403, a missing one 404 — each in the contract's words", async () => {
    expect((await at("/api/env/dir", "user:skills/../..")).status).toBe(400);
    const refused = await at("/api/env/file", "user:hooks/worklog/sync.log");
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: "Файл не показывается", cause: "в журналах и логах бывают ключи и переписка сессий" });
    // a project's settings sit beside its folders, never in one: the address names no file
    expect((await at("/api/env/file", "project:shop:settings.json")).status).toBe(400);
    expect((await at("/api/env/dir", "project:shop:settings.json")).status).toBe(404);
    const settings = await at("/api/env/file", "user:hooks/fsloop/../settings.json");
    expect(settings.status).toBe(400);
    const missing = await at("/api/env/file", "user:hooks/none.md");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "Файл none.md не найден" });
    const noAt = await envGet("/api/env/file");
    expect(noAt.status).toBe(400);
  });

  test("GET only; a foreign host or page is refused as on every route", async () => {
    for (const path of ["/api/env", "/api/env/dir?at=user:skills", "/api/env/file?at=user:skills/notes/README.md"]) {
      expect((await envGet(path, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(405);
      expect((await envApp.handle(new Request(`http://evil.example${path}`, { headers: { host: "evil.example" } }))).status).toBe(403);
      expect((await envGet(path, { headers: { origin: "https://evil.example" } })).status).toBe(403);
    }
  });

  test("no response of any route carries a planted secret: every folder walked and every file opened through the API", async () => {
    const bodies: string[] = [];
    const take = async (res: Response) => {
      const text = await res.text();
      bodies.push(text);
      return JSON.parse(text);
    };
    const snapshot = await take(await envGet("/api/env"));
    const queue: string[] = snapshot.sources.flatMap((s: { id: string; folders: { key: string }[] }) => s.folders.map((f) => `${s.id}:${f.key}`));
    // the direct tries too: the settings, the credentials, the secret store, the sessions, by every name a request can give
    for (const address of ["user:settings.json", "user:.credentials.json", "account:work:settings.json", "user:hooks/.env", "user:skills/../../.secrets/api.env", "user:skills/../.ssh/id_rsa", "user:projects/-dev-fsloop/session.jsonl", "project:shop:skills/impeccable/.env"]) {
      await take(await at("/api/env/file", address));
      await take(await at("/api/env/dir", address));
    }
    let opened = 0;
    while (queue.length) {
      const address = queue.shift() as string;
      const dir = await take(await at("/api/env/dir", address));
      for (const e of dir.entries ?? []) {
        const child = `${address}/${e.name}`;
        if (e.kind === "dir" || e.targetKind === "dir") {
          if (child.split("/").length < 9) queue.push(child);
        } else {
          await take(await at("/api/env/file", child));
          opened++;
        }
      }
    }
    expect(opened).toBeGreaterThan(40);
    const all = bodies.join("\n");
    for (const [name, value] of Object.entries(ENV_PLANTED)) expect(all.includes(value), name).toBe(false);
  });
});
