// The one path of a run setting (models.json, critics.json — surfaces/models.md, surfaces/critics.md → CONTRACT): the
// run still open, the file read whole as the orchestrator reads it (a BOM dropped, an entry's missing time the file's
// own), one that cannot be read never written over, the change applied whole, then written through a temp file and a
// rename and read back. Run over a setting of its own, against temp run folders.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { readRunSetting, writeRunSetting, type RunSetting } from "./run-settings.ts";

const temp = mkdtempSync(join(tmpdir(), "fsloopui-run-settings-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
let n = 0;
/** A run folder: open unless `closed`, with count.json's text when given. */
function runDir({ closed = false, count }: { closed?: boolean; count?: string } = {}) {
  const dir = join(temp, `run${++n}`);
  mkdirSync(dir);
  writeFileSync(join(dir, "run.json"), JSON.stringify({ version: 3, id: `run${n}`, closed }));
  if (count !== undefined) writeFileSync(join(dir, "count.json"), count);
  return dir;
}
const AT = "2026-11-24T10:40:12.345Z";
/** The time a hand edit was saved: 24.11.2026 13:30 МСК. */
const EDITED = new Date("2026-11-24T10:30:00.000Z");

/** A setting of the test's own: a count, with the time it was set. */
const COUNT: RunSetting<{ n: number; at: string }> = {
  file: "count.json",
  parse(json, mtime) {
    const o = json as { version?: unknown; n?: unknown; at?: unknown } | null;
    if (o?.version !== 1 || typeof o.n !== "number") throw new Error("нужен формат {version: 1, n: …}");
    return { n: o.n, at: typeof o.at === "string" ? o.at : mtime };
  },
  doc: (value) => ({ version: 1, ...value }),
  closed: "счёт не меняется",
  failed: "Счёт не сохранился",
};
/** The run as the store's live build has it: its key, and whether it is closed (runtime cand-4). */
const OPEN = { key: "app/x", closed: false };
const plusOne =(prev: { n: number } | null) => ({ next: { n: (prev?.n ?? 0) + 1, at: AT } });

describe("writeRunSetting", () => {
  test("applied to the file as it stands, written whole through a temp file and a rename, then read back", () => {
    const dir = runDir();
    expect(writeRunSetting(dir, COUNT, OPEN,plusOne)).toEqual({ status: 200, value: { n: 1, at: AT } });
    expect(writeRunSetting(dir, COUNT, OPEN,plusOne)).toEqual({ status: 200, value: { n: 2, at: AT } });
    expect(readFileSync(join(dir, "count.json"), "utf8")).toBe(`{\n  "version": 1,\n  "n": 2,\n  "at": "${AT}"\n}\n`);
    expect(readdirSync(dir).sort()).toEqual(["count.json", "run.json"]);
    expect(readRunSetting(dir, COUNT)).toEqual({ value: { n: 2, at: AT } });
  });

  test("a run the live build has closed is refused before the change is made, the file untouched — whatever run.json still says", () => {
    const dir = runDir({ closed: false, count: '{"version":1,"n":7}' });
    let asked = false;
    const refused = writeRunSetting(dir, COUNT, { key: "app/run9", closed: true }, (prev) => ((asked = true), plusOne(prev)));
    expect(refused).toEqual({ status: 409, error: "Прогон app/run9 закрыт — счёт не меняется" });
    expect(asked).toBe(false);
    expect(readFileSync(join(dir, "count.json"), "utf8")).toBe('{"version":1,"n":7}');
  });

  test("a file that cannot be read is refused with its cause and never written over — it may be a hand edit", () => {
    const dir = runDir({ count: '{"version":2,"n":7}' });
    expect(writeRunSetting(dir, COUNT, OPEN,plusOne)).toEqual({ status: 409, error: "count.json не прочитан: нужен формат {version: 1, n: …} — исправьте или удалите файл" });
    expect(readFileSync(join(dir, "count.json"), "utf8")).toBe('{"version":2,"n":7}');
  });

  test("the change's own refusal is the answer, and nothing is written", () => {
    const dir = runDir();
    expect(writeRunSetting(dir, COUNT, OPEN,() => ({ status: 400, error: "Не выбрано ни одной настройки" }))).toEqual({ status: 400, error: "Не выбрано ни одной настройки" });
    expect(existsSync(join(dir, "count.json"))).toBe(false);
  });
});

describe("a cause in plain words, never node's own message (p4-review-critic-runtime#runtime-2)", () => {
  test("a folder in the file's place, a text that is not JSON", () => {
    const dir = runDir();
    mkdirSync(join(dir, "count.json"));
    expect(readRunSetting(dir, COUNT)).toEqual({ error: "на месте файла — папка" });
    expect(readRunSetting(runDir({ count: "{ hand edit" }), COUNT)).toEqual({ error: "это не JSON: ошибка в строке 1, позиция 3" });
  });

  test("a run folder gone before the save", () => {
    const dir = runDir();
    const saved = writeRunSetting(dir, COUNT, OPEN, (prev) => {
      rmSync(dir, { recursive: true });
      return plusOne(prev);
    });
    expect(saved).toEqual({ status: 500, error: "Счёт не сохранился: папки прогона больше нет" });
  });
});

describe("readRunSetting", () => {
  test("no file is no value; a hand edit with a BOM is read, its entry with no time taken as made at the file's time", () => {
    expect(readRunSetting(runDir(), COUNT)).toEqual({ value: null });
    const dir = runDir({ count: '﻿{"version":1,"n":5}' });
    utimesSync(join(dir, "count.json"), EDITED, EDITED);
    expect(readRunSetting(dir, COUNT)).toEqual({ value: { n: 5, at: "2026-11-24T10:30:00.000Z" } });
  });
});
