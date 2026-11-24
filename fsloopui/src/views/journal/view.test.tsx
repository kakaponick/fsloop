// @vitest-environment jsdom
// Done-criteria 0, 3 and 6: «Журнал» over u1's handler on the fixture run of 143 entries — a reading list in `#`
// order, each entry an article with its address: the question as its heading, then «Решение», «Почему» and «Ссылки»
// in a hanging label column, each ref with the fact it resolves to; search and «Этап», filtered to none, the hits
// marked; a link to an entry scrolls to it, marks it and takes focus; new entries wait in the strip, a linked one is
// placed at once; the entries in view in the status bar; a journal that cannot be read fails in its place; every late
// part's box reserved (f7: craft-15, craft-16, craft-30, craft-31, craft-32).
import "../../ui/test-setup.ts";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test, vi } from "vitest";
import type { JournalEntry } from "../../../shared/model.ts";
import { TARGET_MARK, writePref } from "@/ui";
import { runPath } from "../../app/routes.ts";
import { fixtureApp, keyOf, loadedRun, renderOver, renderView } from "../reports/testing.tsx";
import { applyStylesheet, contentWidth, innerWidth, leftEdge, textWidth } from "../../app/layout-testing.ts";
import { entryHead, gotoMissText, JournalView, LABELS, railStages, SEARCH, stageAt, stageFilter } from "./index.tsx";
import { refObject } from "./ref-link.tsx";

const N = 40; // 143 entries
const SMALL = 24;
const KEY = keyOf(N);
const fx = fixtureApp({ only: [N, SMALL] });
afterAll(() => fx.close());
const run = loadedRun(fx, N, KEY);

const articles = () => [...document.querySelectorAll<HTMLElement>("article[data-entry]")];
const article = (n: number) => document.querySelector(`article[data-entry="${n}"]`) as HTMLElement;
const loaded = (count = 143) => waitFor(() => expect(articles()).toHaveLength(count), { timeout: 4000 });
const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
const path = (extra: Record<string, string> = {}) => runPath(KEY, { view: "journal", ...extra });
const px = (value: string) => Number.parseFloat(value) || 0;
/** The value an entry gives a label: the `dd` after its `dt`; undefined — the entry has no such row. */
const fact = (a: HTMLElement, label: string) => [...a.querySelectorAll("dt")].find((dt) => dt.textContent === label)?.nextElementSibling as HTMLElement | undefined;

