// @vitest-environment jsdom
// «Окружение агента», walked as surfaces/env.md → WALK walks it, over the shell's fixture app and the measured
// environment: the foot row, `/env` replaced by the first row that waits, the status rows linking into the tree, the
// tree's lazy folders and links, every kind of file the reader opens, the hooks registry, the page's own re-read, the
// narrow tree, Back and Forward.
import "../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { announce } from "@ui-sdk/core";
import { afterAll, describe, expect, test, vi } from "vitest";
import { ENV_PLANTED } from "../../fixtures/make.ts";
import { json, renderShell } from "../app/testing.tsx";
import { applyStylesheet, flowHeight, textWidth } from "../app/layout-testing.ts";
import { depValue, envApp, fact, footRow, item, node, readerTitle } from "./testing.tsx";
import { abortable, isPlaceholder, placeholder } from "./tree.tsx";
import { FOCUS_TREE_ROW } from "../ui/marks.tsx";
import { TEXT_MAX, type EnvSnapshot, type EnvSource } from "../../shared/env.ts";
import { bytes, checksPassed, contentsText, displayPath, hiddenText, moreEntries, openPath, PROGRAM_GLOSSARY, resolveAt, rootKinds, sourceTitle, treeAnnouncement, truncatedText } from "./words.ts";
import { glossaryLines } from "../ui/tooltip.tsx";

// ui-sdk's announcer as it is, its calls counted (craft-2)
vi.mock("@ui-sdk/core", async (real) => {
  const core = await real<typeof import("@ui-sdk/core")>();
  return { ...core, announce: vi.fn(core.announce) };
});

