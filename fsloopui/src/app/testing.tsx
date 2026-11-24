// The shell's tests stand on u1's real handler over a fixture root — no network: the transport calls `handle`
// directly and reads the live stream from its response. A test can hold or answer one path itself (a slow run, a
// read error) and drop or restore the stream.
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, useLocation, useNavigate, useNavigationType, type Location, type NavigateFunction, type NavigationType } from "react-router-dom";
import { inject } from "vitest";
import { APP_NOW } from "../../fixtures/global-setup.ts";
import { makeFixtureRoot, PROJECTS, runId, writeEnv } from "../../fixtures/make.ts";
import { createApp } from "../../server/http.ts";
import type { RunCard } from "../../shared/model.ts";
import { UiProvider } from "../ui/provider.tsx";
import { ClockProvider } from "./clock.tsx";
import { waits } from "./held.ts";
import type { StreamHandlers, Transport } from "@/api";
import { createLiveStore, LiveProvider } from "./live.tsx";
import { Shell, SHELL_WIDE } from "./shell.tsx";

/** 16.11.2026 19:41 МСК — the fixture root's «now» and the clock of every rendered shell. */
export const NOW = APP_NOW;
export const MIN = 60_000;

/** The project of fixture folder n, in the fixture plan's order. */
export function projectOf(n: number): string {
  let first = 0;
  for (const p of PROJECTS) {
    if (n < first + p.runs) return p.name;
    first += p.runs;
  }
  throw new Error(`no fixture folder ${n}`);
}

export const keyOf = (n: number) => `${projectOf(n)}/${runId(n)}`;

interface Connection {
  closed: boolean;
  reader: ReadableStreamDefaultReader<Uint8Array> | null;
  handlers: StreamHandlers;
}

/** u1's app over a fixture root (all 63 folders, the `only` ones, or none) and a transport into its handler. All 63
 * are the root the global setup wrote once for the run (fixtures/global-setup.ts), shared and read-only: a test that
 * writes into a run folder builds its own with `only`. */
