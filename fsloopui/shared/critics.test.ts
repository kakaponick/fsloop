// The one map of a run's critic launches (surfaces/critics.md → CONTRACT, BLOCKS «New code»): the 13 lens keys with
// their stages and words, a recorded launch → its key, the A/B modes, and the facts the page shows — «applied from» and
// the mismatch — over launch lists of this machine's real shape (launches.md of a64b4978: six craft baselines at
// p1-map with 2–3 sub-agents each, the shapes saved under p1-units).
import { describe, expect, test } from "vitest";
import { criticsFact, lensKeyOf, LENSES, lockText, neverText, runCritics, STAGES, type CriticLaunch } from "./critics.ts";

const at = (hour: number, minute = 0) => new Date(Date.UTC(2026, 10, 24, hour, minute)).toISOString();
const child = (launches: number, models?: string[]) => ({ launches, input: 10, output: 1_000, cacheWrite: 20_000, cacheRead: 260_000, ...(models ? { models } : {}) });
const critic = (id: string, stage: string, description: string, lens: string | null, startedAt: string, children?: ReturnType<typeof child>): CriticLaunch => ({
  id,
  stage,
  agent: "fsloop-critic",
  description,
  name: description,
  startedAt,
  sections: lens ? { LENS: { value: lens, items: [] } } : {},
  ...(children ? { children } : {}),
});
/** a64b4978's p1-map: six craft baselines on opus, 15 sub-agents in all. */
const MAP: CriticLaunch[] = [
  ["conventions", 2],
  ["findings", 2],
  ["shell", 3],
  ["reports", 2],
  ["journal", 3],
  ["units", 3],
].map(([s, n], k) => critic(`p1-map-craft-${s}`, "p1-map", `craft ${s}`, "craft assess", at(8, 31 + k), child(n as number)));
const SHAPES = [critic("p1-decompose-u3-shape", "p1-decompose", "u3 shape", "shape", at(8, 44)), critic("p1-units-u13-shape", "p1-units", "u13 shape", "shape", at(9, 40)), critic("p1-decompose-design-check", "p1-decompose", "design check", "design", at(8, 55))];
const NONE = { locked: {}, never: {} };
const base = { choices: { lenses: {}, assessments: {} }, locks: NONE, launches: [...MAP, ...SHAPES], running: [], stages: [], abDefault: "sonnet" as const, error: null };

describe("the lens keys", () => {
  test("13, in the run's order, each with its stage and its word", () => {
    expect(LENSES.map((l) => [l.key, l.stage, l.word])).toEqual([
      ["map.craft-assess", "map", "Базовая оценка дизайна"],
      ["decompose.shape", "decompose", "Форма новой поверхности"],
      ["decompose.design", "decompose", "Проверка дизайна брифов"],
      ["review.code", "review", "Критик кода"],
      ["review.runtime", "review", "Критик работы системы"],
      ["review.craft", "review", "Критик дизайна"],
      ["review.parity", "review", "Критик паритета"],
      ["verdict.craft-verdict", "verdict", "Проверка правок дизайна"],
      ["verdict.code-verdict", "verdict", "Проверка правок кода"],
      ["assess.craft-assess", "assess", "Слепая оценка дизайна"],
      ["assess.parity-assess", "assess", "Критик паритета"],
      ["assess.improve", "assess", "Поиск улучшений"],
      ["integrate.craft-verdict", "integrate", "Проверка слияния"],
    ]);
    expect(STAGES.map((s) => s.word)).toEqual(["карта", "декомпозиция", "ревью", "проверка исправлений", "приёмка", "интеграция"]);
  });

  test("a recorded launch → its key, by LENS and stage; a shape saved under p1-units is still Decompose's; another agent has none", () => {
    expect(lensKeyOf(MAP[0])).toBe("map.craft-assess");
    expect(lensKeyOf(SHAPES[1])).toBe("decompose.shape");
    expect(lensKeyOf(critic("p2-assess-craft-shell", "p2-assess", "craft shell", "craft assess", at(12)))).toBe("assess.craft-assess");
    expect(lensKeyOf(critic("integrate-critic-craft-verdict", "integrate", "critic craft verdict", "craft verdict", at(12)))).toBe("integrate.craft-verdict");
    expect(lensKeyOf(critic("p1-verdict-critic-craft-verdict", "p1-verdict", "critic craft verdict", "`craft verdict`", at(12)))).toBe("verdict.craft-verdict");
    // no LENS section (a report not parsed yet): the description names it
    expect(lensKeyOf(critic("p1-review-critic-runtime", "p1-review", "critic runtime", null, at(12)))).toBe("review.runtime");
    expect(lensKeyOf({ ...MAP[0], agent: "fsloop-implement" })).toBeNull();
  });

  test("the locks' reasons in the operator's words", () => {
    expect(lockText("review-gate")).toBe("гейт ревью ждёт отчёт критика кода — без него прогон встанет");
    expect(lockText("carried")).toBe("проход 2 доделывает находки прохода 1 — поиск улучшений запустится на приёмке прохода 2");
    expect(neverText("no-source", "review")).toBe("прогон ничего не переносит из старой системы");
    expect(neverText("stage-passed", "map")).toBe("этап «карта» в этом прогоне пройден");
  });
});

