// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join, sep } from "node:path";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { glossaryLines } from "../ui/index.ts";
import { PASS_OUTCOME } from "../../shared/states.ts";
import { readPref } from "../ui/storage.ts";
import { pathEnds, runFacts } from "./facts.tsx";
import { ObjectLink, objectHref, resolverFor } from "./links.tsx";
import { commitsLine, dataAgeText, emptyRootText, lostText, outcomeLine, passesLine, PASSES_GLOSSARY, runLead, runNotFound, settingsGlossary, spendLine, tabTitle, waitsMoreText } from "./words.ts";
import { fixtureApp, keyOf, makeCard, MIN, NOW, renderShell, type FixtureApp } from "./testing.tsx";
import { applyStylesheet, contentWidth, flexRow, flowHeight } from "./layout-testing.ts";

const words = (s: string) => s.split(" ").length;
const px = (value: string) => Number.parseFloat(value) || 0;
const HOUR = 60 * MIN;
const GATE = { at: "2026-10-23T12:00:00Z", problems: ["p2-assess-critic-code#code-2 has no decision row"] };

describe("the run page's words, built once", () => {
  test("the verdict of a closed run", () => {
    expect(outcomeLine({ pushed: true, goalMet: true, held: [] })).toEqual({ tone: "success", text: "цель достигнута · коммиты отправлены" });
    expect(outcomeLine({ pushed: false, goalMet: false, held: [] })).toEqual({ tone: "neutral", text: "цель не достигнута · коммиты не отправлены" });
    expect(outcomeLine({ pushed: true, goalMet: null, held: [] })).toEqual({ tone: "neutral", text: "коммиты отправлены" });
    expect(outcomeLine(null)).toEqual({ tone: "neutral", text: "не записано" });
  });

  test("ux 9 · the lead fact: «Ждёт вас» while something waits, in plain words; else «Этап», its word and pass, then since when", () => {
    expect(runLead(makeCard({ redGate: GATE, blocked: [{ id: "u23", why: "waits for the user" }] }), NOW)).toEqual({
      label: "Ждёт вас",
      value: "проверка этапа не пройдена",
      tone: "warning",
      detail: null,
      detailTone: null,
      causes: [
        { kind: "gate", text: "p2-assess-critic-code#code-2 has no decision row" },
        { kind: "blocked", text: "юнит u23 заблокирован: waits for the user" },
      ],
    });
    expect(runLead(makeCard({ blocked: [{ id: "u7", why: null }] }), NOW)).toMatchObject({ value: "юнит u7 заблокирован" });
    expect(runLead(makeCard({ blocked: [{ id: "u7", why: null }, { id: "u9", why: null }] }), NOW)).toMatchObject({ value: "2 юнита заблокированы" });
    const stage = runLead(makeCard({ stage: "p2-assess", N: 3, since: "2026-11-15T18:41:00Z", step: "u23 ждёт решения" }), NOW);
    expect(stage).toEqual({ label: "Этап", value: "приёмка · проход 2 из 3", tone: null, detail: "с 15.11 21:41 МСК · u23 ждёт решения", detailTone: null, causes: null });
    expect(words(stage.value)).toBe(6);
    expect(runLead(makeCard({ stage: "p1-review", N: 2 }), NOW)).toMatchObject({ label: "Этап", value: "ревью · проход 1 из 2", detail: null });
    expect(runLead(makeCard({ recorded: false, closed: null }), NOW)).toEqual({ label: "Этап", value: "не записано", tone: "neutral", detail: "в папке нет run.json", detailTone: null, causes: null });
  });

  test("craft-5 · a setting not taking effect leads with the outcome: on a run that waits, a «Ждёт вас» cause after fsloop's own; else first on «Этап»'s second line, amber; a closed run asks nothing", () => {
    const models = { chosen: [{ role: "fsloop-critic" as const, model: "haiku" as const }], missed: 1, error: null };
    const critics = { changed: 4, missed: 1, error: null };
    expect(runLead(makeCard({ redGate: GATE, agentModels: models, critics }), NOW)).toMatchObject({
      label: "Ждёт вас",
      value: "проверка этапа не пройдена",
      detail: null,
      detailTone: null,
      causes: [
        { kind: "gate", text: "p2-assess-critic-code#code-2 has no decision row" },
        { kind: "setting", text: "Модели агентов: 1 роль не на выбранной модели" },
        { kind: "setting", text: "Критики: 1 настройка не сработала" },
      ],
    });
    expect(runLead(makeCard({ stage: "p1-review", N: 2, since: "2026-11-15T18:41:00Z", agentModels: { ...models, missed: 2 } }), NOW)).toEqual({
      label: "Этап",
      value: "ревью · проход 1 из 2",
      tone: null,
      detail: "Модели агентов: 2 роли не на выбранной модели · с 15.11 21:41 МСК",
      detailTone: "warning",
      causes: null,
    });
    // an unread file is its row's own failure, not a setting that did not take
    expect(runLead(makeCard({ agentModels: { chosen: [], missed: 0, error: "bad json" } }), NOW)).toMatchObject({ detail: null, detailTone: null });
    expect(runLead(makeCard({ closed: true, outcome: { pushed: true, goalMet: true, held: [] }, agentModels: models }), NOW)).toMatchObject({ label: "Итог", detailTone: null, causes: null });
  });

  test("code-21 · one predicate: `waits` from held.ts, read by the lead and by the real shape — no copy of «a failed stage check or a blocked unit»", () => {
    const source = (file: string) => readFileSync(join(process.cwd(), "src", "app", file), "utf8").replace(/\r\n/g, "\n");
    for (const file of ["words.ts", "testing.tsx"]) {
      expect(source(file), file).toMatch(/import \{[^}]*\bwaits\b[^}]*\} from "\.\/held\.ts"/);
      expect(source(file), file).not.toMatch(/redGate (!== null )?\|\| \w+\.blocked\.length/);
    }
  });

  test("craft-4 · a closed run's lead is «Итог», its second line when it closed in МСК and how long ago", () => {
    const closed = makeCard({ closed: true, stageLabel: "прогон закрыт", outcome: { pushed: true, goalMet: true, held: [] }, updatedAt: "2026-11-14T16:41:00Z", redGate: GATE });
    const lead = runLead(closed, NOW);
    expect(lead).toEqual({ label: "Итог", value: "цель достигнута", tone: "success", detail: "коммиты отправлены · закрыт 14.11 19:41 МСК, 2 д назад", detailTone: null, causes: null });
    expect(words(lead.detail as string)).toBe(10);
    // today it reads the time alone
    expect(runLead({ ...closed, outcome: { pushed: false, goalMet: false, held: [] }, updatedAt: new Date(NOW - 3 * HOUR).toISOString() }, NOW)).toMatchObject({
      value: "цель не достигнута",
      tone: "neutral",
      detail: "коммиты не отправлены · закрыт 16:41 МСК, 3 ч назад",
    });
    expect(runLead({ ...closed, outcome: { pushed: true, goalMet: null, held: [] } }, NOW)).toMatchObject({ value: "коммиты отправлены", detail: "закрыт 14.11 19:41 МСК, 2 д назад" });
    expect(runLead({ ...closed, outcome: null, updatedAt: null }, NOW)).toMatchObject({ value: "не записано", tone: "neutral", detail: null });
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

  test("improve-11 (1), design-7 · «Коммиты» never reads «0 коммитов» beside committed units", () => {
    expect(commitsLine({ commits: 0, units: { committed: 30, implement: 2 } })).toEqual({ recorded: false, text: "не записано: в записи прогона нет коммитов" });
    expect(commitsLine({ commits: null, units: { implement: 1 } })).toEqual({ recorded: false, text: "не записано" });
    expect(commitsLine({ commits: 0, units: { implement: 1 } })).toEqual({ recorded: true, text: "0 коммитов" });
    expect(commitsLine({ commits: 31, units: { committed: 30 } })).toEqual({ recorded: true, text: "31 коммит" });
  });

  test("p2-verdict craft-5 · PRODUCT.md → Glossary holds every pass outcome word, with its meaning, and «с возражением» under «оценка»", () => {
    const product = readFileSync(join(process.cwd(), "..", "PRODUCT.md"), "utf8").replace(/\r\n/g, "\n");
    const passLine = product.split("\n").find((l) => l.startsWith("- **Проход** — "));
    for (const k of Object.keys(PASS_OUTCOME) as (keyof typeof PASS_OUTCOME)[]) expect(passLine).toContain(`${PASS_OUTCOME[k].compact} (`);
    expect(product.split("\n").find((l) => l.startsWith("| оценка |"))).toContain("«с возражением» — every verdict but «согласен»");
  });

  test("distill, ux 2 · the mirror once: its own row «Зеркало .spike» says it, explained on its label; «Настройки» no longer repeats it", () => {
    const { more } = runFacts(makeCard({ mirror: true }), NOW);
    const settings = more.find((f) => f.label === "Настройки");
    render(<>{settings?.value}</>);
    expect(document.querySelector("[data-slot=settings]")).toHaveTextContent(/^worktree · до 2 проходов · до 3 юнитов сразу$/);
    expect(glossaryLines(settings?.glossary ?? [])).not.toContain(expect.stringMatching(/^зеркало/));
    const mirror = more.find((f) => f.label === "Зеркало .spike");
    expect(glossaryLines(mirror?.glossary ?? [])).toEqual(["зеркало .spike — общая папка исследований видна в копии каждого юнита"]);
    cleanup();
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
      "зеркало .spike — общая папка исследований видна в копии каждого юнита",
    ]);
    expect(settingsGlossary({ ...card, mode: "init", N: null, mirror: null })).toEqual([]);
  });

  test("the tab title; «ещё N · показать»; the frame's messages: a title and what comes next", () => {
    expect(tabTitle({ project: "admin", id: "a5b5ec85", stage: "приёмка" }, false)).toBe("fsloopUI · admin · a5b5ec85 · приёмка");
    expect(tabTitle({ project: "admin", id: "a5b5ec85", stage: "приёмка" }, true)).toBe("● fsloopUI · admin · a5b5ec85 · приёмка");
    expect(waitsMoreText(2)).toBe("ещё 2 · показать");
    expect(runNotFound("077e72d5", ["C:/Users/op/dev"])).toEqual({ title: "Прогон 077e72d5 не найден", text: "Его папки больше нет в C:/Users/op/dev. Откройте другой прогон из списка прогонов." });
    expect(emptyRootText(["C:/Users/op/dev"])).toBe("В C:/Users/op/dev нет прогонов fsloop. Новый появится здесь сам, когда fsloop создаст его папку.");
  });

  test("lost connection and data age, in МСК through the shared function", () => {
    expect(lostText(NOW - 3 * MIN, NOW)).toBe("Нет связи с сервером fsloopUI · данные от 19:38 МСК");
    expect(lostText(NOW - 3 * MIN, NOW, { compact: true })).toBe("Нет связи · данные от 19:38 МСК");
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
    expect(detail.querySelector("[data-slot=wait]")).toHaveTextContent(/^p2-assess-critic-code#code-2 has no decision row$/);
    expect(within(detail).getByRole("button", { name: "ещё 1 · показать" })).toBeInTheDocument();
    expect(facts().map(([label]) => label)).toEqual(["Этап", "Активность", "Юниты"]);
    expect(facts()[0][1]).toBe("приёмка · проход 2 из 2 · с 15.11 21:41 МСК");
    expect(facts()[1][1]).toBe("работает · последняя запись 19:40 МСК");
    expect(facts()[2][1]).toBe("30 из 42 юнитов закоммичено · 2 в работе");
    expect(header().textContent).not.toMatch(/гейт/);
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    // the settings lead the fold, their models gone to «Модели агентов» right after them (surfaces/models.md → ENTRY), then
    // «Критики» (surfaces/critics.md → ENTRY)
    expect(facts()[3]).toEqual(["Настройки", "worktree · до 2 проходов · до 3 юнитов сразу"]);
    expect(facts().slice(4).map(([label]) => label)).toEqual(["Модели агентов", "Критики", "Начат", "Длительность", "Запуски агентов", "Токены", "Проходы", "Коммиты", "Зеркало .spike", "Рабочая копия", "Сессии", "Папка прогона", "Версия run.json"]);
    expect(readPref("fold:run", false)).toBe(true);
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
  });

  test("craft-3, code-20 · «Ждёт вас» through Clamp's one-line form: «ещё 1 · показать» opens every cause whole, its unit linked, in the capped region; «свернуть» folds it back to its one line, focus on the count", async () => {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    const box = () => lead().querySelector("[data-slot=fact-lead-detail] [data-slot=clamp]") as HTMLElement;
    expect(box()).toHaveAttribute("data-state", "closed");
    expect(box()).toHaveClass("[--clamp-lines:1]");
    await user.click(within(lead()).getByRole("button", { name: "ещё 1 · показать" }));
    const region = within(lead()).getByRole("region", { name: "«Ждёт вас»" });
    expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
    const list = region.querySelector("[data-slot=waits]") as HTMLElement;
    expect(list).toHaveAttribute("role", "list");
    expect([...list.querySelectorAll("[data-slot=wait]")].map((r) => r.textContent)).toEqual(["p2-assess-critic-code#code-2 has no decision row", "юнит u23 заблокирован: waits for the user — the empty state's wording (j140)"]);
    expect(within(list).getByRole("link", { name: "u23" })).toHaveAttribute("href", "/r/admin/a5b5ec85?view=units&unit=u23");
    expect(within(lead()).getByRole("button", { name: "Свернуть «Ждёт вас»" })).toHaveFocus();
    await user.click(within(lead()).getByRole("button", { name: "Свернуть «Ждёт вас»" }));
    expect(box()).toHaveAttribute("data-state", "closed");
    expect(within(lead()).getByRole("button", { name: "ещё 1 · показать" })).toHaveFocus();
  });

  test("code-20 · the causes' one line is Clamp's: no measuring of its own is left in facts.tsx", () => {
    const facts = readFileSync(join(process.cwd(), "src", "app", "facts.tsx"), "utf8").replace(/\r\n/g, "\n");
    expect(facts).not.toMatch(/ResizeObserver|toggled/);
  });

  test("craft-4 · a closed run: «Итог: цель не достигнута», its second line the push and when it closed in МСК with its age; nothing else outside «Подробнее»", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(0)}` });
    await loaded();
    expect(lead().querySelector("dt")).toHaveTextContent("Итог");
    expect(lead().querySelector("dd")).toHaveTextContent(/^цель не достигнута$/);
    expect(lead().querySelector("[data-slot=fact-lead-detail]")?.textContent).toMatch(/^коммиты не отправлены · закрыт \d\d:\d\d МСК, 9 ч назад$/);
    expect(facts()).toEqual([]);
    expect(within(header()).getByRole("button", { name: "Подробнее" })).toBeInTheDocument();
  });

  test("an open run that waits on nothing leads with «Этап», since when on its second line; then Активность and Юниты — craft-5 · with «Подробнее» closed, the settings that did not take stand first on that line, amber", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    expect(readPref("fold:run", false)).toBe(false);
    expect(lead().querySelector("dt")).toHaveTextContent("Этап");
    expect(lead().querySelector("dd")).toHaveTextContent(/^ревью · проход 1 из 2$/);
    const detail = lead().querySelector("[data-slot=fact-lead-detail]") as HTMLElement;
    expect(detail).toHaveTextContent(/^Модели агентов: 1 роль не на выбранной модели · Критики: 1 настройка не сработала · с 15:38 МСК$/);
    expect(detail.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(facts().map(([label]) => label)).toEqual(["Активность", "Юниты"]);
  });

  test("findings#craft-3, design-17 · the header with its tab strip takes at most 230 px at 1440 and, under the 40 px band, at most 360 px at 900 — measured on the tallest header, a run that waits", async () => {
    renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
    await loaded();
    await applyStylesheet();
    const h = header();
    const hs = getComputedStyle(h);
    const frame = px(hs.paddingTop) + px(hs.paddingBottom) + px(hs.borderBottomWidth);
    const goal = h.querySelector("[data-slot=clamp]") as HTMLElement;
    const goalLine = px(getComputedStyle(goal).lineHeight);
    expect(goalLine).toBe(24);
    // the goal: two lines beside the facts from a 60 rem header, one line above them below it (the clamp's lines)
    const identity = (lines: number) => flowHeight(within(h).getByRole("heading", { level: 1 })) + px(getComputedStyle(goal).marginTop) + lines * goalLine;
    const list = flowHeight(factList());
    // the lead 56 (its xl line, its sm line, 8 below), three 28 px rows, «Подробнее» 28
    expect(list).toBe(56 + 3 * 28 + 28);
    const tabs = flowHeight(screen.getByRole("tablist", { name: "Разделы прогона" }));
    expect(tabs).toBe(40);
    const stacked = px(getComputedStyle(factList().parentElement as HTMLElement).rowGap);
    const at1440 = frame + Math.max(identity(2), list) + tabs;
    const at900 = 40 + frame + identity(1) + stacked + list + tabs;
    console.log(`design-17 · the run header with its tabs: at 1440 ${at1440} px (≤ 230); at 900 with the band ${at900} px (≤ 360)`);
    expect(at1440).toBeLessThanOrEqual(230);
    expect(at900).toBeLessThanOrEqual(360);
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
    expect(within(screen.getByRole("region", { name: "Раздел прогона" })).getByRole("status")).toHaveTextContent("Загрузка…");
    expect(lead().querySelector("dd")).toHaveTextContent("проверка этапа не пройдена");
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    expect(facts().find(([label]) => label === "Проходы")).toEqual(["Проходы", "проход 1 — следующий проход"]);
    expect(within(header()).queryByRole("status")).toBeNull();
    await act(async () => release());
    await loaded();
    await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
  });

  test("the goal: clamped to its lines from the card before the run loads — two from a 60 rem header, one below; «развернуть» only when the clamp hides text; expanded as running text", async () => {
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
      expect(clamp).toHaveClass("[--clamp-lines:1]", "@min-[60rem]/header:[--clamp-lines:2]", "text-base", "text-ink-2");
      expect(within(header()).queryByRole("button", { name: "Развернуть цель прогона" })).toBeNull();
      await act(async () => release());
      await loaded();
      const after = header().querySelector("[data-slot=goal-line]")?.textContent ?? "";
      expect(after.split("\n")[1]).toMatch(/^2\. /);
      await user.click(within(header()).getByRole("button", { name: "Развернуть цель прогона" }));
      const region = within(header()).getByRole("region", { name: "цель прогона" });
      expect(region).toHaveClass("max-h-text-cap", "overflow-y-auto");
      expect(region.querySelector("[data-slot=goal-text]")?.textContent?.length).toBeGreaterThan(7500);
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
    for (const t of tabs) expect(t.querySelector("[data-slot=tab-count]")).toHaveClass("min-w-count", "tabular-nums");
    const body = screen.getByRole("region", { name: "Раздел прогона" });
    expect(body).toHaveClass("[flex:var(--view-flex,1_1_0%)]", "min-h-0", "overflow-y-auto", "[scrollbar-gutter:var(--view-gutter,stable)]");
    expect(within(body).getByRole("status")).toHaveClass("size-full");
    await act(async () => release());
    await waitFor(() => expect(screen.getByRole("tab", { name: /Находки/ }).querySelector("[data-slot=tab-count]")?.textContent).not.toBe(""));
    expect(screen.getByRole("tablist")).toHaveClass("h-10", "shrink-0");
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

describe("u13 · «Модели агентов» in «Подробнее» (surfaces/models.md → ENTRY, WALK 1, 3, 4, 12, 14)", () => {
  // 0 closed with one choice; 3 open and silent with none; 24 live, the implementer's opus applied, the critic's haiku missed
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [0, 3, 24] });
  });
  afterAll(() => fx.close());

  const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
  const modelsRow = () => [...header().querySelectorAll<HTMLElement>("[data-slot=fact]")].find((f) => f.querySelector("dt")?.textContent === "Модели агентов") as HTMLElement;
  const value = () => modelsRow().querySelector("dd") as HTMLElement;
  async function openFold(n: number) {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(n)}` });
    await screen.findByRole("tab", { name: /Находки/ });
    // the fold keeps the state the operator left it in, across runs
    if (!readPref("fold:run", false)) await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    return user;
  }

  test("the row's three values: all on default, roles chosen off default, a role not on its choice — amber; its own control", async () => {
    await openFold(3);
    expect(value()).toHaveTextContent(/^все по умолчанию · изменить$/);
    expect(value().querySelector("[data-slot=models-fact]")).toHaveAttribute("title", "все роли — по умолчанию");
    // craft-18 · the control's name says what it opens; the visible word stays
    expect(within(value()).getByRole("button", { name: "изменить модели агентов" })).toHaveTextContent(/^изменить$/);
    cleanup();
    await openFold(24);
    expect(value()).toHaveTextContent(/^1 роль не на выбранной модели · изменить$/);
    expect(value().querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(value().querySelector("[data-slot=models-fact]")).toHaveAttribute("title", "fsloop-implement — opus; fsloop-critic — haiku");
    cleanup();
    await openFold(0);
    expect(value()).toHaveTextContent(/^1 роль не по умолчанию · показать$/);
    expect(value().querySelector("[data-slot=dot]")).toBeNull();
    expect(within(value()).getByRole("button", { name: "показать модели агентов" })).toHaveTextContent(/^показать$/);
  });

  test("code-26 · one fact component serves both settings rows, in neutral words", () => {
    const source = (file: string) => readFileSync(join(process.cwd(), "src", "app", file), "utf8").replace(/\r\n/g, "\n");
    expect(source("facts.tsx").match(/function \w+\(\{ card, run, now/g)).toEqual(["function RunSettingFact({ card, run, now"]);
    expect(source("words.ts")).not.toMatch(/MODELS_EDIT|MODELS_SHOW/);
  });

  test("a choice saved from the dialog: models.json holds it, the header row reads it after the re-read; Escape returns focus to «изменить»", async () => {
    const user = await openFold(3);
    await user.click(within(value()).getByRole("button", { name: "изменить модели агентов" }));
    const dialog = await screen.findByRole("dialog", { name: "Модели агентов" });
    await user.click(within(dialog).getByRole("combobox", { name: /^исполнитель/ }));
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    await waitFor(() => expect(value().querySelector("[data-slot=models-fact]")).toHaveTextContent(/^1 роль не по умолчанию$/));
    expect(JSON.parse(readFileSync(join(fx.dirOf(3), "models.json"), "utf8")).roles["fsloop-implement"]).toMatchObject({ model: "sonnet" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(value()).getByRole("button", { name: "изменить модели агентов" })).toHaveFocus();
  });
});

describe("u14 · «Критики» in «Подробнее» (surfaces/critics.md → ENTRY, WALK 1–4, 7, 14, 16)", () => {
  // 0 closed with the runtime critic off; 3 open and silent with none; 24 live, Map's baseline off yet launched (amber)
  let fx: FixtureApp;
  beforeAll(() => {
    fx = fixtureApp({ only: [0, 3, 24] });
  });
  afterAll(() => fx.close());

  const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
  const criticsRow = () => [...header().querySelectorAll<HTMLElement>("[data-slot=fact]")].find((f) => f.querySelector("dt")?.textContent === "Критики") as HTMLElement;
  const value = () => criticsRow().querySelector("dd") as HTMLElement;
  async function openFold(n: number) {
    const user = userEvent.setup();
    renderShell(fx.transport, { path: `/r/${keyOf(n)}` });
    await screen.findByRole("tab", { name: /Находки/ });
    if (!readPref("fold:run", false)) await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
    return user;
  }

  test("the row's three values: all on default, a setting a launch contradicted — amber, settings off default on a closed run", async () => {
    await openFold(3);
    expect(value()).toHaveTextContent(/^все по умолчанию · изменить$/);
    cleanup();
    await openFold(24);
    expect(value()).toHaveTextContent(/^1 настройка не сработала · изменить$/);
    expect(value().querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(value().querySelector("[data-slot=critics-fact]")).toHaveAttribute("title", "не по умолчанию: 4 настройки; не сработали: 1");
    cleanup();
    await openFold(0);
    expect(value()).toHaveTextContent(/^1 настройка не по умолчанию · показать$/);
    expect(value().querySelector("[data-slot=dot]")).toBeNull();
    // craft-18 · the control's name says what it opens; the visible word stays
    expect(within(value()).getByRole("button", { name: "показать критиков прогона" })).toHaveTextContent(/^показать$/);
  });

  test("a lens turned off from the dialog: critics.json holds it, the row reads it after the re-read; Escape returns focus to «изменить»", async () => {
    const user = await openFold(3);
    await user.click(within(value()).getByRole("button", { name: "изменить критиков прогона" }));
    const dialog = await screen.findByRole("dialog", { name: "Критики прогона" });
    await user.click(within(dialog).getByRole("combobox", { name: /^Критик работы системы/ }));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    await waitFor(() => expect(value().querySelector("[data-slot=critics-fact]")).toHaveTextContent(/^1 настройка не по умолчанию$/));
    expect(JSON.parse(readFileSync(join(fx.dirOf(3), "critics.json"), "utf8")).lenses["review.runtime"]).toMatchObject({ run: false });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(value()).getByRole("button", { name: "изменить критиков прогона" })).toHaveFocus();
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
    ["Находки", "findings", "", () => screen.findByRole("table")],
    ["Юниты", "units", "&unit=u22", () => screen.findAllByRole("heading", { level: 3 })],
    ["Отчёты", "reports", "&report=p1-map-map", () => screen.findAllByRole("heading", { level: 3 })],
    ["Соглашения", "conventions", "", () => screen.findAllByRole("heading", { level: 3 })],
    ["Журнал", "journal", "", () => screen.findAllByRole("heading", { level: 3 })],
  ];

  // The sidebar is its own landmark: its group headings (h2) outline the runs; the page's outline starts at its h1.
  test.each(cases)("%s ?view=%s%s: no heading level skipped in the page", async (name, view, extra, ready) => {
    renderShell(fx.transport, { path: `/r/${keyOf(40)}?view=${view}${extra}` });
    await screen.findByRole("tab", { name: /Находки/ });
    await ready();
    const main = screen.getByRole("main");
    const body = screen.getByRole("region", { name: "Раздел прогона" });
    const own = within(body).getAllByRole("heading")[0];
    expect(own).toHaveTextContent(name);
    expect(level(own)).toBe(2);
    expect(own).toHaveClass("sr-only");
    const levels = within(main).getAllByRole("heading").map(level);
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i], `heading ${i + 1} of ${levels.join(" ")}`).toBeLessThanOrEqual(levels[i - 1] + 1);
    const sidebar = screen.getByRole("complementary", { name: "Прогоны" });
    for (const h of within(sidebar).getAllByRole("heading")) expect(level(h)).toBe(2);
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
    const offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.slot === "run-header" ? 190 : 0;
      },
    });
    try {
      renderShell(fx.transport, { path: `/r/${keyOf(40)}` });
      await screen.findByRole("tab", { name: /Находки/ });
      expect(leadLabel()).toBe("Ждёт вас");
      expect(header().style.minHeight).toBe("");
      const record = JSON.parse(readFileSync(join(fx.dirOf(40), "run.json"), "utf8")) as Record<string, unknown>;
      fx.write(40, "run.json", JSON.stringify({ ...record, closed: true, outcome: { pushed: true, goalMet: true, held: [] } }));
      await waitFor(() => expect(leadLabel()).toBe("Итог"));
      expect(header().style.minHeight).toBe("190px");
      await user.click(within(header()).getByRole("button", { name: "Подробнее" }));
      expect(header().style.minHeight).toBe("");
    } finally {
      if (offsetHeight) Object.defineProperty(HTMLElement.prototype, "offsetHeight", offsetHeight);
    }
  });
});
