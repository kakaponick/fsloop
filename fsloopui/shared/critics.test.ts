// The one map of a run's critic launches (surfaces/critics.md → CONTRACT, BLOCKS «New code»): the 13 lens keys with
// their stages and words, a recorded launch → its key, the A/B modes, and the facts the page shows — «applied from» and
// the mismatch — over launch lists of this machine's real shape (launches.md of a64b4978: six craft baselines at
// p1-map with 2–3 sub-agents each, the shapes saved under p1-units).
import { describe, expect, test } from "vitest";
import { ASSESSMENTS, criticsFact, launchedLenses, lensKeyOf, LENSES, LOCK_REASONS, lockText, locksOf, NEVER_REASONS, neverText, resetKeys, runCritics, STAGES, type CriticLaunch, type LensKey, type LockReason } from "./critics.ts";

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
  test("13, in the run's order, each with its stage, its row's word and its name outside the dialog", () => {
    // craft-5: no «оценка» (the operator's verdict), «исправления» the one word for fixes, no row opens with «Критик» under
    // the title «Критики прогона»; review craft-2 cand-4: the two parity rows differ by more than their heading
    expect(LENSES.map((l) => [l.key, l.stage, l.word, l.critic])).toEqual([
      ["map.craft-assess", "map", "исходный дизайн", "критик исходного дизайна"],
      ["decompose.shape", "decompose", "форма новой поверхности", "критик формы новой поверхности"],
      ["decompose.design", "decompose", "дизайн брифов", "критик дизайна брифов"],
      ["review.code", "review", "код", "критик кода"],
      ["review.runtime", "review", "работа системы", "критик работы системы"],
      ["review.craft", "review", "дизайн", "критик дизайна"],
      ["review.parity", "review", "перенос из старой системы", "критик переноса"],
      ["verdict.craft-verdict", "verdict", "исправления дизайна", "критик исправлений дизайна"],
      ["verdict.code-verdict", "verdict", "исправления кода", "критик исправлений кода"],
      ["assess.craft-assess", "assess", "дизайн вслепую", "слепой критик дизайна"],
      ["assess.parity-assess", "assess", "перенос вслепую", "слепой критик переноса"],
      ["assess.improve", "assess", "поиск улучшений", "поиск улучшений"],
      ["integrate.craft-verdict", "integrate", "дизайн после слияния", "критик дизайна после слияния"],
    ]);
    expect(STAGES.map((s) => s.word)).toEqual(["карта", "декомпозиция", "ревью", "проверка исправлений", "приёмка", "интеграция"]);
    expect(ASSESSMENTS.map((a) => [a.key, a.word, a.what])).toEqual([
      ["A", "разбор A", "эвристики и баллы critique"],
      ["B", "разбор B", "детектор и кадры"],
    ]);
    for (const word of [...LENSES.map((l) => l.word), ...ASSESSMENTS.map((a) => a.word)]) expect(word).not.toMatch(/оценк|правк|^Критик/i);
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

  test("craft-6: the locks' reasons in plain words — no «гейт», fsloop's own term —, each the whole of a row's line 2, no «оценка»; a passed stage named only where no heading names it", () => {
    // critics craft-3: a reason two rows share names each row's own check, so no two rows say one sentence; design-5: none
    // speaks of a run still going on — a closed run reads the same lines
    const LOCKED: [LockReason, LensKey, string][] = [
      ["review-gate", "review.code", "без отчёта критика кода ревью не пройти"],
      ["verdict-gate", "verdict.craft-verdict", "без проверки исправлений дизайна этап не пройти"],
      ["verdict-gate", "verdict.code-verdict", "без проверки исправлений кода этап не пройти"],
      ["source", "review.parity", "без сверки со старой системой ревью не пройти"],
      ["source", "assess.parity-assess", "без слепой сверки со старой системой приёмку не пройти"],
      ["next-pass", "assess.improve", "когда находки закрыты, новый проход строится из улучшений"],
      ["carried", "assess.improve", "проход 2 доделывает находки прохода 1 и на приёмке ищет улучшения"],
      ["bar", "assess.craft-assess", "цель прогона меряется баллами слепого критика дизайна"],
    ];
    const said = LOCKED.map(([reason, key]) => lockText(reason, key));
    expect(said).toEqual(LOCKED.map(([, , text]) => text));
    expect(new Set(said).size).toBe(said.length);
    expect(new Set(LOCKED.map(([reason]) => reason))).toEqual(new Set(LOCK_REASONS));
    expect(Object.fromEntries(NEVER_REASONS.map((r) => [r, neverText(r)]))).toEqual({
      "no-source": "прогон ничего не переносит из старой системы",
      "no-passes": "в прогоне нет проходов — приёмки не будет",
      "no-next-pass": "это последний проход — новый не строится",
      "stage-passed": "этап в этом прогоне пройден",
      unasked: "ни одна приёмка прогона его не ждёт",
    });
    // the server's refusal stands under no heading: it names the stage
    expect(neverText("stage-passed", "map")).toBe("этап «карта» в этом прогоне пройден");
    for (const text of [...said, ...NEVER_REASONS.map((r) => neverText(r))]) expect(text).not.toMatch(/гейт/i);
    for (const text of said) expect(text).not.toMatch(/следующ|не пойдёт|остановится|пройдёт/);
  });
});

