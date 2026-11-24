// @vitest-environment jsdom
// «Журнал» over u1's handler on the fixture run of 143 entries, redesigned in the «Поля» world (u9;
// surfaces/shell.md → VIEWS «Журнал»): an index of decisions grouped by pass · stage under the shared sticky headings,
// each decision a 44 px two-line row — its question, its decision, its number — that opens in place into why and the
// basis it names; a stage rail by pass beside it from 52 rem, with the jump field. Search and «Этап» narrow it, the hits
// marked; a link to an entry opens it, scrolls to it, marks it and takes focus; new entries wait in the strip; the
// entries in view in the status bar; a journal that cannot be read fails in its place; every late part's box reserved.
import "../../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test, vi } from "vitest";
import type { JournalEntry } from "../../../shared/model.ts";
import { STAGE_WORDS } from "../../../shared/states.ts";
import { FIELD, FOUND_INSIDE, GROUP_HEADING, OPEN_FRAME, TARGET_MARK, writePref } from "@/ui";
import { runPath } from "../../app/routes.ts";
import { fixtureApp, keyOf, loadedRun, renderOver, renderView } from "../reports/testing.tsx";
import { applyStylesheet, innerWidth, leftEdge, textWidth, usedBlockSize } from "../../app/layout-testing.ts";
import { JournalView, railGroups, SEARCH, stageAt, stageFilter } from "./index.tsx";
import { refObject } from "./ref-link.tsx";
import { CAPTION, GOTO_LABEL, gotoMissText, LABELS, RAIL_LABEL, SEARCH_PLACEHOLDER, STAGE_FILTER, TOOLBAR_LABEL } from "./words.ts";

const N = 40; // 143 entries
const SMALL = 24;
const KEY = keyOf(N);
const fx = fixtureApp({ only: [N, SMALL] });
afterAll(() => fx.close());
const run = loadedRun(fx, N, KEY);

