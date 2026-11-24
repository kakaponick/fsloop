// @vitest-environment jsdom
// «Соглашения» over u1's handler on the fixture run of 26 conventions, redesigned in the «Поля» world (u8;
// surfaces/shell.md → VIEWS «Соглашения»): an index, not a wall — one 44 px two-line row per convention, the pattern
// leading and the solution's first line under it, grouped by design check under the shared sticky headings; a row
// opens in place into the solution whole, «Пример» (each place a copy button on ui-sdk's button) and «Правило» as
// running text. Enter and a click open a row; the address menu opens by a right click, the ContextMenu key and
// Shift+F10. A link to a convention opens it, scrolls to it, marks it and takes focus; the search narrows the list, the
// hits marked; the conventions in view in the status bar; a part that cannot be read fails in its own place.
import "../../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test, vi } from "vitest";
import type { Convention } from "../../../shared/model.ts";
import { FOUND_INSIDE, GROUP_HEADING, OPEN_FRAME, TARGET_MARK, writePref } from "@/ui";
import { applyStylesheet, innerWidth, leftEdge, textWidth, usedBlockSize } from "../../app/layout-testing.ts";
import { runPath } from "../../app/routes.ts";
import { fixtureApp, keyOf, loadedRun, renderOver, renderView } from "../reports/testing.tsx";
import { rowLine } from "@/ui";
import { conventionPath, ConventionsView, copiedWhat, emptyFor, partsOf, placesOf, SEARCH } from "./index.tsx";
import { CAPTION, DESIGN_CHECK, GROUP_LINK_TITLE, LABELS, NEVER_DESCRIPTION, NONE_WRITTEN, reportPart, SEARCH_PLACEHOLDER, TOOLBAR_LABEL } from "./words.ts";

const N = 40;
const SMALL = 24;
const KEY = keyOf(N);
const fx = fixtureApp({ only: [N, SMALL] });
afterAll(() => fx.close());
const run = loadedRun(fx, N, KEY);

const scroller = () => document.querySelector("[data-slot=conventions-scroll]") as HTMLElement;
const rows = () => [...scroller().querySelectorAll<HTMLElement>("[data-convention]")];
const row = (n: number) => scroller().querySelector(`[data-convention="${n}"]`) as HTMLElement;
const loaded = (count = 26) => waitFor(() => expect(rows()).toHaveLength(count), { timeout: 4000 });
const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
const lines = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>("[data-slot=list-line]")];
const panel = (n: number) => row(n).closest("[data-slot=collapsible]")?.querySelector<HTMLElement>("[data-slot=collapsible-panel]") ?? null;
/** The open row's block under a label: the `dd` after its `dt`; undefined — the row draws no such block. */
const block = (n: number, label: string) => [...(panel(n)?.querySelectorAll("dt") ?? [])].find((dt) => dt.textContent === label)?.nextElementSibling as HTMLElement | undefined;
const groups = () => [...scroller().querySelectorAll<HTMLElement>("[data-slot=convention-group]")];
const heading = (launch: string) => scroller().querySelector(`[data-slot=convention-group][data-launch="${launch}"] > [data-slot=group-heading]`) as HTMLElement;
const PATH = runPath(KEY, { view: "conventions" });
const at = (convention: string) => `${PATH}&convention=${convention}`;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const px = (value: string) => Number.parseFloat(value) || 0;
const base: Convention = { n: 1, text: "", pattern: "Owners of the shared parts", solution: "u1 `fsloopui/shared/`: every word", example: null, rule: "`ui` → Existing component first", launch: "p1-decompose-design-check", stage: "p1-decompose" };
type User = ReturnType<typeof userEvent.setup>;
const open = async (user: User, n: number) => {
  await user.click(row(n));
  await act(settle);
};
const clipboard = () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return writeText;
};

