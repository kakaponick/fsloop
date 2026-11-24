// @vitest-environment jsdom
// «Окружение агента», walked as surfaces/env.md → WALK walks it, over the shell's fixture app and the measured
// environment: the foot row, `/env` replaced by the first row that waits, the status rows linking into the tree, the
// tree's lazy folders and links, every kind of file the reader opens, the hooks registry, «Перечитать», the narrow
// tree, Back and Forward.
import "../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test } from "vitest";
import { ENV_PLANTED } from "../../fixtures/make.ts";
import { json, renderShell } from "../app/testing.tsx";
import { depValue, envApp, fact, footRow, item, node, readerTitle } from "./testing.tsx";
import { TEXT_MAX, type EnvSnapshot, type EnvSource } from "../../shared/env.ts";
import { bytes, checksPassed, contentsText, displayPath, hiddenText, moreEntries, openPath, resolveAt, sourceKind, sourceTitle, treeAnnouncement, truncatedText } from "./words.ts";

const { fx } = envApp();
afterAll(() => fx.close());

const open = async (at: string) => {
  const view = renderShell(fx.transport, { path: `/env?at=${at}` });
  await waitFor(() => expect(readerTitle()).not.toBeNull(), { timeout: 4000 });
  return view;
};

const words = (text: string) => text.split(/\s+/).length;

describe("the entry", () => {
  test("the sidebar's foot row: the amber dot and «2 требуют внимания»; it opens /env, replaced by the first row that waits", async () => {
    const { probe } = renderShell(fx.transport, { path: "/" });
    await waitFor(() => expect(within(footRow()).getByText("2 требуют внимания")).toBeInTheDocument());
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
  test("six rows in a fixed order, each value «state · version · cause» linking to its copy", async () => {
    await open("user:skills/impeccable");
    const status = document.querySelector("[aria-label='Что нужно fsloop']");
    expect([...(status?.querySelectorAll("dt") ?? [])].map((d) => d.textContent)).toEqual(["fsloop", "impeccable", "mattpocock-skills", "ui-sdk", "ai-socket", "Хуки настроек"]);
    const impeccable = depValue("impeccable");
    expect(impeccable?.textContent).toBe("устарел · навык 4.7.0, вышла 4.10.0 · в 4 проектах своя копия с программой 0.1.14");
    expect(within(impeccable as HTMLElement).getByRole("link").getAttribute("href")).toBe("/env?at=user:skills/impeccable");
    expect(within(depValue("hooks") as HTMLElement).getByRole("link").getAttribute("href")).toBe("/env?at=hooks");
    expect(depValue("hooks")?.textContent).toBe("устарел · 1 скрипт не найден");
    // the fixture's refs name commits it holds no object of: the walk cannot tell ahead from behind
    expect(depValue("fsloop")?.textContent).toBe("установлен · коммит a606d6d · расходится с origin");
    // green rows read in ink-2, a row that waits in ink-1 (The Lead Rule)
    expect(within(depValue("fsloop") as HTMLElement).getByRole("link").className).toContain("text-ink-2");
    expect(within(impeccable as HTMLElement).getByRole("link").className).toContain("text-foreground");
  });

  test("p1-review-critic-craft#craft-13: each row opens with the margin cell and its dot, as the tree's rows do; the value carries no dot", async () => {
    await open("user:skills/impeccable");
    const status = document.querySelector("[data-slot=env-status]") as HTMLElement;
    const margins = [...status.querySelectorAll("[data-slot=list-margin]")];
    expect(margins.map((m) => m.querySelector("[data-slot=dot]")?.getAttribute("data-tone"))).toEqual(["success", "warning", "success", "success", "success", "warning"]);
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
  });

  test("p1-review-critic-craft#craft-5, craft-8: the impeccable copy states each fact once, and its state carries the step that clears it", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(fact("Состояние")).toBeTruthy());
    expect(fact("Состояние")?.textContent).toBe("устарел — работает, но есть версия новее · обновите навык и копии проектов");
    expect(fact("Версия")?.textContent).toBe("навык 4.7.0, вышла 4.10.0");
    // the release check failed: its dot leads the row that shows its fact
    expect(fact("Версия")?.querySelector("[data-slot=dot]")?.getAttribute("data-tone")).toBe("warning");
    expect(fact("Проверки")?.textContent).toBe("2 из 4 пройдены");
    const rows = [...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact]")];
    const holding = (text: string) => rows.filter((r) => r.textContent?.includes(text)).map((r) => r.querySelector("dt")?.textContent);
    expect(holding("0.1.14")).toEqual(["Где находит запуск"]);
    expect(holding("своя копия")).toEqual([]);
    expect(holding("4.10.0")).toEqual(["Версия"]);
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
      expect(failed.firstElementChild?.getAttribute("data-slot")).toBe("dot");
      expect(failed.firstElementChild?.getAttribute("data-tone")).toBe("danger");
      expect(fact("Где находит запуск")?.querySelector("[data-slot=dash]")).not.toBeNull();
    } finally {
      fx.answer(null);
    }
  });
});

