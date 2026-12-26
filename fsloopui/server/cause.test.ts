// Why a file was not read, not saved or not parsed, in plain words: node's message carries the machine's path and an
// English phrase, and none of it reaches a page (p4-review-critic-runtime#runtime-2). The same words at the routes —
// http.test.ts, run-settings.test.ts.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { whyNot, whyNotJson, whyNotSaved } from "./cause.ts";

const temp = mkdtempSync(join(tmpdir(), "fsloopui-cause-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** An error as node words one: its code, an English phrase and the machine's path. */
const nodeError = (code: string) => Object.assign(new Error(`${code}: operation not permitted, open 'C:\\dev\\app\\report.md'`), { code });
const thrown = (work: () => unknown): unknown => {
  try {
    work();
  } catch (e) {
    return e;
  }
  throw new Error("nothing was thrown");
};

describe("whyNot — a file or a folder not read", () => {
  test("the disk's own errors: a folder read as a file, a file that is not there", () => {
    expect(whyNot(thrown(() => readFileSync(temp, "utf8")))).toBe("на месте файла — папка");
    expect(whyNot(thrown(() => readFileSync(join(temp, "none.md"), "utf8")))).toBe("файла больше нет");
  });

  test("a folder has its own words", () => {
    expect(["EPERM", "ENOENT", "ENOTDIR", "EBUSY"].map((code) => whyNot(nodeError(code), "dir"))).toEqual(["нет доступа", "папки больше нет", "папки больше нет", "папка занята другой программой"]);
  });

  test("a code no word stands for is named alone; an error with none is not quoted", () => {
    expect(whyNot(nodeError("EIO"))).toBe("не открывается (EIO)");
    expect(whyNot(new TypeError("Cannot read properties of undefined"))).toBe("не открывается");
    expect(whyNot(null)).toBe("не открывается");
  });
});

describe("whyNotSaved — a file not written", () => {
  test.each([
    ["EACCES", "нет доступа"],
    ["EPERM", "нет доступа"],
    ["EBUSY", "файл занят другой программой"],
    ["EISDIR", "на месте файла — папка"],
    ["ENOENT", "папки прогона больше нет"],
    ["ENOSPC", "на диске нет места"],
    ["EROFS", "диск открыт только для чтения"],
    ["EIO", "файл не записывается (EIO)"],
  ])("%s — %s", (code, words) => expect(whyNotSaved(nodeError(code))).toBe(words));
});

describe("whyNotJson — a file that is not JSON", () => {
  // Texts broken by hand, the place counted by eye; node gives a place or the character it stopped at.
  test.each([
    ['{\n  "version": 1,\n  hand\n}', "это не JSON: ошибка в строке 3, позиция 3"],
    ["{ hand edit", "это не JSON: ошибка в строке 1, позиция 3"],
    ['{"version": 1, "roles": }', "это не JSON: лишний знак «}»"],
    ["", "это не JSON: текст обрывается"],
  ])("%j", (text, words) => expect(whyNotJson(thrown(() => JSON.parse(text)))).toBe(words));
});