describe("«Соглашения» as an index of conventions", () => {
  test("craft-1: each convention is a 44 px row — the pattern sm 600 ink-1, the solution's first line ink-2, its number tabular ink-3 — its margin empty", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(rows().map((r) => r.dataset.convention)).toEqual(Array.from({ length: 26 }, (_, k) => String(k + 1)));
    const r = row(5);
    expect(r.tagName).toBe("BUTTON");
    expect(r).toHaveAttribute("data-slot", "list-row");
    expect(r).toHaveAttribute("aria-expanded", "false");
    const [l1, l2] = lines(r);
    expect(l1).toHaveClass("text-sm");
    expect(l1.firstElementChild).toHaveTextContent(/^Pattern 5$/);
    expect(l1.firstElementChild).toHaveClass("font-semibold", "text-foreground");
    expect(l1.lastElementChild).toHaveTextContent(/^5$/);
    expect(l1.lastElementChild).toHaveClass("text-muted-foreground", "tabular-nums");
    expect(l2).toHaveClass("text-xs", "text-ink-2");
    expect(l2).toHaveTextContent(/^one solution for every brief$/);
    // a convention has no state: no dot in its margin
    expect(r.querySelector("[data-slot=list-margin] [data-slot=dot]")).toBeNull();
    await applyStylesheet();
    expect(getComputedStyle(r).height).toBe("44px");
  });

  test("craft-1: the row's second line is the solution on one line — its breaks, list marks and code marks gone, its words as written", () => {
    expect(rowLine("решает `confirmMode`:\n  - Разрушающее действие → `ConfirmDialog`.\n  - Внутри окна → взвод.")).toBe("решает confirmMode: Разрушающее действие → ConfirmDialog. Внутри окна → взвод.");
    expect(rowLine("one solution for every brief")).toBe("one solution for every brief");
    expect(rowLine("1. first\n2) second")).toBe("first second");
  });

  test("craft-1, ux 6: the real largest run's 15 conventions — every row 44 px whatever its solution's length; at 1440×900 under the run header the list holds 11 whole", async () => {
    const solution = "о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению. ".repeat(10);
    const real: Convention[] = Array.from({ length: 15 }, (_, k) => ({ ...base, n: k + 1, pattern: `Молчание фонового сервиса на странице ${k + 1}`, solution, example: "`src/web/settings/worker-silence.tsx:31`" }));
    renderOver(fx, { ...run, conventions: real }, PATH, ConventionsView);
    await applyStylesheet();
    for (const r of rows()) expect(getComputedStyle(r).height).toBe("44px");
    const view = document.querySelector("[data-slot=conventions-view]") as HTMLElement;
    const v = getComputedStyle(view);
    const toolbar = usedBlockSize(document.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement) as number;
    const status = usedBlockSize(bar()) as number;
    // the run header with its tabs takes at most 230 px at 1440 (src/app/runpage.test.tsx → design-17)
    const list = 900 - 230 - px(v.paddingTop) - px(v.paddingBottom) - 2 * px(v.rowGap) - toolbar - status;
    const caption = usedBlockSize(scroller().querySelector("[data-slot=list-caption]") as HTMLElement) as number;
    const head = usedBlockSize(heading("p1-decompose-design-check")) as number;
    expect(head).toBe(GROUP_HEADING.height);
    const step = 44 + px(getComputedStyle(row(1).closest("li") as HTMLElement).borderBottomWidth);
    const whole = Math.floor((list - caption - head) / step);
    // 15 would need a header of under 100 px — the row height is settled, the count yields (j31, as «Журнал»)
    expect(whole).toBeGreaterThanOrEqual(11);
  });

  test("grouped by design check under the shared sticky heading — its label a link to the check's report, its count at the right; the launch id is not a second label", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(groups().map((g) => g.dataset.launch)).toEqual(["p1-decompose-design-check", "p2-decompose-design-check"]);
    const h = heading("p1-decompose-design-check");
    expect(h).toHaveClass("sticky", "top-0", "z-10", "h-7");
    const link = within(h).getByRole("link", { name: `${DESIGN_CHECK}, проход 1` });
    expect(link).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-decompose-design-check" }));
    expect(link).toHaveAttribute("title", GROUP_LINK_TITLE);
    expect(within(h).getByRole("heading", { level: 3 })).toBeInTheDocument();
    expect(h.querySelector("[data-slot=group-count]")).toHaveTextContent(/^26$/);
    expect(h).not.toHaveTextContent("p1-decompose-design-check");
    // the second check wrote none, and says so
    const second = heading("p2-decompose-design-check");
    expect(second.querySelector("[data-slot=group-count]")).toHaveTextContent(/^0$/);
    expect(second.parentElement).toHaveTextContent(NONE_WRITTEN);
    // nothing filtered: the total is the tab's count, not said again (ux 2)
    expect(bar().querySelector("[data-slot=shown]")).toBeNull();
    expect(scroller()).toHaveClass("[scrollbar-gutter:stable]", GROUP_HEADING.scrollPad.plain);
    expect(bar()).toHaveClass("h-8", "shrink-0");
    // no group adds a landmark
    expect(scroller().querySelector("section, [role=region]")).toBeNull();
  });

  test("ux 0, ux 1: one caption first in the list's scroller, whole on one line at a 900 px viewport; an unknown convention's line under it", async () => {
    renderOver(fx, run, at("99"), ConventionsView);
    const caption = scroller().firstElementChild as HTMLElement;
    expect(caption).toHaveAttribute("data-slot", "list-caption");
    expect(caption).toHaveTextContent(CAPTION);
    // cold-read: whose decision and for whom; what opens, by the words of its blocks
    expect(CAPTION).toBe("Решения проверки дизайна для всех юнитов прогона. Откройте строку — решение целиком, где оно в коде, его правило.");
    expect(LABELS).toEqual({ example: "Где в коде", rule: "Правило" });
    expect(caption.nextElementSibling).toHaveAttribute("data-slot", "convention-missing");
    await applyStylesheet();
    // at 900: the page 900 less the view region's gutter (15) and the view's 2 × 16 px
    const column = 900 - 15 - 2 * 16;
    const text = caption.lastElementChild as HTMLElement;
    const room = innerWidth(text, scroller(), column) - 24;
    expect(textWidth(CAPTION, { size: 12 })).toBeLessThanOrEqual(room);
    // the not-found line's text starts on the rows' content edge, after the margin
    const line = scroller().querySelector("[data-slot=convention-missing]") as HTMLElement;
    expect(leftEdge(line, scroller()) + px(getComputedStyle(line).paddingLeft)).toBe(32);
  });

  test("design-5: Enter and a click open a row in place — the solution whole, then «Пример» and «Правило», as running text; several rows stay open", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(panel(5)?.querySelector("[data-slot=running-text]") ?? null).toBeNull();
    row(4).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row(5));
    expect(row(5)).toHaveClass("focus-visible:shadow-focus-row");
    await user.keyboard("{Enter}");
    await act(settle);
    expect(row(5)).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("menu")).toBeNull();
    const solution = panel(5)?.querySelector("[data-slot=convention-solution] > [data-slot=running-text]") as HTMLElement;
    expect(solution).toHaveTextContent(/^one solution for every brief$/);
    expect(solution).toHaveClass("text-base", "max-w-measure");
    // the open row says the solution once: its second line gives way to the running text (ux 2)
    expect(lines(row(5))).toHaveLength(1);
    expect([...(panel(5)?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual([LABELS.example, LABELS.rule]);
    expect(block(5, LABELS.rule)?.querySelector("[data-slot=running-text]")).toHaveClass("text-base");
    expect(block(5, LABELS.rule)).toHaveTextContent(/^ux 1, impeccable critique: Consistency and Standards$/);
    expect(block(5, LABELS.rule)?.querySelector("code")).toHaveTextContent("ux 1");
    await open(user, 5);
    expect(row(5)).toHaveAttribute("aria-expanded", "false");
    expect(lines(row(5))).toHaveLength(2);
    await open(user, 7);
    await open(user, 8);
    expect(row(7)).toHaveAttribute("aria-expanded", "true");
    expect(row(8)).toHaveAttribute("aria-expanded", "true");
  });

  test("design-5: the address menu opens by a right click and Shift+F10, never by Enter, and copies the convention's address", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    const writeText = clipboard();
    fireEvent.contextMenu(row(3));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("3 · Pattern 3")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать адрес соглашения" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${conventionPath(KEY, 3)}`);
    // Shift+F10 as a browser presses it: the key, then the `contextmenu` it fires at the focused row (jsdom fires none)
    act(() => row(4).focus());
    await user.keyboard("{Shift>}{F10}{/Shift}");
    fireEvent.contextMenu(document.activeElement as HTMLElement);
    expect(await screen.findByRole("menu")).toHaveTextContent("4 · Pattern 4");
  });

  test("design-5: the ContextMenu key opens the address menu", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    // the key as a browser presses it: the key, then the `contextmenu` it fires at the focused row (jsdom fires none)
    act(() => row(6).focus());
    await user.keyboard("{ContextMenu}");
    fireEvent.contextMenu(document.activeElement as HTMLElement);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveTextContent("6 · Pattern 6");
    expect(within(menu).getByRole("menuitem", { name: "Скопировать адрес соглашения" })).toBeInTheDocument();
    expect(row(6)).toHaveAttribute("aria-expanded", "false");
  });

  test("the list is one Tab stop — ↑/↓, Home and End move between rows; a row is named by its number, then its pattern", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    const stops = () => [...scroller().querySelectorAll<HTMLElement>("[data-slot=flat-list] [data-convention], [data-slot=flat-list] [data-slot=collapsible-panel] button")].filter((el) => el.tabIndex >= 0);
    expect(stops()).toEqual([row(1)]);
    row(1).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row(2));
    await user.keyboard("{End}");
    expect(document.activeElement).toBe(row(26));
    expect(row(12)).toHaveAccessibleName("Соглашение 12: Pattern 12");
  });

  test("craft-1: the median run — 11 conventions of one check", async () => {
    renderOver(fx, { ...run, conventions: run.conventions.slice(0, 11) }, PATH, ConventionsView);
    expect(rows()).toHaveLength(11);
    expect(bar().querySelector("[data-slot=shown]")).toBeNull();
  });
});

