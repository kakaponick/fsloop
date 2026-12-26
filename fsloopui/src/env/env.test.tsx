// @vitest-environment jsdom
// «Окружение агента», walked as surfaces/env.md → WALK walks it, over the shell's fixture app and the measured
// environment: the foot row, `/env` replaced by the first row that waits, the status rows linking into the tree, the
// tree's lazy folders and links, every kind of file the reader opens, the hooks registry, the page's own re-read, the
// narrow tree, Back and Forward.
import "../ui/test-setup.ts";
import { mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { announce } from "@ui-sdk/core";
import { afterAll, describe, expect, test, vi } from "vitest";
import { ENV_PLANTED } from "../../fixtures/make.ts";
import { json, renderShell } from "../app/testing.tsx";
import { applyStylesheet, contentWidth, flexRow, flowHeight, textWidth } from "../app/layout-testing.ts";
import { change, depValue, envApp, fact, footRow, item, node, readerRows, readerTitle, snapshotOf, statusRows } from "./testing.tsx";
import { abortable, isPlaceholder, placeholder } from "./tree.tsx";
import { CONTROL_FOCUS } from "../ui/button.tsx";
import { FOCUS_TREE_ROW } from "../ui/marks.tsx";
import { writePref } from "../ui/storage.ts";
import { observeResizes } from "../ui/resize-testing.ts";
import { createEnv, nodeIo } from "../../server/env.ts";
import { TEXT_MAX, type EnvDep, type EnvDir, type EnvSnapshot, type EnvSource } from "../../shared/env.ts";
import { addressOf, bytes, contentsText, displayPath, hiddenText, hookEvents, moreEntries, openPath, PROGRAM_GLOSSARY, resolveAt, rootKinds, sourceTitle, treeAnnouncement, truncatedText } from "./words.ts";
import { glossaryLines } from "../ui/tooltip.tsx";

// ui-sdk's announcer as it is, its calls counted (craft-2)
vi.mock("@ui-sdk/core", async (real) => {
  const core = await real<typeof import("@ui-sdk/core")>();
  return { ...core, announce: vi.fn(core.announce) };
});

const { fx, home, projects } = envApp();
afterAll(() => fx.close());

const open = async (at: string) => {
  const view = renderShell(fx.transport, { path: `/env?at=${at}` });
  await waitFor(() => expect(readerTitle()).not.toBeNull(), { timeout: 4000 });
  return view;
};

const words = (text: string) => text.split(/\s+/).length;

describe("the entry", () => {
  test("the sidebar's foot row: the amber dot and «2 проблемы» (p1-assess-craft-shell#craft-4: the number with its noun); it opens /env, replaced by the first row that waits", async () => {
    const { probe } = renderShell(fx.transport, { path: "/" });
    await waitFor(() => expect(within(footRow()).getByText("2 проблемы")).toBeInTheDocument());
    expect(footRow().querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    expect(footRow().getAttribute("aria-current")).toBeNull();
    await userEvent.click(footRow());
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/impeccable"));
    expect(probe.location?.pathname).toBe("/env");
    expect(probe.type).toBe("REPLACE");
    expect(footRow().getAttribute("aria-current")).toBe("page");
    expect(document.title).toBe("fsloopUI · Окружение агента");
  });
});

describe("the status rows", () => {
  test("p1-assess-craft-env#cand-5, craft-1: while something waits, the rows that wait lead in their fixed order, each value «state · version · cause» linking to its copy, and the rows «установлен» fold into one «Установлены» line", async () => {
    await open("user:skills/impeccable");
    const status = document.querySelector("[aria-label='Что нужно fsloop']");
    expect([...(status?.querySelectorAll("dt") ?? [])].map((d) => d.textContent)).toEqual(["impeccable", "Хуки настроек", "Установлены"]);
    const impeccable = depValue("impeccable");
    expect(impeccable?.textContent).toBe("устарел · навык 4.7.0, вышла 4.10.0 · в 4 проектах копия старее");
    expect(within(impeccable as HTMLElement).getByRole("link").getAttribute("href")).toBe("/env?at=user:skills/impeccable");
    expect(within(depValue("hooks") as HTMLElement).getByRole("link").getAttribute("href")).toBe("/env?at=hooks");
    // craft-1: a missing script is its own word, not the «устарел» of a newer version
    expect(depValue("hooks")?.textContent).toBe("сбой · 1 скрипт не найден");
    // the folded line: each name a link to its copy, its whole «state · version · cause» in its title
    const folded = [...(status?.querySelectorAll("[data-slot=fact]") ?? [])].find((f) => f.querySelector("dt")?.textContent === "Установлены")?.querySelector("dd") as HTMLElement;
    expect(folded.textContent).toBe("fsloop · mattpocock-skills · ui-sdk · ai-socket");
    const fsloop = within(depValue("fsloop") as HTMLElement).getByRole("link");
    expect(fsloop.getAttribute("href")).toBe("/env?at=project:fsloop:repo-skills/fsloop");
    // the fixture's refs name commits it holds no object of: the walk cannot tell ahead from behind
    expect(fsloop.title).toBe("установлен · коммит a606d6d · расходится с origin");
    // green rows read in ink-2, a row that waits in ink-1 (The Lead Rule)
    expect(fsloop.className).toContain("text-ink-2");
    expect(within(impeccable as HTMLElement).getByRole("link").className).toContain("text-foreground");
  });

  test("p1-review-critic-craft#craft-13: each row opens with the margin cell and its dot, as the tree's rows do; the value carries no dot", async () => {
    await open("user:skills/impeccable");
    const status = document.querySelector("[data-slot=env-status]") as HTMLElement;
    const margins = [...status.querySelectorAll("[data-slot=list-margin]")];
    expect(margins.map((m) => m.querySelector("[data-slot=dot]")?.getAttribute("data-tone"))).toEqual(["warning", "warning", "success"]);
    expect(depValue("impeccable")?.querySelector("[data-slot=dot]")).toBeNull();
    expect(node("source:user")?.firstElementChild?.getAttribute("data-slot")).toBe("list-margin");
  });

  test("a value opens the copy: its tree row wears the current mark, the reader leads with its outcome", async () => {
    const { probe } = await open("user:skills/impeccable");
    await userEvent.click(within(depValue("fsloop") as HTMLElement).getByRole("link"));
    await waitFor(() => expect(readerTitle()?.textContent).toBe("fsloop"));
    expect(probe.type).toBe("PUSH");
    expect(probe.location?.search).toBe("?at=project:fsloop:repo-skills/fsloop");
    await waitFor(() => expect(item("project:fsloop:repo-skills/fsloop")?.getAttribute("aria-current")).toBe("page"));
    expect(node("project:fsloop:repo-skills/fsloop")?.className).toContain("shadow-current");
    const facts = [...document.querySelectorAll("[data-slot=env-reader] dt")].map((d) => d.textContent);
    // five checks passed: «все 5 пройдены» only asked «which five?», so no row says it (u29 distill); nor does one say
    // that a part «установлен» works, or the path its places say (p4-review-critic-craft-2#craft-20, craft-21)
    expect(facts.slice(0, 2)).toEqual(["Где его находит запуск", "Версия"]);
    // the account reaches the repo two hops deep
    expect(screen.getByText((_, el) => el?.textContent === "· через 2 ссылки")).toBeInTheDocument();
    // its status row is folded into «Установлены», so the version is the reader's to say (craft-2)
    expect(fact("Версия")?.textContent).toBe("коммит a606d6d · расходится с origin");
  });

  test("p1-assess-craft-env#craft-2, craft-6 (after p1-review-critic-craft#craft-5, craft-8), p4-review-critic-craft-2#craft-20: the reader says nothing the status row above it says — of an «устарел» part the step alone, no «Версия», and no failed check that stands in another row", async () => {
    writePref("fold:env", true);
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Что сделать")).toBeTruthy());
    expect(fact("Что сделать")?.textContent).toBe("обновите навык командой npx skills update -g impeccable и скопируйте его поверх копий в проектах");
    expect(fact("Состояние")).toBeNull();
    expect(fact("Версия")).toBeNull();
    expect(fact("Проверки не пройдены")).toBeNull();
    const rows = [...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact]")];
    const holding = (text: string) => rows.filter((r) => r.textContent?.includes(text)).map((r) => r.querySelector("dt")?.textContent);
    expect(holding("0.1.14")).toEqual(["Программа"]);
    expect(holding("копия старее")).toEqual([]);
    expect(holding("4.10.0")).toEqual([]);
    // the reader's amber dots are its places': no other row repeats the status row's
    expect([...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact] [data-slot=dot]")].map((d) => d.closest("[data-slot=fact]")?.querySelector("dt")?.textContent)).toEqual(["Где его находит запуск", "Где его находит запуск"]);
  });

  test("f52: fsloop with a copy of its own in a project — the status row says «задвоен» and where, the reader the step alone, the place its state in words", async () => {
    const snap = await snapshotOf(fx);
    const shop = snap.sources.find((s) => s.id === "project:shop") as EnvSource;
    const dep = snap.deps.find((d) => d.id === "fsloop") as EnvDep;
    const path = `${shop.path}/.claude/skills/fsloop`;
    const doubled = change(snap, "fsloop", { state: "doubled", version: "коммит a606d6d", cause: "в 1 проекте лишняя копия", step: "уберите копии fsloop из проектов", places: [...dep.places, { who: "shop", path, chain: [], version: null, state: "doubled" }] });
    fx.answer((p) => (p === "/api/env" ? Promise.resolve(json(200, doubled)) : null));
    try {
      await open(dep.at as string);
      await waitFor(() => expect(fact("Что сделать")).toBeTruthy());
      expect(depValue("fsloop")?.textContent).toBe("задвоен · коммит a606d6d · в 1 проекте лишняя копия");
      expect(fact("Что сделать")?.textContent).toBe("уберите копии fsloop из проектов");
      expect(fact("Состояние")).toBeNull();
      const places = within(fact("Где его находит запуск") as HTMLElement).getAllByRole("listitem");
      expect(places.at(-1)?.textContent).toBe(`shop — ${path} · задвоен`);
      expect(places.at(-1)?.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    } finally {
      fx.answer(null);
    }
  });

  test("p2-assess-craft-env#craft-3: the step's command reads in mono, one unbreakable run", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Что сделать")).toBeTruthy());
    const state = fact("Что сделать") as HTMLElement;
    const code = state.querySelector("code") as HTMLElement;
    expect(code.textContent).toBe("npx skills update -g impeccable");
    expect(code.className).toContain("font-mono");
    // p3-review-critic-craft#craft-5: the command is one unbreakable run — the line breaks before or after it, never inside
    await applyStylesheet();
    expect(getComputedStyle(code).whiteSpace).toBe("nowrap");
  });

  test("p4-review-critic-craft-2#craft-22: a place says its copy's version alone — the state it shares with the part is its dot, the word a screen reader's —, and the program's version waits behind «Подробнее» with its glossary", async () => {
    writePref("fold:env", true);
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
    const places = within(fact("Где его находит запуск") as HTMLElement).getAllByRole("listitem");
    // p3-review-critic-craft#craft-4: a place not «установлен» says its state in words, not by its dot's colour alone
    expect(places.map((li) => li.textContent)).toEqual(["admin, bots, shop, trigger — <проект>/.claude/skills/impeccable навык 4.5.0 · устарел", "fsloop — ~/.claude/skills/impeccable навык 4.7.0 · устарел"]);
    expect(places.map((li) => li.querySelector("[data-slot=dot]")?.getAttribute("data-tone") ?? null)).toEqual(["warning", "warning"]);
    await applyStylesheet();
    for (const li of places) {
      // off the screen, and still read out
      const state = li.querySelector("[data-slot=place-state]") as HTMLElement;
      expect([getComputedStyle(state).position, getComputedStyle(state).width, state.closest("[aria-hidden]")]).toEqual(["absolute", "1px", null]);
      // p3-review-critic-craft#craft-5: a scale with its version is one unbreakable run
      expect(getComputedStyle(li.querySelector("[data-slot=place-version]") as HTMLElement).whiteSpace).toBe("nowrap");
    }
    const programs = within(fact("Программа") as HTMLElement).getAllByRole("listitem");
    expect(programs.map((li) => li.textContent)).toEqual(["admin, bots, shop, trigger — 0.1.14", "fsloop — 0.1.16"]);
    const terms = [...document.querySelectorAll("[data-slot=env-reader] dt [data-slot=glossary-term]")].map((t) => t.textContent);
    expect(terms).toEqual(["Программа"]);
    expect(glossaryLines(PROGRAM_GLOSSARY)).toEqual(["программа — команда impeccable, которую запускает навык, со своей версией"]);
  });

  test("p4-review-critic-craft-2#craft-22: a place whose state is not the part's says it in words, in the run of the « · » before it", async () => {
    const snap = await snapshotOf(fx);
    const [project, own] = snap.deps.find((d) => d.id === "impeccable")?.places ?? [];
    const apart = change(snap, "impeccable", { places: [project, { ...own, version: "навык 4.10.0", state: "installed" }] });
    fx.answer((p) => (p === "/api/env" ? Promise.resolve(json(200, apart)) : null));
    try {
      await open("user:skills/impeccable");
      await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
      await applyStylesheet();
      const state = within(fact("Где его находит запуск") as HTMLElement).getAllByRole("listitem")[1].querySelector("[data-slot=place-state]") as HTMLElement;
      expect([state.textContent, getComputedStyle(state).whiteSpace, getComputedStyle(state).position]).toEqual(["· установлен", "nowrap", "static"]);
    } finally {
      fx.answer(null);
    }
  });

  test.each([
    ["1440", 1440 - 320 - 48],
    ["900", 900 - 32],
  ])("p4-review-critic-craft-2#craft-2: a part with no copy to open says the step that clears it on its own row, whole beside a cause that gives way, at %s", async (_, page) => {
    const snap = await snapshotOf(fx);
    const nowhere = { version: null, at: null, places: [], checks: [] };
    const bare = [
      ["fsloop", { state: "missing", cause: "~/.claude: нет skills/fsloop", step: "запустите `node install.mjs` в репозитории fsloop" }, "не установлен · ~/.claude: нет skills/fsloop · запустите node install.mjs в репозитории fsloop"],
      ["impeccable", { state: "missing", cause: "ни один запуск его не находит", step: "установите навык impeccable" }, "не установлен · ни один запуск его не находит · установите навык impeccable"],
      ["mattpocock-skills", { state: "missing", cause: "выключен в ~/.claude/settings.json", step: "включите плагин в settings.json" }, "не установлен · выключен в ~/.claude/settings.json · включите плагин в settings.json"],
      ["ui-sdk", { state: "broken", version: "0.1.0-beta.16", cause: "tg-parser-dashboard: правила называют ui-sdk, а .claude/skills/ui-sdk нет", step: "установите навык ui-sdk в проект" }, "сломан · 0.1.0-beta.16 · tg-parser-dashboard: правила называют ui-sdk, а .claude/skills/ui-sdk нет · установите навык ui-sdk в проект"],
    ] as const;
    const served = bare.reduce((s, [id, over]) => change(s, id, { ...nowhere, ...over }), snap);
    fx.answer((p) => (p === "/api/env" ? Promise.resolve(json(200, served)) : null));
    try {
      await open("hooks");
      await applyStylesheet();
      for (const [id, , line] of bare) {
        const row = depValue(id) as HTMLElement;
        expect([row.textContent, row.title]).toEqual([line, line]);
        const ask = row.querySelector("[data-slot=wait-ask]") as HTMLElement;
        // the widest label after the margin's 24 px and its 8 px, then 16 px before the value
        const room = page - 24 - 8 - textWidth("mattpocock-skills") - 16;
        const widths = flexRow(row, room);
        expect(widths.get(ask)).toBe(contentWidth(ask));
        expect([...widths.values()].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(room + 0.01);
      }
      // p4-fix-f48-implement#open-1: the command the step names reads in mono (rules/ui → Copy 1)
      const code = [...document.querySelectorAll("[data-slot=wait-ask] code")];
      expect(code.map((c) => [c.textContent, c.classList.contains("font-mono")])).toEqual([["node install.mjs", true]]);
    } finally {
      fx.answer(null);
    }
  });

  test("p4-review-critic-craft-2#craft-19: a place's link moves focus to the title of what it opened, once, with the ring of a control and no announcement beside it", async () => {
    const user = userEvent.setup();
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
    vi.mocked(announce).mockClear();
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    await user.click(within(reader).getByRole("link", { name: "shop" }));
    await waitFor(() => expect(fact("Путь")?.textContent).toMatch(/shop\/\.claude\/skills\/impeccable$/));
    expect(document.activeElement).toBe(readerTitle());
    for (const c of CONTROL_FOCUS.split(" ")) expect(readerTitle()?.classList).toContain(c);
    // chosen in the tree, the next address is announced after it, and focus stays in the tree
    const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
    await user.click(rail.querySelector("[data-env-node='project:shop:agents']") as HTMLElement);
    const heard = () => vi.mocked(announce).mock.calls.map(([text]) => text);
    await waitFor(() => expect(heard()).toContain("Открыто: agents"));
    expect(heard()).not.toContain("Открыто: impeccable");
    await waitFor(() => expect(readerTitle()?.textContent).toBe("agents"));
    expect(rail.contains(document.activeElement)).toBe(true);
  });

  test("p3-assess-craft-env → candidates: each project of a place opens its own copy, the open copy is no link to itself; the step's command copies itself", async () => {
    const user = userEvent.setup();
    const { probe } = await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
    const places = within(fact("Где его находит запуск") as HTMLElement).getAllByRole("listitem");
    expect(within(places[0]).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual(["admin", "bots", "shop", "trigger"].map((p) => [p, `/env?at=project:${p}:skills/impeccable`]));
    expect(within(places[1]).queryByRole("link")).toBeNull();
    await user.click(within(fact("Что сделать") as HTMLElement).getByRole("button", { name: "Скопировать команду npx skills update -g impeccable" }));
    expect(await navigator.clipboard.readText()).toBe("npx skills update -g impeccable");
    // p4-review-critic-craft-2#craft-21: the open copy's path is said once, where a launch finds it, and copies itself
    expect(fact("Путь")).toBeNull();
    await user.click(within(places[1]).getByRole("button", { name: "Скопировать путь ~/.claude/skills/impeccable" }));
    expect(await navigator.clipboard.readText()).toBe("~/.claude/skills/impeccable");
    await user.click(within(places[0]).getByRole("link", { name: "shop" }));
    await waitFor(() => expect(probe.location?.search).toBe("?at=project:shop:skills/impeccable"));
  });

  test("p3-assess-craft-env → candidates: one project's own copy opens at the path its place names", async () => {
    const snap = await snapshotOf(fx);
    const shop = snap.sources.find((s) => s.id === "project:shop") as EnvSource;
    const path = `${shop.path}/.claude/skills/impeccable`;
    const alone = change(snap, "impeccable", { places: [{ who: "shop", path, chain: [], version: "навык 4.5.0", state: "outdated" }] });
    fx.answer((p) => (p === "/api/env" ? Promise.resolve(json(200, alone)) : null));
    try {
      await open("user:skills/impeccable");
      await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
      const link = within(fact("Где его находит запуск") as HTMLElement).getByRole("link");
      expect([link.textContent, link.getAttribute("href")]).toEqual([path, "/env?at=project:shop:skills/impeccable"]);
    } finally {
      fx.answer(null);
    }
  });

  test("p2-assess-craft-env#craft-6: a file the tree lists is asked for once, as a file — its entry comes from the folder the page already holds", async () => {
    const asked: string[] = [];
    fx.answer((path) => {
      if (path.startsWith("/api/env/")) asked.push(decodeURIComponent(path));
      return null;
    });
    try {
      await open("user:hooks/secret-guard.mjs");
      await waitFor(() => expect(document.querySelector("[data-slot=env-text]")).not.toBeNull());
      expect(asked.filter((p) => p.includes("secret-guard.mjs"))).toEqual(["/api/env/file?at=user:hooks/secret-guard.mjs"]);
      expect(asked.filter((p) => p === "/api/env/dir?at=user:hooks")).toHaveLength(1);
    } finally {
      fx.answer(null);
    }
  });

  test("p1-assess-craft-env#craft-3: every place keeps one dot slot on its first line, filled only where the place has a state, and a path breaks only after «/»", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Где его находит запуск")).toBeTruthy());
    await applyStylesheet();
    const items = within(fact("Где его находит запуск") as HTMLElement).getAllByRole("listitem");
    expect(items.map((li) => li.firstElementChild?.getAttribute("data-slot"))).toEqual(["dot-slot", "dot-slot"]);
    expect(items.map((li) => li.firstElementChild?.querySelector("[data-slot=dot]")?.getAttribute("data-tone") ?? null)).toEqual(["warning", "warning"]);
    for (const li of items) {
      expect(getComputedStyle(li).alignItems).toBe("flex-start");
      const slot = li.firstElementChild as HTMLElement;
      // the slot is the first line's 20 px box, the dot centred in it
      expect([getComputedStyle(slot).height, getComputedStyle(slot).alignSelf, getComputedStyle(slot).flexShrink]).toEqual(["20px", "auto", "0"]);
    }
    const path = items[0].querySelector("[data-slot=path]") as HTMLElement;
    expect(path.textContent).toBe("<проект>/.claude/skills/impeccable");
    expect(path.querySelectorAll("wbr")).toHaveLength(3);
    expect([...path.childNodes].map((n) => n.nodeName === "WBR" ? "|" : n.textContent).join("")).toBe("<проект>/|.claude/|skills/|impeccable");
    expect(getComputedStyle(path).wordBreak).not.toBe("break-all");
    // the copy's own path and each link hop break the same way
    const own = items[1].querySelector("[data-slot=path]") as HTMLElement;
    expect(own.querySelectorAll("wbr")).toHaveLength(3);
    expect(getComputedStyle(own).wordBreak).not.toBe("break-all");
    expect(fact("Ссылка ведёт в")?.querySelector("[data-slot=path] wbr")).not.toBeNull();
  });

  test("p1-assess-craft-env#craft-4: the opened document starts in the first viewport at 1440×900 and at 900×900 — the facts decided by least wait behind «Подробнее»", async () => {
    const user = userEvent.setup();
    await open("user:skills/impeccable");
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    await waitFor(() => expect(reader.textContent).toContain("impeccable — fixture skill."));
    const labels = () => [...reader.querySelectorAll("[data-slot=fact]")].filter((f) => !f.closest("[hidden]")).map((f) => f.querySelector("dt")?.textContent);
    expect(labels()).toEqual(["Что сделать", "Где его находит запуск", "Ссылка ведёт в"]);
    await applyStylesheet();
    const px = (v: string) => Number.parseFloat(v) || 0;
    const page = document.querySelector("[data-slot=env-page]") as HTMLElement;
    const header = page.querySelector("header") as HTMLElement;
    const browser = header.nextElementSibling as HTMLElement;
    const [title, list] = [...reader.children] as HTMLElement[];
    const rs = getComputedStyle(reader);
    // the document's top inside the reader: its padding, the title, the facts with «Подробнее», a gap before each
    const intoReader = px(rs.paddingTop) + flowHeight(title) + px(rs.rowGap) + flowHeight(list) + px(rs.rowGap);
    const top1440 = flowHeight(header) + px(getComputedStyle(browser).borderTopWidth) + intoReader;
    // p3-assess-craft-env#craft-4: the line that opens the tree is a row of the scale
    expect(flowHeight(document.querySelector("[data-slot=env-narrow]") as HTMLElement)).toBe(32);
    // at 900 the shell's 40 px band stands above, and the tree is the 32 px line over the reader
    const top900 =40 + flowHeight(header) + px(getComputedStyle(browser).borderTopWidth) + flowHeight(document.querySelector("[data-slot=env-narrow]") as HTMLElement) + intoReader;
    // the reader at 1440 is 1440 − the 320 px sidebar − two 24 px gutters − the 264 px rail and its 24 px; at 900,
    // 900 − two 16 px gutters. The widest label, then 16 px, then the value
    const values = (reader: number) => reader - Math.max(...labels().map((l) => textWidth(l ?? ""))) - 16 - 14;
    expect(values(900 - 32)).toBeGreaterThan(values(1440 - 320 - 48 - 264 - 24));
    // a place says both version scales (p2-assess-craft-env#craft-1), so the project copies' line may take two: each
    // line past a place's first moves the document 20 px down — its path in xs mono, the rest in sm (both err wide)
    const placeWidth = (li: HTMLElement) => {
      const path = li.querySelector("[data-slot=path]")?.textContent ?? "";
      return textWidth(path, { mono: true, size: 12 }) + textWidth((li.textContent ?? "").replace(path, ""));
    };
    const wrapped = (width: number) => within(reader).getAllByRole("listitem").reduce((n, li) => n + Math.ceil(placeWidth(li) / width) - 1, 0);
    // its first 24 px line inside the 900 px viewport
    expect(top1440 + 20 * wrapped(values(1440 - 320 - 48 - 264 - 24)) + 24).toBeLessThanOrEqual(900);
    expect(top900 + 20 * wrapped(values(900 - 32)) + 24).toBeLessThanOrEqual(900);
    // the header: identity 44 + three status rows + its padding — the six rows no longer stand while something waits
    expect(flowHeight(header)).toBe(12 + 44 + 3 * 28 + 8);
    await user.click(within(reader).getByRole("button", { name: "Подробнее" }));
    expect(labels()).toEqual(["Что сделать", "Где его находит запуск", "Ссылка ведёт в", "Программа", "Версия записана в", "В папке", "Изменён"]);
    // closed again, as the next test expects it
    await user.click(within(reader).getByRole("button", { name: "Подробнее" }));
  });

  test("p1-assess-craft-env#craft-7, craft-8, p2-assess-critic-improve#improve-13: the identity line is the title alone — no caption, no button the page presses itself; the status bar says the read's age alone: the tree shows its roots, their count told nothing (u29 distill)", async () => {
    await open("user:skills/impeccable");
    const title = document.querySelector("[data-slot=env-title]") as HTMLElement;
    const line = [...(title.parentElement?.children ?? [])] as HTMLElement[];
    expect(line).toEqual([title]);
    expect(screen.queryByRole("button", { name: /Перечитать/ })).toBeNull();
    expect(title.parentElement?.textContent).not.toContain("только чтение");
    const bar = document.querySelector("[data-slot=env-page] [data-slot=status-bar]") as HTMLElement;
    expect(bar.querySelector("[data-slot=shown]")).toBeNull();
    expect(bar.querySelector("[data-slot=age]")?.textContent).toMatch(/^обновлено /);
  });

  test("p1-assess-craft-env#craft-11: in the wide layout a node chosen in the tree is announced, and focus stays in the tree", async () => {
    const { probe } = await open("user:skills/impeccable");
    // p2-fix-critic-ui-sdk#code-11: ui-sdk's announcer says it; the page keeps no live region of its own
    const said = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");
    expect(document.querySelector("[data-slot=env-page] [aria-live]")).toBeNull();
    const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
    await waitFor(() => expect(rail.querySelector("[data-env-node='user:skills/find-skills']")).not.toBeNull());
    await userEvent.click(rail.querySelector("[data-env-node='user:skills/find-skills']") as HTMLElement);
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/find-skills"));
    await waitFor(() => expect(said()).toContain("Открыто: find-skills"));
    expect(rail.contains(document.activeElement)).toBe(true);
  });

  test("p1-review-critic-craft#craft-7, code-39: a failed check no other row shows leads with its state dot; a list the server sent empty reads «—»", async () => {
    const snap = (await (await fx.app.handle(new Request("http://127.0.0.1:4747/api/env"))).json()) as EnvSnapshot;
    const ai = snap.deps.find((d) => d.id === "ai-socket");
    Object.assign(ai ?? {}, { state: "broken", cause: "нет ~/bin/socket", places: [], checks: [{ name: "~/bin/socket есть", ok: false, cause: "нет файла" }] });
    fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(200, snap)) : null));
    try {
      await open("user:skills/ai-socket");
      // p4-review-critic-craft-2#craft-23: the header says it failed, so the check's own name reads true under it
      await waitFor(() => expect(fact("Проверки не пройдены")).toBeTruthy());
      const failed = within(fact("Проверки не пройдены") as HTMLElement).getByRole("listitem");
      expect(failed.textContent).toBe("~/bin/socket есть — нет файла");
      // the dot in the item's slot on its first line (p1-assess-craft-env#craft-3)
      expect(failed.firstElementChild?.getAttribute("data-slot")).toBe("dot-slot");
      expect(failed.firstElementChild?.firstElementChild?.getAttribute("data-slot")).toBe("dot");
      expect(failed.firstElementChild?.firstElementChild?.getAttribute("data-tone")).toBe("danger");
      expect(fact("Где его находит запуск")?.querySelector("[data-slot=dash]")).not.toBeNull();
    } finally {
      fx.answer(null);
    }
  });
});

describe("the tree", () => {
  test("p2-verdict-critic-craft-verdict#craft-1: a link reads «name ⇢», its whole target in the row's title; a link out of the roots does not open; a link to nothing has an amber dot", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(node("user:skills/impeccable")).not.toBeNull());
    // the target cut to the row's width told nothing the name did not («impeccable ⇢ /skills/i»): the row draws only
    // the mark, and the target stands whole in the title and in the reader's «Ссылка ведёт в»
    const link = node("user:skills/impeccable") as HTMLElement;
    expect(link.textContent?.trim()).toBe("impeccable⇢");
    expect(link.textContent).not.toContain("~/.agents");
    expect(link.querySelector("[data-slot=path]")).toBeNull();
    expect(link.title).toBe("impeccable ⇢ ~/.agents/skills/impeccable");
    expect(fact("Ссылка ведёт в")?.textContent).toContain("~/.agents/skills/impeccable");
    const outside = item("user:skills/outside") as HTMLElement;
    expect(outside.getAttribute("aria-expanded")).toBeNull();
    expect(node("user:skills/outside")?.title).toBe("outside — ссылка ведёт за пределы просматриваемых папок");
    expect(node("user:skills/dead")?.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    expect(node("user:skills/dead")?.textContent).toContain("⇢ ссылка никуда не ведёт");
    // a folder's dot entries are never rows
    expect(node("user:skills/.trash")).toBeNull();
  });

  test("j23 · one Tab stop; the focused row shows the full-strength pencil frame on its own row only", async () => {
    await open("user:skills/impeccable");
    const tree = screen.getAllByRole("tree", { name: "Папки окружения" })[0];
    await userEvent.click(screen.getByRole("heading", { level: 1 }));
    await userEvent.tab();
    // p1-review-critic-code-2#cand-24: bounded — the page's Tab stops before the tree are a few
    for (let stops = 0; stops < 20 && !tree.contains(document.activeElement); stops++) await userEvent.tab();
    expect(tree.contains(document.activeElement)).toBe(true);
    const focused = document.activeElement as HTMLElement;
    expect(focused.getAttribute("role")).toBe("treeitem");
    expect(focused.firstElementChild?.getAttribute("data-slot")).toBe("tree-label");
    // p1-verdict-critic-code-verdict#cand-2: the one form of a focused tree item, from marks.tsx
    for (const c of FOCUS_TREE_ROW.split(" ")) expect(focused.classList).toContain(c);
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).not.toBe(focused);
    expect(tree.contains(document.activeElement)).toBe(true);
  });

  test("p2-assess-craft-env#craft-2: each root says what it is in one word that reads alone — a config folder is an account's, «admin» is a project, not a group's head", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(node("source:user")).not.toBeNull());
    const roots = [...(document.querySelector("[data-slot=env-rail]")?.querySelectorAll<HTMLElement>("[data-env-node^='source:']") ?? [])];
    expect(roots.map((r) => r.textContent)).toEqual(["~/.claude· аккаунт", "~/.claude_work· аккаунт", "admin· проект", "bots· проект", "fsloop· проект", "shop· проект", "trigger· проект", "mattpocock-skills 1.3.2· плагин"]);
  });

  test("p2-assess-craft-env#craft-4: a press that folds the open address's folder leaves the reader where it is", async () => {
    const { probe } = await open("user:skills/impeccable");
    const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
    await waitFor(() => expect(rail.querySelector("[data-env-node='user:skills/impeccable']")).not.toBeNull());
    const skills = rail.querySelector("[data-env-node='user:skills']") as HTMLElement;
    const expanded = () => skills.closest("[data-slot=tree-item]")?.getAttribute("aria-expanded");
    expect(expanded()).toBe("true");
    await userEvent.click(skills);
    await waitFor(() => expect(expanded()).toBe("false"));
    expect(probe.location?.search).toBe("?at=user:skills/impeccable");
    expect(readerTitle()?.textContent).toBe("impeccable");
    // pressed again it opens, and — folding nothing that is read — opens in the reader too
    await userEvent.click(skills);
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills"));
    expect(expanded()).toBe("true");
  });

  test("p1-review-critic-code-2#cand-22: a placeholder row is never an address — a file named «x#more» is a node — and a folder's wait gives way to ui-sdk's abort", async () => {
    expect([isPlaceholder(placeholder("more", "user:skills")), isPlaceholder(placeholder("none", "source:project:fsloop")), isPlaceholder("user:skills/x#more"), isPlaceholder("source:user")]).toEqual([true, true, false, false]);
    const abort = new AbortController();
    let finish: () => void = () => {};
    const read = new Promise<void>((done) => (finish = done));
    const waited = abortable(read, abort.signal);
    abort.abort(new Error("expanded again"));
    await expect(waited).rejects.toThrow("expanded again");
    finish();
    await expect(abortable(Promise.resolve(), new AbortController().signal)).resolves.toBeUndefined();
  });

  test("p4-review-critic-craft-2#craft-18: an address opened from outside the tree brings its row into the tree's view, the focus left where it was; a row pressed in the tree stays where it stands", async () => {
    const view = { top: 100, bottom: 300 };
    const scroller = () => document.querySelector("[data-slot=env-rail] [data-slot=env-tree-scroll]") as HTMLElement;
    // fsloop's row lies past the view's end, find-skills' is cut by it
    const tops: Record<string, number> = { "project:fsloop:repo-skills/fsloop": 700, "user:skills/find-skills": 280 };
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.slot === "env-tree-scroll" ? view.top : (tops[this.dataset.envNode ?? ""] ?? 150) - (scroller()?.scrollTop ?? 0);
      const bottom = this.dataset.slot === "env-tree-scroll" ? view.bottom : top + 32;
      return { top, bottom, height: bottom - top, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    try {
      await open("user:skills/impeccable");
      await waitFor(() => expect(node("user:skills/find-skills")).not.toBeNull());
      expect(scroller().scrollTop).toBe(0);
      await userEvent.click(node("user:skills/find-skills") as HTMLElement);
      await waitFor(() => expect(readerTitle()?.textContent).toBe("find-skills"));
      expect(scroller().scrollTop).toBe(0);
      const link = within(depValue("fsloop") as HTMLElement).getByRole("link");
      await userEvent.click(link);
      // its foot, 732, comes to the view's end, 300, with 8 px of room
      await waitFor(() => expect(scroller().scrollTop).toBe(732 - 300 + 8));
      expect(document.activeElement).toBe(link);
    } finally {
      rects.mockRestore();
    }
  });

  /** What the server itself answers for `~/.claude/agents` when the disk refuses to list it. */
  const serverSays = (code: string) => {
    const refuse = (path: string) => {
      if (path.replace(/\\/g, "/").endsWith("/.claude/agents")) throw Object.assign(new Error(`${code}: made-up refusal`), { code });
      return nodeIo.list(path);
    };
    const { status, body } = createEnv({ home, configDir: null, roots: [projects], io: { read: nodeIo.read, list: refuse } }).dir("user:agents");
    return json(status, body);
  };

  test("p4-review-critic-craft-2#craft-26: the reader the press on an unread folder opens holds its cause and «Повторить», and reading it there clears the folder's row", async () => {
    let fail = true;
    fx.answer((path) => (fail && path.startsWith("/api/env/dir?at=user%3Aagents") ? Promise.resolve(serverSays("EACCES")) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const agents = node("user:agents") as HTMLElement;
      await userEvent.click(agents);
      const failed = await screen.findByRole("alert");
      expect(failed.textContent).toContain("Папка agents не прочитана: нет доступа");
      await waitFor(() => expect(agents.textContent).toBe("agentsне прочитана"));
      fail = false;
      await userEvent.click(within(failed).getByRole("button", { name: "Повторить" }));
      await waitFor(() => expect(fact("Путь")?.textContent).toBe("~/.claude/agents"));
      await waitFor(() => expect(agents.textContent).toBe("agents"));
    } finally {
      fx.answer(null);
    }
  });

  test("p4-review-critic-code#code-2: a folder the server says is gone, in the server's own words, is offered no «Повторить» — reading it again gives nothing", async () => {
    fx.answer((path) => (path.startsWith("/api/env/dir?at=user%3Aagents") ? Promise.resolve(serverSays("ENOENT")) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const agents = node("user:agents") as HTMLElement;
      await userEvent.click(agents);
      await waitFor(() => expect(document.querySelector("[data-slot=env-missing]")?.textContent).toBe("Папка agents не прочитана — папки больше нет"));
      expect(screen.queryByRole("button", { name: "Повторить" })).toBeNull();
      expect(agents.title).toBe("~/.claude/agents — Папка не прочитана: папки больше нет");
    } finally {
      fx.answer(null);
    }
  });

  test("a folder loads when it first opens; a failed load says why, and opening it again retries", async () => {
    let fail = true;
    fx.answer((path) => (fail && path.startsWith("/api/env/dir?at=user%3Aagents") ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EIO: диск не ответил" })) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const agents = node("user:agents") as HTMLElement;
      await userEvent.click(agents);
      // p4-review-critic-craft-2#craft-26: the row says what is wrong after its name; the cause is whole in its title, and
      // the reader the same press opens holds it with «Повторить»
      await waitFor(() => expect(agents.textContent).toBe("agentsне прочитана"));
      expect(agents.getAttribute("data-failed")).not.toBeNull();
      expect(agents.title).toBe("~/.claude/agents — Папка не прочитана: EIO: диск не ответил");
      expect(agents.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
      fail = false;
      await userEvent.click(agents);
      await waitFor(() => expect(node("user:agents/reviewer.md")).not.toBeNull());
      expect(agents.textContent).not.toContain("не прочитана");
    } finally {
      fx.answer(null);
    }
  });

  test("p4-review-critic-craft-2#craft-26: in the 264 px rail a third-level folder that did not read keeps its whole name — «не прочитана» gives its room first", async () => {
    fx.answer((path) => (path.startsWith("/api/env/dir?at=user%3Askills%2Ffsloop-audit") ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EIO: диск не ответил" })) : null));
    try {
      await open("user:skills/impeccable");
      await waitFor(() => expect(node("user:skills/fsloop-audit")).not.toBeNull());
      const folder = node("user:skills/fsloop-audit") as HTMLElement;
      await userEvent.click(folder);
      await waitFor(() => expect(folder.textContent).toContain("не прочитана"));
      await applyStylesheet();
      const name = [...folder.querySelectorAll("span")].find((el) => el.textContent === "fsloop-audit") as HTMLElement;
      const row = name.parentElement as HTMLElement;
      // the rail less its border and scrollbar, the margin, a third level's indent and the row's end
      const room = 264 - 1 - 15 - 24 - 36 - 12;
      const widths = flexRow(row, room);
      expect(widths.get(name)).toBe(contentWidth(name));
      expect([...widths.values()].reduce((a, b) => a + b, 0) + 4 * (widths.size - 1)).toBeLessThanOrEqual(room + 0.01);
    } finally {
      fx.answer(null);
    }
  });

  test("p3-assess-craft-env#craft-2: a folder read once whose new read failed is read again when it is opened again", async () => {
    let fail = false;
    fx.answer((path) => (fail && path.startsWith("/api/env/dir?at=user%3Askills") ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EACCES" })) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
      const skills = rail.querySelector("[data-env-node='user:skills']") as HTMLElement;
      await userEvent.click(skills);
      await waitFor(() => expect(rail.querySelector("[data-env-node='user:skills/notes']")).not.toBeNull());
      fail = true;
      act(() => void window.dispatchEvent(new Event("focus")));
      await waitFor(() => expect(skills.textContent).toContain("не прочитана"));
      fail = false;
      await userEvent.click(skills);
      await userEvent.click(skills);
      await waitFor(() => expect(skills.textContent).not.toContain("не прочитана"));
    } finally {
      fx.answer(null);
    }
  });

  test("a folder the server no longer finds, with no cause of its own, reads the same words in its title", async () => {
    fx.answer((path) => (path.startsWith("/api/env/dir?at=user%3Aagents") ? Promise.resolve(json(404, { error: "Папка agents не найдена" })) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const agents = node("user:agents") as HTMLElement;
      await userEvent.click(agents);
      await waitFor(() => expect(agents.textContent).toBe("agentsне прочитана"));
      expect(agents.title).toBe("~/.claude/agents — Папка не прочитана: папки больше нет");
    } finally {
      fx.answer(null);
    }
  });

  test("p4 «The cue of rows past a list's edge»: the tree's scroller marks its bottom edge while rows run past it", async () => {
    await open("user:skills/impeccable");
    const scroller = document.querySelector("[data-slot=env-tree-scroll]") as HTMLElement;
    expect(scroller.parentElement?.querySelector(":scope > [data-slot=overflow-cue]")?.getAttribute("data-cue-edge")).toBe("bottom");
    expect(within(document.querySelector("[data-slot=env-narrow]") as HTMLElement).getByRole("button", { name: "Папки окружения: ~/.claude / skills / impeccable" })).toBeInTheDocument();
  });
});

describe("the reader", () => {
  test("markdown as running text, masked, with «Скрыто значений: 2»", async () => {
    await open("user:skills/notes/README.md");
    expect(readerTitle()?.textContent).toBe("README.md");
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    await waitFor(() => expect(reader.textContent).toContain("The old key was"));
    expect(reader.textContent).not.toContain(ENV_PLANTED.skAnt);
    expect(reader.textContent).not.toContain(ENV_PLANTED.ghp);
    expect(reader.textContent).toContain("••••••");
    const masked = [...reader.querySelectorAll("[data-slot=fact]")].find((f) => f.querySelector("dt")?.textContent === "Скрыто значений");
    expect(masked?.querySelector("dd")?.textContent).toBe("2 — похожи на ключи и токены");
  });

  test("p4-review-critic-craft-3#craft-25: a markdown file is a document read whole, as the final report — its prose stops at the measure, and nothing holds its tables to it", async () => {
    await open("user:skills/notes/README.md");
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    await waitFor(() => expect(reader.textContent).toContain("The old key was"));
    const text = reader.querySelector("[data-slot=running-text]") as HTMLElement;
    expect(text).not.toHaveClass("max-w-measure");
    expect(text.querySelector("p")).toHaveClass("max-w-measure");
  });

  test("any other text as one mono block; a binary file and a cut one say so", async () => {
    const view = await open("user:hooks/secret-guard.mjs");
    await waitFor(() => expect(document.querySelector("[data-slot=env-text]")?.textContent).toBe("// keeps stored values out of the transcript\n"));
    // p4-review-critic-craft-2#craft-29: the box is a Tab stop while it scrolls, so it has a name; its end edge is marked
    const box = screen.getByRole("region", { name: "secret-guard.mjs" });
    expect(box.getAttribute("data-slot")).toBe("env-text");
    expect(box.parentElement?.querySelector(":scope > [data-slot=overflow-cue]")?.getAttribute("data-cue-edge")).toBe("end");
    view.unmount();
    const binary = await open("project:shop:skills/impeccable/scripts/impeccable.exe");
    await waitFor(() => expect(screen.getByText("Двоичный файл, 72 Б — не показывается")).toBeInTheDocument());
    binary.unmount();
    await open("user:skills/impeccable/scripts/data/font-index.json");
    await waitFor(() => expect(screen.getByText(/^Показаны первые 256 КБ из /)).toBeInTheDocument());
  });

  test("a refused file says why and where its fact went; a missing one names itself", async () => {
    const view = await open("user:hooks/worklog/sync.log");
    await waitFor(() => expect(document.querySelector("[data-slot=env-refused]")?.textContent).toBe("sync.log не показывается: в журналах и логах бывают ключи и переписка сессий"));
    expect(document.body.textContent).not.toContain(ENV_PLANTED.sessions);
    view.unmount();
    await open("user:hooks/none.md");
    await waitFor(() => expect(document.querySelector("[data-slot=env-missing]")?.textContent).toMatch(/^Файл none\.md не найден/));
  });

  test("the hooks registry: grouped by settings file, a missing script with its amber dot", async () => {
    await open("hooks");
    expect(readerTitle()?.textContent).toBe("Хуки настроек");
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    expect(within(reader).getByRole("heading", { name: /~\/\.claude\/settings\.local\.json/ })).toBeInTheDocument();
    const missing = within(reader).getAllByText("~/.claude/skills/impeccable/scripts/hook.mjs");
    expect(missing).toHaveLength(2);
    const row = missing[0].closest("[data-slot=list-row]") as HTMLElement;
    expect(row.textContent).toContain("не найден");
    expect(row.textContent).toContain("PostToolUse · инструменты Edit|Write");
    expect(row.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    // p1-fix-f2-implement#open-2: the row draws its own rule, no caller adds one
    expect(row.className).not.toContain("border-border");
    const found = within(reader).getByText("~/.claude/hooks/fsloop/spike-guard.mjs").closest("a");
    expect(found?.getAttribute("href")).toBe("/env?at=user:hooks/fsloop/spike-guard.mjs");
    // the state says what a missing script does, not that the hook works, and what clears it; the rows below name the script
    expect(fact("Состояние")?.textContent).toBe("скрипта нет на месте, и на своих событиях хук завершается ошибкой · верните скрипт или уберите его хук из файла настроек");
    // the status bar already says when the environment was read; the one failed check is the registry's amber row, so
    // no count repeats it (p1-assess-craft-env#craft-6)
    expect([...reader.querySelectorAll("[data-slot=fact] dt")].map((d) => d.textContent)).toEqual(["Состояние"]);
    // p1-assess-craft-env#cand-7: the caption tells these hooks from the tree's `hooks` folders
    expect(reader.querySelector("[data-slot=env-hooks-caption]")?.textContent).toBe("Скрипты, которые Claude Code запускает на событиях агента, — по файлам настроек, где они записаны, а не по папкам hooks");
    // u29 distill: a script in its place says nothing, and an event that has no tools names none
    const guard = within(reader).getByText("~/.claude/hooks/fsloop/spike-guard.mjs").closest("[data-slot=list-row]") as HTMLElement;
    expect(guard.textContent).toBe("~/.claude/hooks/fsloop/spike-guard.mjsPreToolUse · инструменты Bash|PowerShell");
    const notify = within(reader).getByText("~/.claude/hooks/notify.ps1").closest("[data-slot=list-row]") as HTMLElement;
    expect(notify.textContent).toBe("~/.claude/hooks/notify.ps1Notification");
  });

  test("p4-review-critic-craft-2#craft-27, craft-19: a hook's row copies its script's path from its menu; a missing script's row takes no hover ground, for it opens nothing; a found one's opens it and moves focus to its title", async () => {
    const user = userEvent.setup();
    await open("hooks");
    const reader = document.querySelector("[data-slot=env-reader]") as HTMLElement;
    const rowOf = (text: string) => within(reader).getAllByText(text)[0].closest("[data-slot=list-row]") as HTMLElement;
    const missing = rowOf("~/.claude/skills/impeccable/scripts/hook.mjs");
    const found = rowOf("~/.claude/hooks/fsloop/spike-guard.mjs");
    expect([missing.classList.contains("hover:bg-muted"), found.classList.contains("hover:bg-muted")]).toEqual([false, true]);
    fireEvent.contextMenu(missing);
    await user.click(await screen.findByRole("menuitem", { name: "Скопировать путь" }));
    expect(await navigator.clipboard.readText()).toBe("~/.claude/skills/impeccable/scripts/hook.mjs");
    await user.click(rowOf("~/.claude/hooks/fsloop/spike-guard.mjs"));
    await waitFor(() => expect(readerTitle()?.textContent).toBe("spike-guard.mjs"));
    expect(document.activeElement).toBe(readerTitle());
  });

  test("p4-review-critic-runtime#runtime-1: hooks that name no script file — the registry says why it lists none, never that there are no hooks", async () => {
    const snap = await snapshotOf(fx);
    const none = { ...change(snap, "hooks", { state: "scriptless", cause: "3 хука без пути к файлу скрипта", step: null, places: [], checks: [] }), hooks: [] };
    fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(200, none)) : null));
    try {
      await open("hooks");
      expect(depValue("hooks")?.textContent).toBe("не проверены · 3 хука без пути к файлу скрипта");
      expect(document.querySelector("[data-slot=env-no-hooks]")).toBeNull();
      expect(fact("Состояние")?.textContent).toBe("fsloopUI проверяет только хуки, в команде которых есть путь к файлу скрипта");
    } finally {
      fx.answer(null);
    }
  });

  test("p3-assess-craft-env#craft-3: no hook registered — what is left unprotected, the command that sets the hook and the settings file it goes to; a settings file that was not read is no «нет хуков»", async () => {
    const snap = await snapshotOf(fx);
    const none: EnvSnapshot = { ...change(snap, "hooks", { state: "noHooks", cause: null, step: "запустите `node install.mjs` в репозитории fsloop", places: [], checks: [] }), hooks: [] };
    const said = () => document.querySelector("[data-slot=env-no-hooks]");
    let served = none;
    fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(200, served)) : null));
    try {
      const view = await open("hooks");
      expect(said()?.textContent).toBe(
        "Ни в одном файле настроек нет хуков, и команда агента может случайно скопировать или удалить сессии входа в сервисы, которые прогоны сохранили в .claude/fsloop/spike проекта. Запустите node install.mjs в репозитории fsloop: он запишет хук, который это запрещает, в ~/.claude/settings.json.",
      );
      expect(said()?.textContent).not.toMatch(/spike-guard/);
      expect(depValue("hooks")?.textContent).toBe("нет ни одного");
      // the empty state holds the meaning and the step, so no «Состояние» says them a second time (`ux 2`)
      expect(fact("Состояние")).toBeNull();
      view.unmount();
      const unread = { name: "~/.claude/settings.json: прочитан", ok: false, cause: "EACCES" };
      served = change(none, "hooks", { state: "broken", checks: [unread] });
      await open("hooks");
      await waitFor(() => expect(fact("Проверки не пройдены")?.textContent).toContain("EACCES"));
      expect(said()).toBeNull();
    } finally {
      fx.answer(null);
    }
  });
});

describe("p2-assess-critic-improve#improve-13: the environment read again by the page itself", () => {
  /** The tab hidden behind a terminal, then shown again. */
  const tabBack = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));

  test("on entering /env and when the tab comes back; a read while one runs is not a second read, and the values change in place", async () => {
    let reads = 0;
    let release: () => void = () => {};
    let hold: Promise<void> | null = null;
    fx.answer((path) => {
      if (path !== "/api/env") return null;
      reads += 1;
      return hold ? hold.then(() => fx.app.handle(new Request("http://127.0.0.1:4747/api/env"))) : null;
    });
    try {
      renderShell(fx.transport, { path: "/" });
      await waitFor(() => expect(within(footRow()).getByText("2 проблемы")).toBeInTheDocument());
      expect(reads).toBe(1);
      await userEvent.click(footRow());
      await waitFor(() => expect(readerTitle()?.textContent).toBe("impeccable"));
      await waitFor(() => expect(reads).toBe(2));
      const before = depValue("impeccable");
      hold = new Promise<void>((done) => (release = done));
      tabBack();
      tabBack();
      act(() => void window.dispatchEvent(new Event("focus")));
      expect(reads).toBe(3);
      act(() => release());
      hold = null;
      await waitFor(() => expect(document.querySelector("[data-slot=env-reader]")).not.toBeNull());
      expect(depValue("impeccable")).toBe(before);
      tabBack();
      await waitFor(() => expect(reads).toBe(4));
    } finally {
      fx.answer(null);
    }
  });

  test("a failed re-read keeps what was read and says so, with «Повторить»", async () => {
    await open("user:skills/impeccable");
    fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EACCES" })) : null));
    try {
      tabBack();
      const failed = await screen.findByRole("alert");
      expect(failed.textContent).toContain("Окружение не прочитано: EACCES");
      expect(within(failed).getByRole("button", { name: "Повторить" })).toBeInTheDocument();
      expect(depValue("impeccable")?.textContent).toMatch(/^устарел/);
    } finally {
      fx.answer(null);
    }
  });
});