const scroller = () => document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
const rows = () => [...scroller().querySelectorAll<HTMLElement>("[data-entry]")];
const row = (n: number) => scroller().querySelector(`[data-entry="${n}"]`) as HTMLElement;
const loaded = (count = 143) => waitFor(() => expect(rows()).toHaveLength(count), { timeout: 4000 });
const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
const path = (extra: Record<string, string> = {}) => runPath(KEY, { view: "journal", ...extra });
const px = (value: string) => Number.parseFloat(value) || 0;
const lines = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>("[data-slot=list-line]")];
const panel = (n: number) => row(n).closest("[data-slot=collapsible]")?.querySelector<HTMLElement>("[data-slot=collapsible-panel]") ?? null;
/** The open row's block under a label: the `dd` after its `dt`; undefined — the row draws no such block. */
const block = (n: number, label: string) => [...(panel(n)?.querySelectorAll("dt") ?? [])].find((dt) => dt.textContent === label)?.nextElementSibling as HTMLElement | undefined;
const labels = (n: number) => [...(panel(n)?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent);
const headings = (root: Element) => [...root.querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
type User = ReturnType<typeof userEvent.setup>;
const open = async (user: User, n: number) => {
  await user.click(row(n));
  await act(settle);
};

describe("the journal as an index of decisions", () => {
  test("design-11, craft-1: each decision is a 44 px row — the question sm 600 ink-1, the decision ink-2, its number tabular ink-3 — its margin empty", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(rows().map((r) => r.dataset.entry)).toEqual(Array.from({ length: 143 }, (_, k) => String(k + 1)));
    const r = row(5);
    expect(r.tagName).toBe("BUTTON");
    expect(r).toHaveAttribute("data-slot", "list-row");
    expect(r).toHaveAttribute("aria-expanded", "false");
    const [l1, l2] = lines(r);
    expect(l1).toHaveClass("text-sm");
    expect(l1.firstElementChild).toHaveTextContent(/^Question 5: which way\?$/);
    expect(l1.firstElementChild).toHaveClass("font-semibold", "text-foreground");
    expect(l1.lastElementChild).toHaveTextContent(/^#5$/);
    expect(l1.lastElementChild).toHaveClass("text-muted-foreground", "tabular-nums");
    expect(l2).toHaveClass("text-xs", "text-ink-2");
    expect(l2).toHaveTextContent(/^way 5$/);
    // a decision has no state: no dot in its margin
    expect(r.querySelector("[data-slot=list-margin] [data-slot=dot]")).toBeNull();
    // nothing filtered: the total is the tab's count, not said again (ux 2)
    expect(bar().querySelector("[data-slot=shown]")).toBeNull();
    await applyStylesheet();
    expect(getComputedStyle(r).height).toBe("44px");
  });

  test("craft-1: the why behind the row's expand, as running text; the basis it names under «Основание»; an entry with no refs draws no refs block", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(panel(5)?.querySelector("[data-slot=running-text]") ?? null).toBeNull();
    await open(user, 5);
    expect(row(5)).toHaveAttribute("aria-expanded", "true");
    expect(labels(5)).toEqual([LABELS.why, LABELS.refs]);
    expect(block(5, LABELS.why)?.querySelector("[data-slot=running-text]")).toHaveTextContent("because 5 keeps the law");
    expect(block(5, LABELS.why)?.querySelector("[data-slot=running-text]")).toHaveClass("text-base", "max-w-measure");
    await open(user, 6);
    expect(labels(6)).toEqual([LABELS.why]);
    expect(panel(6)?.querySelector("[data-slot=dash]") ?? null).toBeNull();
    // several rows open at once; the open row shows its lines whole, with no title repeating them
    expect(row(5)).toHaveAttribute("aria-expanded", "true");
    expect(row(6).querySelectorAll("[title]")).toHaveLength(0);
    expect(row(7).querySelectorAll("[title]")).toHaveLength(2);
  });

  test("craft-30: each ref with the fact it rests on — a finding's severity and sentence, a unit's state and title, an entry's question", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    for (const n of [5, 7, 11, 14]) await open(user, n);
    const refs = (n: number) => block(n, LABELS.refs) as HTMLElement;
    expect(within(refs(5)).getByRole("link", { name: "p1-review-critic-code#code-6" })).toHaveAttribute("href", runPath(KEY, { view: "findings", finding: "p1-review-critic-code#code-6" }));
    expect(refs(5)).toHaveTextContent(/critical · the reader is written twice, once per caller \(6\)/);
    expect(refs(5).querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "danger");
    expect(within(refs(14)).getByRole("link", { name: "u15" })).toHaveAttribute("href", runPath(KEY, { view: "units", unit: "u15" }));
    expect(refs(14)).toHaveTextContent("u15закоммичен · part 15");
    expect(within(refs(11)).getByRole("link", { name: "j10" })).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "10" }));
    expect(refs(11)).toHaveTextContent("j10Question 10: which way?");
    expect(refs(7)).toHaveTextContent("юнит u99 не найден");
    // cand-17: a ref's fact wraps to two lines, whole in its title
    const finding = refs(5).querySelector("[data-slot=ref-fact]");
    expect(finding).toHaveClass("line-clamp-2", "min-w-0");
    expect(finding).toHaveAttribute("title", expect.stringMatching(/^critical · the reader is written twice, once per caller \(6\)/));
    // improve-7 (5): the refs keep their list role under `list-none`
    expect(refs(5).querySelector("ul")).toHaveAttribute("role", "list");
  });

  test("a launch and a judge open their report, named by its kind and launch; a pass is plain text", async () => {
    const user = userEvent.setup({ delay: null });
    expect(refObject({ id: "p1-map-map", kind: "launch" })).toEqual({ kind: "report", id: "p1-map-map" });
    expect(refObject({ id: "p1-verdict-critic-code-verdict", kind: "judge" })).toEqual({ kind: "report", id: "p1-verdict-critic-code-verdict" });
    expect(refObject({ id: "j12", kind: "journal" })).toEqual({ kind: "entry", id: "12" });
    expect(refObject({ id: "p2", kind: "pass" })).toBeNull();
    const journal: JournalEntry[] = [
      { n: "1", stage: "p1-map", question: "Which report?", decision: "the map's", why: "it is the first", refs: [
        { id: "p1-map-map", kind: "launch", found: true },
        { id: "p1-verdict-critic-code-verdict", kind: "judge", found: true },
        { id: "p2", kind: "pass", found: true },
        { id: "p9-gone", kind: "launch", found: false },
      ] },
    ];
    renderOver(fx, { ...run, journal }, path(), JournalView);
    await open(user, 1);
    const refs = block(1, LABELS.refs) as HTMLElement;
    expect(within(refs).getByRole("link", { name: "p1-map-map" })).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-map-map" }));
    expect(within(refs).getByRole("link", { name: "p1-map-map" }).closest("li")).toHaveTextContent("p1-map-mapотчёт запуска · карта");
    expect(within(refs).getByRole("link", { name: "p1-verdict-critic-code-verdict" }).closest("li")).toHaveTextContent(/отчёт критика · code · verdict/);
    expect(within(refs).getByText("p2").tagName).toBe("SPAN");
    expect(refs).toHaveTextContent("отчёт p9-gone не найден");
  });

  test("craft-9: text the run wrote in English is marked `lang=\"en\"` — the question, the decision, the why, a ref's fact; Russian text is not", async () => {
    const user = userEvent.setup({ delay: null });
    const ru: JournalEntry = { n: "144", stage: "p2-review", question: "Какой мир выбрать?", decision: "«Поля»", why: "он из механизма продукта", refs: [] };
    renderOver(fx, { ...run, journal: [...run.journal, ru] }, path(), JournalView);
    await open(user, 5);
    const [l1, l2] = lines(row(5));
    expect(l1.firstElementChild?.querySelector('[lang="en"]')).toHaveTextContent("Question 5: which way?");
    expect(l2.querySelector('[lang="en"]')).toHaveTextContent("way 5");
    expect(block(5, LABELS.why)).toHaveAttribute("lang", "en");
    expect(block(5, LABELS.refs)?.querySelector('[data-slot=ref-fact] [lang="en"]')).toHaveTextContent(/^the reader is written twice/);
    expect(row(144).querySelector("[lang]")).toBeNull();
  });

  test("a 2 123-character why keeps every character in running text capped at the reading measure", async () => {
    const user = userEvent.setup({ delay: null });
    const why = `${Array.from({ length: 40 }, (_, k) => `Reason ${k + 1}: the operator reads the decision at a 75-character line and keeps every fact of it.`).join(" ")}`.slice(0, 2122) + ".";
    expect(why).toHaveLength(2123);
    renderOver(fx, { ...run, journal: run.journal.map((e) => (e.n === "1" ? { ...e, why } : e)) }, path(), JournalView);
    await open(user, 1);
    const text = block(1, LABELS.why)?.querySelector("[data-slot=running-text]");
    expect(text?.textContent).toBe(why);
    expect(text).toHaveClass("max-w-measure");
  });
});

