// The HTTP handler of fsloopUI: a web Request in, a Response out — the run list, one run, the live tick stream,
// frames, the three writes (the verdict, the agents' models, the critics), the agent's environment (read-only) and the
// built client. main.ts puts it behind node:http on 127.0.0.1.
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join, resolve, sep } from "node:path";
import { HUMAN_VERDICTS } from "../../skills/fsloop/fsl.mjs";
import { VERDICT, type Verdict } from "../shared/states.ts";
import type { Git } from "./run.ts";
import { whyNot, whyNotSaved } from "./cause.ts";
import { createStore } from "./store.ts";
import { locksOf } from "../shared/critics.ts";
import { writeCritics } from "./critics.ts";
import { createEnv, type EnvReader } from "./env.ts";
import { writeModels } from "./models.ts";
import type { Refusal } from "./run-settings.ts";
import { FINAL_REPORT, type ServedRun } from "../shared/model.ts";
import { appendVerdicts, isVerdict } from "./verdict.ts";

export interface AppOptions {
  /** Roots of projects, projects or run folders. */
  roots: string[];
  /** The built client (dist/). */
  distDir: string;
  /** How often open runs are checked for changes; every fifth check also finds new runs and checks closed ones. */
  intervalMs?: number;
  /** False: no poller — the caller moves the server with `pulse()` (tests, code-1). */
  poll?: boolean;
  now?: () => number;
  git?: Git;
  /** The home folder the agent's environment is read from; the user's own by default. */
  envHome?: string;
  /** The server's own CLAUDE_CONFIG_DIR, read as one more account folder. */
  configDir?: string | null;
  /** The projects the environment reads; the run roots by default. */
  envRoots?: string[];
}

/** A frame's file name: no folder, no traversal — the run is looked up by key, never joined into a path. */
export const FRAME_NAME = /^[A-Za-z0-9._-]+\.png$/;
const NOTE_MAX = 4000;
/** The largest verdict body read: a note of 4 000 characters over a selection of every finding of the largest run
 * (723 ids) stays far under it (code-review cand-5). */
const BODY_MAX = 256 * 1024;
const BODY_TOO_LARGE = "Тело запроса больше 256 КБ";

/** A request body as text, read up to `max` bytes; null once it passes them — whatever its content-length says. */
async function bodyText(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const isFile = (p: string) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};
const notFound = (key: string) => json(404, { error: `Прогон ${key} не найден` });

/** A report's file name: no folder, no traversal — looked up among the run's own launches, never joined into a path. */
export const REPORT_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.md$/;

/** The largest run-settings body read, the models' and the critics' alike: the eight roles, or the 13 lenses and two
 * assessments, stay far under it. */
const SETTINGS_BODY_MAX = 16 * 1024;
const SETTINGS_TOO_LARGE = "Тело запроса больше 16 КБ";

const ROUTES: Record<string, string> = { "/api/runs": "GET", "/api/run": "GET", "/api/events": "GET", "/api/frame": "GET", "/api/report": "GET", "/api/verdict": "POST", "/api/models": "POST", "/api/critics": "POST", "/api/env": "GET", "/api/env/dir": "GET", "/api/env/file": "GET" };

/** The environment's answers: never cached, never sniffed into another type (surfaces/env.md → CONTRACT → Routes). */
const envJson = (status: number, body: unknown) => {
  const res = json(status, body);
  res.headers.set("x-content-type-options", "nosniff");
  return res;
};

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
const hostnameOf = (host: string): string | null => {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return null;
  }
};

/** Why a request is not this machine's own page talking to the server, or null when it is (code-7). The Host must name
 * the loopback — a rebound DNS name reads no run; an Origin, when the browser sends one, must be a loopback page — any
 * other site's page writes no verdict. The port is not checked: `npm run dev` proxies its own loopback origin here. */
function foreign(req: Request, url: URL): string | null {
  const host = req.headers.get("host") ?? url.host;
  if (!LOOPBACK.has(hostnameOf(host) ?? "")) return `Адрес ${host} отклонён: fsloopUI отвечает только на 127.0.0.1 и localhost`;
  const origin = req.headers.get("origin");
  if (origin !== null) {
    let page: URL | null = null;
    try {
      page = new URL(origin);
    } catch {}
    if (!page || page.protocol !== "http:" || !LOOPBACK.has(page.hostname)) return `Запрос со страницы ${origin} отклонён: fsloopUI отвечает только своим страницам`;
  }
  return null;
}

