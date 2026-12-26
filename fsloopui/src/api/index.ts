// The client's one way to the server: the run list, a run, the tick stream, the three writes, a report's text, a
// frame's address and the agent's environment. Every call goes through a transport — the browser's `fetch` and `EventSource` in the app, the
// server's own handler in the tests — and every refusal reads as an Error carrying the server's own words.
import { createContext, createElement, useContext, type ReactNode } from "react";
import { FINAL_REPORT, type RunCard, type ServedRun, type WrittenVerdict } from "../../shared/model.ts";
import type { AssessmentKey, CriticChoices, LensKey, Mode } from "../../shared/critics.ts";
import type { Choices, ModelWord, RoleKey } from "../../shared/models.ts";
import type { Verdict } from "../../shared/states.ts";
import type { EnvDir, EnvFile, EnvSnapshot } from "../../shared/env.ts";

export interface Versions {
  list: number;
  runs: Record<string, number>;
}

export interface StreamHandlers {
  open(): void;
  tick(versions: Versions): void;
  error(): void;
}

/** How the client reaches the server: a GET, a JSON POST and the tick stream. */
export interface Transport {
  get(path: string): Promise<Response>;
  post(path: string, body: unknown): Promise<Response>;
  /** Opens the stream; the function it returns closes it. */
  events(handlers: StreamHandlers): () => void;
}

/** The browser's `fetch`; it rejects only when no answer came, in the browser's own words («Failed to fetch»), which no
 * toast or failed part shows (p4-review-critic-craft craft-24). */
const ask = (path: string, init: RequestInit): Promise<Response> =>
  fetch(path, init).catch((e: unknown) => {
    throw new Error("сервер fsloopUI не ответил", { cause: e });
  });

export const httpTransport: Transport = {
  get: (path) => ask(path, { cache: "no-store" }),
  post: (path, body) => ask(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  events(handlers) {
    const source = new EventSource("/api/events");
    source.addEventListener("open", () => handlers.open());
    source.addEventListener("error", () => handlers.error());
    source.addEventListener("tick", (event) => {
      try {
        handlers.tick(JSON.parse((event as MessageEvent<string>).data));
      } catch {
        // a tick that is not JSON carries nothing
      }
    });
    return () => source.close();
  },
};

export interface RunList {
  version: number;
  list: RunCard[];
  roots: string[];
}

export interface VerdictBody {
  run: string;
  findings: string[];
  /** null clears the findings' verdict (rules/ui → Conventions 6: pressing the pressed verdict). */
  verdict: Verdict | null;
  note: string | null;
}

export interface ModelsBody {
  run: string;
  /** The roles changed: a model, or null — back to the default. */
  models: Partial<Record<RoleKey, ModelWord | null>>;
}

export interface SavedModels {
  models: Choices;
  at: string;
}

export interface CriticsBody {
  run: string;
  /** The lenses changed: `false` — not launched, `null` — back to the skill's own condition. */
  lenses?: Partial<Record<LensKey, false | null>>;
  /** The assessments changed: a mode or a model, `null` — back to its default; an absent one keeps its choice. */
  assessments?: Partial<Record<AssessmentKey, { mode?: Mode | null; model?: ModelWord | null }>>;
}

export interface SavedCritics {
  critics: CriticChoices;
  at: string;
}

export interface Api {
  /** The run list with its version. */
  runs(): Promise<RunList>;
  /** One run as served; null when the server has no such run. */
  run(key: string): Promise<ServedRun | null>;
  /** Opens the tick stream; the function it returns closes it. */
  events(handlers: StreamHandlers): () => void;
  /** Saves the user's verdict on the findings named, or clears it; returns the line as the server wrote it. */
  verdict(body: VerdictBody): Promise<WrittenVerdict>;
  /** Saves the operator's models for the roles named; returns the run's whole roles map as the server saved it. */
  models(body: ModelsBody): Promise<SavedModels>;
  /** Saves the operator's critics for the settings named; returns the run's whole critics.json as the server saved it. */
  critics(body: CriticsBody): Promise<SavedCritics>;
  /** A launch's report, or the run's final one, as written. Read again only when its record in the run has changed since. */
  report(runKey: string, file: string): Promise<string>;
  /** The agent's environment: its sources, the status rows and the settings' hooks. */
  env(): Promise<EnvSnapshot>;
  /** A folder of the environment by its address (`<source>:<path>`). */
  envDir(at: string): Promise<EnvRead<EnvDir>>;
  /** A file of the environment by its address, its text masked by the server. */
  envFile(at: string): Promise<EnvRead<EnvFile>>;
}

/** A folder or a file the server answered for: its content, or the refusal it gave — a bad address, a refused or a
 * missing one — in its own words. A server that failed throws instead. */
export type EnvRead<T> = { ok: true; value: T } | { ok: false; status: 400 | 403 | 404; error: string; cause: string | null };

async function envRead<T>(res: Response): Promise<EnvRead<T>> {
  if (res.ok) return { ok: true, value: (await res.json()) as T };
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    const body = (await res.json().catch(() => ({}))) as { error?: unknown; cause?: unknown };
    return { ok: false, status: res.status, error: typeof body.error === "string" ? body.error : `сервер ответил ${res.status}`, cause: typeof body.cause === "string" ? body.cause : null };
  }
  return refused(res);
}