describe("p3-assess-craft-env#craft-1: the page holds still while the machine changes under it", () => {
  const windowBack = () => act(() => void window.dispatchEvent(new Event("focus")));
  /** Serves `snap` as the environment from now on. */
  const serve = (snap: EnvSnapshot) => fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(200, snap)) : null));
  const inPlace = { state: "installed", cause: null, step: null } as const;

  test("the status rows the page opened with stay, their dots and values new — a part that breaks says so in the folded line —, through a press in the tree, until the page is entered again (design-1, design-2)", async () => {
    const snap = await snapshotOf(fx);
    try {
      await open("user:skills/impeccable");
      const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
      await waitFor(() => expect(rail.querySelector("[data-env-node='user:skills/find-skills']")).not.toBeNull());
      const opened = ["impeccable", "Хуки настроек", "Установлены"];
      const dots = () => [...document.querySelectorAll("[data-slot=env-status] [data-slot=list-margin]")].map((m) => m.querySelector("[data-slot=dot]")?.getAttribute("data-tone"));
      const treeTop = () => flowHeight(document.querySelector("[data-slot=env-page] > header") as HTMLElement);
      expect(statusRows()).toEqual(opened);
      await applyStylesheet();
      const top = treeTop();
      serve(change(change(change(snap, "impeccable", { ...inPlace, version: "навык 4.10.0" }), "hooks", inPlace), "ui-sdk", { state: "broken", cause: "fsloop: нет SKILL.md" }));
      windowBack();
      await waitFor(() => expect(depValue("impeccable")?.textContent).toBe("установлен · навык 4.10.0"));
      expect(statusRows()).toEqual(opened);
      expect(dots()).toEqual(["success", "success", "danger"]);
      const folded = document.querySelector("[data-slot=env-status] [data-slot=fact]:last-child dd") as HTMLElement;
      expect(folded.textContent).toBe("fsloop · mattpocock-skills · ui-sdk — сломан · ai-socket");
      expect(treeTop()).toBe(top);
      await userEvent.click(rail.querySelector("[data-env-node='user:skills/find-skills']") as HTMLElement);
      await waitFor(() => expect(readerTitle()?.textContent).toBe("find-skills"));
      expect(statusRows()).toEqual(opened);
      expect(treeTop()).toBe(top);
      // entered again from the sidebar's foot row: the rows follow what the machine holds now
      await userEvent.click(footRow());
      await waitFor(() => expect(statusRows()).toEqual(["ui-sdk", "Установлены"]));
    } finally {
      fx.answer(null);
    }
  });

  test("p4-review-critic-craft-2#craft-5: entered over an older read, the page draws one set of status rows, roots and folder rows, before and after the answer to its own read — a part fixed just before turns green in its own row; entered again, it draws what that read brought", async () => {
    const snap = await snapshotOf(fx);
    const project: EnvSource = { id: "project:aaa", kind: "project", label: "aaa", path: "~/dev/aaa", configEnv: false, folders: [] };
    const fixed = { ...change(snap, "impeccable", inPlace), sources: [project, ...snap.sources] };
    /** `~/.claude/skills` as a terminal left it: a new folder, and impeccable's link made again. */
    const skills = async () => {
      const dir = (await (await fx.app.handle(new Request("http://127.0.0.1:4747/api/env/dir?at=user%3Askills"))).json()) as EnvDir;
      const entries = dir.entries.map((e) => (e.name === "impeccable" ? { ...e, mtime: "2026-01-05T09:00:00.000Z" } : e));
      return json(200, { ...dir, entries: [{ ...entries[0], name: "aaa-new" }, ...entries] });
    };
    const roots = () => [...document.querySelectorAll<HTMLElement>("[data-slot=env-rail] [data-env-node]")].map((n) => n.dataset.envNode);
    writePref("fold:env", true);
    try {
      await open("user:skills/impeccable");
      await waitFor(() => expect(node("user:skills/find-skills")).not.toBeNull());
      const [status, tree] = [statusRows(), roots()];
      expect(status).toEqual(["impeccable", "Хуки настроек", "Установлены"]);
      // fixed in a terminal beside the window: no focus came back, the press on the foot row is the first the page hears
      fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(200, fixed)) : path === "/api/env/dir?at=user%3Askills" ? skills() : null));
      await userEvent.click(footRow());
      // both answers are on the page: the status row's value, and the folder's new listing, which dates the open link
      await waitFor(() => expect(depValue("impeccable")?.textContent).toMatch(/^установлен/));
      await waitFor(() => expect(fact("Изменён")?.textContent).toMatch(/^05\.01/));
      expect(statusRows()).toEqual(status);
      expect(roots()).toEqual(tree);
      await userEvent.click(footRow());
      await waitFor(() => expect(statusRows()).toEqual(["Хуки настроек", "Установлены"]));
      await userEvent.click(within(depValue("impeccable") as HTMLElement).getByRole("link"));
      await waitFor(() => expect(node("user:skills/aaa-new")).not.toBeNull());
      expect(node("source:project:aaa")).not.toBeNull();
    } finally {
      fx.answer(null);
    }
  });

  test("the reader's rows stay with the address:«Версия» of a folded part, whatever the fold would be now, «—» once it is gone", async () => {
    const snap = await snapshotOf(fx);
    try {
      await open("project:fsloop:repo-skills/fsloop");
      const rows = ["Где его находит запуск", "Версия"];
      await waitFor(() => expect(readerRows()).toEqual(rows));
      const calm = change(change(snap, "impeccable", inPlace), "hooks", inPlace);
      serve(change(calm, "fsloop", { version: "коммит b71c02e" }));
      windowBack();
      await waitFor(() => expect(fact("Версия")?.textContent).toBe("коммит b71c02e"));
      expect(readerRows()).toEqual(rows);
      serve(change(calm, "fsloop", { version: null }));
      windowBack();
      await waitFor(() => expect(fact("Версия")?.querySelector("[data-slot=dash]")).not.toBeNull());
      expect(readerRows()).toEqual(rows);
    } finally {
      fx.answer(null);
    }
  });

  test("p4-review-critic-craft-2#craft-23: «Проверки не пройдены» of a reader opened with a failed check reads «—» once it passes, in its place; opened again, it is gone", async () => {
    const snap = await snapshotOf(fx);
    const check = { name: "~/bin/socket есть", ok: false, cause: "нет файла" };
    serve(change(snap, "ai-socket", { state: "broken", cause: "нет ~/bin/socket", checks: [check] }));
    try {
      await open("user:skills/ai-socket");
      await waitFor(() => expect(fact("Проверки не пройдены")?.textContent).toBe("~/bin/socket есть — нет файла"));
      serve(change(snap, "ai-socket", { checks: [{ ...check, ok: true, cause: null }] }));
      windowBack();
      await waitFor(() => expect(fact("Проверки не пройдены")?.querySelector("[data-slot=dash]")).not.toBeNull());
      const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
      await userEvent.click(rail.querySelector("[data-env-node='user:skills/find-skills']") as HTMLElement);
      await waitFor(() => expect(readerTitle()?.textContent).toBe("find-skills"));
      await userEvent.click(rail.querySelector("[data-env-node='user:skills/ai-socket']") as HTMLElement);
      await waitFor(() => expect(fact("Где его находит запуск")).not.toBeNull());
      expect(fact("Проверки не пройдены")).toBeNull();
    } finally {
      fx.answer(null);
    }
  });

  test("the tree's rows hold through the page's own re-read: a file added or gone in an open folder, a new root — nothing moves; the gone file answers in the reader; the folder opened again, and the page entered again, show the disk", async () => {
    const agents = join(home, ".claude", "agents");
    const [added, gone, team] = [join(agents, "added.md"), join(agents, "gone.md"), join(agents, "team")];
    writeFileSync(gone, "# Gone\n");
    mkdirSync(team);
    writePref("fold:env", true);
    const snap = await snapshotOf(fx);
    let served: EnvSnapshot | null = null;
    fx.answer((path) => (path === "/api/env" && served ? Promise.resolve(json(200, served)) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
      const row = (at: string) => rail.querySelector<HTMLElement>(`[data-env-node='${at}']`);
      const rows = () => [...rail.querySelectorAll<HTMLElement>("[data-env-node]")].filter((n) => !n.closest("[hidden]")).map((n) => n.dataset.envNode);
      await userEvent.click(row("user:agents") as HTMLElement);
      await waitFor(() => expect(row("user:agents/gone.md")).not.toBeNull());
      await userEvent.click(row("user:agents/team") as HTMLElement);
      await waitFor(() => expect(readerTitle()?.textContent).toBe("team"));
      const before = rows();
      // the tree as it stands: every row 32 px, so the same rows in the same order are the same offsets
      writeFileSync(added, "# Added\n");
      rmSync(gone);
      utimesSync(team, new Date("2026-01-05T09:00:00Z"), new Date("2026-01-05T09:00:00Z"));
      served ={ ...snap, sources: [{ id: "project:aaa", kind: "project", label: "aaa", path: "~/dev/aaa", configEnv: false, folders: [] }, ...snap.sources] };
      windowBack();
      // the folder's new listing is on the page: it alone dates the folder the reader holds (p4-review-critic-code#code-4)
      await waitFor(() => expect(fact("Изменён")?.textContent).toMatch(/^05\.01/));
      expect(rows()).toEqual(before);
      await userEvent.click(row("user:agents/gone.md") as HTMLElement);
      await waitFor(() => expect(document.querySelector("[data-slot=env-missing]")?.textContent).toBe("Файл gone.md не найден"));
      expect(rows()).toEqual(before);
      // the operator folds the folder and opens it again: its rows are the disk's
      await userEvent.click(row("user:agents") as HTMLElement);
      await userEvent.click(row("user:agents") as HTMLElement);
      await waitFor(() => expect(row("user:agents/added.md")).not.toBeNull());
      expect(row("user:agents/gone.md")).toBeNull();
      expect(row("source:project:aaa")).toBeNull();
      // entered again: the new root is there; the folder's rows are its last listing, and what the disk lost since shows
      // at the next entry, once this one's own read has answered (p4-review-critic-craft-2#craft-5)
      rmSync(added);
      await userEvent.click(footRow());
      await waitFor(() => expect(node("source:project:aaa")).not.toBeNull());
      await waitFor(() => expect(node("user:agents/reviewer.md")).not.toBeNull());
      await waitFor(async () => {
        await userEvent.click(footRow());
        expect(node("user:agents/reviewer.md")).not.toBeNull();
        expect(node("user:agents/added.md")).toBeNull();
      });
    } finally {
      fx.answer(null);
      rmSync(added, { force: true });
      rmSync(gone, { force: true });
      rmSync(team, { recursive: true, force: true });
    }
  });

  test("the reader's fact block keeps the height it opened with while its values shorten; the operator's «Подробнее» and a new address let it go", async () => {
    const sizes = observeResizes();
    let height = 200;
    const spies = [
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => height),
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(700),
    ];
    const snap = await snapshotOf(fx);
    const block = () => (document.querySelector("[data-slot=env-reader] [data-slot=fact-list]")?.parentElement as HTMLElement).style.minHeight;
    try {
      await open("user:skills/impeccable");
      sizes.report();
      expect(block()).toBe("200px");
      serve(change(snap, "impeccable", { ...inPlace, places: [] }));
      windowBack();
      await waitFor(() => expect(depValue("impeccable")?.textContent).toMatch(/^установлен/));
      height = 140;
      sizes.report();
      expect(block()).toBe("200px");
      height = 220;
      await userEvent.click(screen.getByRole("button", { name: "Подробнее" }));
      sizes.report();
      expect(block()).toBe("220px");
      await userEvent.click(screen.getByRole("button", { name: "Подробнее" }));
      height = 60;
      const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
      await userEvent.click(rail.querySelector("[data-env-node='user:skills/find-skills']") as HTMLElement);
      await waitFor(() => expect(readerTitle()?.textContent).toBe("find-skills"));
      sizes.report();
      expect(block()).toBe("60px");
    } finally {
      fx.answer(null);
      for (const spy of spies) spy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  test("the hooks registry keeps the rows it opened with:a hook taken out of its settings file reads «убран» where it stood", async () => {
    const snap = await snapshotOf(fx);
    try {
      await open("hooks");
      const rows = () => [...document.querySelectorAll<HTMLElement>("[data-slot=env-reader] [data-slot=list-row]")];
      const before = rows().length;
      serve({ ...change(snap, "hooks", inPlace), hooks: snap.hooks.filter((h) => h.exists) });
      windowBack();
      await waitFor(() => expect(depValue("hooks")?.textContent).toBe("установлен"));
      expect(rows()).toHaveLength(before);
      const gone = rows().filter((r) => r.textContent?.includes("impeccable/scripts/hook.mjs"));
      expect(gone.map((r) => [r.textContent?.includes("убран"), r.querySelector("[data-slot=dot]")])).toEqual([
        [true, null],
        [true, null],
      ]);
    } finally {
      fx.answer(null);
    }
  });
});

describe("narrow, and the history", () => {
  test("below 52 rem the tree lives in a popover whose trigger reads the open path; a choice closes it and focuses the reader's title", async () => {
    const { probe } = await open("user:skills/impeccable");
    const trigger = within(document.querySelector("[data-slot=env-narrow]") as HTMLElement).getByRole("button");
    expect(trigger.textContent).toBe("~/.claude / skills / impeccable");
    await waitFor(() => expect(node("user:skills/impeccable")).not.toBeNull());
    // p1-review-critic-code-2#code-51: the popover's tree reads the folders the page already holds
    const reads: string[] = [];
    fx.answer((path) => {
      if (path.startsWith("/api/env/dir")) reads.push(path);
      return null;
    });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText("Загрузка…")).toBeNull();
    await waitFor(() => expect(within(dialog).getAllByRole("treeitem").length).toBeGreaterThan(3));
    fx.answer(null);
    expect(reads).toEqual([]);
    const notes = [...dialog.querySelectorAll<HTMLElement>("[data-env-node='user:skills/find-skills']")][0];
    await userEvent.click(notes);
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/find-skills"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(readerTitle()));
  });

  test("p2-verdict-critic-craft-verdict#craft-2: a node chosen in the narrow popover is not announced — focus lands on the reader's title, which says it; one chosen in the wide tree still is", async () => {
    const { probe } = await open("user:skills/impeccable");
    // every text handed to ui-sdk's announcer while this test runs: its region keeps only the last one, 100 ms late
    vi.mocked(announce).mockClear();
    const heard = () => vi.mocked(announce).mock.calls.map(([text]) => text).join(" ");
    await userEvent.click(within(document.querySelector("[data-slot=env-narrow]") as HTMLElement).getByRole("button"));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.querySelector("[data-env-node='user:skills/ai-socket']")).not.toBeNull());
    await userEvent.click(dialog.querySelector("[data-env-node='user:skills/ai-socket']") as HTMLElement);
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/ai-socket"));
    await waitFor(() => expect(document.activeElement).toBe(readerTitle()));
    // the wide tree's choice is announced after it, so the narrow one had its time to be heard
    const rail = document.querySelector("[data-slot=env-rail]") as HTMLElement;
    await userEvent.click(rail.querySelector("[data-env-node='user:skills/fsloop-audit']") as HTMLElement);
    await waitFor(() => expect(heard()).toContain("Открыто: fsloop-audit"));
    expect(heard()).not.toContain("ai-socket");
  });

  test("p2-verdict-critic-craft-verdict-4#craft-verdict-4: after a popover pick, Back and Forward are each announced — only the pick itself is not", async () => {
    const { probe } = await open("user:skills/impeccable");
    vi.mocked(announce).mockClear();
    const heard = () => vi.mocked(announce).mock.calls.map(([text]) => text);
    await userEvent.click(within(document.querySelector("[data-slot=env-narrow]") as HTMLElement).getByRole("button"));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.querySelector("[data-env-node='user:skills/ai-socket']")).not.toBeNull());
    await userEvent.click(dialog.querySelector("[data-env-node='user:skills/ai-socket']") as HTMLElement);
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/ai-socket"));
    await waitFor(() => expect(document.activeElement).toBe(readerTitle()));
    act(() => probe.navigate?.(-1));
    await waitFor(() => expect(heard()).toContain("Открыто: impeccable"));
    act(() => probe.navigate?.(1));
    await waitFor(() => expect(heard()).toContain("Открыто: ai-socket"));
  });

  test("Back and Forward restore the address", async () => {
    const { probe } = await open("user:skills/impeccable");
    await userEvent.click(within(depValue("hooks") as HTMLElement).getByRole("link"));
    await waitFor(() => expect(readerTitle()?.textContent).toBe("Хуки настроек"));
    act(() => probe.navigate?.(-1));
    await waitFor(() => expect(readerTitle()?.textContent).toBe("impeccable"));
    act(() => probe.navigate?.(1));
    await waitFor(() => expect(readerTitle()?.textContent).toBe("Хуки настроек"));
  });
});

