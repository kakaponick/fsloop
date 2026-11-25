// fsloopUI's one write (rules/ui → Scope, Conventions 6): the user's verdict on a finding, one JSON line appended
// to the run's human.jsonl in the form fsl.mjs reads (run.md → Run folder).
import { appendFileSync, closeSync, openSync, readSync, statSync } from "node:fs";
import { join } from "node:path";
import { HUMAN_VERDICTS } from "../../skills/fsloop/fsl.mjs";
import type { UserVerdict } from "../shared/model.ts";
import type { Verdict } from "../shared/states.ts";

export const isVerdict = (v: unknown): v is Verdict => typeof v === "string" && HUMAN_VERDICTS.includes(v);

/** Whether the file ends mid-line — a writer cut short — so the next line must start on its own. */
function endsMidLine(path: string): boolean {
  let size: number;
  try {
    size = statSync(path).size;
  } catch {
    return false;
  }
  if (!size) return false;
  const fd = openSync(path, "r");
  try {
    const last = Buffer.alloc(1);
    readSync(fd, last, 0, 1, size - 1);
    return last[0] !== 0x0a;
  } finally {
    closeSync(fd);
  }
}

/** A line as written: a verdict, or `verdict: null` — the cleared form, which ends the verdict before it with no note
 * (rules/ui → Conventions 6: pressing the pressed verdict clears it). */
export type WrittenVerdict = Omit<UserVerdict, "verdict"> & { verdict: Verdict | null };

/** Appends `{finding, verdict, note, at}`; earlier lines stay, the latest one is the finding's verdict. */
export function appendVerdict(runDir: string, { finding, verdict, note }: { finding: string; verdict: Verdict | null; note?: string | null }, at = new Date().toISOString()): WrittenVerdict {
  return appendVerdicts(runDir, { findings: [finding], verdict, note }, at);
}

/** A selection's verdict (ux 6): one line per finding, the same verdict, note and time, in one write. */
export function appendVerdicts(runDir: string, { findings, verdict, note }: { findings: readonly string[]; verdict: Verdict | null; note?: string | null }, at = new Date().toISOString()): WrittenVerdict {
  if (verdict !== null && !isVerdict(verdict)) throw new Error(`unknown verdict ${String(verdict)}`);
  const path = join(runDir, "human.jsonl");
  const kept = verdict !== null && typeof note === "string" && note.trim() ? note.trim() : null;
  const text = findings.map((finding) => `${JSON.stringify({ finding, verdict, note: kept, at })}\n`).join("");
  appendFileSync(path, `${endsMidLine(path) ? "\n" : ""}${text}`);
  return { verdict, note: kept, at };
}
