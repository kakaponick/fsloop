// One walk of a run: its folder, and the transcripts its record names — the orchestrator's sessions with their
// sub-agents, and the launches'. It gives the store its version stamp and the card the times its liveness counts
// from, together, once per tick and asynchronously: a request is answered while a walk is in flight (runtime cand-1),
// and nothing else lists these folders on a tick (improve-17). A closed run at rest is not walked whole: only the
// files its model reads are checked, by name (`walkClosed`; p4-review-critic-runtime cand-1).
import { createHash } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, normalize, relative, resolve, sep } from "node:path";
import { FINAL_REPORT, type Run } from "../shared/model.ts";
import { NOT_THE_RUNS } from "./card.ts";

/** What a walk reads beside the folder: the run's transcripts, as its last model named them. */
export interface Targets {
  /** The orchestrator's transcripts, each beside its folder of sub-agents — the launches it started. */
  sessions: string[];
  /** The launches' transcripts. */
  launches: string[];
  /** A closed run's transcripts are no longer its writes, and its model reads none: they are not listed. */
  open: boolean;
  /** A closed run's reports its model reads, beside CLOSED_READS: paths in the folder. */
  reports?: string[];
}

export interface Walk {
  /** An open run: every file of the folder with its size and mtime, and the launches started; a closed one: the files
   * its model reads. As one hash — the version stamp. */
  stamp: string;
  /** Each file walked, by its path in the folder: its size and mtime. Kept for a stamp of other targets (`walkAgain`). */
  files: ReadonlyMap<string, string>;
  /** The newest mtime of the run's own writes in its folder: every entry at any depth but fsloopUI's (NOT_THE_RUNS). */
  newest: number;
  /** An open run's transcripts, newest mtime: the sessions', their sub-agents' at any depth, the launches'. */
  transcripts: number;
  /** Each sub-agent transcript's mtime by agent id: a running launch's last write. */
  agents: Map<string, number>;
}

/** The files of its folder a closed run's model is read from (run.ts → readRun), beside the names of its frames and the
 * reports its record sends it to (`targetsOf`). A reader added there is added here. */
const CLOSED_READS = ["common.md", "critics.json", "human.jsonl", "models.json", FINAL_REPORT, "run.json"];
const SHOTS = "shots";

/** The reports a closed run's model reads: a design check's, whose cut conventions are read whole from it, and one that
 * was missing, whose error says whether it is there. A path out of the folder is no file of the run. */
const reportsOf = (launches: Run["launches"]): string[] => [
  ...new Set(
    launches
      .filter((l) => l.report && (l.reportMissing || l.sections.CONVENTIONS))
      .map((l) => normalize(l.report ?? ""))
      .filter((p) => !isAbsolute(p) && !p.startsWith("..")),
  ),
];

/** The targets of a run read: what the next walk of it reads beside the folder. */
export const targetsOf = (run: Pick<Run, "sessions" | "launches" | "closed">): Targets => ({
  sessions: run.sessions.map((s) => s.transcript).filter((t): t is string => Boolean(t)),
  launches: run.launches.map((l) => l.transcript).filter((t): t is string => Boolean(t)),
  open: run.closed !== true,
  reports: run.closed === true ? reportsOf(run.launches) : [],
});

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const timeOf = async (path: string) => (await stat(path).catch(() => null))?.mtimeMs ?? 0;
const signOf = (s: { size: number; mtimeMs: number }) => `${s.size}:${s.mtimeMs}`;
const isFolder = (dir: string) =>
  stat(dir).then(
    (s) => s.isDirectory(),
    () => false,
  );

/** The folder listed once, every subfolder at once; null when it is gone. */
async function walkFolder(dir: string): Promise<Pick<Walk, "files" | "newest"> | null> {
  if (!(await isFolder(dir))) return null;
  let newest = 0;
  // The files come back in name order, so the stamp is stable.
  const walk = async (d: string, top: boolean): Promise<[string, string][]> => {
    let entries;
    try {
      entries = (await readdir(d, { withFileTypes: true })).sort(byName);
    } catch {
      return [];
    }
    const files = await Promise.all(
      entries.map(async (e): Promise<[string, string][]> => {
        const p = join(d, e.name);
        const s = await stat(p).catch(() => null);
        if (!s) return [];
        if (!(top && NOT_THE_RUNS.has(e.name))) newest = Math.max(newest, s.mtimeMs);
        return e.isDirectory() ? walk(p, false) : [[relative(dir, p), signOf(s)]];
      }),
    );
    return files.flat();
  };
  return { files: new Map(await walk(dir, true)), newest };
}

