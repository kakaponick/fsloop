// fsloopUI's third write (surfaces/critics.md → CONTRACT): the operator's critics for a running run, in the run
// folder's critics.json — every key and value valid or nothing written, written whole through a temp file and a rename,
// refused on a closed run, over a critics.json that cannot be read, for a locked lens, a lens that never runs here and
// A off. Called directly against a temp folder.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import type { CriticLocks } from "../shared/critics.ts";
import { abDefault, readCritics, writeCritics } from "./critics.ts";

const temp = mkdtempSync(join(tmpdir(), "fsloopui-critics-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
let n = 0;
/** A run folder: open unless `closed`, with critics.json's text when given. */
function runDir({ closed = false, critics }: { closed?: boolean; critics?: string } = {}) {
  const dir = join(temp, `run${++n}`);
  mkdirSync(dir);
  writeFileSync(join(dir, "run.json"), JSON.stringify({ version: 3, id: `run${n}`, closed }));
  if (critics !== undefined) writeFileSync(join(dir, "critics.json"), critics);
  return dir;
}
const file = (dir: string) => readFileSync(join(dir, "critics.json"), "utf8");
const AT = "2026-11-24T10:40:12.345Z";
const LATER = "2026-11-24T10:52:00.000Z";
/** The time a hand edit was saved: 24.11.2026 13:30 МСК. */
const EDITED = new Date("2026-11-24T10:30:00.000Z");
/** This run's locks (surfaces/critics.md → RANGES: N=4, no source, a bar). */
const LOCKS: CriticLocks = {
  locked: { "review.code": "review-gate", "verdict.craft-verdict": "verdict-gate", "verdict.code-verdict": "verdict-gate", "assess.improve": "next-pass", "assess.craft-assess": "bar" },
  never: { "review.parity": "no-source", "assess.parity-assess": "no-source" },
};
const opts = (key = "app/x", closed = false) => ({ key, closed, locks: LOCKS });

describe("writeCritics", () => {
  test("a valid change writes critics.json as the contract states: version 1, lenses and assessments, each with its time", () => {
    const dir = runDir();
    const saved = writeCritics(dir, { lenses: { "review.runtime": false, "map.craft-assess": null }, assessments: { A: { mode: "inline" }, B: { mode: "off" } } }, AT, opts());
    const critics = {
      lenses: { "review.runtime": { run: false, at: AT }, "map.craft-assess": { run: null, at: AT } },
      assessments: { A: { mode: "inline", model: null, at: AT }, B: { mode: "off", model: null, at: AT } },
    };
    expect(saved).toEqual({ status: 200, answer: { critics, at: AT } });
    expect(JSON.parse(file(dir))).toEqual({ version: 1, ...critics });
    // written through a temp file and a rename: nothing else is left in the folder
    expect(readdirSync(dir).sort()).toEqual(["critics.json", "run.json"]);
  });

  test("two writes keep both; an assessment's mode and model change apart; a key chosen again keeps only its latest choice", () => {
    const dir = runDir();
    writeCritics(dir, { lenses: { "review.craft": false }, assessments: { B: { model: "haiku" } } }, AT, opts());
    writeCritics(dir, { assessments: { B: { mode: "inline" } } }, LATER, opts());
    writeCritics(dir, { lenses: { "decompose.shape": false } }, LATER, opts());
    expect(JSON.parse(file(dir))).toEqual({
      version: 1,
      lenses: { "review.craft": { run: false, at: AT }, "decompose.shape": { run: false, at: LATER } },
      assessments: { B: { mode: "inline", model: "haiku", at: LATER } },
    });
    writeCritics(dir, { lenses: { "review.craft": null } }, LATER, opts());
    expect(JSON.parse(file(dir)).lenses["review.craft"]).toEqual({ run: null, at: LATER });
  });

  test("every refusal of the contract, and nothing written", () => {
    const dir = runDir();
    const keys = "map.craft-assess, decompose.shape, decompose.design, review.code, review.runtime, review.craft, review.parity, verdict.craft-verdict, verdict.code-verdict, assess.craft-assess, assess.parity-assess, assess.improve, integrate.craft-verdict, A, B";
    expect(writeCritics(dir, {}, AT, opts())).toEqual({ status: 400, error: "Не выбрано ни одной настройки" });
    expect(writeCritics(dir, { lenses: { "review.lint": false } }, AT, opts())).toEqual({ status: 400, error: `Настройка review.lint неизвестна: ${keys}` });
    expect(writeCritics(dir, { assessments: { C: { mode: "inline" } } }, AT, opts())).toEqual({ status: 400, error: `Настройка C неизвестна: ${keys}` });
    expect(writeCritics(dir, { assessments: { A: { speed: "fast" } } }, AT, opts())).toEqual({ status: 400, error: "Настройка A.speed неизвестна: A.mode, A.model" });
    expect(writeCritics(dir, { lenses: { "review.runtime": true } }, AT, opts())).toEqual({ status: 400, error: "Значение true для review.runtime неизвестно: false, null" });
    expect(writeCritics(dir, { assessments: { B: { mode: "fast" } } }, AT, opts())).toEqual({ status: 400, error: "Значение fast для B.mode неизвестно: isolated, inline, off, null" });
    expect(writeCritics(dir, { assessments: { A: { model: "gpt-5" } } }, AT, opts())).toEqual({ status: 400, error: "Значение gpt-5 для A.model неизвестно: opus, sonnet, haiku, fable, null" });
    expect(writeCritics(dir, { assessments: { A: { mode: "off" } } }, AT, opts())).toEqual({ status: 400, error: "Разбор A нельзя выключить: без него нет баллов critique" });
    expect(writeCritics(dir, { lenses: { "review.runtime": false, "review.code": false } }, AT, opts())).toEqual({ status: 409, error: "Критик кода на этапе «ревью» обязателен: ревью не пройдёт без отчёта критика кода — прогон остановится" });
    expect(writeCritics(dir, { lenses: { "review.parity": false } }, AT, opts())).toEqual({ status: 409, error: "Критик переноса в этом прогоне не запускается: прогон ничего не переносит из старой системы" });
    expect(existsSync(join(dir, "critics.json"))).toBe(false);
    // an assessment, or the lenses or assessments as a whole, that is not an object: its value refused, not read as {}
    expect(writeCritics(dir, { assessments: { A: "off" } }, AT, opts())).toEqual({ status: 400, error: "Значение off для A неизвестно: нужен объект {mode, model}" });
    expect(writeCritics(dir, { assessments: { A: null } }, AT, opts())).toEqual({ status: 400, error: "Значение null для A неизвестно: нужен объект {mode, model}" });
    expect(writeCritics(dir, { assessments: { B: [] } }, AT, opts())).toEqual({ status: 400, error: "Значение [] для B неизвестно: нужен объект {mode, model}" });
    expect(writeCritics(dir, { lenses: "off", assessments: { B: { mode: "off" } } }, AT, opts())).toEqual({ status: 400, error: "Значение off для lenses неизвестно: нужен объект {…}" });
    expect(writeCritics(dir, { lenses: { "review.runtime": false }, assessments: [] }, AT, opts())).toEqual({ status: 400, error: "Значение [] для assessments неизвестно: нужен объект {…}" });
    expect(existsSync(join(dir, "critics.json"))).toBe(false);
    // back to default on a locked lens is no change of what runs: written
    expect(writeCritics(dir, { lenses: { "review.code": null } }, AT, opts()).status).toBe(200);
  });

  test("a closed run is refused and its critics.json is untouched", () => {
    const before = JSON.stringify({ version: 1, lenses: { "review.runtime": { run: false, at: AT } }, assessments: {} });
    const dir = runDir({ closed: true, critics: before });
    expect(writeCritics(dir, { lenses: { "review.craft": false } }, LATER, opts("app/run9", true))).toEqual({ status: 409, error: "Прогон app/run9 закрыт — критики не меняются" });
    expect(file(dir)).toBe(before);
  });

  test("p2-fix-f28 open-1: «Поиск улучшений» off at a carrying pass 1 is refused 409, the refusal naming the lock's own reason", () => {
    // run.json → critics as `fsl.mjs build` writes it at pass 1 of 4 while pass 1 carries findings to pass 2 (f28)
    const carrying: CriticLocks = { locked: { ...LOCKS.locked, "assess.improve": "carried" }, never: LOCKS.never };
    const dir = runDir();
    expect(writeCritics(dir, { lenses: { "assess.improve": false } }, AT, { key: "app/x", closed: false, locks: carrying })).toEqual({
      status: 409,
      error: "Поиск улучшений на этапе «приёмка» обязателен: проход 2 доделывает находки прохода 1 и на приёмке ищет улучшения",
    });
    expect(existsSync(join(dir, "critics.json"))).toBe(false);
  });

  test("improve-6: «Поиск улучшений» off where no Assess of the run launches it is refused 409 with that reason", () => {
    // run.json → critics as `fsl.mjs` `criticLocks` writes it at N = 2 with a carrying pass 1: the search shut, unasked
    const locked = Object.fromEntries(Object.entries(LOCKS.locked).filter(([key]) => key !== "assess.improve"));
    const unasked: CriticLocks = { locked, never: { ...LOCKS.never, "assess.improve": "unasked" } };
    const dir = runDir();
    expect(writeCritics(dir, { lenses: { "assess.improve": false } }, AT, { key: "app/x", closed: false, locks: unasked })).toEqual({
      status: 409,
      error: "Поиск улучшений в этом прогоне не запускается: ни одна приёмка прогона его не ждёт",
    });
    expect(existsSync(join(dir, "critics.json"))).toBe(false);
  });

  test("a critics.json that cannot be read is refused and left as it is — a hand edit is never overwritten", () => {
    const dir = runDir({ critics: '{"version":1,"lenses":{' });
    const refused = writeCritics(dir, { lenses: { "review.craft": false } }, LATER, opts());
    expect(refused.status).toBe(409);
    expect("error" in refused && refused.error).toMatch(/^critics\.json не прочитан: .+ — исправьте или удалите файл$/);
    expect(file(dir)).toBe('{"version":1,"lenses":{');
    const offA = runDir({ critics: JSON.stringify({ version: 1, lenses: {}, assessments: { A: { mode: "off", model: null, at: AT } } }) });
    expect(writeCritics(offA, { lenses: { "review.craft": false } }, LATER, opts())).toEqual({ status: 409, error: "critics.json не прочитан: у разбора A режим off невозможен — исправьте или удалите файл" });
  });
});

describe("readCritics", () => {
  test("no file is every critic on its default; a broken one names its cause; a written one reads back", () => {
    expect(readCritics(runDir())).toEqual({ choices: { lenses: {}, assessments: {} }, error: null });
    expect(readCritics(runDir({ critics: JSON.stringify({ version: 2 }) }))).toEqual({ choices: { lenses: {}, assessments: {} }, error: "нужен формат {version: 1, lenses: {…}, assessments: {…}}" });
    const one = { lenses: { "decompose.design": { run: false, at: AT } }, assessments: { B: { mode: null, model: "haiku", at: AT } } };
    expect(readCritics(runDir({ critics: JSON.stringify({ version: 1, ...one }) }))).toEqual({ choices: one, error: null });
  });

  test("verdict-3 cand-4: a hand-edited entry that is not an object names its own value and the shape it needs", () => {
    const read = (doc: unknown) => readCritics(runDir({ critics: JSON.stringify({ version: 1, ...(doc as object) }) })).error;
    expect(read({ lenses: { "review.code": false }, assessments: {} })).toBe("у review.code запись false — нужен объект {run, at}");
    expect(read({ lenses: {}, assessments: { A: "inline" } })).toBe("у разбора A запись inline — нужен объект {mode, model, at}");
  });

  test("a hand edit is read as the orchestrator reads it: a BOM, an entry with no time — the file's own —, a key it does not know skipped", () => {
    const hand = { version: 1, lenses: { "review.runtime": { run: false }, "review.lint": { run: false, at: AT } }, assessments: { B: { mode: "off", model: null }, C: { mode: "inline", model: null, at: AT } } };
    const dir = runDir({ critics: "﻿" + JSON.stringify(hand) });
    utimesSync(join(dir, "critics.json"), EDITED, EDITED);
    const edited = "2026-11-24T10:30:00.000Z";
    expect(readCritics(dir)).toEqual({ choices: { lenses: { "review.runtime": { run: false, at: edited } }, assessments: { B: { mode: "off", model: null, at: edited } } }, error: null });
    expect(writeCritics(dir, { lenses: { "decompose.shape": false } }, LATER, opts())).toMatchObject({ status: 200, answer: { critics: { lenses: { "review.runtime": { run: false, at: edited }, "decompose.shape": { run: false, at: LATER } } } } });
  });

  test("the assessments' default model is the one agents/fsloop-critic.md names", () => {
    expect(abDefault()).toBe("sonnet");
  });

  test("code cand-4: agents/fsloop-critic.md edited while the server runs is read again — no restart", () => {
    const repo = join(temp, `repo${++n}`);
    mkdirSync(join(repo, "agents"), { recursive: true });
    const agent = join(repo, "agents", "fsloop-critic.md");
    writeFileSync(agent, "Assessment A runs as a sub-agent with `model: sonnet`.\n");
    expect(abDefault(repo)).toBe("sonnet");
    writeFileSync(agent, "Assessment A runs as a sub-agent with `model: haiku`.\n");
    utimesSync(agent, EDITED, new Date(EDITED.getTime() + 60_000));
    expect(abDefault(repo)).toBe("haiku");
  });
});