describe("which critics the run's shape launches", () => {
  /** run.json → critics as `fsl.mjs build` writes it at pass 1 of 2 with no source, while pass 1 carries findings to
   * pass 2: pass 1's Assess may not search and pass 2's is the last, so `criticLocks` shuts the search as «unasked». */
  const CARRYING = {
    locked: { "review.code": "review-gate", "verdict.craft-verdict": "verdict-gate", "verdict.code-verdict": "verdict-gate" },
    never: { "review.parity": "no-source", "assess.parity-assess": "no-source", "assess.improve": "unasked" },
  } as const;

  test("improve-6: at N = 2 with a carrying pass 1 no Assess launches the improvement search — the dialog offers no row for it, nor for a lens with no source", () => {
    const run = runCritics({ ...base, locks: CARRYING, now: { stage: "p1-review" } });
    expect(run.lenses.find((r) => r.key === "assess.improve")).toMatchObject({ locked: null, never: "unasked" });
    expect(launchedLenses(run.lenses).map((r) => r.key)).toEqual(["map.craft-assess", "decompose.shape", "decompose.design", "review.code", "review.runtime", "review.craft", "verdict.craft-verdict", "verdict.code-verdict", "assess.craft-assess", "integrate.craft-verdict"]);
    // the write refuses «off» on it for the same reason (`locksOf` → server/critics.ts)
    expect(locksOf(run).never["assess.improve"]).toBe("unasked");
  });

  test("runtime-3: the page reads why the search never runs from the locks `fsl.mjs` wrote — a search they leave free is a free row, never inferred unasked", () => {
    const free = { locked: CARRYING.locked, never: { "review.parity": "no-source", "assess.parity-assess": "no-source" } } as const;
    expect(runCritics({ ...base, locks: free }).lenses.find((r) => r.key === "assess.improve")).toMatchObject({ locked: null, never: null });
    expect(runCritics({ ...base, locks: null }).lenses.find((r) => r.key === "assess.improve")).toMatchObject({ locked: null, never: null });
  });

  test("improve-15: the reset counts only what it changes — a locked lens's stale «off» and one that never runs are left out", () => {
    const off = { run: false, at: at(10) } as const;
    const choices = {
      lenses: { "review.code": off, "review.parity": off, "review.craft": off, "map.craft-assess": { run: null, at: at(10) } },
      assessments: { A: { mode: "inline", model: null, at: at(10) }, B: { mode: null, model: null, at: at(10) } },
    } as const;
    const run = runCritics({ ...base, locks: CARRYING, choices });
    expect(resetKeys(run.lenses, run.assessments)).toEqual(["review.craft", "A"]);
    expect(resetKeys(run.lenses.map((r) => ({ ...r, choice: null })), [])).toEqual([]);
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

  test("verdict cand-1: one rule with the models — applied from the first launch or stage that complies, the mismatch only while the latest contradicts", () => {
    // a lens off: launched against it at p1-review, then p2-review gated with no launch of it — the run now honours it
    const stages = [
      { stage: "p1-review", green: true, at: at(11, 30) },
      { stage: "p2-review", green: true, at: at(14) },
    ];
    const launches = [...MAP, critic("p1-review-critic-craft", "p1-review", "critic craft", "craft", at(11, 2), child(4))];
    const off = runCritics({ ...base, launches, stages, choices: { lenses: { "review.craft": { run: false, at: at(10, 40) } }, assessments: {} } });
    expect(off.lenses.find((r) => r.key === "review.craft")).toMatchObject({ applied: { kind: "stage", stage: "p2-review", at: at(14) }, missed: null });
    // still the mismatch while no stage has honoured it since
    const early = runCritics({ ...base, launches, stages: stages.slice(0, 1), choices: { lenses: { "review.craft": { run: false, at: at(10, 40) } }, assessments: {} } });
    expect(early.lenses.find((r) => r.key === "review.craft")?.missed).toMatchObject({ id: "p1-review-critic-craft" });
    // A in context: a launch with sub-agents went against it, the next ran in context — applied from the second, no mismatch
    const ab = [critic("p2-map-craft-shell", "p2-map", "craft shell", "craft assess", at(12), child(3)), critic("p2-review-critic-craft", "p2-review", "critic craft", "craft", at(13), child(0))];
    const inline = runCritics({ ...base, launches: [...MAP, ...ab], choices: { lenses: {}, assessments: { A: { mode: "inline", model: null, at: at(11) }, B: { mode: "off", model: null, at: at(11) } } } });
    expect(inline.assessments[0]).toMatchObject({ applied: { id: "p2-review-critic-craft" }, missed: null });
    expect(criticsFact(inline)).toEqual({ changed: 2, missed: 0, error: null });
  });

  test("critics.json that cannot be read: its cause, no choice", () => {
    expect(criticsFact(runCritics({ ...base, error: "Unexpected end of JSON input" }))).toEqual({ changed: 0, missed: 0, error: "Unexpected end of JSON input" });
  });
});