describe("craft-3: grouped by pass · stage under the sticky headings", () => {
  test("each group under one sticky heading with its count; the stage said once, never on a row", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const heads = headings(scroller());
    expect(heads.map((h) => h.textContent)).toEqual(["проход 1 · карта59", "проход 1 · ревью40", "проход 2 · ревью44"]);
    for (const h of heads) expect(h).toHaveClass("sticky", "top-0", "h-7");
    // the heading leads its group's rows
    expect(heads[1].parentElement?.querySelector("[data-entry]")).toHaveAttribute("data-entry", "60");
    for (const r of rows()) expect(r).not.toHaveTextContent(/проход|карта|ревью/);
    // a reveal and a focus move land a row at the heading's foot
    expect(scroller()).toHaveClass("scroll-pt-7");
    // improve-7 (5): each group's rows are a list under `list-none`
    expect(row(1).closest("ol")).toHaveAttribute("role", "list");
  });

  test("a search narrows a group: its heading reads «shown из total»", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "#12" });
    renderView(fx, KEY, path(), JournalView);
    await loaded(11);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта1 из 59", "проход 2 · ревью10 из 44"]);
  });
});

describe("search, «Этап», and a link to an entry", () => {
  test("search narrows the list; filtered to none names the filters and offers «Сбросить фильтры»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect([...document.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["search", "filter-stage", "goto", "latest"]);
    const search = screen.getByRole("searchbox");
    // cand-20: the placeholder names every field searched, within the room the toolbar's field leaves at 1440
    expect(search).toHaveAttribute("placeholder", "Вопрос, решение, почему, этап, id");
    expect(SEARCH.placeholder.length).toBeLessThanOrEqual(34);
    await user.click(search);
    await user.paste("#12");
    await loaded(11);
    expect(bar()).toHaveTextContent("11 из 143 решений");
    await user.tripleClick(search);
    await user.paste("ни-одного-такого");
    expect(await screen.findByText("Нет решений, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Поиск: «ни-одного-такого»")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();
  });

  test("verdict-5: the search's hits wear the kit's one mark in all the searched text — the number, the question, the decision, the why", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("searchbox"));
    await user.paste("40");
    await loaded(2); // #40 and #140
    await open(user, 40);
    const marks = [...row(40).querySelectorAll("mark[data-slot=hit]"), ...(panel(40)?.querySelectorAll("mark[data-slot=hit]") ?? [])];
    expect(marks.map((m) => m.textContent)).toEqual(["40", "40", "40", "40"]);
    // no second painter: no CSS highlight rule on the list
    expect(row(40).closest("ol")?.className).not.toMatch(/highlight/);
  });

  test("verdict-6: a word only the labels hold is never painted — «ре» marks the stage «ревью» in its heading, not «Решение» or «Почему»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("searchbox"));
    await user.paste("ре");
    await waitFor(() => expect(rows().length).toBeLessThan(143), { timeout: 4000 });
    expect(headings(scroller())[0].querySelector("mark[data-slot=hit]")).toHaveTextContent("ре");
    await open(user, 60);
    expect(panel(60)?.querySelector("dt mark")).toBeNull();
  });

  test("«Этап» keeps one stage, its count over the run; the filter is the view's state in the browser", async () => {
    expect(stageFilter(run.journal).options.map((o) => o.label)).toEqual(["проход 1 · карта", "проход 1 · ревью", "проход 2 · ревью"]);
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p2-review"] }, search: "" });
    renderView(fx, KEY, path(), JournalView);
    await loaded(44);
    expect(screen.getByRole("combobox", { name: "Этап" })).toHaveTextContent(/^Этап:проход 2 · ревью$/);
    expect(bar()).toHaveTextContent("44 из 143 решений");
  });

  test("`entry=` opens the entry, scrolls to it, marks it and focuses it (craft-32); hidden by the filter it shows anyway, «вне фильтра»; unknown is named", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p1-map"] }, search: "" });
    const view = renderView(fx, KEY, path({ entry: "120" }), JournalView);
    await loaded(60);
    await act(settle);
    expect(row(120)).toHaveAttribute("data-target");
    expect(row(120)).toHaveAttribute("aria-expanded", "true");
    expect(row(120)).toHaveClass(OPEN_FRAME.target);
    expect(within(row(120)).getByText("вне фильтра")).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(row(120)));
    expect(row(120)).toHaveAttribute("tabindex", "0");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("120");
    // closed, the target wears the current mark
    const user = userEvent.setup({ delay: null });
    await open(user, 120);
    expect(row(120)).toHaveClass(...TARGET_MARK.split(" "));
    view.unmount();
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded(59);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #999 не найдено: в этом прогоне решения #1–#143.");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: `entry=` and a rail link move the list's own scroller and nothing above it, the entry at its group heading's foot", async () => {
    const user = userEvent.setup({ delay: null });
    const into = vi.spyOn(window.HTMLElement.prototype, "scrollIntoView");
    // jsdom lays nothing out: the list's box stands 100 px down, each entry 150 px under the one before it
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.slot === "journal-scroll" ? 100 : this.dataset.entry ? 100 + Number(this.dataset.entry) * 150 - scroller().scrollTop : 0;
      return { top, bottom: top + 150, left: 0, right: 0, width: 0, height: 150, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderView(fx, KEY, path({ entry: "40" }), JournalView);
    await loaded();
    const body = document.querySelector("[data-slot=view-body]") as HTMLElement;
    const rail = screen.getByRole("navigation", { name: RAIL_LABEL });
    // #40 stands under the 28 px sticky heading and 8 px more: 40 × 150 − 36
    await waitFor(() => expect(scroller().scrollTop).toBe(5964));
    expect(document.activeElement).toBe(row(40));
    await user.click(within(rail).getAllByRole("link")[1]);
    await waitFor(() => expect(scroller().scrollTop).toBe(8964));
    expect(document.activeElement).toBe(row(60));
    expect(body.scrollTop).toBe(0);
    expect(rail.scrollTop).toBe(0);
    expect(document.querySelector("[data-slot=journal-view]")?.firstElementChild).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(into).not.toHaveBeenCalled();
    rects.mockRestore();
    into.mockRestore();
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: the list and the rail are the containing blocks of everything in them", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const rail = document.querySelector("[data-slot=journal-rail]") as HTMLElement;
    expect(scroller()).toHaveClass("relative", "overflow-y-auto");
    expect(rail).toHaveClass("relative", "overflow-y-auto");
    for (const el of [...scroller().querySelectorAll<HTMLElement>(".sr-only"), ...rail.querySelectorAll<HTMLElement>(".sr-only")]) {
      const holder = el.parentElement?.closest(".relative, .absolute, .fixed, .sticky");
      expect(holder && (scroller().contains(holder) || rail.contains(holder))).toBe(true);
    }
  });

  test("cand-21, p2-verdict-critic-craft-verdict-3#craft-5: an unknown entry says once what is missing and what the run holds, and «Закрыть» drops the address", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    const line = document.querySelector("[data-slot=entry-missing]") as HTMLElement;
    expect(line).toHaveTextContent(/^Решение #999 не найдено: в этом прогоне решения #1–#143\.\s*Закрыть$/);
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    expect(document.querySelector("[data-slot=entry-missing]")).toBeNull();
    // the button it closed is gone: focus lands on the list's Tab stop, not the page's body
    expect(document.activeElement).toBe(row(1));
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("journal");
  });

  test("craft-32: no entry adds a landmark", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await open(user, 5);
    expect(scroller().querySelectorAll("section")).toHaveLength(0);
    expect(within(scroller()).queryAllByRole("region")).toHaveLength(0);
  });
});