describe("p1-review-critic-code-2#code-50: the tree's row menu", () => {
  test("its header is the node's name, its whole path in the title — never the internal address", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(node("user:skills/impeccable")).not.toBeNull());
    fireEvent.contextMenu(node("user:skills/impeccable") as HTMLElement);
    const header = await waitFor(() => document.querySelector<HTMLElement>("[data-slot=menu-header]") as HTMLElement);
    expect(header.textContent).toBe("impeccable");
    expect(header.title).toBe("~/.claude/skills/impeccable");
    expect(screen.getByRole("menu").getAttribute("aria-label")).toBe("impeccable");
  });
});

describe("p1-review-critic-code-2#code-11, code-33: the page's words, at their widest real input", () => {
  const SOURCES: EnvSource[] = [
    { id: "user", kind: "user", label: "~/.claude", path: "~/.claude", configEnv: false, folders: [{ key: "skills", label: "skills" }] },
    { id: "project:fsloop", kind: "project", label: "fsloop", path: "~/dev/fsloop", configEnv: false, folders: [{ key: "repo-skills", label: "skills" }] },
  ];

  test("an address resolves once, for the narrow trigger and for the path on disk", () => {
    expect(resolveAt("project:fsloop:repo-skills/fsloop/SKILL.md", SOURCES)).toEqual({ source: SOURCES[1], folder: "skills", rest: ["fsloop", "SKILL.md"] });
    expect(resolveAt("project:shop:skills/x", SOURCES)).toBeNull();
    expect(resolveAt("hooks", SOURCES)).toBeNull();
    expect(openPath("project:fsloop:repo-skills/fsloop/SKILL.md", SOURCES)).toBe("fsloop / skills / fsloop / SKILL.md");
    expect(displayPath("project:fsloop:repo-skills/fsloop/SKILL.md", SOURCES)).toBe("~/dev/fsloop/skills/fsloop/SKILL.md");
    expect(openPath("project:shop:skills/x", SOURCES)).toBe("project:shop:skills/x");
    expect(displayPath("project:shop:skills/x", SOURCES)).toBeNull();
  });

  test("a path on disk is an address where a source holds it — a project's «.claude/skills» under its key — and none where it does not", () => {
    const sources: EnvSource[] = [...SOURCES, { id: "project:shop", kind: "project", label: "shop", path: "~/dev/shop", configEnv: false, folders: [{ key: "skills", label: ".claude/skills" }] }];
    expect(addressOf("~/dev/shop/.claude/skills/impeccable", sources)).toBe("project:shop:skills/impeccable");
    expect(addressOf("~/dev/fsloop/skills", sources)).toBe("project:fsloop:repo-skills");
    expect(addressOf("~/.claude/skills-old/x", sources)).toBeNull();
    expect(addressOf("~/.agents/skills/impeccable", sources)).toBeNull();
  });

  test("a hook's second line: the tools only of an event that has tools; another event's own condition; no condition — the event alone", () => {
    expect(hookEvents(["PreToolUse", "PostToolUse"], "Edit|Write")).toBe("PreToolUse, PostToolUse · инструменты Edit|Write");
    expect(hookEvents(["SessionStart"], "startup|resume")).toBe("SessionStart · только startup|resume");
    expect(hookEvents(["Stop"], null)).toBe("Stop");
    expect(words(hookEvents(["PreToolUse", "PostToolUse"], "Edit|Write"))).toBe(5);
  });

  test("a folder's counts: past the cap, its dot entries, what it holds", () => {
    // db.ren.net's vuln-check/.cache: 1822 entries in one folder
    expect(moreEntries(1322)).toBe("и ещё 1322 записи — показаны первые 500");
    expect(words(moreEntries(1322))).toBe(8);
    expect(hiddenText(1)).toBe("1 запись — имя начинается с точки");
    expect(words(hiddenText(1))).toBe(7);
    // ~/.claude/hooks: 12 scripts, worklog/ and the fsloop link
    expect(contentsText(12, 2)).toBe("2 папки, 12 файлов");
    expect(words(contentsText(12, 2))).toBe(4);
    expect(contentsText(0, 0)).toBe("папка пуста");
  });

  test("p2-assess-craft-env#craft-2: each root's kind in one word that reads alone — the measured machine's 12 roots; the account the server runs with names why", () => {
    const root = (kind: EnvSource["kind"], configEnv = false) => ({ kind, configEnv });
    const measured = [root("user"), root("account"), root("account", true), root("account"), ...Array.from({ length: 6 }, () => root("project")), root("plugin"), root("plugin")];
    expect(rootKinds(measured)).toEqual(["аккаунт", "аккаунт", "аккаунт, CLAUDE_CONFIG_DIR", "аккаунт", ...Array.from({ length: 6 }, () => "проект"), "плагин", "плагин"]);
    expect(words(rootKinds([root("account", true)])[0])).toBe(2);
    const title = sourceTitle({ kind: "account", configEnv: true, path: "~/.claude_work" });
    expect(title).toBe("~/.claude_work — папка аккаунта, с которой запущен этот сервер (его CLAUDE_CONFIG_DIR)");
    expect(words(title)).toBe(11);
    expect(sourceTitle({ kind: "user", configEnv: false, path: "~/.claude" })).toBe("~/.claude — папка аккаунта Claude Code по умолчанию");
    expect(sourceTitle({ kind: "account", configEnv: false, path: "~/.claude_work" })).toBe("~/.claude_work — папка другого аккаунта Claude Code");
    expect(sourceTitle({ kind: "project", configEnv: false, path: "~/dev/fsloop" })).toBe("~/dev/fsloop — проект");
  });

  test("sizes as a person reads them", () => {
    expect(truncatedText(TEXT_MAX, 1_153_434)).toBe("Показаны первые 256 КБ из 1,1 МБ");
    expect([bytes(640), bytes(12 * 1024), bytes(19 * 1024 * 1024)]).toEqual(["640 Б", "12 КБ", "19 МБ"]);
  });
});

describe("p1-review-critic-code-2#code-41: the tree's words", () => {
  test("what the tree announces as a folder opens, closes, loads or fails lives in words.ts; tree.tsx holds no word outside its comments", () => {
    expect(treeAnnouncement("expanded", "skills")).toBe("skills: открыта");
    expect(treeAnnouncement("collapsed", "skills")).toBe("skills: закрыта");
    expect(treeAnnouncement("loading", "skills")).toBe("skills: загрузка…");
    expect(treeAnnouncement("load-failed", "skills")).toBe("Папка skills не прочитана");
    expect(treeAnnouncement("selected", "skills")).toBeNull();
    const code = readFileSync(join(process.cwd(), "src/env/tree.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
  });
});