/** A POST body is JSON by its content type: a form or plain-text body — what a page sends with no preflight — is refused. */
const isJson = (req: Request) => (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() === "application/json";

export function createApp({ roots, distDir, intervalMs = 2000, poll = true, now = Date.now, git, envHome, configDir = null, envRoots = roots }: AppOptions) {
  const store = createStore({ roots, git });
  // The environment reader is made on the first /api/env* request: a server nobody asks about it reads nothing of it.
  let envReader: EnvReader | null = null;
  const envOf = () => (envReader ??= createEnv({ home: envHome ?? homedir(), configDir, roots: envRoots, now }));
  // The roots walked once and read by the first tick, each folder read after its walk, before anything is answered
  // (improve-17: the walk that dates each card is the tick's own; f35: no clock decides what the walk missed); from
  // there on every tick walks them without holding a request.
  const encoder = new TextEncoder();
  const clients = new Set<ReadableStreamDefaultController<Uint8Array>>();
  const tick = () => encoder.encode(`event: tick\ndata: ${JSON.stringify(store.versions())}\n\n`);
  let sent = JSON.stringify(store.versions());
  /** The open runs' ticks and the writes, one after another: a write is checked against the model of the last tick, and
   * a tick started by a test twice in a row runs twice. A read never waits here (runtime cand-1). */
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work);
    queue = next.catch(() => {});
    return next;
  };
  /** The checks of the runs at rest, one after another beside that line: a write never waits for them
   * (p4-review-critic-runtime cand-2). */
  let resting: Promise<unknown> = Promise.resolve();
  const send = (bytes: Uint8Array) => {
    for (const c of clients)
      try {
        c.enqueue(bytes);
      } catch {
        clients.delete(c);
      }
  };
  /** A tick to every client when a version moved since the last one sent. */
  const broadcast = () => {
    const v = JSON.stringify(store.versions());
    if (v === sent) return;
    sent = v;
    send(tick());
  };

  /** Re-reads what changed and tells the clients; resolves when it is done. */
  async function refreshed(refresh: () => Promise<void>): Promise<void> {
    try {
      await refresh();
    } catch (e) {
      console.error("fsloopUI: refresh failed", e);
    }
    broadcast();
  }
  const tickOpen = () => serial(() => refreshed(store.refreshOpen));
  const tickRest = () => {
    const next = resting.then(() => refreshed(store.refreshRest));
    resting = next;
    return next;
  };
  /** The first tick, at once: it walks every folder and dates every card; every request, write and open tick waits for
   * it. */
  const first = tickRest();
  queue = first;

  /** One tick; `full` — the runs at rest too. The caller moves the server with it where there is no poller
   * (`poll: false`) — a change is read on the second tick that finds it settled (store.ts → check). */
  async function pulse({ full = true }: { full?: boolean } = {}): Promise<void> {
    await Promise.all([tickOpen(), full || store.empty() ? tickRest() : null]);
  }

  /** A tick still walking when its next is due: the next is skipped, never stacked. */
  const unstacked = (work: () => Promise<void>) => {
    let ticking = false;
    return () => {
      if (ticking) return;
      ticking = true;
      void work().finally(() => (ticking = false));
    };
  };
  const openDue = unstacked(tickOpen);
  const restDue = unstacked(tickRest);
  let n = 0;
  const timer = poll
    ? setInterval(() => {
        openDue();
        // A root with no run yet is looked through on every tick: its first run shows at once.
        if (++n % 5 === 0 || store.empty()) restDue();
      }, intervalMs)
    : null;
  // A comment line keeps proxies from closing a quiet stream.
  const keepAlive = setInterval(() => send(encoder.encode(": ping\n\n")), 15_000);
  timer?.unref?.();
  keepAlive.unref?.();

  function events(): Response {
    let self: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        self = c;
        clients.add(c);
        c.enqueue(encoder.encode("retry: 2000\n\n"));
        c.enqueue(tick());
      },
      cancel() {
        clients.delete(self);
      },
    });
    return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" } });
  }

  function frame(url: URL): Response {
    const key = url.searchParams.get("run") ?? "";
    const name = url.searchParams.get("name") ?? "";
    if (!FRAME_NAME.test(name)) return json(400, { error: "Недопустимое имя кадра" });
    const dir = store.dirOf(key);
    if (!dir) return notFound(key);
    const path = join(dir, "shots", name);
    if (!isFile(path)) return json(404, { error: `Кадр ${name} не найден` });
    return new Response(readFileSync(path), { headers: { "content-type": "image/png", "cache-control": "no-cache" } });
  }

  /** A report as written: a launch's, or the run's own final one. The name is matched strictly, then looked up — the
   * final report's own name in the model, any other among the reports the run's launches name; the path is the model's,
   * never joined from the request. */
  function report(url: URL): Response {
    const key = url.searchParams.get("run") ?? "";
    const name = url.searchParams.get("file") ?? "";
    if (!REPORT_NAME.test(name)) return json(400, { error: "Недопустимое имя отчёта" });
    const run = store.run(key);
    if (!run) return notFound(key);
    const final = name === FINAL_REPORT;
    const named = final ? run.finalReport && FINAL_REPORT : run.launches.find((l) => l.report && basename(l.report) === name)?.report;
    const path = named ? resolve(run.dir, named) : null;
    if (!path) return json(404, { error: `Отчёт ${name} не найден в прогоне ${key}`, cause: final ? "в папке прогона нет итогового отчёта" : "ни один запуск прогона не называет этот файл" });
    // The containment guard: a launch names the file, and its path leaves the run folder (code-verdict cand-4).
    if (!path.startsWith(resolve(run.dir) + sep)) return json(404, { error: `Отчёт ${name} не найден в прогоне ${key}`, cause: "путь отчёта ведёт за папку прогона" });
    try {
      return new Response(readFileSync(path, "utf8"), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" } });
    } catch (e) {
      const missing = (e as NodeJS.ErrnoException)?.code === "ENOENT";
      return json(missing ? 404 : 500, { error: `Отчёт ${name} не прочитан`, cause: missing ? "файла нет" : whyNot(e) });
    }
  }

  /** A write's body: JSON by its content type, read up to `max` bytes, parsed — or the refusal to answer with. */
  async function jsonBody(req: Request, max: number, tooLarge: string): Promise<Record<string, unknown> | Response> {
    if (!isJson(req)) return json(415, { error: "Тело запроса — не JSON: нужен content-type application/json" });
    const text = await bodyText(req, max);
    if (text === null) return json(413, { error: tooLarge });
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return json(400, { error: "Тело запроса — не JSON" });
    }
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  }

  /** The run read again next in line, after a write's answer: every later request and tick waits behind the re-read,
   * and the clients hear of it — another tab included. */
  function reread(key: string, what: string) {
    void serial(async () => {
      await store.touch(key);
      broadcast();
    }).catch((e) => console.error(`fsloopUI: re-read after ${what} failed`, e));
  }

  async function verdict(req: Request): Promise<Response> {
    const body = await jsonBody(req, BODY_MAX, BODY_TOO_LARGE);
    return body instanceof Response ? body : serial(() => write(body));
  }

  /** A run setting's route (surfaces/models.md, surfaces/critics.md → CONTRACT): the body read, then — after the tick in
   * flight — the run looked up, the setting written against the model that tick leaves, and the run re-read. */
  async function runSetting(req: Request, what: string, save: (run: ServedRun, body: Record<string, unknown>, at: string) => { status: 200; answer: unknown } | Refusal): Promise<Response> {
    const body = await jsonBody(req, SETTINGS_BODY_MAX, SETTINGS_TOO_LARGE);
    if (body instanceof Response) return body;
    return serial(async () => {
      const key = String(body.run ?? "");
      const run = store.run(key);
      if (!run) return notFound(key);
      const saved = save(run, body, new Date(now()).toISOString());
      if (saved.status !== 200) return json(saved.status, { error: saved.error });
      reread(key, what);
      return json(200, saved.answer);
    });
  }

  /** The operator's models for the run's agent roles. */
  const models = (req: Request) => runSetting(req, "a models write", (run, body, at) => writeModels(run.dir, body.models, at, { key: run.key, closed: run.closed === true }));

  /** The operator's critics for the run, checked against the locks of the model the tick in flight leaves. */
  const critics = (req: Request) => runSetting(req, "a critics write", (run, body, at) => writeCritics(run.dir, body, at, { key: run.key, closed: run.closed === true, locks: locksOf(run.critics) }));

  /** The verdict written, after the tick in flight: checked against the model that tick leaves. */
  async function write(body: Record<string, unknown>): Promise<Response> {
    const key = String(body.run ?? "");
    const run = store.run(key);
    if (!run) return notFound(key);
    // `null` clears the verdict (rules/ui → Conventions 6)
    const verdict = body.verdict === null ? null : isVerdict(body.verdict) ? body.verdict : undefined;
    if (verdict === undefined) return json(400, { error: `Оценка ${String(body.verdict)} неизвестна: ${(HUMAN_VERDICTS as Verdict[]).map((v) => VERDICT[v].compact).join(", ")}` });
    // One finding (`finding`) or a selection (`findings`, ux 6): every id must be the run's, or nothing is written.
    const many = Array.isArray(body.findings);
    const ids = many ? (body.findings as unknown[]).map(String) : [String(body.finding ?? "")];
    if (!ids.length) return json(400, { error: "Не выбрано ни одной находки" });
    const known = new Set(run.findings.map((f) => f.id));
    const missing = ids.find((id) => !known.has(id));
    if (missing !== undefined) return json(404, { error: `Находка ${missing} не найдена в прогоне ${key}` });
    const note = body.note ?? null;
    if (note !== null && (typeof note !== "string" || note.length > NOTE_MAX)) return json(400, { error: `Заметка — текст не длиннее ${NOTE_MAX} символов` });
    try {
      const saved = appendVerdicts(run.dir, { findings: [...new Set(ids)], verdict, note }, new Date(now()).toISOString());
      reread(key, "a verdict");
      return json(200, many ? { verdict: saved, findings: [...new Set(ids)] } : { verdict: saved });
    } catch (e) {
      console.error("fsloopUI: a verdict was not saved", e);
      return json(500, { error: `Оценка не сохранилась: ${whyNotSaved(e)}` });
    }
  }

  function client(url: URL): Response {
    let rel = "/";
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {}
    const root = resolve(distDir);
    const file = resolve(root, `.${rel}`);
    const target = file.startsWith(root + sep) && isFile(file) ? file : join(root, "index.html");
    if (!existsSync(target)) return new Response("fsloopUI: the client is not built — run `npm run build` in fsloopui/", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
    return new Response(readFileSync(target), { headers: { "content-type": TYPES[extname(target)] ?? "application/octet-stream", "cache-control": target.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable" } });
  }

  /** The agent's environment: the snapshot, a folder or a file by its address; read-only, outside the run store. */
  function env(url: URL): Response {
    try {
      const reader = envOf();
      if (url.pathname === "/api/env") return envJson(200, reader.snapshot());
      const at = url.searchParams.get("at");
      if (at === null) return envJson(400, { error: "Недопустимый адрес", cause: "нет параметра at" });
      const answer = url.pathname === "/api/env/dir" ? reader.dir(at) : reader.file(at);
      return envJson(answer.status, answer.body);
    } catch (e) {
      console.error("fsloopUI: environment read failed", e);
      return envJson(500, { error: "Окружение не прочитано", cause: whyNot(e, "dir") });
    }
  }

  async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const refused = foreign(req, url);
    if (refused) return json(403, { error: refused });
    const method = ROUTES[url.pathname];
    if (url.pathname.startsWith("/api/")) {
      if (!method) return json(404, { error: `Нет такого адреса: ${url.pathname}` });
      if (req.method !== method) return json(405, { error: `Метод ${req.method} не поддерживается` });
      // the environment waits for no tick: it reads no run
      if (url.pathname.startsWith("/api/env")) return env(url);
      // With no poller the caller moves the server step by step: a request sees every tick it started. The poller's
      // own ticks never hold a request but the first, which dates the cards; neither does the store's walk itself.
      await first;
      if (!poll) await Promise.all([queue, resting]);
      // The roots go with the list: the empty-root and not-found texts name them.
      if (url.pathname === "/api/runs") return json(200, { ...store.list(), roots: roots.map((r) => resolve(r)) });
      if (url.pathname === "/api/run") {
        const key = url.searchParams.get("run") ?? "";
        const run = store.run(key);
        return run ? json(200, run) : notFound(key);
      }
      if (url.pathname === "/api/events") return events();
      if (url.pathname === "/api/frame") return frame(url);
      if (url.pathname === "/api/report") return report(url);
      if (url.pathname === "/api/models") return models(req);
      if (url.pathname === "/api/critics") return critics(req);
      return verdict(req);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });
    return client(url);
  }

  function close() {
    if (timer) clearInterval(timer);
    clearInterval(keepAlive);
    for (const c of clients)
      try {
        c.close();
      } catch {}
    clients.clear();
  }

  return { handle, close, pulse, store };
}

export type App = ReturnType<typeof createApp>;