describe("the open row: «Пример» as written, each place copied in place; «не записано»; a line with no split", () => {
  test("craft-7: a place of «Пример» is the shared button on ui-sdk — the theme's full-strength focus ring, no height of its own — and a click copies it, named in the toast", async () => {
    const user = userEvent.setup({ delay: null });
    const writeText = clipboard();
    renderOver(fx, run, PATH, ConventionsView);
    await open(user, 2);
    const place = within(block(2, LABELS.example) as HTMLElement).getByRole("button", { name: "Скопировать место src/web/shared/part-2.tsx:4" });
    expect(place).toHaveTextContent(/^src\/web\/shared\/part-2\.tsx:4$/);
    expect(place).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");
    expect(place).not.toHaveClass("focus-visible:ring-ring/50");
    // shadcn's button roots its look in `group/button`; the place sizes by its text, never by a height of its own
    expect(place).not.toHaveClass("group/button");
    expect(place.className).not.toMatch(/(?:^|\s)(?:min-)?h-(?:auto|\d)/);
    await user.click(place);
    expect(writeText).toHaveBeenCalledWith("src/web/shared/part-2.tsx:4");
    expect(await screen.findByText("Скопировано: src/web/shared/part-2.tsx:4")).toBeInTheDocument();
  });

  test("craft-4: the example reads as written — the words between its places stay, each place a copy button in place, a long place wraps whole", async () => {
    const user = userEvent.setup({ delay: null });
    const real: Convention = { ...base, n: 1, example: "`host-entry.tsx:813-815`, `host-project-panels.tsx:232-244`, slot `readout-view.tsx:17`" };
    const named: Convention = { ...base, n: 2, example: "`a.tsx` (AppDialog)" };
    const long = "fsloopui/src/views/reports/components/sections/very-long-folder-name/reader-panel.tsx:120-145";
    const deep: Convention = { ...base, n: 3, example: `\`${long}\`` };
    renderOver(fx, { ...run, conventions: [real, named, deep] }, PATH, ConventionsView);
    for (const n of [1, 2, 3]) await open(user, n);
    expect(block(1, LABELS.example)).toHaveTextContent(/^host-entry\.tsx:813-815, host-project-panels\.tsx:232-244, slot readout-view\.tsx:17$/);
    expect(within(block(1, LABELS.example) as HTMLElement).getAllByRole("button").map((x) => x.textContent)).toEqual(["host-entry.tsx:813-815", "host-project-panels.tsx:232-244", "readout-view.tsx:17"]);
    expect(block(2, LABELS.example)).toHaveTextContent(/^a\.tsx \(AppDialog\)$/);
    expect(within(block(2, LABELS.example) as HTMLElement).getByRole("button", { name: "Скопировать место a.tsx" })).toBeInTheDocument();
    const button = within(block(3, LABELS.example) as HTMLElement).getByRole("button");
    expect(button).toHaveTextContent(long);
    expect(button).toHaveClass("whitespace-normal");
    expect(button.querySelector(".truncate")).toBeNull();
  });

  test("craft-4: the places of an example — each `quoted` span, or a bare example that is one place; prose quotes none", () => {
    expect(placesOf("`.claude/rules/ui.md:34`, `.claude/rules/ui.md:36`")).toEqual([".claude/rules/ui.md:34", ".claude/rules/ui.md:36"]);
    expect(placesOf("units/u7/brief.md:20")).toEqual(["units/u7/brief.md:20"]);
    expect(placesOf("the run page header")).toEqual([]);
    expect(placesOf(null)).toEqual([]);
  });

  test("cand-14: a place too long for a toast's title keeps its end — the file name: «…/reader-panel.tsx:120-145»", () => {
    expect(copiedWhat("src/web/shared/part-2.tsx:4")).toBe("src/web/shared/part-2.tsx:4");
    const long = "fsloopui/src/views/reports/components/sections/very-long-folder-name/reader-panel.tsx:120-145";
    expect(copiedWhat(long)).toBe("…/reader-panel.tsx:120-145");
    expect(`Скопировано: ${copiedWhat(long)}`.length).toBeLessThanOrEqual(60);
    expect(words(`Скопировано: ${copiedWhat(long)}`)).toBe(2);
    expect(copiedWhat(`a/${"x".repeat(60)}.tsx:1`)).toBe(`…${"x".repeat(40)}.tsx:1`);
  });

  test("cand-13: a convention whose example or rule the design check left empty keeps its block, «не записано»", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, conventions: [{ ...base, example: "", rule: " " }] }, PATH, ConventionsView);
    await open(user, 1);
    expect([...(panel(1)?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual([LABELS.example, LABELS.rule]);
    expect(block(1, LABELS.example)).toHaveTextContent(/^не записано$/);
    expect(block(1, LABELS.rule)).toHaveTextContent(/^не записано$/);
  });

  // craft-3, code-49: the three lines tga/a098a7d4's design check wrote with no split, as its run.json holds them
  // (rows 5, 9 and 11 of p1-final-conventions.png), and the first of them with the list its report wrote under it.
  const unsplit = (n: number, text: string): Convention => ({ n, text, pattern: null, solution: null, example: null, rule: null, launch: "p1-decompose-design-check", stage: "p1-decompose" });
  const REAL = [unsplit(5, "Подтверждение — решает `confirmMode`:"), unsplit(9, "Тулбар:"), unsplit(11, "Пустое состояние таблицы:")];
  const LISTED = unsplit(1, "Подтверждение — решает `confirmMode`:\n  - Разрушающее действие вне модального окна → `ConfirmDialog`.\n  - Внутри модального окна → взвод на месте.");

  test("craft-3: a line with no split leads with its first clause, no «:» dangling after it; the text after the lead is the second line", () => {
    for (const c of [...REAL, LISTED]) expect(partsOf(c)).toBeNull();
    renderOver(fx, { ...run, conventions: [LISTED, ...REAL] }, PATH, ConventionsView);
    const read = (n: number) => lines(row(n)).map((l, k) => (k === 0 ? l.firstElementChild?.textContent : l.textContent));
    expect(read(5)).toEqual(["Подтверждение", "решает confirmMode"]);
    expect(read(9)).toEqual(["Тулбар"]);
    expect(read(11)).toEqual(["Пустое состояние таблицы"]);
    expect(read(1)).toEqual(["Подтверждение", "решает confirmMode: Разрушающее действие вне модального окна → ConfirmDialog. Внутри модального окна → взвод на месте."]);
    expect(row(9)).toHaveAccessibleName("Соглашение 9: Тулбар");
  });

  test("code-49: open, a line with no split reads on from after its lead — no clause twice; nothing after the lead reads «не записано»", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, conventions: [LISTED, ...REAL] }, PATH, ConventionsView);
    const text = (n: number) => panel(n)?.querySelector("[data-slot=convention-text]") as HTMLElement;
    for (const n of [1, 5, 9]) await open(user, n);
    expect(text(1).querySelector("[data-slot=running-text]")).toHaveTextContent(/^решает confirmMode:\s*Разрушающее действие вне модального окна → ConfirmDialog\.\s*Внутри модального окна → взвод на месте\.$/);
    expect(text(1).querySelectorAll("li")).toHaveLength(2);
    expect(text(5)).toHaveTextContent(/^решает confirmMode$/);
    expect(text(9)).toHaveTextContent(/^не записано$/);
    // the open row drops its second line: the detail says it whole
    expect(lines(row(5))).toHaveLength(1);
    expect(panel(5)?.querySelector("dl")).toBeNull();
  });
});