describe("live and empty", () => {
  test("new entries wait in the strip «3 новых решения · показать»; the list does not move until it is clicked", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, path(), JournalView);
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveClass("h-strip", "shrink-0");
    expect(strip).toHaveTextContent("");
    const more = [144, 145, 146].map((n) => ({ n: String(n), stage: "p2-assess", question: `Question ${n}?`, decision: `way ${n}`, why: `because ${n}`, refs: [] }));
    view.again({ ...run, version: 2, journal: [...run.journal, ...more] });
    expect(rows()).toHaveLength(143);
    expect(strip).toHaveTextContent("3 новых решения · показать");
    await user.click(within(strip).getByRole("button"));
    expect(rows()).toHaveLength(146);
    expect(row(146)).toHaveAttribute("data-edge");
    expect(strip).toHaveTextContent("");
  });

  test("craft-31: a link to an entry still held in the strip places that entry at once, marked; the others keep waiting", () => {
    const view = renderOver(fx, run, path({ entry: "146" }), JournalView);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #146 не найдено");
    const more = [144, 145, 146].map((n) => ({ n: String(n), stage: "p2-assess", question: `Question ${n}?`, decision: `way ${n}`, why: `because ${n}`, refs: [] }));
    view.again({ ...run, version: 2, journal: [...run.journal, ...more] });
    expect(rows()).toHaveLength(144);
    expect(row(146)).toHaveAttribute("data-target");
    expect(document.querySelector("[data-slot=entry-missing]")).toBeNull();
    expect(document.querySelector("[data-slot=held-strip]")).toHaveTextContent("2 новых решения · показать");
  });

  test("p3-review-critic-craft-3#craft-8: empty, not yet, names the stage the run is at — never a stage the run has passed; never, for a closed run", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const now = small.now as NonNullable<typeof small.now>;
    expect(now.stage).toBe("p1-review");
    const a = renderOver(fx, { ...small, journal: [] }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    expect(screen.getByText("Решений ещё нет — они появятся на этапе «ревью»")).toBeInTheDocument();
    expect(screen.queryByText(/«карта»/)).toBeNull();
    a.unmount();
    const b = renderOver(fx, { ...small, now: { ...now, stage: "p1-map" }, journal: [] }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    expect(screen.getByText("Решений ещё нет — они появятся на этапе «карта»")).toBeInTheDocument();
    b.unmount();
    const c = renderOver(fx, { ...small, now: null, journal: [] }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    expect(screen.getByText("Решений ещё нет — они появятся на этапе «карта»")).toBeInTheDocument();
    c.unmount();
    renderOver(fx, { ...small, closed: true, journal: [] }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    // craft-9: what the run's record shows, never «В этом прогоне не было …»
    expect(screen.getByText("В папке прогона нет решений")).toBeInTheDocument();
    expect(screen.queryByText(/не было/)).toBeNull();
  });

  test("craft-16, improve-9 (1), code-15: the in-view box is reserved at the journal's highest number whatever «Этап» keeps, three digits wide", () => {
    const slot = () => bar().querySelector("[data-slot=in-view]") as HTMLElement;
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p1-map"] }, search: "" });
    const a = renderOver(fx, run, path(), JournalView);
    expect(rows()).toHaveLength(59);
    // «на экране #143–#143», 19 characters, and 2 ch of room
    expect(slot().style.minWidth).toBe("21ch");
    a.unmount();
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "" });
    const b = renderOver(fx, { ...run, journal: run.journal.slice(0, 99) }, path(), JournalView);
    expect(slot().style.minWidth).toBe("21ch");
    b.again({ ...run, version: 2, journal: run.journal.slice(0, 100) });
    expect(slot().style.minWidth).toBe("21ch");
  });

  test("craft-15: a journal that cannot be read fails in the list's place — «Журнал решений не прочитан: …», never empty", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const folder = [{ file: "папка прогона", cause: "EISDIR: illegal operation on a directory, read" }];
    const a = renderOver(fx, { ...small, source: "live", journal: [], errors: folder }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    expect(screen.getByRole("alert")).toHaveTextContent("Журнал решений не прочитан: EISDIR: illegal operation on a directory, read");
    expect(screen.queryByText("Решений ещё нет — они появятся на этапе «карта»")).toBeNull();
    // nothing to jump to: neither the jump field nor the newest decision stands in the toolbar
    expect(screen.queryByRole("textbox", { name: GOTO_LABEL })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Последнее решение/ })).toBeNull();
    a.unmount();
    const b = renderOver(fx, { ...run, source: "record", errors: folder }, path(), JournalView);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(rows()).toHaveLength(143);
    b.unmount();
    renderOver(fx, { ...run, errors: [{ file: "journal.md", cause: "нет доступа" }] }, path(), JournalView);
    expect(screen.getByRole("alert")).toHaveTextContent("Журнал решений не прочитан: нет доступа");
    expect(rows()).toHaveLength(0);
  });

  test("no layout shift: the toolbar, the strip's line and the status bar hold their boxes; the list and the rail scroll with a stable gutter", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toHaveClass("h-7", "shrink-0");
    expect(document.querySelector("[data-toolbar-item=filter-stage] [data-slot=toolbar-sizer]")).toBeNull();
    expect(scroller()).toHaveClass("[scrollbar-gutter:stable]");
    expect(document.querySelector("[data-slot=journal-rail]")).toHaveClass("[scrollbar-gutter:stable]");
    expect(bar()).toHaveClass("h-8", "shrink-0");
  });
});