export function fixtureApp({ only, empty = false }: { only?: number[]; empty?: boolean } = {}) {
  const temp = mkdtempSync(join(tmpdir(), "fsloopui-app-"));
  const shared = !empty && !only;
  const root = shared ? inject("fixtureRoot") : join(temp, "root");
  if (empty) mkdirSync(root, { recursive: true });
  else if (!shared) makeFixtureRoot(root, { now: NOW, only });
  const dist = join(temp, "dist");
  mkdirSync(dist);
  // No poller (code-1): a write moves the server itself through `pulse()`, and a test waits for its condition. The
  // agent's environment the shell reads is a fixture of its own, written on its first read — never this machine's.
  const envHome = join(temp, "env-home");
  const envProjects = join(temp, "env-dev");
  const app = createApp({ roots: [root], distDir: dist, poll: false, git: () => null, envHome, configDir: null, envRoots: [envProjects] });
  const requests: string[] = [];
  let answer: ((path: string) => Promise<Response> | null) | null = null;
  let current: Connection | null = null;
  let envWritten = false;

  const env = () => {
    if (!envWritten) writeEnv({ home: envHome, projects: envProjects, now: NOW });
    envWritten = true;
    return { home: envHome, projects: envProjects };
  };
  const handle = (path: string) => {
    if (path.startsWith("/api/env")) env();
    return app.handle(new Request(`http://127.0.0.1:4747${path}`));
  };

  async function connect(handlers: StreamHandlers) {
    const c: Connection = { closed: false, reader: null, handlers };
    current = c;
    const res = await handle("/api/events");
    if (c.closed) return;
    c.reader = (res.body as ReadableStream<Uint8Array>).getReader();
    handlers.open();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      for (;;) {
        const { value, done } = await c.reader.read();
        if (done || c.closed) return;
        buffer += decoder.decode(value, { stream: true });
        for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
          const message = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const data = /^event: tick\ndata: (.*)$/m.exec(message);
          if (data && !c.closed) handlers.tick(JSON.parse(data[1]));
        }
      }
    } catch {
      // cancelled
    }
  }

  const close = (c: Connection | null) => {
    if (!c) return;
    c.closed = true;
    void c.reader?.cancel().catch(() => {});
  };

  const transport: Transport = {
    get(path) {
      requests.push(path);
      return answer?.(path) ?? handle(path);
    },
    post(path, body) {
      return app.handle(new Request(`http://127.0.0.1:4747${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
    },
    events(handlers) {
      void connect(handlers);
      const mine = current;
      return () => close(mine);
    },
  };

  const dirOf = (n: number) => join(root, projectOf(n), ".claude", "fsloop", "runs", runId(n));

  return {
    root: resolve(root),
    /** The agent's environment the app reads, written now if no request has asked for it yet. */
    env,
    app,
    transport,
    requests,
    dirOf,
    /** Answers a path in the test's place; null hands it to the server. */
    answer(fn: ((path: string) => Promise<Response> | null) | null) {
      answer = fn;
    },
    /** Writes a file of run folder n, dated `at` (folder included), as fsloop would, then ticks the server twice: the
     * first tick sees the change, the second reads it settled — and tells the stream. */
    write(n: number, rel: string, text: string, at = NOW - MIN / 2) {
      if (shared) throw new Error("fixtureApp: the shared root of 63 is read-only — build the folders you write with `only`");
      const path = join(dirOf(n), rel);
      mkdirSync(join(path, ".."), { recursive: true });
      writeFileSync(path, text);
      utimesSync(path, new Date(at), new Date(at));
      utimesSync(dirOf(n), new Date(at), new Date(at));
      app.pulse();
      app.pulse();
    },
    /** One tick of the server: what changed on disk outside `write` (a new run folder) is read and told. */
    pulse() {
      app.pulse();
    },
    /** The live stream drops: the store hears its error. */
    drop() {
      const c = current;
      close(c);
      c?.handlers.error();
    },
    /** The stream comes back. */
    restore() {
      if (current) void connect(current.handlers);
    },
    close() {
      close(current);
      app.close();
      rmSync(temp, { recursive: true, force: true });
    },
  };
}

export type FixtureApp = ReturnType<typeof fixtureApp>;

export const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A run's card as the server builds it, with what a case says. */
export const makeCard = (over: Partial<RunCard>): RunCard => ({
  project: "tga",
  id: "a1",
  recorded: true,
  goal: null,
  mode: "worktree",
  N: 2,
  K: 3,
  models: ["claude-opus-5-5"],
  mirror: false,
  sessions: [],
  stage: "p1-review",
  stageLabel: "проход 1 · ревью",
  step: null,
  since: null,
  closed: false,
  outcome: null,
  units: {},
  unitsTotal: 0,
  blocked: [],
  launches: 0,
  running: 0,
  runningLastAt: {},
  launchCount: 0,
  spend: null,
  passes: [],
  commits: null,
  redGate: null,
  startedAt: null,
  updatedAt: null,
  lastWriteAt: null,
  errors: 0,
  agentModels: { chosen: [], missed: 0, error: null },
  critics: { changed: 0, missed: 0, error: null },
  dir: "",
  worktree: null,
  version: 1,
  ...over,
  key: over.key ?? `${over.project ?? "tga"}/${over.id ?? "a1"}`,
});

/** The real root of this machine at its largest on 24.11.2026 (surfaces/shell.md → RANGES; the final frames' «Закрытые
 * 66»): 72 recorded runs in 6 projects — 6 open, 2 of them waiting on the operator, 66 closed — and 3 folders without
 * run.json. `key` is a closed run, the oldest to close, whose record still names a failed stage check. */
export const REAL = { key: "tga/a098a7d4", open: 6, waiting: 2, closed: 66, unrecorded: 3 } as const;

const REAL_PROJECTS: Record<string, string> = { shop: "tga", fsloop: "fsloop", bots: "max-auto", admin: "db.ren.net", trigger: "tgtrigger" };
const CLONES = "ads.ren.net";
const at = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0);

/** The fixture root's 63 cards in the real root's shape: its open runs past six closed (the waiting ones kept open),
 * its closed ones cloned up to 64 under a sixth project, every project renamed to one of the machine's. `source`
 * names the fixture run each card is read from. */
export function realShape(cards: readonly RunCard[]): { cards: RunCard[]; source: Map<string, string> } {
  const open = cards.filter((c) => c.recorded && c.closed === false).sort((a, b) => Number(waits(b)) - Number(waits(a)) || a.key.localeCompare(b.key));
  const kept = new Set(open.slice(0, REAL.open).map((c) => c.key));
  const shut = (c: RunCard): RunCard => ({ ...c, closed: true, stageLabel: "прогон закрыт", outcome: { pushed: true, goalMet: true, held: [] }, redGate: null, blocked: [] });
  const base = cards.map((c) => (c.recorded && c.closed === false && !kept.has(c.key) ? shut(c) : c));
  const closed = base.filter((c) => c.recorded && c.closed === true);
  const clones = Array.from({ length: REAL.closed - closed.length }, (_, i) => ({ ...closed[i % closed.length], project: CLONES, id: `c${String(i + 1).padStart(7, "0")}`, source: closed[i % closed.length].key }));
  const source = new Map<string, string>();
  const renamed = [...base.map((c) => ({ ...c, project: REAL_PROJECTS[c.project] ?? c.project, source: c.key })), ...clones].map(({ source: from, ...c }) => {
    const card = { ...c, key: `${c.project}/${c.id}` } as RunCard;
    source.set(card.key, from);
    return card;
  });
  const oldest = renamed.filter((c) => c.recorded && c.closed === true && c.project !== CLONES).sort((a, b) => at(a.updatedAt) - at(b.updatedAt))[0];
  const [project, id] = REAL.key.split("/");
  source.set(REAL.key, source.get(oldest.key) as string);
  source.delete(oldest.key);
  Object.assign(oldest, { key: REAL.key, project, id, redGate: { at: "2026-10-23T12:00:00Z", problems: ["p2-assess-critic-code#code-2 has no decision row"] } });
  return { cards: renamed, source };
}

/** The fixture app answering in the real root's shape: the list, and each run read from its fixture folder under its
 * new address. */
export function serveRealShape(fx: FixtureApp): void {
  let source = new Map<string, string>();
  const read = (path: string) => fx.app.handle(new Request(`http://127.0.0.1:4747${path}`));
  fx.answer((path) => {
    if (path === "/api/runs")
      return read(path).then(async (res) => {
        const body = (await res.json()) as { list: RunCard[] };
        const shaped = realShape(body.list);
        source = shaped.source;
        return json(200, { ...body, list: shaped.cards });
      });
    const key = path.startsWith("/api/run?") ? new URLSearchParams(path.slice(path.indexOf("?"))).get("run") : null;
    const from = key ? source.get(key) : undefined;
    if (!key || !from || from === key) return null;
    const [project, id] = [key.slice(0, key.lastIndexOf("/")), key.slice(key.lastIndexOf("/") + 1)];
    return read(`/api/run?run=${encodeURIComponent(from)}`).then(async (res) => (res.ok ? json(200, { ...(await res.json()), key, project, id }) : res));
  });
}

/** The shell above its breakpoint (`wide`) or below it: jsdom has no layout, so the shell's one media query answers
 * as the test says; every other query keeps the setup's answer. */
function answerShellWidth(wide: boolean) {
  const base = window.matchMedia;
  window.matchMedia = ((query: string) => (query === SHELL_WIDE ? { ...base.call(window, query), matches: wide } : base.call(window, query))) as typeof window.matchMedia;
}

/** The shell as the app mounts it, on a memory router at `path`, the clock and the store's «now» at NOW — above its
 * breakpoint unless `wide` is false. `setClock` moves the shared clock (the store's reads keep NOW). */
export function renderShell(transport: Transport, { path = "/", extra, wide = true }: { path?: string; extra?: ReactElement; wide?: boolean } = {}) {
  answerShellWidth(wide);
  const store = createLiveStore(transport, { now: () => NOW });
  let clock = NOW;
  const probe = { location: null as Location | null, navigate: null as NavigateFunction | null, type: null as NavigationType | null };
  function Probe() {
    probe.location = useLocation();
    probe.navigate = useNavigate();
    probe.type = useNavigationType();
    return null;
  }
  const router = (
    <MemoryRouter initialEntries={[path]}>
      <Shell />
      <Probe />
      {extra}
    </MemoryRouter>
  );
  const tree = () => (
    <UiProvider>
      <ClockProvider now={clock}>
        <LiveProvider store={store}>{router}</LiveProvider>
      </ClockProvider>
    </UiProvider>
  );
  const view = render(tree());
  return {
    ...view,
    store,
    probe,
    again: () => view.rerender(tree()),
    setClock(at: number) {
      clock = at;
      view.rerender(tree());
    },
  };
}