describe("the address, the search and the states", () => {
  test("`convention=` opens the convention, marks it and focuses it; closed, it wears the current mark", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, at("12"), ConventionsView);
    await act(settle);
    expect(row(12)).toHaveAttribute("data-target");
    expect(row(12)).toHaveAttribute("aria-expanded", "true");
    expect(row(12)).toHaveClass(OPEN_FRAME.target);
    await waitFor(() => expect(document.activeElement).toBe(row(12)));
    expect(row(12)).toHaveAttribute("tabindex", "0");
    expect(row(3)).not.toHaveAttribute("data-target");
    await open(user, 12);
    expect(row(12)).toHaveClass(...TARGET_MARK.split(" "));
    expect(new URLSearchParams(view.probe.location?.search).get("convention")).toBe("12");
    expect(conventionPath(KEY, 12)).toBe(runPath(KEY, { view: "conventions", convention: "12" }));
  });

  test("`convention=` moves the list's own scroller and nothing above it — the convention at its group heading's foot, never scrollIntoView", async () => {
    const into = vi.spyOn(window.HTMLElement.prototype, "scrollIntoView");
    // jsdom lays nothing out: the list's box stands 100 px down, each convention 90 px under the one before it
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const n = this.dataset.convention;
      const top = this.dataset.slot === "conventions-scroll" ? 100 : n ? 100 + Number(n) * 90 - scroller().scrollTop : 0;
      return { top, bottom: top + 90, left: 0, right: 0, width: 0, height: 90, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderOver(fx, run, at("12"), ConventionsView);
    // #12 stands under the group's 28 px sticky heading, 8 px clear of it: 12 × 90 − 36
    await waitFor(() => expect(scroller().scrollTop).toBe(12 * 90 - GROUP_HEADING.height - 8));
    expect(document.activeElement).toBe(row(12));
    expect((document.querySelector("[data-slot=view-body]") as HTMLElement).scrollTop).toBe(0);
    expect(document.querySelector("[data-slot=conventions-view]")?.firstElementChild).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(into).not.toHaveBeenCalled();
    expect(scroller()).toHaveClass("relative", "overflow-y-auto");
    rects.mockRestore();
    into.mockRestore();
  });

  test("improve-9: the status bar names the conventions in view, «на экране 12–17», below the group's sticky heading", async () => {
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const n = this.dataset.convention;
      const box = this.dataset.slot === "conventions-scroll";
      const top = box ? 100 : n ? 100 + Number(n) * 90 - scroller().scrollTop : 0;
      const height = box ? 540 : 90;
      return { top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderOver(fx, run, at("12"), ConventionsView);
    const slot = bar().querySelector("[data-slot=in-view]") as HTMLElement;
    // 11 shows 8 px under the heading — not a line; 17 shows 54 px above the box's end
    await waitFor(() => expect(slot).toHaveTextContent(/^на экране 12–17$/));
    expect(slot.style.minWidth).toBe("19ch");
    rects.mockRestore();
  });

  test("an unknown convention says what the run holds, and «Закрыть» drops the address and lands on the list", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, at("99"), ConventionsView);
    const missing = document.querySelector("[data-slot=convention-missing]") as HTMLElement;
    expect(missing).toHaveTextContent(/^Соглашение 99 не найдено: в этом прогоне соглашения 1–26\.\s*Закрыть$/);
    expect(rows()).toHaveLength(26);
    await user.click(within(missing).getByRole("button", { name: "Закрыть" }));
    expect(document.querySelector("[data-slot=convention-missing]")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("convention")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("conventions");
    expect(document.activeElement).toBe(row(1));
  });

  test("distill, ux 2: a run with one design check gives its heading no count — the tab says the total, the status bar what a search keeps", () => {
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, { ...run, launches: run.launches.filter((l) => l.id !== "p2-decompose-design-check") }, PATH, ConventionsView);
    expect(groups()).toHaveLength(1);
    // p1-verdict-critic-craft-verdict#cand-2: a heading that never counts keeps no room for a count
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).toHaveTextContent(/^$/);
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).not.toHaveClass("min-w-count");
    expect(bar()).toHaveTextContent("1 из 26 соглашений");
  });

  test("the search keeps the conventions it names and marks the hits; the heading reads «1 из 26», the bar «1 из 26 соглашений»; a group with none left is hidden", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, run, PATH, ConventionsView);
    expect(rows().map((r) => r.dataset.convention)).toEqual(["12"]);
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).toHaveTextContent(/^1 из 26$/);
    expect(bar()).toHaveTextContent("1 из 26 соглашений");
    expect(groups().map((g) => g.dataset.launch)).toEqual(["p1-decompose-design-check"]);
    await open(user, 12);
    expect(block(12, LABELS.example)?.querySelector("mark[data-slot=hit]")).toHaveTextContent("part-12");
  });

  test("the search names what it looks in by the words the view shows; a convention a link opens shows past the search, «вне фильтра»", () => {
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, run, at("3"), ConventionsView);
    expect(document.querySelector("[data-slot=table-search] input")).toHaveAttribute("placeholder", SEARCH.placeholder);
    expect(SEARCH.placeholder).toBe("Текст соглашения, место в коде, правило");
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toHaveClass("h-7", "shrink-0");
    expect(rows().map((r) => r.dataset.convention)).toEqual(["3", "12"]);
    expect(within(row(3)).getByText("вне фильтра")).toBeInTheDocument();
  });

  test("a search that keeps none: «Нет соглашений, подходящих под фильтры», and «Сбросить фильтры» brings them back", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "nothing-like-it" });
    renderOver(fx, run, PATH, ConventionsView);
    expect(screen.getByText("Нет соглашений, подходящих под фильтры")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    expect(rows()).toHaveLength(26);
  });

  test("before decompose: «Соглашений ещё нет — они появятся на этапе «декомпозиция»»", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const now = { stage: "p1-map", step: null, since: null, running: 0, redGate: null };
    expect(emptyFor({ closed: false, mode: "worktree", now })).toBe("not-yet");
    renderOver(fx, { ...small, now, conventions: [] }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(screen.getByText("Соглашений ещё нет — они появятся на этапе «декомпозиция»")).toBeInTheDocument();
  });

  test("craft-9: past decompose with no design check — what the run's record shows, «В папке прогона нет проверки дизайна», and when it runs", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    expect(emptyFor({ closed: true, mode: "worktree", now: null })).toBe("never");
    expect(emptyFor({ closed: false, mode: "init", now: null })).toBe("never");
    renderOver(fx, { ...small, conventions: [] }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(small.now?.stage).toBe("p1-review");
    expect(screen.getByText("В папке прогона нет проверки дизайна")).toBeInTheDocument();
    expect(screen.queryByText(/не было/)).toBeNull();
    expect(screen.getByText(NEVER_DESCRIPTION)).toBeInTheDocument();
    expect(NEVER_DESCRIPTION).toBe("Проверку дизайна прогон запускает на этапе «декомпозиция», когда интерфейс в этом проходе делают два юнита или больше.");
  });

  test("craft-15: a design check whose report cannot be read fails in its group — no count, never «0» or «не записала»", () => {
    const launches = run.launches.map((l) => (l.id === "p1-decompose-design-check" ? { ...l, report: "reports/p1-decompose-design-check.md", reportMissing: true, sections: {} } : l));
    const errors = [...run.errors, { file: "reports/p1-decompose-design-check.md", cause: "файла нет" }];
    renderOver(fx, { ...run, launches, errors, conventions: run.conventions.filter((c) => c.launch !== "p1-decompose-design-check") }, PATH, ConventionsView);
    const group = heading("p1-decompose-design-check").parentElement as HTMLElement;
    expect(within(group).getByRole("alert")).toHaveTextContent("Отчёт p1-decompose-design-check.md не прочитан: файла нет");
    expect(group).not.toHaveTextContent(NONE_WRITTEN);
    // p1-review-critic-code-2#code-40: the heading's unknown-count form — its box kept, empty — never a call site
    // reaching into the heading's internals
    const count = heading("p1-decompose-design-check").querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count).toHaveTextContent(/^$/);
    expect(count).toHaveClass("min-w-count");
    expect(heading("p1-decompose-design-check").className).not.toMatch(/group-count/);
  });

  test("craft-15: a run folder that cannot be read with no run.json behind it: «Список соглашений не прочитан: …», never «не было»", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const errors = [{ file: "папка прогона", cause: "EISDIR: illegal operation on a directory, read" }];
    renderOver(fx, { ...small, source: "live", launches: [], conventions: [], errors }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(screen.getByRole("alert")).toHaveTextContent("Список соглашений не прочитан: EISDIR: illegal operation on a directory, read");
    expect(screen.queryByText("В этом прогоне не было проверки дизайна")).toBeNull();
  });
});

