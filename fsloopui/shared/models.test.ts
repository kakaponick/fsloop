// The one map of the run's agent models (surfaces/models.md → BLOCKS «New code», CONTRACT): the nine roles and their
// words, the defaults read from the agents' own frontmatter and run.md, a recorded id → its family word, and «applied
// from» with the mismatch over a launch list of this run's real shape (launches.md of a64b4978).
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { defaultsFrom, familyOf, frontmatterModel, mapModel, modelsFact, roleModels, ROLES, type RoleLaunch } from "./models.ts";

const repo = new URL("../../", import.meta.url);
const text = (rel: string) => readFileSync(new URL(rel, repo), "utf8").replace(/\r\n/g, "\n");
const AGENTS = ["fsloop-implement", "fsloop-critic", "fsloop-debug", "spike-researcher", "cold-read", "prod-check", "fsloop-shots", "shots-proof"];

describe("the roles", () => {
  test("nine, in the fixed order of how often a role launches, each with its word", () => {
    expect(ROLES.map((r) => [r.key, r.word])).toEqual([
      ["fsloop-implement", "исполнитель"],
      ["fsloop-critic", "критик"],
      ["fsloop-debug", "отладчик"],
      ["Explore", "карта"],
      ["spike-researcher", "разведка"],
      ["cold-read", "проверка текстов интерфейса"],
      ["prod-check", "проверка продакшена"],
      ["fsloop-shots", "рецепт съёмки кадров"],
      ["shots-proof", "проверка снятых кадров"],
    ]);
  });

  test("the defaults are read from agents/*.md and, for Explore, from run.md → Models", () => {
    const agents = Object.fromEntries(AGENTS.map((a) => [a, text(`agents/${a}.md`)]));
    expect(defaultsFrom(agents, text("skills/fsloop/run.md"))).toEqual({
      "fsloop-implement": "opus",
      "fsloop-critic": "opus",
      "fsloop-debug": "opus",
      Explore: "sonnet",
      "spike-researcher": "opus",
      "cold-read": "sonnet",
      "prod-check": "sonnet",
      "fsloop-shots": "opus",
      "shots-proof": "sonnet",
    });
  });

  test("a frontmatter with no model, and a run.md that names none for Map, give no default", () => {
    expect(frontmatterModel("---\nname: x\n---\nmodel: opus\n")).toBeNull();
    expect(frontmatterModel("no frontmatter")).toBeNull();
    expect(mapModel("Models — nothing about the map")).toBeNull();
    expect(defaultsFrom({}, "")["fsloop-implement"]).toBeNull();
  });
});

describe("a recorded id → its family word", () => {
  test("by the word in the id: claude-opus-5-5 ↔ opus, claude-sonnet-5-5 ↔ sonnet; an alias is itself; anything else none", () => {
    expect(familyOf("claude-opus-5-5")).toBe("opus");
    expect(familyOf("claude-sonnet-5-5")).toBe("sonnet");
    expect(familyOf("claude-haiku-4-5-20251001")).toBe("haiku");
    expect(familyOf("sonnet")).toBe("sonnet");
    expect(familyOf("gpt-5")).toBeNull();
    expect(familyOf(null)).toBeNull();
  });
});