describe("the journal as a reading list", () => {
  test("143 entries in `#` order: «#n · этап», the question as heading, «Решение», «Почему», «Ссылки»", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(articles().map((a) => a.dataset.entry)).toEqual(Array.from({ length: 143 }, (_, k) => String(k + 1)));
    const e = article(5);
    expect(e).toHaveAttribute("id", "j5");
    expect(e.querySelector("p")).toHaveTextContent("#5 · проход 1 · карта");
    expect(within(e).getByRole("heading", { level: 3 })).toHaveTextContent("Question 5: which way?");
    expect(fact(e, LABELS.decision)).toHaveTextContent("way 5");
    expect(fact(e, LABELS.why)).toHaveTextContent("because 5 keeps the law");
    expect(entryHead({ n: "120", stage: "p2-review" })).toBe("#120 · проход 2 · ревью");
    expect(bar()).toHaveTextContent("143 решения");
  });

  test("craft-16: the question at Title 14 px, the decision leads in ink, the labels in a hanging column from 40 rem", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const e = article(40);
    // `text-base` is the Title role, 14 px, in this theme (styles/index.css: --text-base 0.875rem; DESIGN.md → Typography)
    expect(within(e).getByRole("heading", { level: 3 })).toHaveClass("text-base", "font-semibold");
    expect([...e.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Решение", "Почему", "Ссылки"]);
    // cand-23: the decision leads in ink at the body's weight — 600 belongs to the question alone (DESIGN.md → Typography)
    expect(fact(e, LABELS.decision)?.firstElementChild).toHaveClass("text-foreground");
    expect(fact(e, LABELS.decision)?.firstElementChild).not.toHaveClass("font-medium");
    expect(e.querySelector("dl")).toHaveClass("grid-cols-1", "@min-[40rem]/view:grid-cols-[5.5rem_minmax(0,1fr)]");
    // cand-22: an entry without refs keeps its «Ссылки» row, the value «—» (rules/ui → Conventions 5)
    expect([...article(6).querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Решение", "Почему", "Ссылки"]);
    expect(fact(article(6), LABELS.refs)?.querySelector("[data-slot=dash]")).not.toBeNull();
  });

  test("craft-16, improve-9 (1): the status bar names the entries in view through the shared in-view part, its box reserved before it is known", async () => {
    // the words and the measure are the shared part's (src/ui/in-view.test.tsx): «на экране #40–#42»
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const slot = bar().querySelector("[data-slot=in-view]") as HTMLElement;
    // the widest form at the production shape (143 entries), «на экране #143–#143», is 19 characters, with 2 ch of
    // room — the box the bar's counts slot holds from the first paint
    expect(slot.style.minWidth).toBe("21ch");
  });

  test("craft-30: each ref with the fact it rests on — a finding's severity and sentence, a unit's state and title, an entry's question", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const refs = (n: number) => fact(article(n), LABELS.refs) as HTMLElement;
    expect(within(refs(5)).getByRole("link", { name: "p1-review-critic-code#code-6" })).toHaveAttribute("href", runPath(KEY, { view: "findings", finding: "p1-review-critic-code#code-6" }));
    expect(refs(5)).toHaveTextContent(/critical · the reader is written twice, once per caller \(6\)/);
    expect(refs(5).querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "danger");
    expect(within(refs(14)).getByRole("link", { name: "u15" })).toHaveAttribute("href", runPath(KEY, { view: "units", unit: "u15" }));
    expect(refs(14)).toHaveTextContent("u15закоммичен · part 15");
    expect(within(refs(11)).getByRole("link", { name: "j10" })).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "10" }));
    expect(refs(11)).toHaveTextContent("j10Question 10: which way?");
    expect(refs(7)).toHaveTextContent("юнит u99 не найден");
    expect(fact(article(6), LABELS.refs)).toHaveTextContent("—");
  });

  test("cand-17: a ref's fact wraps to two lines in the column beside it, whole in its title", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const finding = fact(article(5), LABELS.refs)?.querySelector("[data-slot=ref-fact]");
    expect(finding).toHaveClass("line-clamp-2", "min-w-0");
    expect(finding).not.toHaveClass("truncate");
    expect(finding).toHaveAttribute("title", expect.stringMatching(/^critical · the reader is written twice, once per caller \(6\)/));
    expect(finding?.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "danger");
    const unit = fact(article(14), LABELS.refs)?.querySelector("[data-slot=ref-fact]");
    expect(unit).toHaveClass("line-clamp-2");
    expect(unit).toHaveTextContent("закоммичен · part 15");
  });

  test("a launch and a judge open their report, named by its kind and launch; a pass is plain text", () => {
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
    const refs = fact(article(1), LABELS.refs) as HTMLElement;
    expect(within(refs).getByRole("link", { name: "p1-map-map" })).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-map-map" }));
    expect(within(refs).getByRole("link", { name: "p1-map-map" }).closest("li")).toHaveTextContent("p1-map-mapотчёт запуска · карта");
    expect(within(refs).getByRole("link", { name: "p1-verdict-critic-code-verdict" })).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-verdict-critic-code-verdict" }));
    expect(within(refs).getByRole("link", { name: "p1-verdict-critic-code-verdict" }).closest("li")).toHaveTextContent(/отчёт критика · code · verdict/);
    expect(within(refs).getByText("p2").tagName).toBe("SPAN");
    expect(refs).toHaveTextContent("отчёт p9-gone не найден");
  });

  test("a 2 123-character entry keeps every character in a column capped at the reading measure", () => {
    const why = `${Array.from({ length: 40 }, (_, k) => `Reason ${k + 1}: the operator reads the decision at a 75-character line and keeps every fact of it.`).join(" ")}`.slice(0, 2122) + ".";
    expect(why).toHaveLength(2123);
    renderOver(fx, { ...run, journal: run.journal.map((e) => (e.n === "1" ? { ...e, why } : e)) }, path(), JournalView);
    expect(fact(article(1), LABELS.why)?.querySelector("[data-slot=running-text]")?.textContent).toBe(why);
    // the text column keeps the measure beside the 5.5 rem label column and its 1 rem gap, plus the entry's padding
    expect(article(1).closest("ol")).toHaveClass("max-w-[calc(var(--container-measure)+8.5rem)]");
  });
});

