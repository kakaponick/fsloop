// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { glossaryLines } from "../ui/index.ts";
import { cardOf } from "../../server/card.ts";
import { readRun } from "../../server/run.ts";
import { arrange, GROUPS, heldView, place } from "./held.ts";
import {
  bandCount,
  GROUP_LABEL,
  livenessShown,
  OPEN_GLOSSARY,
  runMatches,
  runRow,
  SEARCH_PLACEHOLDER,
  settingsCompact,
  settingsLine,
  waitCauses,
  WAITS_GLOSSARY,
  waitsCompact,
  waitsShort,
} from "./words.ts";
import { fixtureApp, json, keyOf, makeCard, MIN, NOW, REAL, renderShell, serveRealShape, type FixtureApp } from "./testing.tsx";
import { applyStylesheet, contentWidth, flexRow, innerWidth, textWidth, usedBlockSize } from "./layout-testing.ts";

const iso = (ms: number) => new Date(ms).toISOString();
const DAY = 24 * 60 * MIN;
const words = (s: string) => s.split(" ").length;

const card = makeCard;

const GATE = { at: "2026-10-23T12:00:00Z", problems: ["p2-assess-critic-code#code-2 has no decision row"] };

describe("the sidebar's groups, computed once (held.ts)", () => {
  test("design-3, design-4 · «Ждут вас» → «Открытые» → «Закрытые» → «Без записи прогона»: an open run that waits leads, a closed run with a failed stage check stays closed; no long-silent group — a group never comes from the clock", () => {
    expect(GROUPS).toEqual(["waiting", "open", "closed", "unrecorded"]);
    expect(GROUPS.map((g) => GROUP_LABEL[g])).toEqual(["Ждут вас", "Открытые", "Закрытые", "Без записи прогона"]);
    const cards = [
      card({ id: "o1", startedAt: "2026-11-16T09:00:00Z", lastWriteAt: iso(NOW - 32 * DAY) }),
      card({ id: "w1", startedAt: "2026-10-20T10:00:00Z", redGate: GATE, lastWriteAt: iso(NOW - 32 * DAY) }),
      card({ id: "c1", closed: true, redGate: GATE, updatedAt: "2026-11-20T10:00:00Z" }),
      card({ id: "u1", recorded: false, closed: null }),
      card({ id: "o2", startedAt: "2026-11-16T12:00:00Z", lastWriteAt: iso(NOW - MIN) }),
      card({ id: "w2", startedAt: "2026-10-22T10:00:00Z", blocked: [{ id: "u7", why: null }] }),
      card({ id: "c2", closed: true, updatedAt: "2026-11-22T10:00:00Z" }),
    ];
    expect(arrange(cards)).toEqual({ waiting: ["tga/w2", "tga/w1"], open: ["tga/o2", "tga/o1"], closed: ["tga/c2", "tga/c1"], unrecorded: ["tga/u1"] });
  });

  test("p4-fix-calibrate-shell#craft-18: a run that started to wait since the list was placed — an open one, a new one — is counted as a wait and as nothing else; one that waited then and still does is not", () => {
    const a = card({ id: "a", startedAt: "2026-11-16T09:00:00Z" });
    const b = card({ id: "b", startedAt: "2026-11-16T10:00:00Z" });
    const w = card({ id: "w", startedAt: "2026-11-16T08:00:00Z", redGate: GATE });
    const placed = place([a, b, w]);
    expect(heldView(placed, [a, b, w]).counts).toEqual({ fresh: 0, moved: 0, left: 0, waits: 0 });
    const newWait = card({ id: "n1", startedAt: "2026-11-16T12:00:00Z", redGate: GATE });
    const newRun = card({ id: "n2", startedAt: "2026-11-16T12:00:00Z" });
    expect(heldView(placed, [{ ...a, redGate: GATE }, b, w, newWait, newRun]).counts).toEqual({ fresh: 1, moved: 0, left: 0, waits: 2 });
    // a wait that ended is a run that moved
    expect(heldView(placed, [a, b, { ...w, redGate: null }]).counts).toEqual({ fresh: 0, moved: 1, left: 0, waits: 0 });
  });
});