const { fx } = envApp();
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
    expect(impeccable?.textContent).toBe("устарел · навык 4.7.0, вышла 4.10.0 · в 4 проектах своя копия");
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
    expect(facts.slice(0, 3)).toEqual(["Состояние", "Где находит запуск", "Проверки"]);
    // the account reaches the repo two hops deep
    expect(screen.getByText((_, el) => el?.textContent === " · через 2 ссылки")).toBeInTheDocument();
    expect(fact("Проверки")?.textContent).toBe("все 5 пройдены");
    // its status row is folded into «Установлены», so the version is the reader's to say (craft-2)
    expect(fact("Версия")?.textContent).toBe("коммит a606d6d · расходится с origin");
  });

  test("p1-assess-craft-env#craft-2, craft-6 (after p1-review-critic-craft#craft-5, craft-8): the reader says nothing the status row above it says — no «Версия», and no «Проверки» count when every failed check stands in another row", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Состояние")).toBeTruthy());
    expect(fact("Состояние")?.textContent).toBe("работает, но есть версия новее · обновите навык командой npx skills update -g impeccable и скопируйте его поверх копий проектов");
    expect(fact("Версия")).toBeNull();
    expect(fact("Проверки")).toBeNull();
    const rows = [...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact]")];
    const holding = (text: string) => rows.filter((r) => r.textContent?.includes(text)).map((r) => r.querySelector("dt")?.textContent);
    expect(holding("0.1.14")).toEqual(["Где находит запуск"]);
    expect(holding("своя копия")).toEqual([]);
    expect(holding("4.10.0")).toEqual([]);
    // the reader's amber dots are the state's and its places': no other row repeats the status row's
    expect([...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact] [data-slot=dot]")].map((d) => d.closest("[data-slot=fact]")?.querySelector("dt")?.textContent)).toEqual(["Состояние", "Где находит запуск", "Где находит запуск"]);
  });

  test("p2-assess-craft-env#craft-5, craft-3: «Состояние» leaves out the state word the status row above already says — its meaning and the step stay, the step's command in mono", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Состояние")).toBeTruthy());
    const state = fact("Состояние") as HTMLElement;
    expect(state.textContent).not.toContain("устарел");
    expect(state.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    const code = state.querySelector("code") as HTMLElement;
    expect(code.textContent).toBe("npx skills update -g impeccable");
    expect(code.className).toContain("font-mono");
    // p3-review-critic-craft#craft-5: the command is one unbreakable run — the line breaks before or after it, never inside
    await applyStylesheet();
    expect(getComputedStyle(code).whiteSpace).toBe("nowrap");
  });

  test("p2-assess-craft-env#craft-1: each place says both scales, the copy behind the release wears its amber dot, and «Где находит запуск» carries the glossary of «программа»", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Где находит запуск")).toBeTruthy());
    const places = within(fact("Где находит запуск") as HTMLElement).getAllByRole("listitem");
    // p3-review-critic-craft#craft-4: a place not «установлен» says its state in words, not by its dot's colour alone
    expect(places.map((li) => li.textContent)).toEqual([
      "admin, bots, shop, trigger — <проект>/.claude/skills/impeccable навык 4.5.0 · программа 0.1.14 · устарел",
      "fsloop — ~/.claude/skills/impeccable навык 4.7.0 · программа 0.1.16 · устарел",
    ]);
    for (const li of places) expect(li.querySelector("[data-slot=place-state]")?.closest("[aria-hidden]")).toBeNull();
    expect(places.map((li) => li.querySelector("[data-slot=dot]")?.getAttribute("data-tone") ?? null)).toEqual(["warning", "warning"]);
    // p3-review-critic-craft#craft-5: each scale with its version is one unbreakable run — «программа» never parts from «0.1.16»
    await applyStylesheet();
    const parts = places.map((li) => [...li.querySelectorAll<HTMLElement>("[data-slot=place-version]")]);
    expect(parts.map((ps) => ps.map((p) => p.textContent))).toEqual([
      ["навык 4.5.0", "программа 0.1.14"],
      ["навык 4.7.0", "программа 0.1.16"],
    ]);
    for (const p of parts.flat()) expect(getComputedStyle(p).whiteSpace).toBe("nowrap");
    const label = [...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact] dt")].find((d) => d.textContent === "Где находит запуск") as HTMLElement;
    expect(label.querySelector("[data-slot=glossary-term]")?.textContent).toBe("Где находит запуск");
    expect(glossaryLines(PROGRAM_GLOSSARY)).toEqual(["программа — команда impeccable, которую запускает навык, со своей версией"]);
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
    await waitFor(() => expect(fact("Где находит запуск")).toBeTruthy());
    await applyStylesheet();
    const items = within(fact("Где находит запуск") as HTMLElement).getAllByRole("listitem");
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
    const own = fact("Путь")?.querySelector("[data-slot=path]") as HTMLElement;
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
    expect(labels()).toEqual(["Состояние", "Где находит запуск", "Путь", "Ссылка ведёт в"]);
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
    // at 900 the shell's 40 px band stands above, and the tree is the 36 px line over the reader
    const top900 = 40 + flowHeight(header) + px(getComputedStyle(browser).borderTopWidth) + flowHeight(document.querySelector("[data-slot=env-narrow]") as HTMLElement) + intoReader;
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
    expect(labels()).toEqual(["Состояние", "Где находит запуск", "Путь", "Ссылка ведёт в", "Версия записана в", "В папке", "Изменён"]);
    // closed again, as the next test expects it
    await user.click(within(reader).getByRole("button", { name: "Подробнее" }));
  });

  test("p1-assess-craft-env#craft-7, craft-8, p2-assess-critic-improve#improve-13: the identity line is the title alone — no caption, no button the page presses itself; the status bar names what it counts", async () => {
    await open("user:skills/impeccable");
    const title = document.querySelector("[data-slot=env-title]") as HTMLElement;
    const line = [...(title.parentElement?.children ?? [])] as HTMLElement[];
    expect(line).toEqual([title]);
    expect(screen.queryByRole("button", { name: /Перечитать/ })).toBeNull();
    expect(title.parentElement?.textContent).not.toContain("только чтение");
    const bar = document.querySelector("[data-slot=env-page] [data-slot=status-bar]") as HTMLElement;
    expect(bar.querySelector("[data-slot=shown]")?.textContent).toBe("8 корневых папок");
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
      await waitFor(() => expect(fact("Проверки")).toBeTruthy());
      const failed = within(fact("Проверки") as HTMLElement).getByRole("listitem");
      expect(failed.textContent).toBe("~/bin/socket есть — нет файла");
      // the dot in the item's slot on its first line (p1-assess-craft-env#craft-3)
      expect(failed.firstElementChild?.getAttribute("data-slot")).toBe("dot-slot");
      expect(failed.firstElementChild?.firstElementChild?.getAttribute("data-slot")).toBe("dot");
      expect(failed.firstElementChild?.firstElementChild?.getAttribute("data-tone")).toBe("danger");
      expect(fact("Где находит запуск")?.querySelector("[data-slot=dash]")).not.toBeNull();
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

  test("a folder loads when it first opens; a failed load says why, and opening it again retries", async () => {
    let fail = true;
    fx.answer((path) => (fail && path.startsWith("/api/env/dir?at=user%3Aagents") ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EIO: диск не ответил" })) : null));
    try {
      await open("user:hooks/secret-guard.mjs");
      const agents = node("user:agents") as HTMLElement;
      await userEvent.click(agents);
      await waitFor(() => expect(agents.textContent).toContain("Папка не прочитана: EIO: диск не ответил"));
      expect(agents.getAttribute("data-failed")).not.toBeNull();
      expect(agents.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
      fail = false;
      await userEvent.click(agents);
      await waitFor(() => expect(node("user:agents/reviewer.md")).not.toBeNull());
      expect(agents.textContent).not.toContain("не прочитана");
    } finally {
      fx.answer(null);
    }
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

  test("any other text as one mono block; a binary file and a cut one say so", async () => {
    const view = await open("user:hooks/secret-guard.mjs");
    await waitFor(() => expect(document.querySelector("[data-slot=env-text]")?.textContent).toBe("// keeps stored values out of the transcript\n"));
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

  test("checksPassed: «все 5 пройдены» for fsloop's five, «1 пройдена» for one, «2 из 4 пройдены» where two failed", () => {
    expect([checksPassed(5, 5), checksPassed(1, 1), checksPassed(2, 4), checksPassed(1, 2)]).toEqual(["все 5 пройдены", "1 пройдена", "2 из 4 пройдены", "1 из 2 пройдена"]);
    expect(words(checksPassed(2, 4))).toBe(4);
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
    expect(treeAnnouncement("load-failed", "skills")).toBe("Папка skills не прочитана — откройте ещё раз");
    expect(treeAnnouncement("selected", "skills")).toBeNull();
    const code = readFileSync(join(process.cwd(), "src/env/tree.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
  });
});