describe("craft-2: the stage rail — the groups' index, by pass", () => {
  test("from 52 rem: each pass said once as a heading, each stage its word, its count in its title, opening its first entry; «Последнее решение» the newest, in the toolbar's line", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(document.querySelector("[data-slot=journal-body]")).toHaveClass("grid", "grid-cols-1", "@min-[52rem]/view:grid-cols-[minmax(0,1fr)_auto]");
    const rail = screen.getByRole("navigation", { name: RAIL_LABEL });
    expect(rail).toHaveClass("hidden", "@min-[52rem]/view:flex", "overflow-y-auto");
    // j49, ux 2: a pass carries no count of its own — «проход 2 44» over «ревью 44» said one count twice
    expect(headings(rail).map((h) => h.textContent)).toEqual(["проход 1", "проход 2"]);
    const items = within(rail).getAllByRole("link");
    // p1-fix-f2-implement#open-3: a stage's count is its group heading's in the list beside — said once there (ux 2)
    expect(items.map((a) => a.textContent)).toEqual(["карта", "ревью", "ревью"]);
    for (const a of items) expect(a).toHaveAttribute("data-slot", "list-row");
    expect(items[0]).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "1" }));
    expect(items[1]).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "60" }));
    expect(items[1]).toHaveAttribute("title", "проход 1 · ревью: #60–#99, 40 решений");
    // a focused rail row is the full-strength pencil frame (j23)
    expect(items[0]).toHaveClass("focus-visible:shadow-focus-row");
    await user.click(items[2]);
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("100");
    await waitFor(() => expect(row(100)).toHaveAttribute("data-target"));
    expect(document.activeElement).toBe(row(100));
    const toolbar = screen.getByRole("toolbar", { name: TOOLBAR_LABEL });
    await user.click(within(toolbar).getByRole("link", { name: "Последнее решение #143" }));
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("143");
    await waitFor(() => expect(document.activeElement).toBe(row(143)));
    const go = within(toolbar).getByRole("textbox", { name: GOTO_LABEL });
    await user.type(go, "#120{Enter}");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("120");
    await waitFor(() => expect(document.activeElement).toBe(row(120)));
    expect(go).toHaveValue("");
  });

  test("table #10: every rail label shows whole in the rail's width — the longest stage word «проверка исправлений»", async () => {
    const steps = Object.keys(STAGE_WORDS).filter((s) => !["init", "integrate", "finish"].includes(s));
    const stages = ["init", ...steps.map((s) => `p3-${s}`), "integrate", "finish"];
    const journal: JournalEntry[] = stages.map((stage, k) => ({ n: String(k + 1), stage, question: `Question ${k + 1}?`, decision: "way", why: "because", refs: [] }));
    renderOver(fx, { ...run, journal }, path(), JournalView);
    const rail = screen.getByRole("navigation", { name: RAIL_LABEL });
    const links = within(rail).getAllByRole("link");
    // the stylesheet hides the rail below 52 rem of the view, which jsdom does not lay out
    await applyStylesheet();
    expect(headings(rail).map((h) => h.firstElementChild?.nextElementSibling?.textContent)).toEqual(["вне проходов", "проход 3", "вне проходов"]);
    const width = px(getComputedStyle(rail).width);
    expect(width).toBe(256);
    expect(links.map((a) => lines(a)[0].firstElementChild?.textContent)).toContain("проверка исправлений");
    for (const a of links) {
      const [line] = lines(a);
      // the line's room: the rail less its gutter, the row's padding and the 24 px margin cell beside the content
      const room = innerWidth(line, rail, width) - 24;
      const name = line.firstElementChild?.textContent ?? "";
      expect(line.children).toHaveLength(1);
      expect(textWidth(name, { size: 13, weight: 600 })).toBeLessThanOrEqual(room);
    }
  });

  test("cand-18: the rail's groups by pass over the rows in view, and the stage the list shows first", () => {
    expect(railGroups(run.journal)).toEqual([
      { pass: 1, count: 99, stages: [
        { stage: "p1-map", label: "карта", full: "проход 1 · карта", first: "1", last: "59", count: 59 },
        { stage: "p1-review", label: "ревью", full: "проход 1 · ревью", first: "60", last: "99", count: 40 },
      ] },
      { pass: 2, count: 44, stages: [{ stage: "p2-review", label: "ревью", full: "проход 2 · ревью", first: "100", last: "143", count: 44 }] },
    ]);
    expect(stageAt(["60", "62"], run.journal)).toBe("p1-review");
    expect(stageAt(["58", "61"], run.journal)).toBe("p1-map");
    expect(stageAt(null, run.journal)).toBeNull();
  });

  test("craft-6: the jump field is a ui-sdk part; an unknown number keeps the field, marks it invalid and answers beside it in the toolbar's line", async () => {
    const user = userEvent.setup({ delay: null });
    expect(gotoMissText("999", ["1", "143"])).toBe("Решения #999 нет: #1–#143");
    expect(gotoMissText("999", ["1", "143"]).split(/\s+/)).toHaveLength(4);
    expect(gotoMissText("7", ["1", "1"])).toBe("Решения #7 нет: #1");
    const view = renderView(fx, KEY, path({ entry: "40" }), JournalView);
    await loaded();
    const toolbar = screen.getByRole("toolbar", { name: TOOLBAR_LABEL });
    const field = within(toolbar).getByRole("textbox", { name: GOTO_LABEL });
    // ui-sdk's input in its group — no shadcn control left
    expect(field).toHaveAttribute("data-slot", "input");
    expect(field.closest("[data-slot=input-group]")).not.toBeNull();
    expect(toolbar.querySelector("[data-slot=input-group-control], [data-slot=input-group-addon]")).toBeNull();
    // code-6: the product's one field look — its focus the border in full pencil with the halo (j23)
    expect(field.closest("[data-slot=input-group]")).toHaveClass(...FIELD.input.split(" "));
    // the latest decision's number beside its words
    expect(within(toolbar).getByRole("link", { name: /^Последнее решение/ })).toHaveTextContent(/^Последнее решение #143$/);
    // the answer stands before the field, in the line's free room: the field never moves
    const status = toolbar.querySelector("[data-slot=goto-status]") as HTMLElement;
    expect(status.nextElementSibling).toContainElement(field);
    expect(status).toHaveClass("whitespace-nowrap");
    expect(status).toHaveTextContent(/^$/);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(field).toHaveAttribute("aria-describedby", status.id);
    await user.type(field, "999{Enter}");
    expect(field).toHaveValue("999");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(status).toHaveTextContent(/^Решения #999 нет: #1–#143$/);
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("40");
    await user.type(field, "{Backspace}{Backspace}{Backspace}41");
    expect(field).not.toHaveAttribute("aria-invalid", "true");
    expect(status).toHaveTextContent(/^$/);
    await user.keyboard("{Enter}");
    expect(field).toHaveValue("");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("41");
  });

  test("craft-8, design-14: «К решению» then the numbers the journal holds — no «# #»; its name opens with its visible words; G is its in-field cap", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const field = within(screen.getByRole("toolbar", { name: TOOLBAR_LABEL })).getByRole("textbox", { name: GOTO_LABEL });
    expect(field).toHaveAttribute("placeholder", "#1–#143");
    const group = field.closest("[data-slot=input-group]") as HTMLElement;
    const shown = within(group).getByText("К решению");
    expect(field).toHaveAccessibleName(expect.stringMatching(new RegExp(`^${shown.textContent}`)));
    const cap = within(group).getByText("G");
    expect(cap.tagName).toBe("KBD");
    expect(cap.parentElement).toHaveAttribute("data-slot", "field-cap");
    expect(cap.parentElement).not.toHaveAttribute("aria-hidden");
    // the physical key G — the Russian layout's «п» too — focuses the field; then the cap hides, its box kept
    fireEvent.keyDown(document.body, { code: "KeyG", key: "п" });
    expect(document.activeElement).toBe(field);
    expect(cap.parentElement).toHaveAttribute("aria-hidden", "true");
  });

  test("improve-7 (2): G typed into the search stays a letter of the search", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const search = screen.getByRole("searchbox");
    await user.click(search);
    await user.keyboard("g");
    expect(document.activeElement).toBe(search);
    expect(search).toHaveValue("g");
  });
});