describe("the run's critics, on a launch list of the real shape", () => {
  test("each row's launches; the groups in the run's order; this run's locks; A/B's spend over the craft launches' sub-agents", () => {
    const locks = { locked: { "review.code": "review-gate", "verdict.craft-verdict": "verdict-gate", "verdict.code-verdict": "verdict-gate", "assess.improve": "next-pass", "assess.craft-assess": "bar" }, never: { "review.parity": "no-source", "assess.parity-assess": "no-source" } } as const;
    const run = runCritics({ ...base, locks });
    expect(run.lenses.map((r) => [r.key, r.launches, r.locked ?? r.never ?? null])).toEqual([
      ["map.craft-assess", 6, null],
      ["decompose.shape", 2, null],
      ["decompose.design", 1, null],
      ["review.code", 0, "review-gate"],
      ["review.runtime", 0, null],
      ["review.craft", 0, null],
      ["review.parity", 0, "no-source"],
      ["verdict.craft-verdict", 0, "verdict-gate"],
      ["verdict.code-verdict", 0, "verdict-gate"],
      ["assess.craft-assess", 0, "bar"],
      ["assess.parity-assess", 0, "no-source"],
      ["assess.improve", 0, "next-pass"],
      ["integrate.craft-verdict", 0, null],
    ]);
    // 15 sub-agents of the six baselines; each baseline's sub-agents took 281,010 tokens together
    expect(run.spend).toEqual({ assessments: 15, tokens: { input: 60, output: 6_000, cacheWrite: 120_000, cacheRead: 1_560_000 } });
    expect(run.assessments.map((a) => [a.key, a.choice, a.applied, a.missed])).toEqual([
      ["A", null, null, null],
      ["B", null, null, null],
    ]);
    expect(criticsFact(run)).toEqual({ changed: 0, missed: 0, error: null });
  });

  test("a lens turned off applies from the first stage of its kind gated after the choice with no launch of it", () => {
    const stages = [
      { stage: "p1-units", green: true, at: at(10) },
      { stage: "p1-review", green: true, at: at(11, 30) },
    ];
    const launches = [...MAP, critic("p1-review-critic-code", "p1-review", "critic code", "code", at(11)), critic("p1-review-critic-craft", "p1-review", "critic craft", "craft", at(11, 2), child(4))];
    const run = runCritics({ ...base, launches, stages, choices: { lenses: { "review.runtime": { run: false, at: at(10, 40) } }, assessments: {} } });
    const runtime = run.lenses.find((r) => r.key === "review.runtime");
    expect(runtime).toMatchObject({ choice: { run: false, at: at(10, 40) }, applied: { kind: "stage", stage: "p1-review", at: at(11, 30) }, missed: null, skipped: 1 });
    expect(criticsFact(run)).toEqual({ changed: 1, missed: 0, error: null });
  });

  test("the mismatch: a lens off, yet a launch of it started after the choice", () => {
    const launches = [...MAP, critic("p2-review-critic-craft", "p2-review", "critic craft", "craft", at(11, 2), child(4))];
    const run = runCritics({ ...base, launches, choices: { lenses: { "review.craft": { run: false, at: at(10, 40) } }, assessments: {} } });
    const craft = run.lenses.find((r) => r.key === "review.craft");
    expect(craft?.missed).toEqual({ id: "p2-review-critic-craft", name: "critic craft", stage: "p2-review", startedAt: at(11, 2) });
    expect(criticsFact(run)).toEqual({ changed: 1, missed: 1, error: null });
  });

  test("a lens turned back on applies from its first launch after the choice; one still running is named", () => {
    const launches = [...MAP, critic("p2-map-craft-shell", "p2-map", "craft shell", "craft assess", at(12), child(3))];
    const run = runCritics({ ...base, launches, running: [{ agent: "fsloop-critic", description: "critic craft", name: "critic craft", startedAt: at(12, 5) }], choices: { lenses: { "map.craft-assess": { run: null, at: at(11) } }, assessments: {} } });
    expect(run.lenses[0].applied).toEqual({ kind: "launch", id: "p2-map-craft-shell", name: "craft shell", startedAt: at(12) });
    expect(run.lenses.find((r) => r.key === "review.craft")?.running).toEqual([{ name: "critic craft", startedAt: at(12, 5) }]);
  });

  test("a running launch is keyed by the run's stage: a blind assessment at p1-assess under Assess's row, a merge's craft verdict under Integrate's", () => {
    const blind = [{ agent: "fsloop-critic", description: "craft shell", name: "craft shell", startedAt: at(12, 5) }];
    const assess = runCritics({ ...base, running: blind, now: { stage: "p1-assess" } });
    expect(assess.lenses.find((r) => r.key === "assess.craft-assess")?.running).toEqual([{ name: "craft shell", startedAt: at(12, 5) }]);
    expect(assess.lenses.find((r) => r.key === "map.craft-assess")?.running).toEqual([]);
    const merge = [{ agent: "fsloop-critic", description: "critic craft verdict", name: "critic craft verdict", startedAt: at(13) }];
    const integrate = runCritics({ ...base, running: merge, now: { stage: "integrate" } });
    expect(integrate.lenses.find((r) => r.key === "integrate.craft-verdict")?.running).toEqual([{ name: "critic craft verdict", startedAt: at(13) }]);
    expect(integrate.lenses.find((r) => r.key === "verdict.craft-verdict")?.running).toEqual([]);
  });

  test("A/B: the mode mismatch by the recorded sub-agents — «in context» yet 3 ran; isolated yet none; the model by the recorded models", () => {
    const later = [critic("p2-map-craft-shell", "p2-map", "craft shell", "craft assess", at(12), child(3)), critic("p2-review-critic-craft", "p2-review", "critic craft", "craft", at(13), child(0))];
    const inline = runCritics({ ...base, launches: [...MAP, later[0]], choices: { lenses: {}, assessments: { A: { mode: "inline", model: null, at: at(11) }, B: { mode: "off", model: null, at: at(11) } } } });
    // verdict craft-1: the one launch since the choice went against it, so the choice applies from none yet
    expect(inline.assessments[0]).toMatchObject({ key: "A", applied: null, missed: { id: "p2-map-craft-shell", name: "craft shell", reason: "mode", children: 3 } });
    expect(criticsFact(inline)).toEqual({ changed: 2, missed: 2, error: null });
    // a later launch that ran in context, as chosen, is the one the choice applies from
    const complied = runCritics({ ...base, launches: [...MAP, ...later], choices: { lenses: {}, assessments: { A: { mode: "inline", model: null, at: at(11) }, B: { mode: "off", model: null, at: at(11) } } } });
    expect(complied.assessments[0].applied).toEqual({ id: "p2-review-critic-craft", name: "critic craft", startedAt: at(13) });
    const isolated = runCritics({ ...base, launches: [...MAP, later[1]], choices: { lenses: {}, assessments: { B: { mode: null, model: "haiku", at: at(11) } } } });
    expect(isolated.assessments[1].missed).toMatchObject({ reason: "mode", children: 0 });
    const recorded = [critic("p2-map-craft-shell", "p2-map", "craft shell", "craft assess", at(12), child(2, ["claude-sonnet-5-5", "claude-opus-5-5"]))];
    const models = runCritics({ ...base, launches: recorded, choices: { lenses: {}, assessments: { A: { mode: "isolated", model: "opus", at: at(11) } } } });
    // A on opus, B on the default sonnet: both models ran, no mismatch; B chosen haiku next — sonnet is now a miss
    expect(models.assessments[0].missed).toBeNull();
    const haiku = runCritics({ ...base, launches: recorded, choices: { lenses: {}, assessments: { A: { mode: "isolated", model: "opus", at: at(11) }, B: { mode: null, model: "haiku", at: at(11) } } } });
    expect(haiku.assessments[1].missed).toMatchObject({ reason: "model", models: ["claude-sonnet-5-5", "claude-opus-5-5"] });
  });

  test("critics.json that cannot be read: its cause, no choice", () => {
    expect(criticsFact(runCritics({ ...base, error: "Unexpected end of JSON input" }))).toEqual({ changed: 0, missed: 0, error: "Unexpected end of JSON input" });
  });
});