/** An open run's transcripts listed once: each session's sub-agents folder gives the launches started (its meta files)
 * and every sub-agent transcript's time; the sessions' and the launches' own are dated beside it. */
async function walkTranscripts({ sessions, launches, open }: Targets): Promise<{ started: string[] } & Pick<Walk, "transcripts" | "agents">> {
  const agents = new Map<string, number>();
  if (!open) return { started: [], transcripts: 0, agents };
  const folders = sessions.map((t) => join(dirname(t), basename(t, ".jsonl"), "subagents"));
  let transcripts = 0;
  const under = async (d: string, top: boolean): Promise<string[]> => {
    let entries;
    try {
      entries = (await readdir(d, { withFileTypes: true })).sort(byName);
    } catch {
      return [];
    }
    await Promise.all(
      entries.map(async (e) => {
        const p = join(d, e.name);
        if (e.isDirectory()) return void (await under(p, false));
        if (!e.name.endsWith(".jsonl")) return;
        const at = await timeOf(p);
        transcripts = Math.max(transcripts, at);
        if (top) agents.set(e.name.replace(/^agent-/, "").replace(/\.jsonl$/, ""), at);
      }),
    );
    return top ? entries.filter((e) => e.name.endsWith(".meta.json")).map((e) => e.name) : [];
  };
  const inside = folders.map((d) => resolve(d) + sep);
  const own = [...sessions, ...launches.filter((t) => !inside.some((d) => resolve(t).startsWith(d)))];
  const [started, times] = await Promise.all([Promise.all(folders.map((d) => under(d, true))), Promise.all(own.map(timeOf))]);
  for (const at of times) transcripts = Math.max(transcripts, at);
  return { started: started.flat(), transcripts, agents };
}

/** A walk's stamp for the run's targets. A closed run's is the same whether its folder was walked whole or by name. */
function stampOf(files: Walk["files"], { open, reports = [] }: Targets, started: string[]): string {
  const hash = createHash("sha1");
  if (open) {
    for (const [path, sign] of files) hash.update(`${path}:${sign}\n`);
    for (const x of started) hash.update(x);
  } else {
    for (const path of [...CLOSED_READS, ...reports]) hash.update(`${path}:${files.get(path) ?? "—"}\n`);
    // The model holds the frames' names, not their bytes.
    for (const path of [...files.keys()].filter((p) => dirname(p) === SHOTS && p.endsWith(".png")).sort()) hash.update(`${path}\n`);
  }
  return hash.digest("hex");
}

/** The run walked once: its folder and its transcripts. Null when the folder is gone. */
export async function walkRun(dir: string, targets: Targets): Promise<Walk | null> {
  const [folder, { started, ...t }] = await Promise.all([walkFolder(dir), walkTranscripts(targets)]);
  return folder && { ...folder, ...t, stamp: stampOf(folder.files, targets, started) };
}

/** A closed run checked: only the files its model reads are statted, whatever else its folder holds, and the names of
 * its frames listed. `newest` is the newest of those files. Null when the folder is gone. */
export async function walkClosed(dir: string, targets: Targets): Promise<Walk | null> {
  if (!(await isFolder(dir))) return null;
  let newest = 0;
  const files = new Map<string, string>();
  const [names] = await Promise.all([
    readdir(join(dir, SHOTS)).catch((): string[] => []),
    ...[...CLOSED_READS, ...(targets.reports ?? [])].map(async (path) => {
      const s = await stat(join(dir, path)).catch(() => null);
      if (!s?.isFile()) return;
      files.set(path, signOf(s));
      if (!NOT_THE_RUNS.has(path)) newest = Math.max(newest, s.mtimeMs);
    }),
  ]);
  for (const name of names) files.set(join(SHOTS, name), "");
  return { stamp: stampOf(files, targets, []), files, newest, transcripts: 0, agents: new Map() };
}

/** A walk's folder with other targets: a read whose record names other sessions or reports than the walk read. */
export async function walkAgain(walk: Walk, targets: Targets): Promise<Walk> {
  const { started, ...t } = await walkTranscripts(targets);
  return { ...walk, ...t, stamp: stampOf(walk.files, targets, started) };
}