describe("a run's row, in words built once (words.ts)", () => {
  test("an open run, 60 px: project · id with its liveness; what waits in plain words, loud; else its stage and units; its settings, compact, the whole in the title", () => {
    const waiting = card({ lastWriteAt: iso(NOW - 2 * MIN), redGate: GATE, blocked: [{ id: "u23", why: "y" }], units: { committed: 12, implement: 1 }, unitsTotal: 25 });
    expect(runRow(waiting, "waiting", NOW)).toEqual({
      tone: "warning",
      fact: "работает",
      factTitle: null,
      // craft-2 · every wait on the 20 rem line: the blocked unit after the failed check, the whole in the title
      second: { text: "проверка этапа не пройдена · и юнит u23", title: "проверка этапа не пройдена · юнит u23 заблокирован" },
      loud: true,
      // craft-verdict-1, craft-5 · K keeps its meaning, «до 3 юнитов сразу»; the pass cap is the title's (line 2 says the pass)
      third: { text: "worktree · до 3 юнитов сразу", title: "worktree · до 2 проходов · до 3 юнитов сразу · агенты прогона на claude-opus-5-5" },
      // craft-7 · the name a screen reader hears carries the settings too
      label: "tga · a1 · работает · проверка этапа не пройдена · юнит u23 заблокирован · worktree · до 2 проходов · до 3 юнитов сразу · агенты прогона на claude-opus-5-5",
    });
    const calm = runRow(card({ lastWriteAt: iso(NOW - 12 * MIN), units: { committed: 12, implement: 1 }, unitsTotal: 25 }), "open", NOW);
    expect(calm).toMatchObject({ tone: "neutral", fact: "тихо · 12 мин", second: { text: "ревью · проход 1 из 2 · 12/25 юнитов" }, loud: false });
    expect(words(calm.second.text)).toBe(9);
    // an October wait: silent 32 days, amber for the wait it still holds
    expect(runRow(card({ lastWriteAt: iso(NOW - 32 * DAY), blocked: [{ id: "u1", why: null }, { id: "u2", why: null }] }), "waiting", NOW)).toMatchObject({
      tone: "warning",
      fact: "молчит · 32 д",
      second: { text: "2 юнита заблокированы" },
      loud: true,
    });
    expect(runRow(card({ redGate: GATE, blocked: [{ id: "u1", why: null }, { id: "u2", why: null }] }), "waiting", NOW).second).toEqual({ text: "проверка этапа не пройдена · и 2 юнита", title: "проверка этапа не пройдена · 2 юнита заблокированы" });
    // improve-19 · silent past a day, nothing to check: neutral, not amber
    expect(runRow(card({ lastWriteAt: iso(NOW - 32 * DAY), units: { committed: 1 }, unitsTotal: 1 }), "open", NOW)).toMatchObject({ tone: "neutral", second: { text: "ревью · проход 1 из 2 · 1/1 юнита" } });
    expect(runRow(card({ lastWriteAt: iso(NOW - 3 * 60 * MIN) }), "open", NOW)).toMatchObject({ tone: "warning", fact: "молчит · 3 ч" });
    // lost connection: nothing past the data's time is claimed
    expect(runRow(card({ lastWriteAt: iso(NOW - 2 * MIN) }), "open", NOW, { lost: true })).toMatchObject({ tone: "neutral", fact: "нет связи" });
    expect(runRow(card({ lastWriteAt: iso(NOW - 2 * MIN) }), "open", NOW, { gone: true })).toMatchObject({ tone: "neutral", fact: "папки больше нет" });
  });

  test("craft-4 · a closed run, 44 px: its age since close at the right, the МСК moment in its title; its verdict, «не отправлены» only when they were not, then the start of its goal — the mode, the same down the list, goes to the title; green only for a met goal", () => {
    const goal = "Bring every section of the admin to the law, one view at a time";
    const met = card({ closed: true, stageLabel: "прогон закрыт", goal, outcome: { pushed: true, goalMet: true, held: [] }, updatedAt: "2026-11-14T16:41:00Z" });
    const settings = "worktree · до 2 проходов · до 3 юнитов сразу · агенты прогона на claude-opus-5-5";
    expect(runRow(met, "closed", NOW)).toEqual({
      tone: "success",
      fact: "2 д назад",
      factTitle: "закрыт 14.11.2026 19:41 МСК",
      // calibrate craft-13 · the green dot says the goal was met, the title and the name say it whole: the line is the goal's
      second: { text: goal, title:`цель достигнута · коммиты отправлены · ${settings}\n${goal}` },
      loud: false,
      third: null,
      // craft-7 · the name carries the settings, and the goal the line starts
      label: `tga · a1 · закрыт 14.11.2026 19:41 МСК · цель достигнута · коммиты отправлены · ${settings} · ${goal}`,
    });
    // a failed stage check on a closed run asks nothing: no amber
    expect(runRow({ ...met, redGate: GATE, outcome: { pushed: false, goalMet: false, held: [] } }, "closed", NOW)).toMatchObject({
      tone: "neutral",
      second: { text: `цель не достигнута · не отправлены · ${goal}`, title: `цель не достигнута · коммиты не отправлены · ${settings}\n${goal}` },
      label: `tga · a1 · закрыт 14.11.2026 19:41 МСК · цель не достигнута · коммиты не отправлены · ${settings} · ${goal}`,
    });
    // no goal recorded: the verdict alone
    expect(runRow({ ...met, goal: null }, "closed", NOW).second).toEqual({ text: "цель достигнута", title: `цель достигнута · коммиты отправлены · ${settings}` });
    expect(runRow({ ...met, outcome: { pushed: false, goalMet: true, held: [] } }, "closed", NOW).second.text).toBe(`цель достигнута · не отправлены · ${goal}`);
    // calibrate craft-15 · a record that does not say whether the goal was met: never the push in its place
    expect(runRow({ ...met, outcome: { pushed: true, goalMet: null, held: [] } }, "closed", NOW)).toMatchObject({ tone: "neutral", second: { text: `итог не записан · ${goal}`, title: `итог не записан · коммиты отправлены · ${settings}\n${goal}` } });
    const bare = card({ recorded: false, closed: null, stageLabel: "не записано", mode: null, N: null, K: null, models: [] });
    expect(runRow(bare, "unrecorded", NOW)).toEqual({
      tone: "neutral",
      fact: null,
      factTitle: null,
      second: { text: "в папке нет run.json", title: "в папке нет run.json" },
      loud: false,
      third: null,
      label: "tga · a1 · не записано: в папке нет run.json",
    });
  });

  test("craft-11 · a waiting and an open row say their goal in the title and in the name, as a closed row does, so two runs of one project are told apart and a hit of the search in the goal has its reason; its lines stay as they are", () => {
    const goal = "Bring every section of the admin to the law, one view at a time";
    const settings = "worktree · до 2 проходов · до 3 юнитов сразу · агенты прогона на claude-opus-5-5";
    const waiting = card({ goal, lastWriteAt: iso(NOW - 2 * MIN), redGate: GATE });
    expect(runMatches(waiting, "section law")).toBe(true);
    const w = runRow(waiting, "waiting", NOW);
    expect(w.second).toEqual({ text: "проверка этапа не пройдена", title: `проверка этапа не пройдена\n${goal}` });
    expect(w.label).toBe(`tga · a1 · работает · проверка этапа не пройдена · ${settings} · ${goal}`);
    const o = runRow(card({ goal, lastWriteAt: iso(NOW - 2 * MIN), units: { committed: 12, implement: 1 }, unitsTotal: 25 }), "open", NOW);
    expect(o.second).toEqual({ text: "ревью · проход 1 из 2 · 12/25 юнитов", word: "ревью", title: `ревью · проход 1 из 2 · 12 из 25 юнитов закоммичено · 1 в работе\n${goal}` });
    expect(o.label).toBe(`tga · a1 · работает · ревью · проход 1 из 2 · 12/25 юнитов · ${settings} · ${goal}`);
  });

  test("calibrate craft-13 · a closed row's goal starts at its first word: a list number and the markdown marks before it are left out, every other word and number stands, and the title keeps the goal as written", () => {
    const row = (goal: string) => runRow(card({ closed: true, goal, outcome: { pushed: true, goalMet: true, held: [] } }), "closed", NOW).second;
    for (const [goal, start] of [
      ["1 Цель прогона — дословно блок «Цель»", "Цель прогона — дословно блок «Цель»"],
      ["2 Этап 3 плана переноса", "Этап 3 плана переноса"],
      ["1. Добавить функционал", "Добавить функционал"],
      ["2) **Рабочее окно** и `docs/plan.md`", "Рабочее окно и `docs/plan.md`"],
      ["## `/domains` — страница домена", "/domains — страница домена"],
      ["- исправить находки", "исправить находки"],
      // a quantity, a year, an abbreviation and an id are the goal's own words
      ["3 бага в поиске", "3 бага в поиске"],
      ["2026 Год без падений", "2026 Год без падений"],
      ["2 PR в main", "2 PR в main"],
      ["j8 Декомпозировать файлы", "j8 Декомпозировать файлы"],
      ["-5 % к времени ответа", "-5 % к времени ответа"],
      ["snake_case в именах", "snake_case в именах"],
    ]) {
      expect(row(goal).text).toBe(start);
      expect(row(goal).title.split("\n")[1]).toBe(goal);
    }
  });

  test("Strict 1 · a row's lines come from its group, never from a live change: a run that closed while held among the open keeps three lines", () => {
    const closed = card({ closed: true, stageLabel: "прогон закрыт", outcome: { pushed: true, goalMet: true, held: [] }, updatedAt: "2026-11-16T16:00:00Z" });
    const held = runRow(closed, "open", NOW);
    expect(held.third).not.toBeNull();
    expect(held.second.text).toBe("цель достигнута");
    const opened = runRow(card({ lastWriteAt: iso(NOW - MIN) }), "closed", NOW);
    expect(opened.third).toBeNull();
  });

  test("craft-verdict-1, craft-5 · the settings, compact for a row: mode · K юнитов сразу · .spike — K keeps its meaning, units at once; the pass cap, «проход X из N» on line 2, and the models the run's agents went on are the title's", () => {
    const s = { mode: "worktree", N: 4, K: 1, models: ["claude-opus-5-5", "claude-sonnet-5-5"], mirror: true };
    // cold-read · «до» says K is a cap, not the units running now
    expect(settingsCompact(s)).toBe("worktree · до 1 юнита сразу · .spike");
    expect(settingsLine(s)).toBe("worktree · до 4 проходов · до 1 юнита сразу · зеркало .spike · агенты прогона на claude-opus-5-5, claude-sonnet-5-5");
    expect(settingsCompact({ mode: "inline", N: null, K: 5, models: [], mirror: false })).toBe("inline · до 5 юнитов сразу");
    expect(settingsCompact({ mode: "worktree", N: 1, K: 21, models: [], mirror: false })).toBe("worktree · до 21 юнита сразу");
    expect(settingsLine({ mode: "inline", N: null, K: 5, models: [], mirror: false })).toBe("inline · до 5 юнитов сразу");
    expect(words(settingsCompact({ mode: "worktree", N: 2, K: 3, models: [], mirror: false }))).toBe(6);
  });

  test("craft-2 · what waits, compact for a row: the first wait whole, then each other one — the blocked unit by its id, or how many; the whole in the title", () => {
    expect(waitsCompact(card({ redGate: GATE, blocked: [{ id: "u23", why: "y" }] }))).toBe("проверка этапа не пройдена · и юнит u23");
    expect(waitsCompact(card({ redGate: GATE, blocked: [{ id: "u7", why: null }, { id: "u9", why: null }] }))).toBe("проверка этапа не пройдена · и 2 юнита");
    expect(waitsCompact(card({ redGate: GATE }))).toBe("проверка этапа не пройдена");
    expect(waitsCompact(card({ blocked: [{ id: "u7", why: null }] }))).toBe("юнит u7 заблокирован");
    expect(waitsCompact(card({ blocked: [{ id: "u7", why: null }, { id: "u9", why: null }] }))).toBe("2 юнита заблокированы");
    expect(waitsCompact(card({}))).toBeNull();
  });


  test("craft-3 · what waits, in plain words: «проверка этапа не пройдена», «юнит u7 заблокирован» — no internal word in any row, heading or glossary", () => {
    expect(waitsShort(card({ redGate: GATE }))).toBe("проверка этапа не пройдена");
    expect(waitsShort(card({ blocked: [{ id: "u7", why: null }] }))).toBe("юнит u7 заблокирован");
    expect(waitsShort(card({ redGate: GATE, blocked: [{ id: "u7", why: null }, { id: "u9", why: null }] }))).toBe("проверка этапа не пройдена · 2 юнита заблокированы");
    expect(waitsShort(card({}))).toBeNull();
    expect(waitCauses(card({ redGate: { at: GATE.at, problems: ["a", "b"] }, blocked: [{ id: "u23", why: "waits for the user" }, { id: "u7", why: null }] }))).toEqual([
      { kind: "gate", text: "a" },
      { kind: "gate", text: "b" },
      { kind: "blocked", text: "юнит u23 заблокирован: waits for the user" },
      { kind: "blocked", text: "юнит u7 заблокирован" },
    ]);
    const shown = [
      ...Object.values(GROUP_LABEL),
      ...glossaryLines(WAITS_GLOSSARY),
      ...glossaryLines(OPEN_GLOSSARY),
      runRow(card({ redGate: GATE }), "waiting", NOW).label,
      bandCount(70, 2),
    ];
    for (const s of shown) expect(s, s).not.toMatch(/гейт|gate|red/i);
  });

  test("the glossaries: «Ждут вас» says what each wait asks; «Открытые» the liveness words and the edge mark — each entry within 80 characters, at most 8", () => {
    expect(glossaryLines(WAITS_GLOSSARY)).toEqual([
      "проверка этапа не пройдена — следующий этап не начнётся без вашего решения",
      "заблокирован — Юнит остановлен: прогон ждёт решения или другого юнита.",
    ]);
    // code-8 · the liveness words in the liveness map's own meanings — the ones «Активность» explains — then the edge mark
    expect(glossaryLines(OPEN_GLOSSARY)).toEqual([
      "работает — Прогон или его агенты писали файлы меньше 5 минут назад.",
      "тихо — Прогон не писал файлы 5–30 минут: агент думает или ждёт долгую команду.",
      "молчит — Нет записей больше 30 минут: прогон мог встать — проверьте его сессию.",
      "серая полоса слева — прогон изменился с тех пор, как вы его открывали",
      // craft-5 · the words of the settings line, in its order: the modes, then the mirror
      "init — прогон, который настраивает fsloop в проекте",
      "inline — прогон работает прямо в рабочей копии проекта, без копий для юнитов",
      "worktree — прогон работает в своей копии репозитория, каждый юнит — в своей",
      ".spike — общая папка исследований проекта видна в копии каждого юнита",
    ]);
    for (const g of [WAITS_GLOSSARY, OPEN_GLOSSARY]) {
      expect(g.length).toBeLessThanOrEqual(8);
      for (const line of glossaryLines(g)) expect(line.length, line).toBeLessThanOrEqual(80);
    }
  });

  test("the band's button below 980 px: «Прогоны · » then «2 ждут вас», else how many runs (code-12: its count is `bandCount`)", () => {
    expect(bandCount(70, 2)).toBe("2 ждут вас");
    expect(bandCount(70, 1)).toBe("1 ждёт вас");
    expect(bandCount(70, 0)).toBe("70");
    expect(bandCount(0, 0)).toBe("0");
  });

  test("the search: every word in the project, the id or the goal; liveness while lost", () => {
    const c = { project: "admin", id: "a5b5ec85", goal: "Bring every section to the law" };
    expect(SEARCH_PLACEHOLDER).toBe("Проект, id, цель");
    expect(runMatches(c, "  ")).toBe(true);
    expect(runMatches(c, "ADMIN section")).toBe(true);
    expect(runMatches(c, "admin shop")).toBe(false);
    expect(livenessShown({ lastWriteAt: iso(NOW - 40 * MIN), closed: false }, NOW, true)).toMatchObject({ label: "нет связи", tone: "neutral", lost: true });
  });
});