describe("«applied from» and the mismatch, on a launch list of the real shape", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 10, 24, 9, minute)).toISOString();
  const implement = (k: number, minute: number, model: string): RoleLaunch & { agent: string } => ({ id: `p1-units-u${k}-implement`, agent: "fsloop-implement", name: `u${k} · исполнитель`, model, startedAt: at(minute) });
  // 16 implement launches on opus, then the choice of sonnet at 09:40, then u17 on sonnet and u18 on opus
  const launches = [...Array.from({ length: 16 }, (_, k) => implement(k + 1, k, "claude-opus-5-5")), implement(17, 42, "claude-sonnet-5-5"), implement(18, 50, "claude-opus-5-5"), { id: "p1-map-map", agent: "Explore", name: "карта", model: "claude-sonnet-5-5", startedAt: at(0) }];
  const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
  const run = roleModels({ defaults: { "fsloop-implement": "opus", Explore: "sonnet" }, choices, launches, running: [{ agent: "fsloop-implement", name: "u19 · исполнитель", startedAt: at(55) }], error: null });
  const implementer = run.roles[0];

  test("the role's launches by family, the running ones by name", () => {
    expect(implementer).toMatchObject({ key: "fsloop-implement", default: "opus", launches: 18, byModel: { opus: 17, sonnet: 1 }, running: [{ name: "u19 · исполнитель", startedAt: at(55) }] });
    expect(run.roles[3]).toMatchObject({ key: "Explore", default: "sonnet", launches: 1, byModel: { sonnet: 1 }, choice: null, applied: null, missed: null });
    expect(run.roles[2]).toMatchObject({ key: "fsloop-debug", default: null, launches: 0, byModel: {}, running: [] });
  });

  test("applied from the first launch of the role that started after the choice; the mismatch is a later one on another model", () => {
    expect(implementer.choice).toEqual({ model: "sonnet", at: at(40) });
    expect(implementer.applied).toEqual({ id: "p1-units-u17-implement", name: "u17 · исполнитель", model: "claude-sonnet-5-5", startedAt: at(42) });
    expect(implementer.missed).toEqual({ id: "p1-units-u18-implement", name: "u18 · исполнитель", model: "claude-opus-5-5", startedAt: at(50), family: "opus" });
  });

  test("craft-9: the mismatch stands while the role's latest launch since the choice contradicts it — a later complying launch clears it", () => {
    const of = (more: (RoleLaunch & { agent: string })[]) => roleModels({ defaults: {}, choices, launches: [...launches.slice(0, 16), ...more], running: [], error: null }).roles[0].missed;
    // u17 started just after the choice on the old model, then u18 and u19 went on the chosen one: nothing to check
    expect(of([implement(17, 41, "claude-opus-5-5"), implement(18, 45, "claude-sonnet-5-5"), implement(19, 50, "claude-sonnet-5-5")])).toBeNull();
    // the latest went on another model again: it is the mismatch
    expect(of([implement(17, 41, "claude-opus-5-5"), implement(18, 45, "claude-sonnet-5-5"), implement(19, 50, "claude-haiku-4-5-20251001")])).toMatchObject({ id: "p1-units-u19-implement", family: "haiku" });
    // a latest launch with no model recorded says nothing: the one before it decides
    expect(of([implement(17, 41, "claude-opus-5-5"), { ...implement(18, 45, ""), model: null }])).toMatchObject({ id: "p1-units-u17-implement", family: "opus" });
  });

  test("verdict craft-1: applied names the first launch since the choice that ran on the chosen family — not one between that went on another model", () => {
    const of = (more: (RoleLaunch & { agent: string })[]) => roleModels({ defaults: {}, choices, launches: [...launches.slice(0, 16), ...more], running: [], error: null }).roles[0];
    // u17 started a minute after the choice of sonnet, still on opus; u18 is the first on sonnet
    const role = of([implement(17, 41, "claude-opus-5-5"), { ...implement(18, 43, ""), model: null }, implement(19, 45, "claude-sonnet-5-5"), implement(20, 50, "claude-sonnet-5-5")]);
    expect(role.applied).toEqual({ id: "p1-units-u19-implement", name: "u19 · исполнитель", model: "claude-sonnet-5-5", startedAt: at(45) });
    expect(role.missed).toBeNull();
    // every launch since went on another model: applied from none, the latest is the mismatch
    expect(of([implement(17, 41, "claude-opus-5-5")])).toMatchObject({ applied: null, missed: { id: "p1-units-u17-implement" } });
  });

  test("no launch after the choice: applied from none yet, no mismatch; back to default (null) is never a mismatch", () => {
    const later = roleModels({ defaults: {}, choices: { "fsloop-implement": { model: "haiku", at: at(59) } }, launches, running: [], error: null }).roles[0];
    expect([later.applied, later.missed]).toEqual([null, null]);
    const back = roleModels({ defaults: {}, choices: { "fsloop-implement": { model: null, at: at(40) } }, launches, running: [], error: null }).roles[0];
    expect(back.applied?.id).toBe("p1-units-u17-implement");
    expect(back.missed).toBeNull();
  });

  test("the run's one fact for its header row: the roles chosen off default, the roles not on their choice, the read error", () => {
    expect(modelsFact(run)).toEqual({ chosen: [{ role: "fsloop-implement", model: "sonnet" }], missed: 1, error: null });
    const broken = roleModels({ defaults: {}, choices: {}, launches: [], running: [], error: "Unexpected end of JSON input" });
    expect(modelsFact(broken)).toEqual({ chosen: [], missed: 0, error: "Unexpected end of JSON input" });
  });
});