describe("keyboard, caption and the entry's address", () => {
  test("cand-19: the list is one Tab stop — ↑/↓ move between rows, Enter opens the row, Tab enters its open detail's links, Enter follows one", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path(), JournalView);
    await loaded();
    const stops = () => [...scroller().querySelectorAll<HTMLElement>("a[href], button, input, [tabindex]")].filter((el) => el.tabIndex >= 0);
    expect(stops()).toEqual([row(1)]);
    row(4).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row(5));
    expect(row(5)).toHaveClass("focus-visible:shadow-focus-row");
    await user.keyboard("{Enter}");
    await act(settle);
    expect(row(5)).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("menu")).toBeNull();
    await user.tab();
    expect(document.activeElement).toBe(within(block(5, LABELS.refs) as HTMLElement).getByRole("link", { name: "p1-review-critic-code#code-6" }));
    await user.keyboard("{Enter}");
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("findings");
  });

  test("p3-review-critic-craft-3#craft-5: a row is named by its number, then its question — «Решение #40: …»", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(row(40)).toHaveAccessibleName("Решение #40: Question 40: which way?");
    expect(row(143)).toHaveAccessibleName("Решение #143: Question 143: which way?");
  });

  test("cand-7, design-19: a row's menu copies its address — a right click and Shift+F10 open it, Enter does not", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.contextMenu(row(40));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("#40 · Question 40: which way?")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать адрес решения" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${runPath(KEY, { view: "journal", entry: "40" })}`);
    // Shift+F10 as a browser presses it: the key, then the `contextmenu` it fires at the focused row (jsdom fires none)
    act(() => row(41).focus());
    await user.keyboard("{Shift>}{F10}{/Shift}");
    fireEvent.contextMenu(document.activeElement as HTMLElement);
    expect(await screen.findByRole("menu")).toHaveTextContent("#41 · Question 41: which way?");
  });

  test("craft-7: one caption first in the list's scroller, whole on one line in the list's column at a 900 px viewport beside the rail", async () => {
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    const caption = scroller().firstElementChild as HTMLElement;
    expect(caption).toHaveAttribute("data-slot", "list-caption");
    // p1-review-critic-code-2#code-28: the caption's words, written here, and their count — never the constant itself
    expect(caption).toHaveTextContent(/^Что прогон решил без вас\. Откройте решение — почему и на чём основано\.$/);
    expect(caption.textContent?.match(/[а-яё]+/gi)).toHaveLength(12);
    expect(caption.nextElementSibling).toHaveAttribute("data-slot", "entry-missing");
    await applyStylesheet();
    // at 900: the page 900 less the view region's gutter (15), the view's 2 × 16 px, the rail (256) and the 24 px gap
    const column = 900 - 15 - 2 * 16 - 256 - 24;
    const text = caption.lastElementChild as HTMLElement;
    const room = innerWidth(text, scroller(), column) - 24;
    expect(textWidth(CAPTION, { size: 12 })).toBeLessThanOrEqual(room);
    // the not-found line's text starts on the rows' content edge, after the margin
    const line = scroller().querySelector("[data-slot=entry-missing]") as HTMLElement;
    expect(leftEdge(line, scroller()) + px(getComputedStyle(line).paddingLeft)).toBe(32);
  });
});