describe("search, «Этап», and a link to an entry", () => {
  test("search narrows the list; filtered to none names the filters and offers «Сбросить фильтры»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect([...document.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["search", "filter-stage"]);
    const search = screen.getByRole("searchbox");
    // cand-20: the placeholder names every field searched — the question, the decision, the why, the stage, and «id»
    // for the entry's number and its refs' ids — within the ~215 px the 320 px field leaves its text at 1440 px
    // beside its icon, key cap and two buttons: 34 characters at the body's 13 px
    expect(search).toHaveAttribute("placeholder", "Вопрос, решение, почему, этап, id");
    expect(SEARCH.placeholder.length).toBeLessThanOrEqual(34);
    await user.click(search);
    await user.paste("#12");
    await loaded(11);
    expect(bar()).toHaveTextContent("11 из 143 решений");
    // the term replaced whole, as a select-all and a paste do: no list of 143 rendered between the two searches
    await user.tripleClick(search);
    await user.paste("ни-одного-такого");
    expect(await screen.findByText("Нет решений, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Поиск: «ни-одного-такого»")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();
  });

  test("verdict-5: the search's hits wear the kit's one mark in all the searched text — the head, the question, «Решение», «Почему»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("searchbox"));
    await user.paste("40");
    await loaded(2); // #40 and #140
    const marks = [...article(40).querySelectorAll("mark[data-slot=hit]")];
    // «#40 · …», the question, «way 40», «because 40 …»: one painter, the table's `Highlight`
    expect(marks.map((m) => m.textContent)).toEqual(["40", "40", "40", "40"]);
    expect(marks[0].closest("p")?.textContent).toMatch(/^#40 · /);
    expect(within(article(40)).getByRole("heading", { level: 3 }).querySelector("mark[data-slot=hit]")).toHaveTextContent("40");
    // no second painter: no CSS highlight rule on the list
    expect(article(40).closest("ol")?.className).not.toMatch(/highlight/);
  });

  test("verdict-6: a word only the labels hold is never painted — «ре» marks the stage «ревью», not «Решение»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("searchbox"));
    await user.paste("ре");
    await waitFor(() => expect(articles().length).toBeLessThan(143), { timeout: 4000 });
    const first = articles()[0];
    expect(first.querySelector("p mark[data-slot=hit]")).toHaveTextContent("ре");
    for (const a of articles()) expect(a.querySelector("dt mark")).toBeNull();
  });

  test("«Этап» keeps one stage, its count over the run; the filter is the view's state in the browser", async () => {
    expect(stageFilter(run.journal).options.map((o) => o.label)).toEqual(["проход 1 · карта", "проход 1 · ревью", "проход 2 · ревью"]);
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p2-review"] }, search: "" });
    renderView(fx, KEY, path(), JournalView);
    await loaded(44);
    expect(screen.getByRole("combobox", { name: "Этап" })).toHaveTextContent(/^Этап:проход 2 · ревью$/);
    expect(bar()).toHaveTextContent("44 из 143 решений");
  });

  test("`entry=` scrolls to the entry, marks it and focuses it (craft-32); hidden by the filter it shows anyway, «вне фильтра»; unknown is named", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p1-map"] }, search: "" });
    const view = renderView(fx, KEY, path({ entry: "120" }), JournalView);
    await loaded(60);
    expect(article(120)).toHaveAttribute("data-target");
    expect(article(120)).toHaveClass(...TARGET_MARK.split(" "));
    expect(within(article(120)).getByText("вне фильтра")).toBeInTheDocument();
    // focused, it holds the list's one Tab stop (cand-19)
    await waitFor(() => expect(document.activeElement).toBe(article(120)));
    expect(article(120)).toHaveAttribute("tabindex", "0");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("120");
    view.unmount();
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded(59);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #999 не найдено: в этом прогоне решения #1–#143.");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: `entry=` and a rail link move the list's own scroller and nothing above it — never scrollIntoView, the toolbar stays in view", async () => {
    const user = userEvent.setup({ delay: null });
    const into = vi.spyOn(window.HTMLElement.prototype, "scrollIntoView");
    // jsdom lays nothing out: the list's box stands 100 px down, each entry 150 px under the one before it
    const listBox = () => document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.slot === "journal-scroll" ? 100 : this.dataset.entry ? 100 + Number(this.dataset.entry) * 150 - listBox().scrollTop : 0;
      return { top, bottom: top + 150, left: 0, right: 0, width: 0, height: 150, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderView(fx, KEY, path({ entry: "40" }), JournalView);
    await loaded();
    const body = document.querySelector("[data-slot=view-body]") as HTMLElement;
    const rail = screen.getByRole("navigation", { name: "Этапы журнала" });
    // #40 stands 8 px under the list's top: 40 × 150 − 8
    await waitFor(() => expect(listBox().scrollTop).toBe(5992));
    expect(document.activeElement).toBe(article(40));
    await user.click(within(rail).getByRole("link", { name: /^проход 1 · ревью/ }));
    await waitFor(() => expect(listBox().scrollTop).toBe(8992));
    expect(document.activeElement).toBe(article(60));
    // nothing above the list moved: the page's body, the rail the user clicked, the toolbar still first in the view
    expect(body.scrollTop).toBe(0);
    expect(rail.scrollTop).toBe(0);
    expect(document.querySelector("[data-slot=journal-view]")?.firstElementChild).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(into).not.toHaveBeenCalled();
    rects.mockRestore();
    into.mockRestore();
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: the list and the rail are the containing blocks of everything in them — no sr-only «нет значения» hangs below the view to give the page's body an overflow", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const rail = document.querySelector("[data-slot=journal-rail]") as HTMLElement;
    expect(list).toHaveClass("relative", "overflow-y-auto");
    expect(rail).toHaveClass("relative", "overflow-y-auto");
    const hidden = [...list.querySelectorAll<HTMLElement>(".sr-only"), ...rail.querySelectorAll<HTMLElement>(".sr-only")];
    // «—» of every entry without refs carries one (f16, cand-22): the cause of the 48 px displacement
    expect(hidden.length).toBeGreaterThan(0);
    for (const el of hidden) {
      const block = el.parentElement?.closest(".relative, .absolute, .fixed, .sticky");
      expect(block && (list.contains(block) || rail.contains(block))).toBe(true);
    }
  });

  test("cand-21, p2-verdict-critic-craft-verdict-3#craft-5: an unknown entry says once what is missing and what the run holds, and «Закрыть» drops the address", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    const line = document.querySelector("[data-slot=entry-missing]") as HTMLElement;
    // gap 11 (f16; ux 1): the journal's one noun, «решение», in the shared «не найдено» line too, its number with «#»
    expect(line).toHaveTextContent(/^Решение #999 не найдено: в этом прогоне решения #1–#143\.\s*Закрыть$/);
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    expect(document.querySelector("[data-slot=entry-missing]")).toBeNull();
    // the button it closed is gone: focus lands on the list's Tab stop, not the page's body
    expect(document.activeElement).toBe(article(1));
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("journal");
  });

  test("craft-32: no entry adds a landmark — the labels are a description list, not labelled sections", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    expect(list.querySelectorAll("section")).toHaveLength(0);
    expect(within(list).queryAllByRole("region")).toHaveLength(0);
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
    expect(articles()).toHaveLength(143);
    expect(strip).toHaveTextContent("3 новых решения · показать");
    await user.click(within(strip).getByRole("button"));
    expect(articles()).toHaveLength(146);
    expect(article(146)).toHaveAttribute("data-edge");
    expect(strip).toHaveTextContent("");
  });

  test("craft-31: a link to an entry still held in the strip places that entry at once, marked; the others keep waiting", () => {
    const view = renderOver(fx, run, path({ entry: "146" }), JournalView);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #146 не найдено");
    const more = [144, 145, 146].map((n) => ({ n: String(n), stage: "p2-assess", question: `Question ${n}?`, decision: `way ${n}`, why: `because ${n}`, refs: [] }));
    view.again({ ...run, version: 2, journal: [...run.journal, ...more] });
    expect(articles()).toHaveLength(144);
    expect(article(146)).toHaveAttribute("data-target");
    expect(document.querySelector("[data-slot=entry-missing]")).toBeNull();
    expect(document.querySelector("[data-slot=held-strip]")).toHaveTextContent("2 новых решения · показать");
  });

  test("p3-review-critic-craft-3#craft-8: empty, not yet, names the stage the run is at — the first decision's before it — never a stage the run has passed; never, for a closed run", () => {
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
    expect(screen.getByText("В этом прогоне не было решений")).toBeInTheDocument();
  });

  test("p3-review-critic-code#code-15: the in-view box is reserved at the journal's highest number whatever «Этап» keeps, and three digits wide, so a live #100 after #99 moves nothing", () => {
    const slot = () => bar().querySelector("[data-slot=in-view]") as HTMLElement;
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p1-map"] }, search: "" });
    const a = renderOver(fx, run, path(), JournalView);
    expect(articles()).toHaveLength(59);
    // «на экране #143–#143», 19 characters, and 2 ch of room — the journal's, never the 59 rows' «#59–#59» (17 ch)
    expect(slot().style.minWidth).toBe("21ch");
    a.unmount();
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "" });
    const b = renderOver(fx, { ...run, journal: run.journal.slice(0, 99) }, path(), JournalView);
    // 99 decisions: «на экране #999–#999» from the first paint (DESIGN.md → The Tabular Rule: three digits)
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
    a.unmount();
    // the run folder failed, but run.json stood behind it: the recorded journal shows
    const b = renderOver(fx, { ...run, source: "record", errors: folder }, path(), JournalView);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(articles()).toHaveLength(143);
    b.unmount();
    renderOver(fx, { ...run, errors: [{ file: "journal.md", cause: "нет доступа" }] }, path(), JournalView);
    expect(screen.getByRole("alert")).toHaveTextContent("Журнал решений не прочитан: нет доступа");
    expect(articles()).toHaveLength(0);
  });

  test("no layout shift: the toolbar, the strip's line and the status bar hold their boxes; the list scrolls with a stable gutter", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toHaveClass("h-7", "shrink-0");
    // «Этап» hugs its value like every filter (DESIGN.md → Adaptive Toolbar): it is the toolbar's last item, so its
    // width pushes nothing, and the change is the user's own
    expect(document.querySelector("[data-toolbar-item=filter-stage] [data-slot=toolbar-sizer]")).toBeNull();
    expect(document.querySelector("[data-slot=journal-scroll]")).toHaveClass("[scrollbar-gutter:stable]");
    expect(bar()).toHaveClass("h-8", "shrink-0");
  });
});

