// The one path of a run setting — fsloopUI's writes into a running run's folder beside the verdicts: models.json
// (models.ts) and critics.json (critics.ts), which the orchestrator reads before each launch (run.md → Models, Critics).
// The run still open; the file as it stands read whole, as the orchestrator reads it — a BOM dropped, an entry with no
// time taken as made at the file's own; one that cannot be read is never written over: it may be a hand edit —; the
// change applied whole; then written through fsl.mjs's writeAtomic (a temp file and a rename, retried while Windows
// holds the file for a reader), so a reader never meets half a file. The HTTP route re-reads the run after it (http.ts).
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { writeAtomic } from "../../skills/fsloop/fsl.mjs";

/** A refused change: the HTTP status and the reason in the operator's words. */
export interface Refusal {
  status: 400 | 409 | 500;
  error: string;
}

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const objOf = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
/** An entry's time: its own when it names one that reads, else the file's (a hand edit with none). */
export const timeOf = (at: unknown, mtime: string): string => (typeof at === "string" && !Number.isNaN(Date.parse(at)) ? at : mtime);

/** One settings file of the run folder. */
export interface RunSetting<T> {
  file: string;
  /** The file's JSON checked whole; `mtime` — the file's time, an entry's when it names none. Throws the cause in the
   * operator's words. */
  parse: (json: unknown, mtime: string) => T;
  /** What the file holds for a value. */
  doc: (value: T) => unknown;
  /** The refusals' words: what does not change on a closed run, and what failed to save. */
  closed: string;
  failed: string;
}

/** Whether run.json says the run is closed; a run with no readable record is not. */
function isClosed(runDir: string): boolean {
  try {
    return (JSON.parse(readFileSync(join(runDir, "run.json"), "utf8")) as { closed?: unknown })?.closed === true;
  } catch {
    return false;
  }
}

/** A setting read whole: `null` when there is no file, else the value `parse` makes of it; a file that cannot be read
 * or parsed is `{ error }` with the cause. */
export function readRunSetting<T>(runDir: string, setting: RunSetting<T>): { value: T | null } | { error: string } {
  const path = join(runDir, setting.file);
  let text: string;
  let mtime: string;
  try {
    text = readFileSync(path, "utf8");
    mtime = statSync(path).mtime.toISOString();
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === "ENOENT") return { value: null };
    return { error: message(e) };
  }
  try {
    return { value: setting.parse(JSON.parse(text.replace(/^﻿/, "")), mtime) };
  } catch (e) {
    return { error: message(e) };
  }
}

/** The one write of a run setting: `apply` makes the next value from the file as it stands (`null` — no file yet), or
 * refuses the change. Returns the value written. */
export function writeRunSetting<T>(runDir: string, setting: RunSetting<T>, key: string, apply: (prev: T | null) => { next: T } | Refusal): { status: 200; value: T } | Refusal {
  if (isClosed(runDir)) return { status: 409, error: `Прогон ${key} закрыт — ${setting.closed}` };
  const read = readRunSetting(runDir, setting);
  if ("error" in read) return { status: 409, error: `${setting.file} не прочитан: ${read.error} — исправьте или удалите файл` };
  const applied = apply(read.value);
  if ("error" in applied) return applied;
  try {
    writeAtomic(join(runDir, setting.file), JSON.stringify(setting.doc(applied.next), null, 2) + "\n");
  } catch (e) {
    return { status: 500, error: `${setting.failed}: ${message(e)}` };
  }
  return { status: 200, value: applied.next };
}