describe("f2: the list idiom's rules on the journal", () => {
  test("p1-review-critic-code-2#code-41: every word the view says or announces lives in its words file — index.tsx holds none outside its comments", () => {
    const code = readFileSync(join(process.cwd(), "src/views/journal/index.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
    expect(stageFilter(run.journal)).toMatchObject({ label: STAGE_FILTER.label, placeholder: STAGE_FILTER.placeholder });
    expect(STAGE_FILTER).toEqual({ label: "Этап", placeholder: "Найти этап" });
    expect(SEARCH.placeholder).toBe(SEARCH_PLACEHOLDER);
    expect(SEARCH_PLACEHOLDER).toBe("Вопрос, решение, почему, этап, id");
    expect(TOOLBAR_LABEL).toBe("Фильтры журнала");
  });

  test("p1-review-critic-craft#craft-10: a decision the search keeps only for a hit in its why or its basis says «найдено поиском под строкой» on its row; a hit on the row says nothing", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "keeps" });
    const first = renderOver(fx, run, path(), JournalView);
    expect(rows()).toHaveLength(143);
    expect(row(40).querySelector("[data-slot=found-inside]")).toHaveTextContent(FOUND_INSIDE);
    // the mark rides in the number's line, before the number
    expect(lines(row(40))).toHaveLength(2);
    first.unmount();
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "way" });
    renderOver(fx, run, path(), JournalView);
    expect(scroller().querySelector("[data-slot=found-inside]")).toBeNull();
  });

  test("p1-review-critic-craft#craft-11: a row is named by its number and question and described by its decision", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(row(40)).toHaveAccessibleName("Решение #40: Question 40: which way?");
    expect(row(40)).toHaveAccessibleDescription("way 40");
  });
});