/** jsdom lays nothing out: the sidebar's list is laid as the stylesheet sizes it — a 28 px heading, a 60 px or a 44 px
 * row by its height class — in a scroller `view` px tall at y = 100. A sticky heading stands at the scroller's top plus
 * its own `top`, as the stylesheet computes it once applied, when its place in the flow has scrolled past that; what a
 * sticky block at the list's start holds stands with it. `font` — the browser's font size: every box is in rem. */
function layOutList(view: number, font = 16) {
  const original = Element.prototype.getBoundingClientRect;
  const offset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight") as PropertyDescriptor;
  const height = (el: Element) => ((el.matches("[data-slot=group-heading]") ? 28 : el.classList.contains("h-15") ? 60 : el.classList.contains("h-11") ? 44 : 32) * font) / 16;
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: function (this: HTMLElement) {
      if (!this.closest("[data-slot=sidebar-list]")) return 0;
      return this.matches("[data-slot=sidebar-list]") ? view : this.matches("[data-slot=list-row], [data-slot=group-heading]") ? height(this) : 0;
    },
  });
  document.documentElement.style.fontSize = `${font}px`;
  const rect = (top: number, h: number) => ({ top, bottom: top + h, left: 0, right: 320, width: 320, height: h, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const scroller = this.closest("[data-slot=sidebar-list]");
    if (!scroller) return original.call(this);
    if (this === scroller) return rect(100, view);
    if (!this.matches("[data-slot=list-row], [data-slot=group-heading]")) return original.call(this);
    let y = 100 - scroller.scrollTop;
    for (const el of scroller.querySelectorAll("[data-slot=list-row], [data-slot=group-heading]")) {
      if (el === this) break;
      y += height(el);
    }
    const block = this.closest("[data-slot=waiting-runs]");
    if (block && getComputedStyle(block).position === "sticky") return rect(y + scroller.scrollTop, height(this));
    const style = getComputedStyle(this);
    if (style.position === "sticky") y = Math.max(y, 100 + (Number.parseFloat(style.top) || 0));
    return rect(y, height(this));
  };
  return () => {
    Element.prototype.getBoundingClientRect = original;
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", offset);
    document.documentElement.style.fontSize = "";
  };
}

