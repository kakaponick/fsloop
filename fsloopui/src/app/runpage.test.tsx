// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join, sep } from "node:path";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { FactList, glossaryLines } from "../ui/index.ts";
import { UiProvider } from "../ui/provider.tsx";
import { PASS_OUTCOME } from "../../shared/states.ts";
import { readPref } from "../ui/storage.ts";
import { cardOf } from "../../server/card.ts";
import { pathEnds, runFacts } from "./facts.tsx";
import { ObjectLink, objectHref, resolverFor } from "./links.tsx";
import { commitsLine, dataAgeText, emptyRootText, GOAL_WHAT, IN_RUN_SESSION, inRunSession, leadText, lostText, outcomeLine, passesLine, PASSES_GLOSSARY, runLead, runNotFound, runPart, settingsGlossary, spendLine, tabTitle, WAITS_ASK, waitsMoreText } from "./words.ts";
import { fixtureApp, json, keyOf, makeCard, MIN, NOW, renderShell, type FixtureApp } from "./testing.tsx";
import { applyStylesheet, contentWidth, flexRow, flowHeight, ownLineWidth, ringRoom, stripLayout, textWidth } from "./layout-testing.ts";

/** The run page's «Подробнее» is kept per run (review craft-2 cand-2). */
const foldOf = (n: number) => `fold:run:${keyOf(n)}`;

const words = (s: string) => s.split(" ").length;
const px = (value: string) => Number.parseFloat(value) || 0;
const HOUR = 60 * MIN;
const GATE = { at: "2026-10-23T12:00:00Z", problems: ["p2-assess-critic-code#code-2 has no decision row"] };