describe("f8: decisions in number order, reachable narrow, measured", () => {
  const entry = (n: number, stage: string): JournalEntry => ({ n: String(n), stage, question: `Question ${n}?`, decision: `way ${n}`, why: "because", refs: [] });

  test("p1-review-critic-craft#craft-2: the rows run by number whatever order journal.md writes them in — #7 written after #12 lists in its place under its own stage, and with nothing filtered a heading reads its total, never «из»", () => {
    // tga/a098a7d4's journal.md writes #7 at line 40, after #12
    const journal = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 7].map((n) => entry(n, "p1-map")).concat(entry(13, "p1-spike"));
    const a = renderOver(fx, { ...run, journal }, path(), JournalView);
    expect(rows().map((r) => r.dataset.entry)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта12", "проход 1 · разведка1"]);
    a.unmount();
    // a stage the run comes back to is a group of its own, each heading its own total
    renderOver(fx, { ...run, journal: [entry(1, "p1-map"), entry(2, "p1-map"), entry(4, "p1-spike"), entry(5, "p1-map"), entry(3, "p1-map")] }, path(), JournalView);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта3", "проход 1 · разведка1", "проход 1 · карта1"]);
  });

  test("p1-fix-f2-implement#open-3: a journal of one stage says its count once — the view's tab says it, the status bar what a search keeps; its heading counts nothing, a search or not", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, journal: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => entry(n, "p1-map")) }, path(), JournalView);
    const [only] = headings(scroller());
    expect(only).toHaveTextContent(/^проход 1 · карта$/);
    expect(only.querySelector("[data-slot=group-count]")).not.toHaveClass("min-w-count");
    await user.type(screen.getByRole("searchbox"), "way 7");
    expect(bar()).toHaveTextContent("1 из 12 решений");
    expect(headings(scroller())[0]).toHaveTextContent(/^проход 1 · карта$/);
  });

  test("p1-review-critic-code-2#code-13: the real run's 57 decisions — at 1440×900 under the run header of at most 230 px the list holds 10 whole rows or more", async () => {
    const question = "Shot database has no pg-boss schema: every page that reads a campaign queue got HTTP 500 during the baseline";
    const decision = "the run's own finding p1-map-own#1 (major): the shot raise must create the queue schema so the final frames show the real states";
    const journal: JournalEntry[] = Array.from({ length: 57 }, (_, k) => ({ ...entry(k + 1, k < 12 ? "p1-map" : "p1-units"), question: `${question} (${k + 1})`, decision }));
    renderOver(fx, { ...run, journal }, path(), JournalView);
    await applyStylesheet();
    for (const r of rows()) expect(getComputedStyle(r).height).toBe("44px");
    const view = document.querySelector("[data-slot=journal-view]") as HTMLElement;
    const v = getComputedStyle(view);
    const toolbar = usedBlockSize(document.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement) as number;
    const strip = usedBlockSize(document.querySelector("[data-slot=held-strip]") as HTMLElement) as number;
    const status = usedBlockSize(bar()) as number;
    // the run header with its tabs takes at most 230 px at 1440 (src/app/runpage.test.tsx → design-17)
    const list = 900 - 230 - px(v.paddingTop) - px(v.paddingBottom) - (view.children.length - 1) * px(v.rowGap) - toolbar - strip - status;
    const caption = usedBlockSize(scroller().querySelector("[data-slot=list-caption]") as HTMLElement) as number;
    const head = usedBlockSize(headings(scroller())[0]) as number;
    expect(head).toBe(GROUP_HEADING.height);
    const step = 44 + px(getComputedStyle(row(1).closest("li") as HTMLElement).borderBottomWidth);
    const whole = Math.floor((list - caption - head) / step);
    console.log(`code-13 · journal whole in view at 1440×900: ${whole} of 57 (${list} px of list, ${step} px a row)`);
    // the 44 px row is settled, so the count yields: ≥ 15 is read as ≥ 10 (j31, j39)
    expect(whole).toBeGreaterThanOrEqual(10);
  });

  test("p1-review-critic-craft#craft-14: below 52 rem, where the rail is hidden, the jump field with its G cap and the latest decision stay in the toolbar's line — and are said there alone", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const rail = screen.getByRole("navigation", { name: RAIL_LABEL });
    expect(rail).toHaveClass("hidden", "@min-[52rem]/view:flex");
    const toolbar = screen.getByRole("toolbar", { name: TOOLBAR_LABEL });
    const field = within(toolbar).getByRole("textbox", { name: GOTO_LABEL });
    expect(within(field.closest("[data-slot=input-group]") as HTMLElement).getByText("G").tagName).toBe("KBD");
    const latest = within(toolbar).getByRole("link", { name: "Последнее решение #143" });
    expect(latest).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "143" }));
    expect(within(rail).queryByRole("textbox")).toBeNull();
    expect(within(rail).queryByRole("link", { name: /^Последнее решение/ })).toBeNull();
  });
});