describe("the sidebar over the fixture root of 63", () => {
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp();
  });
  afterAll(() => fx.close());
  afterEach(() => fx.answer(null));

  const sidebar = () => screen.getByRole("complementary", { name: "Прогоны" });
  const list = () => sidebar().querySelector("[data-slot=sidebar-list]") as HTMLElement;
  const rows = (of: ParentNode = list()) => [...of.querySelectorAll<HTMLAnchorElement>("a[data-slot=list-row]")];
  const headings = (of: ParentNode = list()) => [...of.querySelectorAll<HTMLElement>("[data-slot=group-heading]")].map((h) => h.textContent);
  const ready = () => waitFor(() => expect(rows().length).toBeGreaterThan(0));
  /** A row's line, derived from the shell: the 20 rem sidebar, the list's scrollbar gutter, the row's 24 px margin
   * cell, then its content column less its own padding — measured on a closed row, whose goal runs past its line, so
   * the column takes all its room. */
  const rowLine = async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    await applyStylesheet();
    const row = rows().find((r) => r.getAttribute("href") === `/r/${keyOf(0)}`) as HTMLElement;
    const content = row.querySelector(":scope > span:last-child") as HTMLElement;
    const cs = getComputedStyle(content);
    return (flexRow(row, innerWidth(row, sidebar(), 320)).get(content) as number) - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
  };

  test("first load: «Загрузка…» with a spinner in the list's region; the search is there before the list", async () => {
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    fx.answer((path) => (path === "/api/runs" ? held.then(() => fx.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    expect(within(list()).getByRole("status")).toHaveTextContent("Загрузка…");
    expect(within(sidebar()).getByRole("combobox", { name: /^Поиск/ })).toBeInTheDocument();
    fx.answer(null);
    await act(async () => release());
    await ready();
  });

  test("design-2 · four groups under sticky 28 px headings with their counts, no fold anywhere; an open run's row 60 px and a closed run's 44 px on the list's `ListRow`, the margin dot by its state", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    expect(within(sidebar()).getByText("fsloopUI")).toBeInTheDocument();
    // fixtures/make.ts: admin a5b5ec85 and trigger 08989893 wait; five other runs are open; 53 closed; 3 without a record
    expect(headings()).toEqual(["Ждут вас2", "Открытые5", "Закрытые53", "Без записи прогона3"]);
    expect(list().querySelectorAll("[aria-expanded], [data-slot=sidebar-fold], [data-slot=collapsible-trigger]")).toHaveLength(0);
    const all = rows();
    expect(all).toHaveLength(63);
    expect(all.slice(0, 2).map((r) => r.getAttribute("href"))).toEqual([`/r/${keyOf(40)}`, `/r/${keyOf(50)}`]);
    await applyStylesheet();
    for (const h of list().querySelectorAll("[data-slot=group-heading]")) {
      expect(usedBlockSize(h)).toBe(28);
      expect(getComputedStyle(h).position).toBe("sticky");
    }
    const height = (n: number) => usedBlockSize(rows().find((r) => r.getAttribute("href") === `/r/${keyOf(n)}`) as HTMLElement);
    expect([height(40), height(24), height(0), height(7)]).toEqual([60, 60, 44, 44]);
    const dot = (n: number) => rows().find((r) => r.getAttribute("href") === `/r/${keyOf(n)}`)?.querySelector("[data-slot=list-margin] [data-slot=dot]")?.getAttribute("data-tone");
    // waits: amber; working: neutral; silent past 30 min: amber; a closed run with its goal unmet: neutral
    expect([dot(40), dot(24), dot(3), dot(0)]).toEqual(["warning", "neutral", "warning", "neutral"]);
  });

  test("an open row reads project · id · liveness, what waits in ink-1, the settings; a closed row its outcome and its age; the link is named whole", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    const admin = rows().find((r) => r.getAttribute("href") === `/r/${keyOf(40)}`) as HTMLElement;
    const lines = [...admin.querySelectorAll("[data-slot=list-line]")];
    expect(lines.map((l) => l.textContent)).toEqual(["admin a5b5ec85работает", "проверка этапа не пройдена · и юнит u23", "worktree · до 3 юнитов сразу"]);
    expect(lines[1].querySelector(".text-foreground")).toHaveTextContent("проверка этапа не пройдена · и юнит u23");
    // craft-7 · the name that replaces the lines for a screen reader carries the settings too
    expect(admin).toHaveAccessibleName(/^admin · a5b5ec85 · работает · проверка этапа не пройдена · юнит u23 заблокирован · worktree · до 2 проходов · до 3 юнитов сразу/);
    const closed = rows().find((r) => r.getAttribute("href") === `/r/${keyOf(0)}`) as HTMLElement;
    const closedLines = [...closed.querySelectorAll("[data-slot=list-line]")].map((l) => l.textContent);
    expect(closedLines[0]).toMatch(/^shop \w{8}9 ч назад$/);
    // what the open row's «12/25 юнитов» counts, whole in its title
    const calm = rows().find((r) => r.getAttribute("href") === `/r/${keyOf(24)}`) as HTMLElement;
    expect(calm.querySelectorAll("[data-slot=list-line] [title]")[1]).toHaveAttribute("title", expect.stringMatching(/^ревью · проход 1 из 2 · 0 из 1 юнита закоммичено · 1 в работе\nRun 24: bring /));
    expect(closedLines[1]).toMatch(/^цель не достигнута · не отправлены · /);
    // code-15 · a moment's title is `mskDateTime`, its year kept within the year («A moment and a span»)
    expect(closed.querySelector("[title^='закрыт ']")).toHaveAttribute("title", expect.stringMatching(/^закрыт \d\d\.\d\d\.\d{4} \d\d:\d\d МСК$/));
    // nothing focusable inside a row: one link as a whole
    for (const r of rows()) expect(r.querySelectorAll("a, button, input, [tabindex]")).toHaveLength(0);
    expect(sidebar().textContent).not.toMatch(/гейт/);
  });

  test("shell craft-1 · at 20 rem, at the real runs' longest settings, a row's settings line fits whole: an open run's mode · passes · units, a closed run's goal and mode; the rest in the title", async () => {
    // the real root's longest settings (C:/Users/kakaponick/Desktop/dev, 24.11.2026): fsloop a64b4978 open — worktree,
    // N 4, K 3, opus and sonnet; tgtrigger f1e9b903 closed, goal not met — worktree, N 2, K 3, three models
    const open = card({ mode: "worktree", N: 4, K: 3, models: ["claude-sonnet-5-5", "claude-opus-5-5"], lastWriteAt: iso(NOW - MIN) });
    const closed = card({ closed: true, stageLabel: "прогон закрыт", mode: "worktree", N: 2, K: 3, models: ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"], outcome: { pushed: true, goalMet: false, held: [] }, updatedAt: "2026-11-14T16:41:00Z" });
    const o = runRow(open, "open", NOW);
    const c = runRow(closed, "closed", NOW);
    expect(o.third).toEqual({ text: "worktree · до 3 юнитов сразу", title: "worktree · до 4 проходов · до 3 юнитов сразу · агенты прогона на claude-sonnet-5-5, claude-opus-5-5" });
    expect(c.second).toEqual({ text: "цель не достигнута", title: "цель не достигнута · коммиты отправлены · worktree · до 2 проходов · до 3 юнитов сразу · агенты прогона на claude-sonnet-5-5, claude-opus-5-5, claude-haiku-5-5" });
    const line = await rowLine();
    expect(line).toBe(261);
    for (const text of [o.third?.text ?? "", c.second.text]) expect(textWidth(text, { size: 12 }), text).toBeLessThanOrEqual(line);
  });

  test("craft-verdict-2 · a closed row whose commits were not pushed keeps its mode whole at 20 rem: «не отправлены» on the line, «коммиты не отправлены» in its title and name; craft-verdict-7 · an open row at the widest real settings with the mirror on keeps «.spike»", async () => {
    // the real root's unpushed closed run (C:/Users/kakaponick/Desktop/dev, 25.11.2026): hangar 524db8b0 — inline, K 3,
    // goal met, its push skipped by the operator's instruction
    const hangar = card({ closed: true, stageLabel: "прогон закрыт", mode: "inline", N: null, K: 3, outcome: { pushed: false, goalMet: true, held: [] }, updatedAt: "2026-11-14T16:41:00Z" });
    const c = runRow(hangar, "closed", NOW);
    expect(c.second.text).toBe("цель достигнута · не отправлены");
    expect(c.second.title).toMatch(/^цель достигнута · коммиты не отправлены · inline · /);
    expect(c.label).toBe("tga · a1 · закрыт 14.11.2026 19:41 МСК · цель достигнута · коммиты не отправлены · inline · до 3 юнитов сразу · агенты прогона на claude-opus-5-5");
    // the widest real settings — fsloop a64b4978: worktree, N 4, K 6 — with the mirror on (craft-verdict-1)
    const o = runRow(card({ mode: "worktree", N: 4, K: 6, mirror: true, lastWriteAt: iso(NOW - MIN) }), "open", NOW);
    expect(o.third?.text).toBe("worktree · до 6 юнитов сразу · .spike");
    // craft-2 · the widest waits: the failed check with the latest unit id of the real runs (51 units), or with a
    // dozen blocked; and craft-4 · the widest verdict, which the goal's start follows and only it gives way
    const widest = [
      waitsCompact(card({ redGate: GATE, blocked: [{ id: "u51", why: null }] })) ?? "",
      waitsCompact(card({ redGate: GATE, blocked: Array.from({ length: 12 }, (_, k) => ({ id: `u${k + 1}`, why: null })) })) ?? "",
      runRow({ ...hangar, outcome: { pushed: false, goalMet: false, held: [] } }, "closed", NOW).second.text,
    ];
    expect(widest).toEqual(["проверка этапа не пройдена · и юнит u51", "проверка этапа не пройдена · и 12 юнитов", "цель не достигнута · не отправлены"]);
    const line = await rowLine();
    for (const text of [c.second.text, o.third?.text ?? "", ...widest]) expect(textWidth(text, { size: 12 }), text).toBeLessThanOrEqual(line);
  });

  test("craft-1 (pass 4) · at 20 rem, with the longest stage word and a three-digit units count, the count and the pass stand whole and the stage's word gives way, its whole in the title", async () => {
    // fsloop a64b4978 of the real root, its units grown to three digits
    const longest = { stage: "p3-verdict", N: 4, units: { committed: 120 }, unitsTotal: 128, lastWriteAt: iso(NOW - MIN) };
    fx.answer((path) =>
      path === "/api/runs"
        ? fx.app.handle(new Request(`http://127.0.0.1${path}`)).then(async (res) => {
            const body = (await res.json()) as { list: Parameters<typeof runRow>[0][] };
            return json(200, { ...body, list: body.list.map((c) => (c.key === keyOf(24) ? { ...c, ...longest } : c)) });
          })
        : null,
    );
    const line = await rowLine();
    const row = rows().find((r) => r.getAttribute("href") === `/r/${keyOf(24)}`) as HTMLElement;
    const second = row.querySelectorAll("[data-slot=list-line]")[1];
    expect(second).toHaveTextContent(/^проверка исправлений · проход 3 из 4 · 120\/128 юнитов$/);
    const facts = second.querySelector("[data-slot=row-facts]") as HTMLElement;
    expect(facts, "the facts after the stage's word, a part of their own").not.toBeNull();
    const laid = flexRow(facts.parentElement as HTMLElement, line);
    expect(laid.get(facts)).toBe(contentWidth(facts));
    expect(contentWidth(facts)).toBeGreaterThanOrEqual(textWidth(" · проход 3 из 4 · 120/128 юнитов", { size: 12 }));
    const word = facts.previousElementSibling as HTMLElement;
    expect(getComputedStyle(word).textOverflow).toBe("ellipsis");
    expect(laid.get(word) as number, "the stage's word is still told by its start").toBeGreaterThanOrEqual(textWidth("провер…", { size: 12 }));
    expect(second.querySelector("[title]")).toHaveAttribute("title", expect.stringMatching(/^проверка исправлений · проход 3 из 4 · 120 из 128 юнитов закоммичено\nRun 24: bring /));
  });

  test("craft-8 · the head keeps the list's scrollbar gutter, so the search and the rows end on one right edge; and so does the foot row", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    await applyStylesheet();
    const head = sidebar().querySelector("[data-slot=sidebar-head]") as HTMLElement;
    const list = sidebar().querySelector("[data-slot=sidebar-list]") as HTMLElement;
    // the list keeps a 15 px gutter and a row its 12 px on the right: rows end at 320 − 27 = 293; the head, a scroll
    // box that never scrolls, keeps the same gutter, so its search ends there too
    expect(getComputedStyle(list).getPropertyValue("scrollbar-gutter")).toMatch(/stable/);
    expect(getComputedStyle(head).overflow).not.toBe("visible");
    const headLeft = Number.parseFloat(getComputedStyle(head).paddingLeft);
    expect(headLeft + innerWidth(head, sidebar(), 320)).toBe(320 - 15 - 12);
    // polish · the foot row's «2 проблемы» ends where the rows' ages end
    const foot = sidebar().querySelector("[data-slot=env-link]") as HTMLElement;
    expect(getComputedStyle(foot).getPropertyValue("scrollbar-gutter")).toMatch(/stable/);
    expect(getComputedStyle(foot).overflow).not.toBe("visible");
  });

  test("craft-6 · the product's 44 px line holds the search: no line of its own for it; cand-16 · the search is kept as last left, like a view's", async () => {
    const user = userEvent.setup();
    const first = renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    const head = sidebar().querySelector("[data-slot=sidebar-head]") as HTMLElement;
    expect(head).toHaveTextContent("fsloopUI");
    const search = within(head).getByRole("combobox", { name: "Поиск: Проект, id, цель" });
    await applyStylesheet();
    expect(usedBlockSize(head)).toBe(44);
    // the list follows the head at once, in its frame, which draws the cue of the runs past its foot
    const frame = list().parentElement as HTMLElement;
    expect(head.nextElementSibling).toBe(frame);
    expect(frame.querySelector(":scope > [data-slot=overflow-cue]")).toHaveAttribute("data-cue-edge", "bottom");
    await user.type(search, "a5b5");
    expect(rows().map((r) => r.getAttribute("href"))).toEqual([`/r/${keyOf(40)}`]);
    first.unmount();
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    expect(within(sidebar()).getByRole("combobox", { name: "Поиск: Проект, id, цель" })).toHaveValue("a5b5");
    expect(rows().map((r) => r.getAttribute("href"))).toEqual([`/r/${keyOf(40)}`]);
  });

  test("the headings' glossaries: «Ждут вас» explains each wait, «Открытые» the liveness words", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    for (const term of ["Ждут вас", "Открытые"]) {
      const button = within(list()).getByRole("button", { name: term });
      expect(button).toHaveAttribute("data-slot", "glossary-term");
      expect(button.closest("[data-slot=group-heading]")).not.toBeNull();
    }
  });

  test("craft-1 · at the real root's shape at 1440×900 — 6 open, 2 waiting, 66 closed, 3 without a record — a closed run opened by URL is brought into view in the sidebar's own scroller under its sticky heading, and wears the pencil bar; «Ждут вас 2» stays in the first viewport above it, uncovered", async () => {
    serveRealShape(fx);
    // 900 less the head (44), the search (44), the held strip and the foot row
    const restore = layOutList(740);
    try {
      renderShell(fx.transport, { path: `/r/${REAL.key}` });
      await ready();
      expect(headings()).toEqual([`Ждут вас${REAL.waiting}`, `Открытые${REAL.open - REAL.waiting}`, `Закрытые${REAL.closed}`, `Без записи прогона${REAL.unrecorded}`]);
      // the two waiting runs lead the list
      const all = rows();
      expect(all).toHaveLength(REAL.open + REAL.closed + REAL.unrecorded);
      const lead = all.slice(0, REAL.waiting).map((r) => r.querySelector("[data-slot=list-margin] [data-slot=dot]")?.getAttribute("data-tone"));
      expect(lead).toEqual(["warning", "warning"]);
      const row = all.find((r) => r.getAttribute("href") === `/r/${REAL.key}`) as HTMLElement;
      // a closed run with a failed stage check stays among the closed
      expect(row.compareDocumentPosition(within(list()).getByText("Закрытые")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
      expect(row).toHaveAttribute("aria-current", "page");
      expect(row).toHaveClass("bg-muted", "shadow-current");
      await waitFor(() => expect(list().scrollTop).toBeGreaterThan(0));
      const box = list().getBoundingClientRect();
      const r = row.getBoundingClientRect();
      expect(r.top, "under the sticky heading").toBeGreaterThanOrEqual(box.top + 28);
      expect(r.bottom, "inside the scroller's view").toBeLessThanOrEqual(box.bottom);
      // p3-assess craft-2, design-13 · the open run is the last of the 66 closed: both waiting rows stay under their
      // heading, whole and uncovered, and the open row stands whole under them
      expect(all.filter((el) => el.getAttribute("data-group") === "closed").at(-1)).toBe(row);
      await applyStylesheet();
      const stay = all.slice(0, REAL.waiting).map((el) => el.getBoundingClientRect());
      expect(stay.map((s) => [s.top - box.top, s.bottom - box.top])).toEqual([[28, 88], [88, 148]]);
      // craft-4 · under «Открытые», which stays, and its own heading
      expect(r.top).toBeGreaterThanOrEqual(box.top + 148 + 2 * 28);
      // the rows are in view, so their count is a plain number: a press on it would change nothing (`ux 2`)
      expect(within(list().querySelector("[data-slot=group-heading]") as HTMLElement).queryByRole("button", { name: "2 прогона" })).toBeNull();
      // revealing moves nothing but the list: focus stays where it was
      expect(document.activeElement).not.toBe(row);
      // what waits on the operator stays in view at every scroll: its heading and count, no later heading laid over it,
      // and the revealed row under every heading that stands at the top
      const [waiting, ...rest] = [...list().querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
      expect(waiting).toHaveTextContent(`Ждут вас${REAL.waiting}`);
      const w = waiting.getBoundingClientRect();
      expect(w.top, "«Ждут вас» in the scroller's view").toBeGreaterThanOrEqual(box.top);
      expect(w.bottom, "«Ждут вас» in the scroller's view").toBeLessThanOrEqual(box.bottom);
      for (const h of rest) {
        const hr = h.getBoundingClientRect();
        expect(hr.top >= w.bottom || hr.bottom <= w.top, `«${h.textContent}» laid over «Ждут вас»`).toBe(true);
        if (hr.top < r.top) expect(r.top, `the row under «${h.textContent}»`).toBeGreaterThanOrEqual(hr.bottom);
      }
      // craft-5 · the reveal lands on a row boundary: no row is cut at the foot of the headings that stand at the top
      const stuck = [...list().querySelectorAll<HTMLElement>("[data-slot=group-heading]")].filter((h) => h.getBoundingClientRect().top === box.top + (Number.parseFloat(getComputedStyle(h).top) || 0));
      const foot = Math.max(...stuck.map((h) => h.getBoundingClientRect().bottom));
      expect(foot).toBe(box.top + 148 + 2 * 28);
      // a keyboard step lands a row there too
      expect(Number.parseFloat(getComputedStyle(list()).scrollPaddingTop)).toBe(148 + 2 * 28);
      for (const el of rows().slice(REAL.waiting)) {
        const er = el.getBoundingClientRect();
        expect(er.top < foot && er.bottom > foot, `${el.getAttribute("href")} cut at the headings' foot`).toBe(false);
      }
    } finally {
      restore();
    }
  });

  test("p2-assess-craft-shell#craft-6, p3-decompose-design-check#design-4, design-13: where the waiting rows would take over half of the list, their heading alone stays and its count is the button to them — a click and Enter bring the first waiting run under the heading, focused; past it, only «Открытые», its own runs out of view, has a count that is a control", async () => {
    serveRealShape(fx);
    // two waiting rows are 120 px: past half of 230
    const restore = layOutList(230);
    try {
      const user = userEvent.setup({ delay: null });
      renderShell(fx.transport, { path: `/r/${REAL.key}` });
      await ready();
      // the closed run opened by URL has scrolled the waiting runs out of view
      await waitFor(() => expect(list().scrollTop).toBeGreaterThan(0));
      const [waiting, ...rest] = [...list().querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
      const count = within(waiting).getByRole("button", { name: "2 прогона" });
      expect(count).toHaveTextContent(/^2$/);
      expect(rest.map((h) => within(h).queryByRole("button", { name: /прогон/ })?.getAttribute("aria-label") ?? null)).toEqual(["4 прогона", null, null]);
      const first = rows()[0];
      expect(first.getBoundingClientRect().bottom).toBeLessThanOrEqual(list().getBoundingClientRect().top + 56);
      await applyStylesheet();
      expect(waiting.getBoundingClientRect().top).toBe(100);
      const opened = rows().find((r) => r.getAttribute("href") === `/r/${REAL.key}`)?.getBoundingClientRect() as DOMRect;
      expect([opened.top >= 184, opened.bottom <= 330], "the open row whole under the three headings").toEqual([true, true]);
      await user.click(count);
      expect(list().scrollTop).toBe(0);
      expect(first.getBoundingClientRect().top).toBe(list().getBoundingClientRect().top + 28);
      expect(first).toHaveFocus();
      // by the keyboard: Enter on the count
      list().scrollTop = 1200;
      act(() => count.focus());
      await user.keyboard("{Enter}");
      expect(list().scrollTop).toBe(0);
      expect(first).toHaveFocus();
    } finally {
      restore();
    }
  });

  /** The headings that stand in the list's view, by their labels, each with its top from the list's. */
  const standing = () => {
    const box = list().getBoundingClientRect();
    return [...list().querySelectorAll<HTMLElement>("[data-slot=group-heading]")]
      .map((h) => ({ label: (h.textContent ?? "").replace(/\d.*$/, ""), top: h.getBoundingClientRect().top - box.top, bottom: h.getBoundingClientRect().bottom - box.top }))
      .filter((h) => h.top >= 0 && h.bottom <= box.height);
  };

  test("craft-4 · a closed run revealed at the foot of the closed: «Ждут вас» with its rows, «Открытые» and «Закрытые» each on screen, none laid over another; the «Открытые» count is then the button that brings its runs back, by a click and by Enter — and a plain number while they are in view", async () => {
    serveRealShape(fx);
    const restore = layOutList(740);
    try {
      const user = userEvent.setup({ delay: null });
      renderShell(fx.transport, { path: `/r/${REAL.key}` });
      await ready();
      await waitFor(() => expect(list().scrollTop).toBeGreaterThan(0));
      await applyStylesheet();
      expect(standing().slice(0, 3)).toEqual([
        { label: "Ждут вас", top: 0, bottom: 28 },
        { label: "Открытые", top: 148, bottom: 176 },
        { label: "Закрытые", top: 176, bottom: 204 },
      ]);
      const count = () => within(list()).queryByRole("button", { name: "4 прогона" });
      const first = rows().find((r) => r.getAttribute("data-group") === "open") as HTMLElement;
      const revealed = list().scrollTop;
      expect(first.getBoundingClientRect().bottom, "scrolled away").toBeLessThan(list().getBoundingClientRect().top + 176);
      expect(count()).toHaveTextContent(/^4$/);
      await user.click(count() as HTMLElement);
      expect(first.getBoundingClientRect().top - list().getBoundingClientRect().top).toBe(176);
      expect(first).toHaveFocus();
      expect(count(), "in view: a press would change nothing (`ux 2`)").toBeNull();
      // scrolled away by the wheel, and back by the keyboard
      list().scrollTop = revealed;
      fireEvent.scroll(list());
      act(() => (count() as HTMLElement).focus());
      await user.keyboard("{Enter}");
      expect(first.getBoundingClientRect().top - list().getBoundingClientRect().top).toBe(176);
      expect(first).toHaveFocus();
    } finally {
      restore();
    }
  });

  test("craft-4 · with nothing waiting «Открытые» stands at the list's top and «Закрытые» under it", async () => {
    fx.answer((path) =>
      path === "/api/runs"
        ? fx.app.handle(new Request(`http://127.0.0.1${path}`)).then(async (res) => {
            const body = (await res.json()) as { list: Parameters<typeof runRow>[0][] };
            return json(200, { ...body, list: body.list.map((c) => ({ ...c, redGate: null, blocked: [] })) });
          })
        : null,
    );
    const restore = layOutList(740);
    try {
      renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
      await ready();
      list().scrollTop = 1200;
      await applyStylesheet();
      expect(standing().slice(0, 2)).toEqual([
        { label: "Открытые", top: 0, bottom: 28 },
        { label: "Закрытые", top: 28, bottom: 56 },
      ]);
    } finally {
      restore();
    }
  });

  test("craft-14 · with a 20 px browser font the rows and the headings grow, and what stays at the top is measured, not assumed: the later headings stand under the waiting rows, not over them", async () => {
    serveRealShape(fx);
    const restore = layOutList(740, 20);
    try {
      renderShell(fx.transport, { path: `/r/${REAL.key}` });
      await ready();
      await waitFor(() => expect(list().scrollTop).toBeGreaterThan(0));
      await applyStylesheet();
      // a heading of 35 px and two rows of 75
      expect(standing().slice(0, 3)).toEqual([
        { label: "Ждут вас", top: 0, bottom: 35 },
        { label: "Открытые", top: 185, bottom: 220 },
        { label: "Закрытые", top: 220, bottom: 255 },
      ]);
      const row = rows().find((r) => r.getAttribute("href") === `/r/${REAL.key}`)?.getBoundingClientRect() as DOMRect;
      expect(row.top - list().getBoundingClientRect().top).toBeGreaterThanOrEqual(255);
      expect(row.bottom - list().getBoundingClientRect().top).toBeLessThanOrEqual(740);
    } finally {
      restore();
    }
  });

  test("p4-fix-calibrate-shell#craft-16 · the search finds a run by a word past its goal's 300th character; the row's title and name say no more of the goal than its first 300", () => {
    const run = readRun(fx.dirOf(0), { git: () => null });
    const start = "Bring every page to the law, one view at a time. ".repeat(7);
    const built = (goal: string) => cardOf({ key: keyOf(0), project: "tga", run: { ...run, goal }, lastWriteAt: null });
    const long = built(`${start}${"Keep every fact. ".repeat(480)}Then the Wallpaper stays.`);
    expect(runMatches(long, "wallpaper")).toBe(true);
    expect(runMatches(long, "TGA law, wallpaper")).toBe(true);
    expect(runMatches(long, "wallpapers")).toBe(false);
    const row = runRow(long, "closed", NOW);
    expect(row.second.title.split("\n")[1].length).toBeLessThanOrEqual(301);
    expect([row.second.title, row.second.text, row.label].join("\n")).not.toMatch(/wallpaper/i);
    // a goal the card holds whole is matched as it stands
    expect(runMatches(built("Then the Wallpaper stays."), "wallpaper")).toBe(true);
  });

  test("the search narrows every group, the heading reads «1 из 53»; none — the filtered empty state with «Сбросить поиск»", async () => {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    const search = within(sidebar()).getByRole("combobox", { name: "Поиск: Проект, id, цель" });
    await user.type(search, keyOf(0).split("/")[1]);
    expect(rows().map((r) => r.getAttribute("href"))).toEqual([`/r/${keyOf(0)}`]);
    // calibrate craft-23 · a search never hides that runs wait: their heading stands, and says the search holds none of them
    expect(headings()).toEqual(["Ждут вас0 из 2", "Закрытые1 из 53"]);
    expect(within(list()).queryByRole("button", { name: /из 2 прогонов/ }), "no row to bring back").toBeNull();
    await user.type(search, " zzzz");
    expect(rows()).toEqual([]);
    expect(within(sidebar()).getByText("Нет прогонов, подходящих под поиск")).toBeInTheDocument();
    expect(within(sidebar()).getByText("Поиск «" + keyOf(0).split("/")[1] + " zzzz»")).toBeInTheDocument();
    // the field's ✕ reads the same verb (code-43): the empty state's own button
    await user.click(within(sidebar().querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    expect(search).toHaveValue("");
    expect(rows()).toHaveLength(63);
    // f47's debt, p4 craft-31: the button went with the empty state; focus goes on from the field it cleared
    expect(search).toHaveFocus();
  });

  test("one Tab stop, ↑/↓ move, Enter opens; the open run's row is the stop", async () => {
    const user = userEvent.setup();
    const { probe } = renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await ready();
    const items = [...sidebar().querySelectorAll<HTMLElement>("[data-flat-item]")];
    expect(items.filter((el) => el.tabIndex === 0)).toEqual([rows()[0]]);
    act(() => rows()[0].focus());
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(rows()[1]);
    await user.keyboard("{Enter}");
    expect(probe.location?.pathname).toBe(`/r/${keyOf(50)}`);
    expect(rows()[1]).toHaveAttribute("aria-current", "page");
  });

  test("the held-order strip keeps its line reserved while nothing waits", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    const strip = sidebar().querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveClass("h-strip");
    expect(strip.querySelector("button")).toBeNull();
  });

  test("a list that fails to load says so with «Повторить»", async () => {
    const user = userEvent.setup();
    fx.answer((path) => (path === "/api/runs" ? Promise.resolve(json(500, { error: "корень недоступен" })) : null));
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    expect(await within(sidebar()).findByText("Список прогонов не прочитан: корень недоступен")).toBeInTheDocument();
    fx.answer(null);
    await user.click(within(sidebar()).getByRole("button", { name: "Повторить" }));
    await ready();
  });

  test("design-17 · below 980 px the sidebar is a 40 px band: the product and «Прогоны · 2 ждут вас»; its popover holds the same groups; choosing a run closes it and puts focus on the page's h1", async () => {
    const user = userEvent.setup();
    const { probe } = renderShell(fx.transport, { path: `/r/${keyOf(24)}`, wide: false });
    const button = await within(sidebar()).findByRole("button", { name: "Прогоны · 2 ждут вас" });
    // craft-9 · the one place the wait shows at 900 comes after its amber dot, as every other «ждут вас»
    const dot = button.querySelector("[data-slot=dot]") as HTMLElement;
    expect(dot).toHaveAttribute("data-tone", "warning");
    expect(dot.nextSibling?.textContent).toBe("2 ждут вас");
    expect(within(sidebar()).getByText("fsloopUI")).toBeInTheDocument();
    expect(sidebar().querySelector("[data-slot=sidebar-list]")).toBeNull();
    await applyStylesheet();
    expect(usedBlockSize(sidebar().querySelector("[data-slot=band]") as HTMLElement)).toBe(40);
    await user.click(button);
    await act(settle);
    const popover = screen.getByRole("dialog", { name: "Прогоны" });
    expect(headings(popover)).toEqual(["Ждут вас2", "Открытые5", "Закрытые53", "Без записи прогона3"]);
    // code-47 · the overlay keeps OVERLAY's raised ground, and its headings sit on that ground
    expect(popover).not.toHaveClass("bg-shell");
    expect(popover).toHaveClass("bg-popover");
    for (const h of popover.querySelectorAll("[data-slot=group-heading]")) expect(h).toHaveClass("bg-popover");
    expect(popover.querySelector("[data-slot=sidebar-list]")).toHaveClass("overflow-y-auto");
    await user.click(rows(popover).find((r) => r.getAttribute("href") === `/r/${keyOf(40)}`) as HTMLElement);
    await act(settle);
    expect(probe.location?.pathname).toBe(`/r/${keyOf(40)}`);
    expect(screen.queryByRole("dialog", { name: "Прогоны" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 })));
  });

  test("surfaces/env.md → ENTRY · the foot row: 32 px under the held strip with a rule above, its dot and fact only while something waits; the current mark on /env", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await ready();
    const foot = sidebar().querySelector("[data-slot=env-link]") as HTMLElement;
    // it follows the held strip, last in the sidebar, there before the environment is read
    expect(foot.previousElementSibling?.getAttribute("data-slot")).toBe("held-strip");
    expect(foot).toHaveClass("border-t", "border-rule");
    const link = within(foot).getByRole("link", { name: /Окружение агента/ });
    expect(link.getAttribute("href")).toBe("/env");
    await applyStylesheet();
    expect(usedBlockSize(link)).toBe(32);
    // p1-assess-craft-shell#craft-4: the number with its noun
    await waitFor(() => expect(link.textContent).toBe("Окружение агента2 проблемы"));
    expect(link.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    expect(link.className).not.toContain("shadow-current");
  });

  test("surfaces/env.md → ENTRY · below 980 px the foot row stands at the foot of the band's popover; choosing it closes the popover and puts focus on the page's h1", async () => {
    const user = userEvent.setup();
    const { probe } = renderShell(fx.transport, { path: `/r/${keyOf(24)}`, wide: false });
    await user.click(await within(sidebar()).findByRole("button", { name: "Прогоны · 2 ждут вас" }));
    await act(settle);
    const popover = screen.getByRole("dialog", { name: "Прогоны" });
    const foot = popover.querySelector("[data-slot=env-link]") as HTMLElement;
    expect(foot.parentElement?.lastElementChild).toBe(foot);
    await user.click(within(foot).getByRole("link"));
    await act(settle);
    await waitFor(() => expect(probe.location?.pathname).toBe("/env"));
    expect(screen.queryByRole("dialog", { name: "Прогоны" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Окружение агента" })));
  });
});