describe("the tree", () => {
  test("links read «name ⇢ target»; a link out of the roots does not open; a link to nothing has an amber dot", async () => {
    await open("user:skills/impeccable");
    await waitFor(() => expect(node("user:skills/impeccable")).not.toBeNull());
    expect(node("user:skills/impeccable")?.textContent).toContain("impeccable⇢ ~/.agents/skills/impeccable");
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
    while (!tree.contains(document.activeElement)) await userEvent.tab();
    const focused = document.activeElement as HTMLElement;
    expect(focused.getAttribute("role")).toBe("treeitem");
    expect(focused.firstElementChild?.getAttribute("data-slot")).toBe("tree-label");
    expect(focused.className).toContain("[&:focus-visible>[data-slot=tree-label]]:shadow-focus-row");
    expect(focused.className).toContain("outline-none");
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).not.toBe(focused);
    expect(tree.contains(document.activeElement)).toBe(true);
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
    expect(fact("Состояние")?.textContent).toBe("устарел — скрипта нет на месте, и на своих событиях хук завершается ошибкой · верните скрипт или уберите его хук из файла настроек");
    // the status bar already says when the environment was read; each file's check is the registry's own row
    expect([...reader.querySelectorAll("[data-slot=fact] dt")].map((d) => d.textContent)).toEqual(["Состояние", "Проверки"]);
    expect(fact("Проверки")?.textContent).toBe("5 из 6 пройдены");
  });
});

describe("«Перечитать»", () => {
  test("busy while it reads, then the values in place: no row is re-created or moved", async () => {
    let release: () => void = () => {};
    const held = new Promise<void>((done) => (release = done));
    await open("user:skills/impeccable");
    const before = depValue("impeccable");
    fx.answer((path) => (path === "/api/env" ? held.then(() => null).then(() => fx.app.handle(new Request("http://127.0.0.1:4747/api/env"))) : null));
    try {
      const button = screen.getByRole("button", { name: /Перечитать/ });
      await userEvent.click(button);
      await waitFor(() => expect(button).toBeDisabled());
      expect(button.textContent).toContain("Перечитываю…");
      act(() => release());
      await waitFor(() => expect(button).not.toBeDisabled());
      expect(button.textContent).toMatch(/^Перечитать/);
      expect(depValue("impeccable")).toBe(before);
    } finally {
      fx.answer(null);
    }
  });

  test("a failed re-read keeps what was read and says so, with «Повторить»", async () => {
    await open("user:skills/impeccable");
    fx.answer((path) => (path === "/api/env" ? Promise.resolve(json(500, { error: "Окружение не прочитано", cause: "EACCES" })) : null));
    try {
      await userEvent.click(screen.getByRole("button", { name: /Перечитать/ }));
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

  test("a source's kind and title: the account the server runs with names why", () => {
    expect(sourceKind({ kind: "account", configEnv: true })).toBe("аккаунт, CLAUDE_CONFIG_DIR");
    expect(sourceKind({ kind: "plugin", configEnv: false })).toBe("плагин");
    const title = sourceTitle({ kind: "account", configEnv: true, path: "~/.claude_work" });
    expect(title).toBe("~/.claude_work — папка аккаунта, с которой запущен этот сервер (его CLAUDE_CONFIG_DIR)");
    expect(words(title)).toBe(11);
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