describe("f2: the list idiom's rules on the conventions", () => {
  test("p1-review-critic-code-2#code-41: every word the view says or announces lives in its words file — index.tsx holds none outside its comments", () => {
    const code = readFileSync(join(process.cwd(), "src/views/conventions/index.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
    expect(SEARCH.placeholder).toBe(SEARCH_PLACEHOLDER);
    expect(TOOLBAR_LABEL).toBe("Поиск по соглашениям");
    expect(reportPart("p1-decompose-design-check.md")).toBe("Отчёт p1-decompose-design-check.md");
  });

  test("p1-review-critic-craft#craft-10: a convention the search keeps only for a hit in its place or its rule says «найдено поиском под строкой» on its row; open, the hit shows itself", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, run, PATH, ConventionsView);
    expect(rows().map((r) => r.dataset.convention)).toEqual(["12"]);
    expect(row(12).querySelector("[data-slot=found-inside]")).toHaveTextContent(FOUND_INSIDE);
    await open(user, 12);
    expect(row(12).querySelector("[data-slot=found-inside]")).toBeNull();
    expect(block(12, LABELS.example)?.querySelector("mark[data-slot=hit]")).toHaveTextContent("part-12");
  });

  test("p1-review-critic-craft#craft-11: a row is named by its number and pattern and described by its solution's first line", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(row(12)).toHaveAccessibleName("Соглашение 12: Pattern 12");
    expect(row(12)).toHaveAccessibleDescription("one solution for every brief");
  });
});