/** The server's words for a refusal: a report's cause first, else its error, else the status. */
async function causeOf(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (body && typeof body.cause === "string") return body.cause;
    if (body && typeof body.error === "string") return body.error;
  } catch {
    // not JSON
  }
  return `сервер ответил ${res.status}`;
}

async function refused(res: Response): Promise<never> {
  throw new Error(await causeOf(res));
}

const query = (params: Record<string, string>) =>
  Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");

/** A frame's address, also for a report's frames. */
export const frameSrc = (runKey: string, name: string): string => `/api/frame?${query({ run: runKey, name })}`;

const basename = (p: string) => p.split(/[\\/]/).at(-1) ?? p;

/** A report's stamp in the run: everything the run model read from that file. The served run carries no launch report's
 * time, so a rewrite that moves none of it is not seen; one that moves a section, a finding or a verdict is. The final
 * report's stamp is its last write. */
function reportStamp(run: ServedRun, file: string): string | null {
  if (file === FINAL_REPORT) return run.finalReport ?? null;
  const l = run.launches.find((x) => x.report && basename(x.report) === file);
  return l ? JSON.stringify([l.report, l.reportMissing, l.sections, l.unparsed, l.verdicts, l.findings]) : null;
}

/** The run as a view reads it. A running launch's last write moves with every write of the run, so the server keeps
 * it out of the run's version and serves it with its card (improve-17): it is the card's when the card's is later, and
 * the run stays the same object when none is. The run's tokens are read from the card where they are shown (the
 * header), never laid over the run (code-22). */
export function withLive(run: ServedRun, card: Pick<RunCard, "runningLastAt"> | undefined): ServedRun {
  if (!card) return run;
  let moved = false;
  const running = run.running.map((r) => {
    const at = card.runningLastAt[r.agentId];
    if (!at || (r.lastAt !== null && at <= r.lastAt)) return r;
    moved = true;
    return { ...r, lastAt: at };
  });
  return moved ? { ...run, running } : run;
}

/** Runs and report texts kept for the re-read rule: a few, the newest. */
const KEEP = 8;

function remember<K, V>(map: Map<K, V>, key: K, value: V) {
  map.delete(key);
  map.set(key, value);
  for (const old of map.keys()) {
    if (map.size <= KEEP) break;
    map.delete(old);
  }
}

export function createApi(transport: Transport): Api {
  /** The newest copy of each run read lately: where a report's stamp is looked up. */
  const runs = new Map<string, ServedRun>();
  /** The report texts read, with the stamp they were read at. */
  const reads = new Map<string, { stamp: string; text: string }>();

  return {
    async runs() {
      const res = await transport.get("/api/runs");
      if (!res.ok) return refused(res);
      const body = (await res.json()) as { version: number; list: RunCard[]; roots?: string[] };
      return { version: body.version, list: body.list, roots: body.roots ?? [] };
    },
    async run(key) {
      const res = await transport.get(`/api/run?${query({ run: key })}`);
      if (res.status === 404) {
        runs.delete(key);
        return null;
      }
      if (!res.ok) return refused(res);
      const run = (await res.json()) as ServedRun;
      remember(runs, key, run);
      return run;
    },
    events: (handlers) => transport.events(handlers),
    async verdict(body) {
      const res = await transport.post("/api/verdict", body);
      if (!res.ok) return refused(res);
      return ((await res.json()) as { verdict: WrittenVerdict }).verdict;
    },
    async models(body) {
      const res = await transport.post("/api/models", body);
      if (!res.ok) return refused(res);
      return (await res.json()) as SavedModels;
    },
    async critics(body) {
      const res = await transport.post("/api/critics", body);
      if (!res.ok) return refused(res);
      return (await res.json()) as SavedCritics;
    },
    async report(runKey, file) {
      const id = `${runKey}\n${file}`;
      const run = runs.get(runKey);
      const stamp = run ? reportStamp(run, file) : null;
      const kept = reads.get(id);
      if (stamp !== null && kept?.stamp === stamp) return kept.text;
      const res = await transport.get(`/api/report?${query({ run: runKey, file })}`);
      if (!res.ok) return refused(res);
      const text = await res.text();
      if (stamp !== null) remember(reads, id, { stamp, text });
      else reads.delete(id);
      return text;
    },
    async env() {
      const res = await transport.get("/api/env");
      if (!res.ok) return refused(res);
      return (await res.json()) as EnvSnapshot;
    },
    envDir: async (at) => envRead<EnvDir>(await transport.get(`/api/env/dir?${query({ at })}`)),
    envFile: async (at) => envRead<EnvFile>(await transport.get(`/api/env/file?${query({ at })}`)),
  };
}

const ApiContext = createContext<Api | null>(null);

/** The API a tree under it calls; the live store's provider sets it from its own transport. */
export function ApiProvider({ value, children }: { value: Api; children: ReactNode }) {
  return createElement(ApiContext.Provider, { value }, children);
}

export function useApi(): Api {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi: no ApiProvider above");
  return api;
}