describe("the run page's words, built once", () => {
  test("the verdict of a closed run", () => {
    expect(outcomeLine({ pushed: true, goalMet: true, held: [] })).toEqual({ tone: "success", text: "цель достигнута · коммиты отправлены" });
    expect(outcomeLine({ pushed: false, goalMet: false, held: [] })).toEqual({ tone: "neutral", text: "цель не достигнута · коммиты не отправлены" });
    // calibrate craft-15 · the push never stands in for a verdict the record lacks
    expect(outcomeLine({ pushed: true, goalMet: null, held: [] })).toEqual({ tone: "neutral", text: "итог не записан · коммиты отправлены" });
    expect(outcomeLine(null)).toEqual({ tone: "neutral", text: "не записано" });
  });

  test("ux 9, shell craft-2 · the lead fact: «Ждёт вас» while something waits, in plain words, its second line what is asked and where; else «Этап», its word and pass, then since when", () => {
    expect(runLead(makeCard({ redGate: GATE, blocked: [{ id: "u23", why: "waits for the user" }] }), NOW)).toEqual({
      label: "Ждёт вас",
      value: "проверка этапа не пройдена",
      tone: "warning",
      line: [{ text: "решите в сессии прогона" }],
      causes: [
        // craft-3, design-14 · on the closed line the leading id gives way and what failed stands as fsloop wrote it
        { kind: "gate", text: "p2-assess-critic-code#code-2 has no decision row", line: "…#code-2 has no decision row", opens: true },
        { kind: "blocked", text: "юнит u23 заблокирован: waits for the user" },
      ],
    });
    expect(runLead(makeCard({ blocked: [{ id: "u7", why: null }] }), NOW)).toMatchObject({ value: "юнит u7 заблокирован", line: [{ text: "решите в сессии прогона" }] });
    // p3 design check · where the operator acts is one phrase, from one constant, which the whole ask is built on
    expect(IN_RUN_SESSION).toBe("в сессии прогона");
    expect(inRunSession(WAITS_ASK)).toBe("решите в сессии прогона");
    expect(runLead(makeCard({ blocked: [{ id: "u7", why: null }, { id: "u9", why: null }] }), NOW)).toMatchObject({ value: "2 юнита заблокированы" });
    const stage = runLead(makeCard({ stage: "p2-assess", N: 3, since: "2026-11-15T18:41:00Z", step: "u23 ждёт решения" }), NOW);
    expect(stage).toEqual({ label: "Этап", value: "приёмка · проход 2 из 3", tone: null, line: [{ text: "с 15.11 21:41 МСК" }, { text: "u23 ждёт решения" }], causes: null });
    expect(leadText(stage)).toBe("с 15.11 21:41 МСК · u23 ждёт решения");
    expect(words(stage.value)).toBe(6);
    expect(runLead(makeCard({ stage: "p1-review", N: 2 }), NOW)).toMatchObject({ label: "Этап", value: "ревью · проход 1 из 2", line: [] });
    expect(runLead(makeCard({ recorded: false, closed: null }), NOW)).toEqual({ label: "Этап", value: "не записано", tone: "neutral", line: [{ text: "в папке нет run.json" }], causes: null });
  });

  test("craft-5, verdict craft-2 · a setting not taking effect: on a run that waits, a «Ждёт вас» cause after fsloop's own; else on «Этап»'s second line after since when, folded into one amber fact; a closed run asks nothing", () => {
    const models = { chosen: [{ role: "fsloop-critic" as const, model: "haiku" as const }], missed: 1, error: null };
    const critics = { changed: 4, missed: 1, error: null };
    expect(runLead(makeCard({ redGate: GATE, agentModels: models, critics }), NOW)).toMatchObject({
      label: "Ждёт вас",
      value: "проверка этапа не пройдена",
      causes: [
        { kind: "gate", text: "p2-assess-critic-code#code-2 has no decision row", line: "…#code-2 has no decision row" },
        { kind: "setting",text: "Модели агентов: 1 роль не на выбранной модели" },
        { kind: "setting", text: "Критики прогона: 1 настройка не сработала" },
      ],
    });
    const both = runLead(makeCard({ stage: "p1-review", N: 2, since: "2026-11-15T18:41:00Z", step: "u4 пишется", agentModels: models, critics }), NOW);
    expect(both).toEqual({
      label: "Этап",
      value: "ревью · проход 1 из 2",
      tone: null,
      // calibrate craft-21 · the count opens the dialog it counts — the first of two —, its title saying which hold them
      line: [
        { text: "с 15.11 21:41 МСК" },
        { text: "2 настройки не сработали", tone: "warning", title: "Модели агентов: 1 роль не на выбранной модели · Критики прогона: 1 настройка не сработала", opens: "models" },
        { text: "u4 пишется" },
      ],
      causes: null,
    });
    // the stage's age and the amber fact fit the 28 rem facts column whole, the dot and its gap included; the step after
    // them is what a cut takes
    const kept = `${both.line[0].text} · ${both.line[1].text}`;
    expect(textWidth(kept) + 8 + 8).toBeLessThanOrEqual(448);
    expect(runLead(makeCard({ stage: "p1-review", N: 2, agentModels: { ...models, missed: 2 } }), NOW).line).toEqual([{ text: "2 настройки не сработали", tone: "warning", title: "Модели агентов: 2 роли не на выбранной модели", opens: "models" }]);
    expect(runLead(makeCard({ stage: "p1-review", N: 2, critics }), NOW).line).toEqual([{ text: "1 настройка не сработала", tone: "warning", title: "Критики прогона: 1 настройка не сработала", opens: "critics" }]);
    // an unread file is its row's own failure, not a setting that did not take
    expect(runLead(makeCard({ agentModels: { chosen: [], missed: 0, error: "bad json" } }), NOW)).toMatchObject({ line: [] });
    expect(runLead(makeCard({ closed: true, outcome: { pushed: true, goalMet: true, held: [] }, agentModels: models }), NOW)).toMatchObject({ label: "Итог", causes: null });
  });

  test("code-21 · one predicate: `waits` from held.ts, read by the lead and by the real shape — no copy of «a failed stage check or a blocked unit»", () => {
    const source = (file: string) => readFileSync(join(process.cwd(), "src", "app", file), "utf8").replace(/\r\n/g, "\n");
    for (const file of ["words.ts", "testing.tsx"]) {
      expect(source(file), file).toMatch(/import \{[^}]*\bwaits\b[^}]*\} from "\.\/held\.ts"/);
      expect(source(file), file).not.toMatch(/redGate (!== null )?\|\| \w+\.blocked\.length/);
    }
  });

  test("craft-4, shell craft-2, craft-verdict-2, craft-verdict-3 · a closed run's lead is «Итог»; its second line the fixed facts first — what is left, «не отправлены» only when they were not, «закрыт 2 д назад» (the МСК moment in the title) — then why a goal was not met", () => {
    const closed = makeCard({ closed: true, stageLabel: "прогон закрыт", outcome: { pushed: true, goalMet: true, held: [] }, updatedAt: "2026-11-14T16:41:00Z", redGate: GATE });
    const lead = runLead(closed, NOW);
    const at = { text: "закрыт 2 д назад", title: "закрыт 14.11.2026 19:41 МСК" };
    expect(lead).toEqual({ label: "Итог", value: "цель достигнута", tone: "success", line: [at], causes: null });
    expect(words(leadText(lead))).toBe(4);
    // craft-7 · the lead says whose push was not made: beside what is left, «не отправлены» reads as the findings'.
    // craft-verdict-3 · the widest closed line before its why — 14 major left, not pushed — stands whole in the 28 rem
    // facts column, and what a cut can reach is the age after it
    const unpushed = runLead({ ...closed, left: 14, outcome: { pushed: false, goalMet: false, held: [] }, updatedAt: new Date(NOW - 30 * 24 * HOUR).toISOString() }, NOW);
    // cold-read · «major+» is said whole in the title, as the findings view's filter names it
    expect(unpushed.line).toEqual([
      { text: "осталось 14 находок major+", title: "осталось 14 находок major и выше", left: true },
      { text: "коммиты не отправлены" },
      { text: "закрыт 30 д назад", title: "закрыт 17.10.2026 19:41 МСК" },
    ]);
    expect(textWidth("осталось 14 находок major+ · коммиты не отправлены · ")).toBeLessThanOrEqual(448);
    // the real shape: tgtrigger b5a3ba57 — two passes, the last at its cap, 14 major left open, pushed
    const why = "второй проход из двух: 14 major выше планки";
    const capped = { ...closed, outcome: { pushed: true, goalMet: false, held: [] }, passes: [{ pass: 1, taken: 30, outcome: "next", why: "" }, { pass: 2, taken: 0, outcome: "cap", why }] };
    const left = runLead({ ...capped, left: 14 }, NOW);
    expect(left).toEqual({
      label: "Итог",
      value: "цель не достигнута",
      tone: "neutral",
      line: [{ text: "осталось 14 находок major+", title: "осталось 14 находок major и выше", left: true }, at, { text: "предел проходов", title: `Проход 2 — предел проходов. ${why}` }],
      causes: null,
    });
    expect(leadText(left)).toBe("осталось 14 находок major+ · закрыт 2 д назад · предел проходов");
    // a card that does not say how many are left: the why alone
    expect(runLead(capped, NOW).line.map((p) => p.text)).toEqual(["закрыт 2 д назад", "предел проходов"]);
    // craft-4 (pass 4) · a goal not met, no cause on record and nothing left open: the line says so, last
    expect(runLead({ ...closed, left: 0, outcome: { pushed: false, goalMet: false, held: [] }, updatedAt: new Date(NOW - 3 * HOUR).toISOString() }, NOW)).toMatchObject({
      value: "цель не достигнута",
      tone: "neutral",
      line: [{ text: "коммиты не отправлены" }, { text: "закрыт 3 ч назад", title: "закрыт 16.11.2026 16:41 МСК" }, { text: "причина не записана" }],
    });
    // the real run with its own why — fsloop 00558d48: closed, goal not met, pushed, its why in run.json →
    // outcome.goal.line — with tgtrigger b5a3ba57's 14 major left: the why comes last, cut at the line's end and whole in
    // its title; what is left and when it closed stand whole before it in the 28 rem facts column
    const own = "shell 34/40 and 19/20, «Находки» 32/40 and 18/20, under the bar of 38/40 and 19/20 on every surface (j19, j79, j80)";
    const largest = { ...closed, outcome: { pushed: true, goalMet: false, held: [] }, passes: [], goalWhy: own };
    expect(runLead({ ...largest, left: 0 }, NOW).line).toEqual([at, { text: own, title: own }]);
    const why14 = runLead({ ...capped, left: 14, goalWhy: own }, NOW).line;
    expect(why14.map((p) => p.text)).toEqual(["осталось 14 находок major+", "закрыт 2 д назад", own]);
    expect(textWidth(why14.slice(0, 2).map((p) => p.text).join(" · ") + " · ")).toBeLessThanOrEqual(448);
    expect(runLead({ ...largest, left: 0, goalWhy: null }, NOW).line.map((p) => p.text)).toEqual(["закрыт 2 д назад", "причина не записана"]);
    // calibrate craft-15 · a record that does not say whether the goal was met says so, the push on the second line
    expect(runLead({ ...closed, outcome: { pushed: true, goalMet: null, held: [] } }, NOW)).toMatchObject({ value: "не записано", tone: "neutral", line: [{ text: "коммиты отправлены" }, at] });
    expect(runLead({ ...closed, outcome: { pushed: false, goalMet: null, held: [] } }, NOW)).toMatchObject({ value: "не записано", line: [{ text: "коммиты не отправлены" }, at] });
    expect(runLead({ ...closed, outcome: null, updatedAt: null }, NOW)).toMatchObject({ value: "не записано", tone: "neutral", line: [] });
  });

  test("improve-1, craft-4 · why a closed run's goal was not met, in order: its own line; the held findings the count of what is left does not hold; a production check that is not ok; the last pass; «причина не записана»", () => {
    const at = "закрыт 2 д назад";
    const card = makeCard({ closed: true, stageLabel: "прогон закрыт", outcome: { pushed: true, goalMet: false, held: [] }, updatedAt: "2026-11-14T16:41:00Z" });
    const outcome = (over: Partial<NonNullable<typeof card.outcome>>) => ({ ...card, outcome: { pushed: true, goalMet: false, held: [], ...over } });
    const last = (over: typeof card, standing: Pick<typeof card, "left" | "heldApart"> = { left: 0, heldApart: [] }) => {
      // the why is the part that is neither what is left, nor the push, nor the age
      return runLead({ ...over, ...standing }, NOW).line.filter((p) => !p.left && p.text !== "коммиты не отправлены" && p.text !== at).at(-1) ?? null;
    };
    const cap = [{ pass: 1, taken: 0, outcome: "cap", why: "13 above the bar" }];
    // the real records: db.ren.net f3ccac69 (degraded) and tgtrigger f1e9b903 (failed, a pass at its cap beside it) —
    // nobody saw that deploy fail, so the words speak of the check, the line as written in the title
    const degraded = { verdict: "degraded", line: "its notification step failed with a FOREIGN KEY constraint error" };
    const failed = { verdict: "failed", line: "no production access documented" };
    expect(last({ ...outcome({ deploy: failed }), goalWhy: "under the bar", passes: cap })).toEqual({ text: "under the bar", title: "under the bar" });
    expect(last(outcome({ deploy: degraded }))).toEqual({ text: "выкладка проверена не вся", tone: "warning", title: `выкладка проверена не вся: ${degraded.line}` });
    expect(last({ ...outcome({ deploy: failed }), passes: cap })).toEqual({ text: "проверка выкладки не пройдена", tone: "warning", title: `проверка выкладки не пройдена: ${failed.line}` });
    expect(last(outcome({ deploy: { verdict: "failed", line: null } }))).toEqual({ text: "проверка выкладки не пройдена", tone: "warning", title: "проверка выкладки не пройдена" });
    expect(last({ ...outcome({ deploy: { verdict: "ok", line: "healthy" } }), passes: cap })).toMatchObject({ text: "предел проходов" });
    expect(last(outcome({ deploy: { verdict: "ok", line: "healthy" } }))).toEqual({ text: "причина не записана" });
    // design-4 · held findings among those left are the reason the line already counts: nothing is added, not even by a pass
    const held = ["p1-review-critic-code#code-35"];
    const among = runLead({ ...outcome({ pushed: false, held }), passes: cap, left: 22, heldApart: [] }, NOW).line.map((p) => p.text);
    expect(among).toEqual(["осталось 22 находки major+", "коммиты не отправлены", at]);
    // craft-1 · the production check is a few fixed words: it stands before the age, so a cut takes the age, which the
    // title and the sidebar's row say too; the run's own words, of any length, stay last
    expect(runLead({ ...outcome({ deploy: degraded }), left: 3 }, NOW).line.map((p) => p.text)).toEqual(["осталось 3 находки major+", "выкладка проверена не вся", at]);
    expect(runLead({ ...outcome({ deploy: degraded }), goalWhy: "under the bar", left: 3 }, NOW).line.map((p) => p.text)).toEqual(["осталось 3 находки major+", at, "under the bar"]);
    // one outside that count is named in plain words, its id in the title
    expect(last(outcome({ pushed: false, held }), { left: 0, heldApart: held })).toEqual({ text: "отправку коммитов остановила 1 находка", title: `отправку коммитов остановила 1 находка: ${held[0]}` });
    expect(last(outcome({ pushed: false, held: ["a#1", "b#2"] }), { left: 3, heldApart: ["a#1", "b#2"] })).toEqual({ text: "отправку коммитов остановили 2 находки", title: "отправку коммитов остановили 2 находки: a#1, b#2" });
    // what is left standing is a reason of its own: no «не записана» beside it
    expect(last(outcome({}), { left: 3, heldApart: [] })).toBeNull();
    // a card that says neither count: nothing is claimed about them
    expect(last(outcome({ held }), {})).toBeNull();
    expect(last(outcome({}), {})).toBeNull();
    for (const over of [outcome({ held }), outcome({ deploy: failed })]) expect(leadText(runLead({ ...over, left: 0, heldApart: held }, NOW))).not.toMatch(/удержан|выкладка не прошла/);
  });

  test("distill, `ux 2` · the wait's line never says again what the lead above it says: a lone blocked unit's line is its why, a check or a unit with no why on record reads «причина не записана»", () => {
    const first = (over: Parameters<typeof makeCard>[0]) => runLead(makeCard(over), NOW).causes?.[0];
    expect(first({ blocked: [{ id: "u7", why: "waits for the user" }] })).toEqual({ kind: "blocked", text: "юнит u7 заблокирован: waits for the user", line: "waits for the user" });
    expect(first({ blocked: [{ id: "u7", why: null }] })).toEqual({ kind: "blocked", text: "юнит u7 заблокирован", line: "причина не записана" });
    expect(first({ redGate: { at: GATE.at, problems: [] } })).toEqual({ kind: "gate", text: "проверка этапа не пройдена: причина не записана", line: "причина не записана" });
    // two units: the lead counts them, the line names the first
    expect(first({ blocked: [{ id: "u7", why: "waits" }, { id: "u9", why: null }] })).toEqual({ kind: "blocked", text: "юнит u7 заблокирован: waits" });
    // a problem that opens on no finding's id stands as written (db.ren.net af8fa984)
    expect(first({ redGate: { at: GATE.at, problems: ["no C:\\dev\\fsl\\af8fa984\\config.md"] } })).toEqual({ kind: "gate", text: "no C:\\dev\\fsl\\af8fa984\\config.md" });
  });

  test("improve-7, craft-3 · «Подробнее» holds only rows with a fact: «Рабочая копия» and «Сессии» only when recorded; the models and the critics are the tab strip's controls", () => {
    const labels = (over: Parameters<typeof makeCard>[0]) => runFacts(makeCard(over), NOW).more.map((f) => f.label);
    const rest = ["Начат", "Длительность", "Запуски агентов", "Токены", "Проходы", "Коммиты"];
    expect(labels({ mode: "inline", worktree: null, sessions: [] })).toEqual(["Настройки", ...rest, "Папка прогона"]);
    expect(labels({ worktree: "C:/dev/fsl/a64b4978", sessions: ["a2f12c17"] })).toEqual(["Настройки", ...rest, "Рабочая копия", "Сессии", "Папка прогона"]);
  });

  test("p1-decompose-design-check cand-1 · the passes in one line, each with its outcome, the findings it took and why in the title", () => {
    const two = passesLine([
      { pass: 1, taken: 60, outcome: "next", why: "60 critical and major above the bar" },
      { pass: 2, taken: 0, outcome: "converged", why: "" },
    ]);
    expect(two.text).toBe("проход 1 — следующий проход · проход 2 — нечего исправлять");
    expect(two.title).toBe("Проход 1 — следующий проход: 60 находок в исправление. 60 critical and major above the bar\nПроход 2 — нечего исправлять");
    expect(passesLine([{ pass: 1, taken: 3, outcome: "paused", why: "" }]).text).toBe("проход 1 — paused");
    expect(passesLine([])).toEqual({ text: "ни один проход ещё не закончен", title: "ни один проход ещё не закончен" });
    expect(passesLine([{ pass: 2, taken: 26, outcome: "stalled", why: "x" }]).text).toBe("проход 2 — без продвижения");
    expect(glossaryLines(PASSES_GLOSSARY)).toEqual([
      "следующий проход — Взятые в исправление находки исправит следующий проход.",
      "нечего исправлять — Проход не взял находок в исправление: проходов больше нет.",
      "предел проходов — Последний проход прогона: оставшиеся находки открыты.",
      "без продвижения — Серьёзных находок не стало меньше: новых проходов нет.",
    ]);
  });

  test("improve-11 (1), design-7 · «Коммиты» never reads «0 коммитов» beside committed units; a closed run's push is said here, the lead names only commits not pushed", () => {
    expect(commitsLine({ commits: 0, units: { committed: 30, implement: 2 }, outcome: null })).toEqual({ recorded: false, text: "не записано: в записи прогона нет коммитов" });
    expect(commitsLine({ commits: null, units: { implement: 1 }, outcome: null })).toEqual({ recorded: false, text: "не записано" });
    expect(commitsLine({ commits: 0, units: { implement: 1 }, outcome: null })).toEqual({ recorded: true, text: "0 коммитов" });
    expect(commitsLine({ commits: 31, units: { committed: 30 }, outcome: null })).toEqual({ recorded: true, text: "31 коммит" });
    expect(commitsLine({ commits: 31, units: { committed: 30 }, outcome: { pushed: true, goalMet: false, held: [] } })).toEqual({ recorded: true, text: "31 коммит · отправлены" });
    expect(commitsLine({ commits: 31, units: { committed: 30 }, outcome: { pushed: false, goalMet: false, held: [] } })).toEqual({ recorded: true, text: "31 коммит" });
  });

  test("p2-verdict craft-5 · PRODUCT.md → Glossary holds every pass outcome word, with its meaning, and «с возражением» under «оценка»", () => {
    const product = readFileSync(join(process.cwd(), "..", "PRODUCT.md"), "utf8").replace(/\r\n/g, "\n");
    const passLine = product.split("\n").find((l) => l.startsWith("- **Проход** — "));
    for (const k of Object.keys(PASS_OUTCOME) as (keyof typeof PASS_OUTCOME)[]) expect(passLine).toContain(`${PASS_OUTCOME[k].compact} (`);
    expect(product.split("\n").find((l) => l.startsWith("| оценка |"))).toContain("«с возражением» — every verdict but «согласен»");
  });

  test("distill, ux 2 · the mirror once: a setting among «Настройки», explained on their label; no row of its own, and nothing said of a mirror that is off", () => {
    const of = (mirror: boolean | null) => {
      const { more } = runFacts(makeCard({ mirror }), NOW);
      const settings = more.find((f) => f.label === "Настройки");
      const view = render(<>{settings?.value}</>);
      const text = view.container.textContent;
      view.unmount();
      return { text, glossary: glossaryLines(settings?.glossary ?? []), rows: more.map((f) => f.label) };
    };
    const on = of(true);
    expect(on.text).toBe("worktree · до 2 проходов · до 3 юнитов сразу · зеркало .spike");
    expect(on.glossary).toContain("зеркало .spike — общая папка исследований проекта видна в копии каждого юнита");
    expect(on.rows).not.toContain("Зеркало .spike");
    for (const off of [of(false), of(null)]) expect([off.text, off.rows]).toEqual(["worktree · до 2 проходов · до 3 юнитов сразу", on.rows]);
  });

  test("p1-decompose-u3-shape cand-2 · the run's tokens: agents and the orchestrator in one compact total, the split in the title", () => {
    const spend = { launches: { input: 1000, output: 2000, cacheWrite: 0, cacheRead: 5_000_000, boot: 3, continuations: 1 }, orchestrator: { input: 500, output: 500, cacheWrite: 0, cacheRead: 1_000_000 } };
    expect(spendLine(spend)).toEqual({ text: "6 млн токенов", title: "запуски агентов 5 млн токенов · сессии прогона 1 млн токенов\nвход 1500 · выход 2500 · запись в кэш 0 · чтение кэша 6 000 000" });
    expect(spendLine(null)).toBeNull();
  });

  test("cand-8 · the settings' glossary: the mode, «проход», the mirror — only those the row shows", () => {
    const card = { mode: "worktree", N: 2, K: 3, models: ["claude-opus-5-5"], mirror: true };
    expect(glossaryLines(settingsGlossary(card))).toEqual([
      "worktree — прогон работает в своей копии репозитория, каждый юнит — в своей",
      "проход — один круг этапов прогона: работа, ревью, исправление, приёмка",
      "зеркало .spike — общая папка исследований проекта видна в копии каждого юнита",
    ]);
    // craft-5 · «init» is a mode word too, explained where the row names it
    expect(glossaryLines(settingsGlossary({ ...card, mode: "init", N: null, mirror: null }))).toEqual(["init — прогон, который настраивает fsloop в проекте"]);
  });

  test("the tab title; «ещё N · показать»; the frame's messages: a title and what comes next", () => {
    expect(tabTitle({ project: "admin", id: "a5b5ec85", stage: "приёмка" }, false)).toBe("fsloopUI · admin · a5b5ec85 · приёмка");
    expect(tabTitle({ project: "admin", id: "a5b5ec85", stage: "приёмка" }, true)).toBe("● fsloopUI · admin · a5b5ec85 · приёмка");
    expect(waitsMoreText(2)).toBe("ещё 2 · показать");
    expect(runNotFound("077e72d5", ["C:/Users/op/dev"])).toEqual({ title: "Прогон 077e72d5 не найден", text: "Его папки больше нет в C:/Users/op/dev. Откройте другой прогон из списка прогонов." });
    expect(emptyRootText(["C:/Users/op/dev"])).toBe("В C:/Users/op/dev нет прогонов fsloop. Новый появится здесь сам, когда fsloop создаст его папку.");
    // code-verdict-2 cand-1 · the frame's words live in words.ts, none inline in run-page.tsx
    expect(runPart("077e72d5")).toBe("Прогон 077e72d5");
    expect(GOAL_WHAT).toBe("цель прогона");
    const page = readFileSync(join(process.cwd(), "src", "app", "run-page.tsx"), "utf8");
    expect(page).not.toMatch(/`Прогон \$\{|"цель прогона"/);
  });

  test("lost connection and data age, in МСК through the shared function", () => {
    expect(lostText(NOW - 3 * MIN, NOW)).toBe("Нет связи с сервером fsloopUI · данные от 19:38 МСК");
    // craft-6 · the compact form stands in the sidebar head's 80 px slot of the product's name: the data's time is its title
    expect(lostText(NOW - 3 * MIN, NOW, { compact: true })).toBe("Нет связи");
    expect(lostText(null, NOW)).toBe("Нет связи с сервером fsloopUI");
    expect(dataAgeText(NOW - 5 * MIN, NOW)).toBe("обновлено 5 мин назад");
  });
});

describe("the run page's frame", () => {
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [0, 7, 24, 40] });
  });
  afterAll(() => fx.close());
  afterEach(() => fx.answer(null));

  const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
  const factList = () => header().querySelector("[data-slot=fact-list]") as HTMLElement;
  const lead = () => factList().querySelector("[data-slot=fact-lead]") as HTMLElement;
  const facts = () => [...factList().querySelectorAll("[data-slot=fact] > dt")].map((dt) => [dt.textContent, (dt.nextElementSibling as HTMLElement).textContent]);
  const loaded = () => screen.findByRole("tab", { name: /Находки/ });

  test("ux 9, design-18 · a run that waits: the identity, then the lead «Ждёт вас: проверка этапа не пройдена» at title-xl, its first cause on the line under it; then Этап, Активность, Юниты; the settings first behind «Подробнее»", async () => {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    const h1 = within(header()).getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("admin·a5b5ec85");
    expect(h1).toHaveAttribute("tabindex", "-1");
    expect(lead().querySelector("dt")).toHaveTextContent("Ждёт вас");
    expect(lead().querySelector("dd")).toHaveTextContent("проверка этапа не пройдена");
    for (const part of lead().querySelectorAll(":scope > dt, :scope > dd:not([data-slot=fact-lead-detail])")) expect(part).toHaveClass("title-xl");
    expect(lead().querySelector("dd [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    const detail = lead().querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
    // craft-1 · the first cause leads the one line, then what is asked and where; the cause is what gives way — a
    // truncating span — and the ask keeps its width beside the trigger floated at the line's end, in the 28 rem facts
    // column; the whole in the title
    const first = detail.querySelector("[data-slot=wait]") as HTMLElement;
    // craft-3, design-14 · the leading id gives way, «…#code-2», so what failed stands on the line
    expect(first).toHaveTextContent(/^…#code-2 has no decision row · решите в сессии прогона$/);
    expect(first).toHaveAttribute("title", "p2-assess-critic-code#code-2 has no decision row · решите в сессии прогона");
    const [cause, ask, session] = [...first.children] as HTMLElement[];
    expect(cause.textContent).toBe("…#code-2 has no decision row");
    expect(ask.textContent).toBe(" · решите");
    // improve-6 · the phrase that says where is the control that copies the session's id
    expect(session.textContent).toBe(" в сессии прогона");
    expect(within(session).getByRole("button", { name: "в сессии прогона: скопировать её id" })).toHaveAttribute("title", expect.stringContaining("5e55a5b5ec85-0000-4000-8000-000000000001"));
    const trigger = within(detail).getByRole("button", { name: "ещё 1 · показать" });
    await applyStylesheet();
    expect(getComputedStyle(first).display).toBe("flex");
    const room = 448 - 4 - textWidth(trigger.textContent ?? "");
    const laid = flexRow(first, room);
    for (const part of [ask, session]) expect(laid.get(part)).toBe(contentWidth(part));
    expect(contentWidth(ask)).toBeGreaterThanOrEqual(textWidth(" · решите"));
    expect(contentWidth(session)).toBeGreaterThanOrEqual(textWidth("в сессии прогона"));
    // the frame's cause runs past its room: the cause is cut, never the ask
    expect(laid.get(cause) as number).toBeLessThan(contentWidth(cause));
    expect(getComputedStyle(cause).textOverflow).toBe("ellipsis");
    expect(facts().map(([label]) => label)).toEqual(["Этап", "Активность", "Юниты"]);
    expect(facts()[0][1]).toBe("приёмка · проход 2 из 2 · с 15.11 21:41 МСК");
    expect(facts()[1][1]).toBe("работает · последняя запись 19:40 МСК");
    expect(facts()[2][1]).toBe("30 из 42 юнитов закоммичено · 2 в работе");
    expect(header().textContent).not.toMatch(/гейт/);
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    // the settings lead the fold, their models gone to «Модели агентов» right after them (surfaces/models.md → ENTRY), then
    // «Критики» (surfaces/critics.md → ENTRY)
    expect(facts()[3]).toEqual(["Настройки", "worktree · до 2 проходов · до 3 юнитов сразу"]);
    // shell cand-2 · run.json's own format version is gone: it tells the operator nothing about the run; craft-3 · the
    // agents' models and the run's critics are the tab strip's controls, no row here
    // improve-7 · the fixture's run records no worktree: no «Рабочая копия» row stands empty
    expect(facts().slice(4).map(([label]) => label)).toEqual(["Начат", "Длительность", "Запуски агентов", "Токены", "Проходы", "Коммиты", "Сессии", "Папка прогона"]);
    expect(readPref(foldOf(40), false)).toBe(true);
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
  });

  test("review craft-2 cand-2 · «Подробнее» is kept per run: opened on one run, the next run opens closed", async () => {
    const user = userEvent.setup();
    const first = renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    expect(readPref(foldOf(40), false)).toBe(true);
    first.unmount();
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    expect(within(header()).getByRole("button", { name: "Подробнее" })).toHaveAttribute("aria-expanded", "false");
    expect(facts().map(([label]) => label)).toEqual(["Активность", "Юниты"]);
  });

  test("craft-3, code-20 · «Ждёт вас» through Clamp's one-line form: «ещё 1 · показать» opens every cause whole, its unit linked, in the capped region; «свернуть» folds it back to its one line, focus on the count", async () => {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    const box = () => lead().querySelector("[data-slot=fact-lead-detail] [data-slot=clamp]") as HTMLElement;
    expect(box()).toHaveAttribute("data-closed");
    expect(box()).toHaveClass("[--clamp-lines:1]");
    await user.click(within(lead()).getByRole("button", { name: "ещё 1 · показать" }));
    const region = within(lead()).getByRole("region", { name: "«Ждёт вас»" });
    expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
    const list = region.querySelector("[data-slot=waits]") as HTMLElement;
    expect(list).toHaveAttribute("role", "list");
    expect([...list.querySelectorAll("[data-slot=wait]")].map((r) => r.textContent)).toEqual(["p2-assess-critic-code#code-2 has no decision row", "юнит u23 заблокирован: waits for the user — the empty state's wording (j140)"]);
    // what is asked and where, once, after every cause
    expect(list.nextElementSibling).toHaveAttribute("data-slot", "wait-ask");
    expect(list.nextElementSibling).toHaveTextContent(/^решите в сессии прогона$/);
    expect(within(list.nextElementSibling as HTMLElement).getByRole("button", { name: "в сессии прогона: скопировать её id" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "u23" })).toHaveAttribute("href", "/r/admin/a5b5ec85?view=units&unit=u23");
    // code-2 cand-7 · the causes are running text at its own size: no call site sets it
    expect(list.querySelector(".text-sm")).toBeNull();
    expect(within(lead()).getByRole("button", { name: "Свернуть «Ждёт вас»" })).toHaveFocus();
    await user.click(within(lead()).getByRole("button", { name: "Свернуть «Ждёт вас»" }));
    expect(box()).toHaveAttribute("data-closed");
    expect(within(lead()).getByRole("button", { name: "ещё 1 · показать" })).toHaveFocus();
  });

  test("code-20 · the causes' one line is Clamp's: no measuring of its own is left in facts.tsx", () => {
    const facts = readFileSync(join(process.cwd(), "src", "app", "facts.tsx"), "utf8").replace(/\r\n/g, "\n");
    expect(facts).not.toMatch(/ResizeObserver|toggled/);
  });

  test("craft-4, shell craft-2 · a closed run: «Итог: цель не достигнута», its second line why, what is left — a link to those findings — the push not made, when it closed; nothing else outside «Подробнее»", async () => {
    const user = userEvent.setup();
    const { probe } = renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await loaded();
    expect(lead().querySelector("dt")).toHaveTextContent("Итог");
    expect(lead().querySelector("dd")).toHaveTextContent(/^цель не достигнута$/);
    const detail = lead().querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
    // the fixture's run records no pass: what is left is the why it can give
    expect(detail.textContent).toMatch(/^осталось \d+ наход\S+ major\+ · коммиты не отправлены · закрыт \d+ (мин|ч|д) назад$/);
    // craft-verdict-2 · the moment that shares the line reads its age; the МСК moment and the whole push in the title
    expect(detail.querySelector("[title]")).toHaveAttribute("title", expect.stringMatching(/ · коммиты не отправлены · закрыт \d\d\.\d\d\.\d{4} \d\d:\d\d МСК$/));
    // craft-verdict-3 · «закрыт …» whole inside the line at 1440 and at 900: both pages hold the 52 rem header (the
    // page less its 15 px gutter and the sheet's gutter on each side), whose facts column is 28 rem — 448 px
    for (const [page, gutter] of [[1440 - 320, 24], [900, 16]]) expect((page - 15 - 2 * gutter) / 16).toBeGreaterThanOrEqual(52);
    const shown = detail.textContent ?? "";
    // `textWidth` errs wide: p4-final-shell-held-fixture.png draws «осталось 3 находки major+ · не отправлены · закрыт 2 д
    // назад» 370 px long, the scale of this line at sm
    const drawn = 370 / textWidth("осталось 3 находки major+ · не отправлены · закрыт 2 д назад");
    expect(textWidth(shown.slice(0, shown.indexOf("назад") + "назад".length)) * drawn).toBeLessThanOrEqual(448);
    expect(facts()).toEqual([]);
    expect(within(header()).getByRole("button", { name: "Подробнее" })).toBeInTheDocument();
    // fixtures/make.ts: the run left 3 major findings standing
    const link = within(detail).getByRole("button", { name: "осталось 3 находки major+" });
    await user.click(link);
    expect(probe.location?.search).toBe("?view=findings");
    // the view opens on the filter whose count the link showed: major and above, not fixed, closed or set aside
    expect(readPref<{ filters: Record<string, string[]> } | null>(`table:findings:run:${keyOf(0)}`, null)?.filters).toEqual({
      severity: ["major+"],
      state: ["queued", "in-progress", "blocked", "unresolved", "repeated", "open", "undecided"],
    });
  });

  test("improve-1, design-4 · the lead of a run's card as the server builds it: a held finding among those left adds nothing to the line; one closed since is named, its id in the title; the lead's words stand on its label's baseline", async () => {
    const run = fx.app.store.run(keyOf(0));
    if (!run) throw new Error("no run");
    const standing = run.findings.filter((f) => f.severity !== "minor" && ["open", "undecided", "queued"].includes(f.effectiveStatus)).map((f) => f.id);
    const done = run.findings.find((f) => !standing.includes(f.id))?.id ?? "";
    expect(standing).toHaveLength(3);
    expect(done).not.toBe("");
    const card = makeCard({ closed: true, updatedAt: "2026-11-14T16:41:00Z" });
    const line = (held: string[]) => {
      const built = cardOf({ key: card.key, project: card.project, run: { ...run, closed: true, updatedAt: card.updatedAt, outcome: { pushed: false, goalMet: false, held } }, lastWriteAt: null });
      const { lead } = runFacts(built, NOW);
      const view = render(<MemoryRouter>{lead.detail}</MemoryRouter>);
      const text = view.container.textContent;
      const title = view.container.querySelector("[title]")?.getAttribute("title");
      view.unmount();
      return { text, title };
    };
    expect(line([standing[0]]).text).toBe("осталось 3 находки major+ · коммиты не отправлены · закрыт 2 д назад");
    const apart = line([standing[0], done]);
    expect(apart.text).toBe("осталось 3 находки major+ · коммиты не отправлены · закрыт 2 д назад · отправку коммитов остановила 1 находка");
    expect(apart.title).toMatch(new RegExp(`: ${done}$`));
    // polish · the value's box takes its words' baseline, the dot centred beside them
    const view = render(<>{runFacts({ ...card, outcome: { pushed: true, goalMet: true, held: [] } }, NOW).lead.value}</>);
    await applyStylesheet();
    const dot = view.container.querySelector("[data-slot=dot]") as HTMLElement;
    expect(getComputedStyle(dot.parentElement as HTMLElement).alignItems).toBe("baseline");
    expect(getComputedStyle(dot).alignSelf).toBe("center");
  });

  test("craft-1, craft-6 · a closed lead's line keeps inside its 28 rem column — the same at 1440 and at 900 — with a deploy reason and with a goal's own why of 200 characters, the whole in its title; the ring of its link «осталось 3 находки major+» is drawn whole, the box that cuts the line standing 2 px past it on every side", async () => {
    const why = "shell 34/40 and 19/20, «Находки» 32/40 and 18/20, under the bar on every surface ".repeat(3).slice(0, 200);
    expect(why).toHaveLength(200);
    const closed = makeCard({ closed: true, stageLabel: "прогон закрыт", updatedAt: "2026-11-14T16:41:00Z", left: 3, outcome: { pushed: true, goalMet: false, held: [], deploy: { verdict: "degraded", line: why } } });
    // both pages hold the 52 rem header, whose facts column is 28 rem
    for (const [page, gutter] of [[1440 - 320, 24], [900, 16]]) expect((page - 15 - 2 * gutter) / 16).toBeGreaterThanOrEqual(52);
    for (const card of [closed, { ...closed, goalWhy: why }]) {
      const { lead, facts } = runFacts(card, NOW);
      const view = render(
        <MemoryRouter>
          <FactList lead={lead} facts={facts} />
        </MemoryRouter>,
      );
      await applyStylesheet();
      const detail = view.container.querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
      expect(textWidth(detail.textContent ?? ""), "the line runs past its column").toBeGreaterThan(448);
      expect(ownLineWidth(detail, 448)).toBe(448);
      const line = detail.querySelector("[title]") as HTMLElement;
      expect(getComputedStyle(line).textOverflow).toBe("ellipsis");
      expect(line.title).toContain(why);
      expect(line.title).toContain("закрыт 14.11.2026 19:41 МСК");
      const link = within(line).getByRole("button", { name: "осталось 3 находки major+" });
      expect(link).toHaveClass("focus-visible:ring-2");
      expect(ringRoom(line)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
      view.unmount();
    }
  });

  test("craft-3 · one cause whose id is cut keeps «показать», which opens it whole", async () => {
    const user = userEvent.setup();
    render(
      <UiProvider>
        <MemoryRouter>{runFacts(makeCard({ redGate: GATE }), NOW).lead.detail}</MemoryRouter>
      </UiProvider>,
    );
    expect(document.querySelector("[data-slot=wait]")).toHaveTextContent(/^…#code-2 has no decision row · решите в сессии прогона$/);
    await user.click(screen.getByRole("button", { name: "показать" }));
    expect(document.querySelector("[data-slot=wait]")).toHaveTextContent(/^p2-assess-critic-code#code-2 has no decision row$/);
  });

  test("craft-6 · the tab and the view it changes are tied: the chosen tab controls the view's region, a tab panel with its own name and scroller, the same node on every view", async () => {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    const panel = () => screen.getByRole("tabpanel", { name: "Раздел прогона" });
    const chosen = () => screen.getByRole("tab", { selected: true });
    // tied before the run is read too
    await screen.findAllByRole("tab");
    expect(panel()).toHaveAttribute("data-slot", "view-body");
    expect(chosen().getAttribute("aria-controls")).toBe(panel().id);
    await loaded();
    const body = panel();
    await user.click(screen.getByRole("tab", { name: /Юниты/ }));
    await waitFor(() => expect(chosen()).toHaveTextContent(/^Юниты/));
    expect(chosen().getAttribute("aria-controls")).toBe(panel().id);
    expect(panel()).toBe(body);
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    // the page still lays the region out as its own flex child, under the strip
    await applyStylesheet();
    for (let el = body.parentElement; el && el.dataset.slot !== "page"; el = el.parentElement) expect(getComputedStyle(el).display).toBe("contents");
    expect(body.closest("[data-slot=page]")).not.toBeNull();
  });

  test("an open run that waits on nothing leads with «Этап», since when on its second line; then Активность and Юниты — verdict craft-2 · the settings that did not take fold into one amber fact after since when", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    expect(readPref(foldOf(24), false)).toBe(false);
    expect(lead().querySelector("dt")).toHaveTextContent("Этап");
    expect(lead().querySelector("dd")).toHaveTextContent(/^ревью · проход 1 из 2$/);
    const detail = lead().querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
    expect(detail).toHaveTextContent(/^с 15:38 МСК · 2 настройки не сработали/);
    const dot = detail.querySelector("[data-slot=dot]") as HTMLElement;
    expect(dot).toHaveAttribute("data-tone", "warning");
    expect(dot.parentElement).toHaveTextContent(/^2 настройки не сработали$/);
    expect(facts().map(([label]) => label)).toEqual(["Активность", "Юниты"]);
  });

  test("findings#craft-3, design-17, shell cand-1 · the header with its tab strip takes at most 230 px at 1440 and, under the 40 px band, at most 270 px at 900 — two columns from a 52 rem header, which the 900 px page holds — measured on the tallest header, a run that waits", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    await applyStylesheet();
    const h = header();
    const hs = getComputedStyle(h);
    // shell cand-3 · one rule under the header and its tabs: the tab strip's
    expect(px(hs.borderBottomWidth)).toBe(0);
    const grid = factList().parentElement as HTMLElement;
    expect(grid).toHaveClass("@min-[52rem]/header:grid-cols-[minmax(0,1fr)_var(--spacing-facts)]");
    // the 900 px page: 900 less its 15 px scrollbar gutter, less the sheet's 16 px gutter on each side below 60 rem
    expect((900 - 15 - 2 * 16) / 16).toBeGreaterThanOrEqual(52);
    const frame = px(hs.paddingTop) + px(hs.paddingBottom) + px(hs.borderBottomWidth);
    const goal = h.querySelector("[data-slot=clamp]") as HTMLElement;
    const goalLine = px(getComputedStyle(goal).lineHeight);
    expect(goalLine).toBe(24);
    // the goal: four lines beside an open run's facts from a 52 rem header, one line above them below it (the clamp's lines)
    expect(goal).toHaveClass("[--clamp-lines:1]", "@min-[52rem]/header:[--clamp-lines:4]");
    const identity =(lines: number) => flowHeight(within(h).getByRole("heading", { level: 1 })) + px(getComputedStyle(goal).marginTop) + lines * goalLine;
    const list = flowHeight(factList());
    // the lead 56 (its xl line, its sm line, 8 below), three 28 px rows, «Подробнее» 28
    expect(list).toBe(56 + 3 * 28 + 28);
    // the strip's row: its tabs, then the run's two settings controls at its free right end (craft-3)
    const tabs = flowHeight(screen.getByRole("tablist", { name: "Разделы прогона" }).closest("[data-slot=tabs-row]") as HTMLElement);
    expect(tabs).toBe(40);
    const at1440 = frame + Math.max(identity(4), list) + tabs;
    const at900 = 40 + frame + Math.max(identity(4), list) + tabs;
    expect(at1440).toBeLessThanOrEqual(230);
    expect(at900).toBeLessThanOrEqual(270);
    // craft-10 · the goal's four lines take what the facts leave empty: the header grows by nothing
    expect(identity(4)).toBeLessThanOrEqual(list);
  });

  test("craft-10 · the goal's lines beside the facts never make an open run's header taller: four where the lead has its second line, three where it has none; a closed run keeps two", async () => {
    const quiet = { since: null, step: null, agentModels: { chosen: [], missed: 0, error: null }, critics: { changed: 0, missed: 0, error: null } };
    const lines = async (n: number, over: object) => {
      fx.answer((path) =>
        path === "/api/runs"
          ? fx.app.handle(new Request(`http://127.0.0.1${path}`)).then(async (res) => {
              const body = (await res.json()) as { list: { key: string }[] };
              return json(200, { ...body, list: body.list.map((c) => (c.key === keyOf(n) ? { ...c, ...over } : c)) });
            })
          : null,
      );
      const view = renderShell(fx.transport, { path: `/r/${keyOf(n)}` });
      await loaded();
      await applyStylesheet();
      const goal = header().querySelector("[data-slot=goal-line]")?.closest("[data-slot=clamp]") as HTMLElement;
      const found = Number(/@min-\[52rem\]\/header:\[--clamp-lines:(\d)\]/.exec(goal.className)?.[1]);
      const identity = flowHeight(within(header()).getByRole("heading", { level: 1 })) + px(getComputedStyle(goal).marginTop) + found * px(getComputedStyle(goal).lineHeight);
      const list = flowHeight(factList());
      view.unmount();
      return { found, identity, list };
    };
    const open = await lines(24, {});
    expect(open.found).toBe(4);
    expect(open.identity).toBeLessThanOrEqual(open.list);
    const bare = await lines(24, quiet);
    expect(bare.list, "the lead with no second line").toBe(open.list - 20);
    expect(bare.found).toBe(3);
    expect(bare.identity).toBeLessThanOrEqual(bare.list);
    expect((await lines(0, {})).found).toBe(2);
  });

  test("p3-verdict craft-5 · «Папка прогона» is cut in its middle: the run's own «\\runs\\<id>» stands whole at its end, the whole path in its title", async () => {
    expect(pathEnds("C:/Users/op/dev/tga/.claude/fsloop/runs/a098a7d4")).toEqual(["C:/Users/op/dev/tga/.claude/fsloop", "/runs/a098a7d4"]);
    expect(pathEnds("a098a7d4")).toEqual(["", "a098a7d4"]);
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    if (!facts().some(([label]) => label === "Папка прогона")) await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    const dd = [...factList().querySelectorAll("dt")].find((dt) => dt.textContent === "Папка прогона")?.nextElementSibling as HTMLElement;
    expect(dd.firstElementChild).toHaveAttribute("title", fx.dirOf(40));
    const path = dd.querySelector("[data-slot=path]") as HTMLElement;
    const [head, tail] = [...path.children] as HTMLElement[];
    expect(tail.textContent).toBe(`${sep}runs${sep}a5b5ec85`);
    await applyStylesheet();
    const width = 300;
    const sizes = flexRow(path, width);
    expect(sizes.get(tail)).toBe(contentWidth(tail));
    expect(getComputedStyle(head).textOverflow).toBe("ellipsis");
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
  });

  test("p2-verdict craft-7 · the header stands from the card before the run is read: the lead and «Проходы» never load", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    fx.answer((path) => (path.startsWith("/api/run?") ? held.then(() => fx.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await waitFor(() => expect(header()).not.toBeNull());
    expect(within(screen.getByRole("tabpanel", { name: "Раздел прогона" })).getByRole("status")).toHaveTextContent("Загрузка…");
    expect(lead().querySelector("dd")).toHaveTextContent("проверка этапа не пройдена");
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    expect(facts().find(([label]) => label === "Проходы")).toEqual(["Проходы", "проход 1 — следующий проход"]);
    expect(within(header()).queryByRole("status")).toBeNull();
    await act(async () => release());
    await loaded();
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
  });

  test("p4-fix-calibrate-shell#craft-3 · a closed run's lead is whole from the card before the run is read — what is left first, its link working —, and the run's arrival moves nothing on its line (Strict 1)", async () => {
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    fx.answer((path) => (path.startsWith("/api/run?") ? held.then(() => fx.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await waitFor(() => expect(header()).not.toBeNull());
    expect(within(screen.getByRole("tabpanel", { name: "Раздел прогона" })).getByRole("status")).toHaveTextContent("Загрузка…");
    const detail = () => lead().querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
    // fixtures/make.ts: the run left 3 major findings standing and its push was not made
    expect(detail().textContent).toMatch(/^осталось 3 находки major\+ · коммиты не отправлены · закрыт \d+ (мин|ч|д) назад$/);
    const link = within(detail()).getByRole("button", { name: "осталось 3 находки major+" });
    const first = detail().innerHTML;
    await act(async () => release());
    await loaded();
    expect(detail().innerHTML).toBe(first);
    expect(within(detail()).getByRole("button", { name: "осталось 3 находки major+" })).toBe(link);
  });

  test("the goal: clamped to its lines from the card before the run loads — an open run's four from a 52 rem header, one below; «развернуть» only when the clamp hides text; expanded as running text", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    fx.answer((path) => (path.startsWith("/api/run?") ? held.then(() => fx.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    const heights = { scroll: 900, client: 38 };
    const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
    const client = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    const RO = window.ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => heights.scroll });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => heights.client });
    window.ResizeObserver = class {
      private cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe() {
        this.cb([], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
      const line = await screen.findByText((_, el) => el?.getAttribute("data-slot") === "goal-line");
      expect(line).toHaveClass("whitespace-pre-line");
      const clamp = line.closest("[data-slot=clamp]") as HTMLElement;
      expect(clamp).toHaveClass("[--clamp-lines:1]", "@min-[52rem]/header:[--clamp-lines:4]", "text-base", "text-ink-2");
      // craft-verdict-4 · the cut lines stay ragged: justified without hyphenation they spread a word gap to three
      expect(clamp.className).not.toMatch(/justify/);
      expect(within(header()).queryByRole("button", { name: "Развернуть цель прогона" })).toBeNull();
      await act(async () => release());
      await loaded();
      const after = header().querySelector("[data-slot=goal-line]")?.textContent ?? "";
      expect(after.split("\n")[1]).toMatch(/^2\. /);
      await user.click(within(header()).getByRole("button", { name: "Развернуть цель прогона" }));
      const region = within(header()).getByRole("region", { name: "цель прогона" });
      expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
      expect(region.querySelector("[data-slot=goal-text]")?.textContent?.length).toBeGreaterThan(7500);
      // p2-fix-critic-ui-sdk#code-9 · the goal reads the clamp's state as ui-sdk writes it, `data-open`: open, the
      // running text shows and the cut lines do not; the open clamp's text is no longer justified
      await applyStylesheet();
      expect(getComputedStyle(region.querySelector("[data-slot=goal-line]") as HTMLElement).display).toBe("none");
      expect(getComputedStyle(region.querySelector("[data-slot=goal-text]") as HTMLElement).display).toBe("block");
      expect(getComputedStyle(region.closest("[data-slot=clamp]") as HTMLElement).textAlign).not.toBe("justify");
    } finally {
      if (scroll) Object.defineProperty(HTMLElement.prototype, "scrollHeight", scroll);
      if (client) Object.defineProperty(HTMLElement.prototype, "clientHeight", client);
      window.ResizeObserver = RO;
    }
  });

  test("the tab title names the run and its stage; «● » marks a change the hidden tab missed", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    expect(document.title).toBe("fsloopUI · fsloop · 077e72d5 · ревью");
    const visibility = Object.getOwnPropertyDescriptor(Document.prototype, "visibilityState");
    let state: DocumentVisibilityState = "hidden";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    try {
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      fx.write(24, "journal.md", "| # | stage | question | decision | why | refs |\n|---|---|---|---|---|---|\n| 1 | p1-map | Route? | worktree | many pages | — |\n| 2 | p1-review | Fix? | yes | above the bar | — |\n");
      await waitFor(() => expect(document.title).toBe("● fsloopUI · fsloop · 077e72d5 · ревью"));
      state = "visible";
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(document.title).toBe("fsloopUI · fsloop · 077e72d5 · ревью");
    } finally {
      delete (document as unknown as Record<string, unknown>).visibilityState;
      if (visibility) Object.defineProperty(Document.prototype, "visibilityState", visibility);
    }
  });

  test("objects by address: objectHref, ObjectLink with «не найден», the running text's resolver", () => {
    const run = fx.app.store.run(keyOf(40));
    if (!run) throw new Error("no run");
    expect(objectHref(run, { kind: "unit", id: "u23" })).toBe("/r/admin/a5b5ec85?view=units&unit=u23");
    expect(objectHref(run, { kind: "unit", id: "u99" })).toBeNull();
    expect(resolverFor(run)("j12")).toBe("/r/admin/a5b5ec85?view=journal&entry=12");
    render(
      <MemoryRouter>
        <ObjectLink run={run} kind="unit" id="u23" />
        <ObjectLink run={run} kind="unit" id="u99" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "u23" })).toHaveAttribute("href", "/r/admin/a5b5ec85?view=units&unit=u23");
    expect(screen.getByText((_, el) => el?.getAttribute("data-slot") === "not-found" && el.textContent === "юнит u99 не найден")).toBeInTheDocument();
  });

  test("reserved boxes: each tab's count before the run loads; the loading body at the region's size", async () => {
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    fx.answer((path) => (path.startsWith("/api/run?") ? held.then(() => fx.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Находки", "Юниты", "Отчёты", "Соглашения", "Журнал"]);
    for (const t of tabs) expect(t.querySelector("[data-slot=tab-count]")).toHaveClass("min-w-[calc(var(--spacing-count)*4/3)]", "tabular-nums");
    const body = screen.getByRole("tabpanel", { name: "Раздел прогона" });
    expect(body).toHaveClass("[flex:var(--view-flex,1_1_0%)]", "min-h-0", "overflow-y-auto", "[scrollbar-gutter:var(--view-gutter,stable)]");
    expect(within(body).getByRole("status")).toHaveClass("size-full");
    await act(async () => release());
    await waitFor(() => expect(screen.getByRole("tab", { name: /Находки/ }).querySelector("[data-slot=tab-count]")?.textContent).not.toBe(""));
    // the strip's row keeps its 40 px; the tab list inside it takes what the settings controls leave (craft-3)
    expect(screen.getByRole("tablist").closest("[data-slot=tabs-row]")).toHaveClass("h-10", "shrink-0");
  });

  test("design-18 · a run whose folder is gone: the identity, then the page-level message — its title at title-xl, what comes next under it", async () => {
    renderShell(fx.transport, { path: "/r/fsloop/deadbeef" });
    const { title, text } = runNotFound("deadbeef", [fx.root]);
    const heading = await screen.findByText(title);
    expect(heading).toHaveClass("title-xl");
    expect(heading.closest("[data-slot=message]")).toHaveTextContent(text);
    expect(within(screen.getByRole("main")).getAllByRole("heading").map((h) => h.tagName)).toEqual(["H1", "H2"]);
  });
});

describe("craft-3 · «Модели агентов» and «Критики прогона» at the tab strip's free right end (design-5; surfaces/models.md, surfaces/critics.md → ENTRY)", () => {
  // 0 closed with one choice and the runtime critic off; 3 open and silent with none; 24 live
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [0, 3, 24] });
  });
  afterAll(() => fx.close());

  const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
  const end = () => document.querySelector("[data-slot=tabs-end]") as HTMLElement;
  const control = (name: string) => within(end()).getByRole("button", { name });
  async function open(n: number) {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(n)}` });
    await screen.findByRole("tab", { name: /Находки/ });
    return user;
  }

  test("named by the dialogs' titles, in the first viewport beside the tabs and outside the tab list, on an open run and a closed one; no row of «Подробнее» repeats them", async () => {
    const user = await open(3);
    expect(within(end()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Модели агентов", "Критики прогона"]);
    const tablist = screen.getByRole("tablist", { name: "Разделы прогона" });
    expect(tablist.contains(end())).toBe(false);
    expect(end().closest("[data-slot=tabs-row]")).toBe(tablist.closest("[data-slot=tabs-row]"));
    if (!readPref(foldOf(3), false)) await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    const labels = [...header().querySelectorAll("[data-slot=fact] > dt")].map((dt) => dt.textContent);
    expect(labels).not.toContain("Модели агентов");
    expect(labels).not.toContain("Критики");
    cleanup();
    await open(0);
    expect(within(end()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Модели агентов", "Критики прогона"]);
  });

  test("calibrate craft-21 · «2 настройки не сработали» in the lead opens the dialog it counts, by a click and by Enter; closed, focus is back on it", async () => {
    const user = await open(24);
    const alert = () => within(header()).getByRole("button", { name: "2 настройки не сработали" });
    await user.click(alert());
    expect(await screen.findByRole("dialog", { name: "Модели агентов" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(alert()).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Модели агентов" })).toBeInTheDocument();
  });

  test("calibrate craft-10 · on a page 980 px wide the views the two controls leave no room for fold into «Ещё N»; one chosen there opens", async () => {
    // 980 less the 320 sidebar, the view's 15 px gutter, 16 px on each side and the controls' 232 px, plus the tabs' own 8
    const spy = stripLayout(980 - 320 - 15 - 32 - 232 + 8);
    try {
      const user = await open(24);
      const tabs = () => within(screen.getByRole("tablist", { name: "Разделы прогона" })).getAllByRole("tab").map((t) => (t.textContent ?? "").replace(/\d+$/, ""));
      const more = screen.getByRole("button", { name: /^Ещё \d раздела прогона$/ });
      expect(tabs()[0]).toBe("Находки");
      expect(tabs()).not.toContain("Журнал");
      await user.click(more);
      expect(await screen.findByRole("menu")).toHaveAttribute("aria-label", "Другие разделы прогона");
      await user.click(screen.getByRole("menuitem", { name: /^Журнал/ }));
      await waitFor(() => expect(screen.getByRole("tab", { selected: true })).toHaveTextContent(/^Журнал/));
    } finally {
      spy.mockRestore();
    }
  });

  test("a choice saved from «Модели агентов»: models.json holds it; Escape returns focus to the control", async () => {
    const user = await open(3);
    await user.click(control("Модели агентов"));
    const dialog = await screen.findByRole("dialog", { name: "Модели агентов" });
    await user.click(within(dialog).getByRole("combobox", { name: /^исполнитель/ }));
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    await waitFor(() => expect(JSON.parse(readFileSync(join(fx.dirOf(3), "models.json"), "utf8")).roles["fsloop-implement"]).toMatchObject({ model: "sonnet" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(control("Модели агентов")).toHaveFocus();
  });

  test("a lens turned off from «Критики прогона»: critics.json holds it; Escape returns focus to the control", async () => {
    const user = await open(3);
    await user.click(control("Критики прогона"));
    const dialog = await screen.findByRole("dialog", { name: "Критики прогона" });
    await user.click(within(dialog).getByRole("combobox", { name: /^работа системы/ }));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    await waitFor(() => expect(JSON.parse(readFileSync(join(fx.dirOf(3), "critics.json"), "utf8")).lenses["review.runtime"]).toMatchObject({ run: false }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(control("Критики прогона")).toHaveFocus();
  });

  test("craft-8 · the header and the tab strip keep the room of the view's scrollbar gutter, so the facts, the controls and the view end on one right edge", async () => {
    // a classic Windows scrollbar: the view region 1 105 px wide, 15 of them its gutter
    const box = { offsetWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth"), clientWidth: Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth") };
    const width = (el: Element, own: number) => (el.matches("[data-slot=view-body]") ? own : 0);
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: function (this: Element) { return width(this, 1105); } });
    Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: function (this: Element) { return width(this, 1090); } });
    try {
      await open(24);
      await applyStylesheet();
      const view = document.querySelector("[data-slot=view-body]") as HTMLElement;
      const row = end().closest("[data-slot=tabs-row]") as HTMLElement;
      expect(getComputedStyle(view).getPropertyValue("scrollbar-gutter")).toBe("stable");
      expect((view.closest("[data-slot=page]") as HTMLElement).style.getPropertyValue("--view-scrollbar")).toBe("15px");
      // the view's frame ends 16 px inside its 15 px gutter (jsdom reads no container query: the narrow gutter); the
      // header and the strip end 16 + 15 px from the page's edge
      for (const el of [header(), row]) {
        expect(getComputedStyle(el).paddingRight, el.dataset.slot).toBe("31px");
        expect(getComputedStyle(el).overflow, el.dataset.slot).toBe("visible");
      }
    } finally {
      for (const [key, d] of Object.entries(box)) if (d) Object.defineProperty(key === "offsetWidth" ? HTMLElement.prototype : Element.prototype, key, d);
    }
  });
});

describe("improve-5 (3) · the page's outline on every view: h1 the run, a visually hidden h2 the view, then the view's own", () => {
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [40] });
  });
  afterAll(() => fx.close());

  const level = (h: HTMLElement) => Number(h.getAttribute("aria-level") ?? h.tagName.slice(1));
  const cases: [string, string, string, () => Promise<unknown>][] = [
    ["Находки", "findings", "", () => screen.findByRole("treegrid")],
    ["Юниты", "units", "&unit=u22", () => screen.findAllByRole("heading", { level: 3 })],
    ["Отчёты", "reports", "&report=p1-map-map", () => screen.findAllByRole("heading", { level: 3 })],
    ["Соглашения", "conventions", "", () => screen.findAllByRole("heading", { level: 3 })],
    ["Журнал", "journal", "", () => screen.findAllByRole("heading", { level: 3 })],
  ];

  // The sidebar is its own landmark and holds no heading: the document's outline starts at the page's h1.
  test.each(cases)("%s ?view=%s%s: no heading level skipped in the page", async (name, view, extra, ready) => {
    renderShell(fx.transport, { path: `/r/${keyOf(40)}?view=${view}${extra}` });
    await screen.findByRole("tab", { name: /Находки/ });
    await ready();
    const main = screen.getByRole("main");
    const body = screen.getByRole("tabpanel", { name: "Раздел прогона" });
    const own = within(body).getAllByRole("heading")[0];
    expect(own).toHaveTextContent(name);
    expect(level(own)).toBe(2);
    expect(own).toHaveClass("sr-only");
    const levels = within(main).getAllByRole("heading").map(level);
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i], `heading ${i + 1} of ${levels.join(" ")}`).toBeLessThanOrEqual(levels[i - 1] + 1);
    const sidebar = screen.getByRole("complementary", { name: "Прогоны" });
    // its groups are still named: «Прогоны» stands before the page's h1, so a group's label is text (craft-5, design-16)
    expect(sidebar.querySelector("[data-slot=group-heading]")).toHaveTextContent(/^(Ждут вас|Открытые)/);
    expect(within(sidebar).queryAllByRole("heading")).toEqual([]);
    expect(screen.getAllByRole("heading")[0]).toBe(within(main).getByRole("heading", { level: 1 }));
  });
});

describe("a run that closes while its page is open", () => {
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [40] });
  });
  afterAll(() => fx.close());

  const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
  const leadLabel = () => header().querySelector("[data-slot=fact-lead] dt")?.textContent;

  test("p1-verdict cand-3 · Strict 1: the lead turns from «Ждёт вас» to «Итог», and the header keeps the height it had while running; the operator's own «Подробнее» lets it go", async () => {
    const user = userEvent.setup();
    // the header is 190 px tall: the browser reports it to an observer once on observe, and answers a read of it
    let reads = 0;
    const offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.dataset.slot !== "run-header") return 0;
        reads++;
        return 190;
      },
    });
    const RO = window.ResizeObserver;
    window.ResizeObserver = class {
      private cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe(el: Element) {
        const size = [{ inlineSize: 1072, blockSize: el.matches("[data-slot=run-header]") ? 190 : 0 }];
        this.cb([{ target: el, borderBoxSize: size, contentBoxSize: size, contentRect: { width: 1072, height: 190 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      const { setClock } = renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
      await screen.findByRole("tab", { name: /Находки/ });
      expect(leadLabel()).toBe("Ждёт вас");
      expect(header().style.minHeight).toBe("");
      // craft-8 (pass 4) · a tick of the shared clock redraws the header and forces no layout of it
      reads = 0;
      act(() => setClock(NOW + MIN));
      act(() => setClock(NOW + 2 * MIN));
      expect(reads, "forced layouts of the header over two ticks").toBe(0);
      const record = JSON.parse(readFileSync(join(fx.dirOf(40), "run.json"), "utf8")) as Record<string, unknown>;
      fx.write(40, "run.json", JSON.stringify({ ...record, closed: true, outcome: { pushed: true, goalMet: true, held: [] } }));
      await waitFor(() => expect(leadLabel()).toBe("Итог"));
      expect(header().style.minHeight).toBe("190px");
      // craft-10 · and the goal keeps the four lines it was read in
      expect(header().querySelector("[data-slot=goal-line]")?.closest("[data-slot=clamp]")).toHaveClass("@min-[52rem]/header:[--clamp-lines:4]");
      await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
      expect(header().style.minHeight).toBe("");
    } finally {
      if (offsetHeight) Object.defineProperty(HTMLElement.prototype, "offsetHeight", offsetHeight);
      window.ResizeObserver = RO;
    }
  });
});
