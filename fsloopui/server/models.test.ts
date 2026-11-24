// fsloopUI's second write (surfaces/models.md → CONTRACT): the operator's models for a running run's agents, in the
// run folder's models.json — every role and model valid or nothing written, written whole through a temp file and a
// rename, refused on a closed run and over a models.json that cannot be read. Called directly against a temp folder.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { agentDefaults, readModels, writeModels } from "./models.ts";

const temp = mkdtempSync(join(tmpdir(), "fsloopui-models-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
let n = 0;
/** A run folder: open unless `closed`, with models.json's text when given. */
function runDir({ closed = false, models }: { closed?: boolean; models?: string } = {}) {
  const dir = join(temp, `run${++n}`);
  mkdirSync(dir);
  writeFileSync(join(dir, "run.json"), JSON.stringify({ version: 3, id: `run${n}`, closed }));
  if (models !== undefined) writeFileSync(join(dir, "models.json"), models);
  return dir;
}
const file = (dir: string) => readFileSync(join(dir, "models.json"), "utf8");
const AT = "2026-11-24T10:40:12.345Z";
const LATER = "2026-11-24T10:52:00.000Z";
/** The time a hand edit was saved: 24.11.2026 13:30 МСК. */
const EDITED = new Date("2026-11-24T10:30:00.000Z");

describe("writeModels", () => {
  test("a valid map writes models.json as the contract states: version 1, each role's model or null with its time", () => {
    const dir = runDir();
    const saved = writeModels(dir, { "fsloop-implement": "sonnet", "fsloop-debug": null }, AT, { key: "app/run1" });
    expect(saved).toEqual({ status: 200, answer: { models: { "fsloop-implement": { model: "sonnet", at: AT }, "fsloop-debug": { model: null, at: AT } }, at: AT } });
    expect(JSON.parse(file(dir))).toEqual({ version: 1, roles: { "fsloop-implement": { model: "sonnet", at: AT }, "fsloop-debug": { model: null, at: AT } } });
    // written through a temp file and a rename: nothing else is left in the folder
    expect(readdirSync(dir).sort()).toEqual(["models.json", "run.json"]);
  });

  test("two writes in a row keep both roles; a role chosen again keeps only its latest choice", () => {
    const dir = runDir();
    writeModels(dir, { "fsloop-implement": "sonnet" }, AT, { key: "app/x" });
    const second = writeModels(dir, { Explore: "haiku" }, LATER, { key: "app/x" });
    expect(second).toEqual({ status: 200, answer: { models: { "fsloop-implement": { model: "sonnet", at: AT }, Explore: { model: "haiku", at: LATER } }, at: LATER } });
    writeModels(dir, { "fsloop-implement": null }, LATER, { key: "app/x" });
    expect(JSON.parse(file(dir)).roles).toEqual({ "fsloop-implement": { model: null, at: LATER }, Explore: { model: "haiku", at: LATER } });
  });

  test("an unknown role or model writes nothing, the whole map refused", () => {
    const dir = runDir();
    expect(writeModels(dir, { "fsloop-implement": "sonnet", "fsloop-map": "opus" }, AT, { key: "app/x" })).toEqual({
      status: 400,
      error: "Роль fsloop-map неизвестна: fsloop-implement, fsloop-critic, fsloop-debug, Explore, spike-researcher, cold-read, prod-check, fsloop-shots, shots-proof",
    });
    expect(writeModels(dir, { "fsloop-implement": "sonnet", "fsloop-critic": "gpt-5" }, AT, { key: "app/x" })).toEqual({ status: 400, error: "Модель gpt-5 неизвестна: opus, sonnet, haiku, fable" });
    expect(writeModels(dir, {}, AT, { key: "app/x" })).toEqual({ status: 400, error: "Не выбрано ни одной роли" });
    expect(writeModels(dir, ["sonnet"], AT, { key: "app/x" })).toEqual({ status: 400, error: "Не выбрано ни одной роли" });
    expect(existsSync(join(dir, "models.json"))).toBe(false);
  });

  test("a closed run is refused and its models.json is untouched", () => {
    const before = JSON.stringify({ version: 1, roles: { "fsloop-critic": { model: "haiku", at: AT } } });
    const dir = runDir({ closed: true, models: before });
    expect(writeModels(dir, { "fsloop-critic": "opus" }, LATER, { key: "app/run9" })).toEqual({ status: 409, error: "Прогон app/run9 закрыт — модели не меняются" });
    expect(file(dir)).toBe(before);
  });

  test("a models.json that cannot be read is refused and left as it is — a hand edit is never overwritten", () => {
    const dir = runDir({ models: '{"version":1,"roles":{' });
    const refused = writeModels(dir, { "fsloop-critic": "opus" }, LATER, { key: "app/x" });
    expect(refused.status).toBe(409);
    expect("error" in refused && refused.error).toMatch(/^models\.json не прочитан: .+ — исправьте или удалите файл$/);
    expect(file(dir)).toBe('{"version":1,"roles":{');
    const wrongShape = runDir({ models: JSON.stringify({ version: 1, roles: { "fsloop-critic": { model: "gpt-5", at: AT } } }) });
    expect(writeModels(wrongShape, { "fsloop-critic": "opus" }, LATER, { key: "app/x" })).toEqual({ status: 409, error: "models.json не прочитан: у роли fsloop-critic модель gpt-5 неизвестна — исправьте или удалите файл" });
  });
});

describe("readModels", () => {
  test("no file is every role on its default; a broken one names its cause", () => {
    expect(readModels(runDir())).toEqual({ choices: {}, error: null });
    expect(readModels(runDir({ models: JSON.stringify({ version: 2, roles: {} }) }))).toEqual({ choices: {}, error: "нужен формат {version: 1, roles: {…}}" });
    expect(readModels(runDir({ models: JSON.stringify({ version: 1, roles: { "fsloop-shots": { model: null, at: AT } } }) }))).toEqual({ choices: { "fsloop-shots": { model: null, at: AT } }, error: null });
  });

  test("a hand edit is read as the orchestrator reads it: a BOM, a role with no time — the file's own —, a role it does not know skipped", () => {
    const dir = runDir({ models: "﻿" + JSON.stringify({ version: 1, roles: { "fsloop-critic": { model: "opus" }, "fsloop-map": { model: "haiku", at: AT }, "fsloop-debug": { model: "sonnet", at: AT } } }) });
    utimesSync(join(dir, "models.json"), EDITED, EDITED);
    const edited = { "fsloop-critic": { model: "opus", at: "2026-11-24T10:30:00.000Z" }, "fsloop-debug": { model: "sonnet", at: AT } };
    expect(readModels(dir)).toEqual({ choices: edited, error: null });
    expect(writeModels(dir, { "fsloop-implement": "haiku" }, LATER, { key: "app/x" })).toEqual({ status: 200, answer: { models: { ...edited, "fsloop-implement": { model: "haiku", at: LATER } }, at: LATER } });
  });

  test("the defaults come from this repo's agents and run.md", () => {
    expect(agentDefaults()).toMatchObject({ "fsloop-implement": "opus", "cold-read": "haiku", Explore: "sonnet", "shots-proof": "sonnet" });
  });
});