describe("pass 2 (f16): volume, keyboard, the entry's address", () => {
  test("cand-18, cand-7: a stage rail beside the list from 52 rem — each stage with its count opens its first entry, «Последнее решение» the newest, a number its entry", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path(), JournalView);
    await loaded();
    // the rail's column is in the grid from 52 rem whether its content is known or not; below it the list takes all
    expect(document.querySelector("[data-slot=journal-body]")).toHaveClass("grid", "grid-cols-1", "@min-[52rem]/view:grid-cols-[minmax(0,calc(var(--container-measure)+9.5rem))_14rem]");
    const rail = screen.getByRole("navigation", { name: "Этапы журнала" });
    expect(rail).toHaveClass("hidden", "@min-[52rem]/view:flex", "overflow-y-auto", "[scrollbar-gutter:stable]");
    const items = within(rail).getAllByRole("link");
    expect(items.map((a) => a.textContent)).toEqual(["проход 1 · карта59", "проход 1 · ревью40", "проход 2 · ревью44", "Последнее решение #143"]);
    for (const a of items) expect(a).toHaveClass("h-7");
    expect(items[0]).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "1" }));
    expect(items[1]).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "60" }));
    expect(items[3]).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "143" }));
    // a stage word truncates in the 14 rem rail (the longest, «проход 2 · проверка исправлений»): its title holds it whole
    expect(items[1]).toHaveAttribute("title", "проход 1 · ревью: #60–#99, 40 решений");
    expect(items[1].firstElementChild).toHaveClass("truncate");
    await user.click(items[2]);
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("100");
    await waitFor(() => expect(article(100)).toHaveAttribute("data-target"));
    expect(document.activeElement).toBe(article(100));
    const go = within(rail).getByRole("textbox", { name: "Перейти к #: номер решения" });
    await user.type(go, "#120{Enter}");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("120");
    await waitFor(() => expect(document.activeElement).toBe(article(120)));
    // a known number clears the field
    expect(within(rail).getByRole("textbox", { name: "Перейти к #: номер решения" })).toHaveValue("");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-6: an unknown number in «Перейти к #» keeps the field, marks it invalid and answers on a line reserved under it; the address stays", async () => {
    const user = userEvent.setup({ delay: null });
    expect(gotoMissText("999", ["1", "143"])).toBe("Решения #999 нет: #1–#143");
    expect(gotoMissText("999", ["1", "143"]).split(/\s+/)).toHaveLength(4);
    expect(gotoMissText("7", ["1", "1"])).toBe("Решения #7 нет: #1");
    const view = renderView(fx, KEY, path({ entry: "40" }), JournalView);
    await loaded();
    const rail = screen.getByRole("navigation", { name: "Этапы журнала" });
    const field = within(rail).getByRole("textbox", { name: "Перейти к #: номер решения" });
    // Strict 1: the answer's line is there, empty, from the first paint — one line high, so nothing under it moves
    const status = rail.querySelector("[data-slot=goto-status]") as HTMLElement;
    expect(status).toHaveClass("h-4", "truncate");
    expect(status).toHaveTextContent(/^$/);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(field).toHaveAttribute("aria-describedby", status.id);
    await user.type(field, "999{Enter}");
    expect(field).toHaveValue("999");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(status).toHaveTextContent(/^Решения #999 нет: #1–#143$/);
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("40");
    // typing again takes the answer back
    await user.type(field, "{Backspace}{Backspace}{Backspace}41");
    expect(field).not.toHaveAttribute("aria-invalid", "true");
    expect(status).toHaveTextContent(/^$/);
    await user.keyboard("{Enter}");
    expect(field).toHaveValue("");
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("41");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-4: an entry's «#n» is a link to its own address; a click on it opens it in place and moves nothing", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path(), JournalView);
    await loaded();
    const link = within(article(41)).getByRole("link", { name: "Ссылка на решение #41" });
    expect(link).toHaveTextContent(/^#41$/);
    expect(link).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "41" }));
    // its head reads as before: «#41 · проход 1 · карта»
    expect(link.closest("p")).toHaveTextContent(/^#41 · проход 1 · карта$/);
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    list.scrollTop = 300;
    article(41).focus();
    await user.click(link);
    expect(new URLSearchParams(view.probe.location?.search).get("entry")).toBe("41");
    expect(article(41)).toHaveAttribute("data-target");
    // Strict 1: the entry the user clicked stays where it stood
    expect(list.scrollTop).toBe(300);
  });

  test("cand-18: the rail's stages over the rows in view, and the stage the list shows first", () => {
    expect(railStages(run.journal)).toEqual([
      { stage: "p1-map", label: "проход 1 · карта", first: "1", last: "59", count: 59 },
      { stage: "p1-review", label: "проход 1 · ревью", first: "60", last: "99", count: 40 },
      { stage: "p2-review", label: "проход 2 · ревью", first: "100", last: "143", count: 44 },
    ]);
    expect(stageAt(["60", "62"], run.journal)).toBe("p1-review");
    expect(stageAt(["58", "61"], run.journal)).toBe("p1-map");
    expect(stageAt(null, run.journal)).toBeNull();
  });

  test("cand-19: the list is one Tab stop — ↑/↓ move between entries, Tab enters the focused entry's links, Enter follows one", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, path(), JournalView);
    await loaded();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const stops = () => [...list.querySelectorAll<HTMLElement>("a[href], button, input, [tabindex]")].filter((el) => el.tabIndex >= 0);
    expect(stops()).toEqual([article(1)]);
    article(5).focus();
    // the entry's own «#5» (craft-4), then its ref
    expect(stops()).toEqual([article(5), within(article(5)).getByRole("link", { name: "Ссылка на решение #5" }), within(article(5)).getByRole("link", { name: "p1-review-critic-code#code-6" })]);
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(article(6));
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(article(5));
    await user.tab();
    expect(document.activeElement).toBe(within(article(5)).getByRole("link", { name: "Ссылка на решение #5" }));
    await user.tab();
    expect(document.activeElement).toBe(within(article(5)).getByRole("link", { name: "p1-review-critic-code#code-6" }));
    await user.keyboard("{Enter}");
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("findings");
  });

  test("gap 11 (f16): a ref the run does not hold wears the search's mark on its id, which is searched", () => {
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "u77" });
    const missing: JournalEntry = { n: "144", stage: "p2-assess", question: "Which unit?", decision: "u77", why: "named", refs: [{ id: "u77", kind: null, found: false }] };
    renderOver(fx, { ...run, journal: [...run.journal, missing] }, path(), JournalView);
    const ref = article(144).querySelector("[data-slot=not-found]") as HTMLElement;
    expect(ref).toHaveTextContent("юнит u77 не найден");
    expect(ref.querySelector("mark[data-slot=hit]")).toHaveTextContent(/^u77$/);
  });

  test("cand-7: an entry's menu copies its address — «Скопировать адрес решения»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    fireEvent.contextMenu(article(40));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("#40 · Question 40: which way?")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать адрес решения" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${runPath(KEY, { view: "journal", entry: "40" })}`);
  });

  test("p2-assess-critic-improve#improve-7 (1), design-14: «Перейти к #» shows the numbers the journal holds before any miss, its name opens with its visible words, and G is its in-field cap", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const rail = screen.getByRole("navigation", { name: "Этапы журнала" });
    const field = within(rail).getByRole("textbox", { name: "Перейти к #: номер решения" });
    expect(field).toHaveAttribute("placeholder", "#1–#143");
    const group = field.closest("[data-slot=input-group]") as HTMLElement;
    const shown = within(group).getByText("Перейти к #");
    expect(field).toHaveAccessibleName(expect.stringMatching(new RegExp(`^${shown.textContent}`)));
    // the key's cap stands inside the field, at its end — no tooltip repeats the field's visible name
    const cap = within(group).getByText("G");
    expect(cap.tagName).toBe("KBD");
    expect(cap.parentElement).not.toHaveAttribute("aria-hidden");
    // code-3: the shared in-field cap, the search's own part
    expect(cap.parentElement).toHaveAttribute("data-slot", "field-cap");
    expect(group.closest("[data-slot=tooltip-trigger]")).toBeNull();
    // the physical key G — the Russian layout's «п» too — focuses the field; then the cap hides, its box kept
    fireEvent.keyDown(document.body, { code: "KeyG", key: "п" });
    expect(document.activeElement).toBe(field);
    expect(cap.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(within(group).getByText("G")).toBe(cap);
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

  test("improve-7 (3): «Последнее решение #143» is set apart from the stage counts by a rule, its number beside its words, not in the count column", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const rail = screen.getByRole("navigation", { name: "Этапы журнала" });
    const latest = within(rail).getByRole("link", { name: /^Последнее решение/ });
    expect(latest.previousElementSibling).toHaveAttribute("data-slot", "separator");
    // one text — the words and the number — where a stage's link holds its word and its count apart
    expect(latest.children).toHaveLength(1);
    expect(latest.firstElementChild).toHaveTextContent(/^Последнее решение #143$/);
    expect(within(rail).getByRole("link", { name: /^проход 1 · карта/ }).children).toHaveLength(2);
  });

  test("improve-7 (4): one caption under the toolbar, first in the list's scroller — what a decision is, what a ref's fact is, the keys ↑/↓ and G", async () => {
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const caption = list.firstElementChild as HTMLElement;
    expect(caption).toHaveAttribute("data-slot", "journal-caption");
    // before the «не найдено» line and the list, scrolled with them
    expect(caption.nextElementSibling).toHaveAttribute("data-slot", "entry-missing");
    // p3-review-critic-craft-3#craft-1: «у ссылки» where «рядом со ссылкой» took the line's last 6 px
    const text = "Решение — что прогон решил без вас; у ссылки — что за ней. ↑↓ — по решениям, G — к номеру.";
    expect(caption).toHaveTextContent(text);
    expect(caption.textContent?.split(/\s+/).filter(Boolean)).toHaveLength(21);
    // the keys are caps, never inline code
    expect([...caption.querySelectorAll("kbd[data-slot=kbd]")].map((k) => k.textContent)).toEqual(["↑", "↓", "G"]);
    expect(caption.querySelector("code")).toBeNull();
    // Strict 1: its line is one cap tall from the first paint
    await applyStylesheet();
    expect(getComputedStyle(caption).minHeight).toBe("20px");
    expect(getComputedStyle(caption).fontSize).toBe("12px");
  });

  test("p3-review-critic-craft-3#craft-1: the caption is one line in the list's column at 1440 — its words and its three caps within 75 ch + 9.5 rem, less the gutter and its 2 × 16 px", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await applyStylesheet();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const caption = list.querySelector("[data-slot=journal-caption]") as HTMLElement;
    // the list's column at 1440 (p3-final-journal-plain.png: the entries' 75 ch + 8.5 rem run 661 px, so a ch of the
    // 13 px body is 7 px): 75 ch + 9.5 rem, less the scroller's stable gutter and the caption's 16 px each side
    const room = innerWidth(caption, list, 75 * 7 + 9.5 * 16);
    expect(room).toBe(630);
    // the line as it draws at 1440, G's part included (it shows from 52 rem of the view): the words at 12 px, each cap
    // at its box, the ↑↓ group's 4 px gap
    const caps = [...caption.querySelectorAll<HTMLElement>("kbd[data-slot=kbd]")];
    expect(caps.map((k) => k.textContent)).toEqual(["↑", "↓", "G"]);
    const cap = (k: HTMLElement) => Math.max(contentWidth(k), px(getComputedStyle(k).minWidth));
    const words = textWidth((caption.textContent ?? "").replace(/[↑↓G]/g, ""), { size: 12 });
    expect(words + caps.reduce((n, k) => n + cap(k), 0) + 4).toBeLessThanOrEqual(room);
  });

  test("p3-review-critic-craft-3#craft-3: the not-found line stands at the entries' 16 px inset, 4 px under the caption — the one gap «Соглашения» keeps", async () => {
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    await applyStylesheet();
    const list = document.querySelector("[data-slot=journal-scroll]") as HTMLElement;
    const caption = list.querySelector("[data-slot=journal-caption]") as HTMLElement;
    const line = list.querySelector("[data-slot=entry-missing]") as HTMLElement;
    const textStart = (el: HTMLElement) => leftEdge(el, list) + px(getComputedStyle(el).paddingLeft);
    expect(textStart(caption)).toBe(16);
    expect(textStart(article(1))).toBe(16);
    expect(textStart(line)).toBe(16);
    const under = getComputedStyle(caption);
    const over = getComputedStyle(line);
    expect(px(under.paddingBottom) + px(under.marginBottom) + px(over.marginTop) + px(over.paddingTop)).toBe(4);
  });

  test("p3-review-critic-craft-3#craft-5: a focused entry is named by its number, then its question — «Решение #40: …», in the form a convention takes", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    // the words are the shared builder's (src/ui/address.test.tsx → itemName)
    expect(article(40)).toHaveAccessibleName("Решение #40: Question 40: which way?");
    expect(article(143)).toHaveAccessibleName("Решение #143: Question 143: which way?");
  });

  test("improve-7 (5): the entries' list and each entry's refs keep their list role under `list-none`", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(article(1).closest("ol")).toHaveAttribute("role", "list");
    expect(fact(article(5), LABELS.refs)?.querySelector("ul")).toHaveAttribute("role", "list");
  });

  test("design-15: Enter on a focused entry opens its address menu", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    article(40).focus();
    fireEvent.keyDown(article(40), { key: "Enter", code: "Enter" });
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("#40 · Question 40: which way?")).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Скопировать адрес решения" })).toBeInTheDocument();
  });

  test("f9's debt: a ref's id wears the search's one mark — the ids are searched", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("searchbox"));
    await user.paste("code-6");
    await waitFor(() => expect(articles().length).toBeLessThan(143), { timeout: 4000 });
    const link = within(fact(article(5), LABELS.refs) as HTMLElement).getByRole("link", { name: "p1-review-critic-code#code-6" });
    expect(link.querySelector("mark[data-slot=hit]")).toHaveTextContent("code-6");
  });
});
