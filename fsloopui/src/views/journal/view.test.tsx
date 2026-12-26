// @vitest-environment jsdom
// «Журнал» over u1's handler on the fixture run of 143 entries, redesigned in the «Поля» world (u9;
// surfaces/shell.md → VIEWS «Журнал»): an index of decisions grouped by pass · stage under the shared sticky headings,
// each decision a 44 px two-line row — its question, its decision, its number — that opens in place into why and the
// basis it names. The search narrows it, the hits marked; a link to an entry opens it, scrolls to it, marks it and
// takes focus; new entries wait in the strip; a journal that cannot be read fails in its place; every late part's box
// reserved.
import "../../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import type { JournalEntry } from "../../../shared/model.ts";
import { EDGE_MS, FOUND_INSIDE, GROUP_HEADING, OPEN_FRAME, TARGET_MARK, UiProvider, writePref } from "@/ui";
import { ClockProvider } from "../../app/clock.tsx";
import { createLiveStore, LiveProvider } from "../../app/live.tsx";
import { runPath } from "../../app/routes.ts";
import type { LoadedRun, ViewProps } from "../index.ts";
import { fixtureApp, keyOf, loadedRun, NOW, renderOver, renderView } from "../reports/testing.tsx";
import { applyStylesheet, innerWidth, leftEdge, ringRoom, SCROLLBAR, textWidth, usedBlockSize } from "../../app/layout-testing.ts";
import { drawnWidth, lineRoom } from "../../ui/line-testing.ts";
import { observeResizes } from "../../ui/resize-testing.ts";
import { JournalView, SEARCH } from "./index.tsx";
import { refObject } from "./ref-link.tsx";
import { CAPTION_TEXT, LABELS, SEARCH_PLACEHOLDER, TOOLBAR_LABEL } from "./words.ts";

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
/** The open row's lead: the decision whole. */
const decided = (n: number) => panel(n)?.querySelector<HTMLElement>("[data-slot=entry-decision]") ?? null;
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
    // p3-assess-craft-journal#craft-2: a decision is written one way in the whole view, «#10», as its row prints it
    expect(within(refs(11)).getByRole("link", { name: "#10" })).toHaveAttribute("href", runPath(KEY, { view: "journal", entry: "10" }));
    expect(refs(11)).toHaveTextContent("#10Question 10: which way?");
    // the run's own id stays searchable
    expect(SEARCH.identifiers?.(run.journal[10])).toContain("j10");
    expect(refs(7)).toHaveTextContent("юнит u99 не найден");
    // cand-17: a ref's fact wraps to two lines, whole in its title
    const finding = refs(5).querySelector("[data-slot=ref-fact]");
    expect(finding).toHaveClass("line-clamp-2", "min-w-0");
    expect(finding).toHaveAttribute("title", expect.stringMatching(/^critical · the reader is written twice, once per caller \(6\)/));
    // improve-7 (5): the refs keep their list role under `list-none`
    expect(refs(5).querySelector("ul")).toHaveAttribute("role", "list");
  });

  test("p4-review-critic-craft-2#craft-1: a launch, a question to judge and a report's line open the launch's report, named by its kind and launch, the id as the run wrote it; a pass is plain text", async () => {
    const user = userEvent.setup({ delay: null });
    // the ids as fsl.mjs writes them: `<launch>#judge-<n>` (kind «judge») and `<launch>#line-<n>` (kind «line»); a run
    // names its unit's question short, `u15#judge-1` (db.ren.net/49097aa1), or in markdown, (`…#judge-2 (hangar/484ba622)
    expect(refObject({ id: "p1-map-map", kind: "launch" })).toEqual({ kind: "report", id: "p1-map-map" });
    expect(refObject({ id: "p1-verdict-critic-code-verdict#judge-1", kind: "judge" })).toEqual({ kind: "report", id: "p1-verdict-critic-code-verdict" });
    expect(refObject({ id: "p1-verdict-critic-code-verdict#line-12", kind: "line" })).toEqual({ kind: "report", id: "p1-verdict-critic-code-verdict" });
    expect(refObject({ id: "u15#judge-1", kind: "judge" })).toEqual({ kind: "unit", id: "u15" });
    expect(refObject({ id: "(`p1-units-u1-implement#judge-2", kind: "judge" })).toEqual({ kind: "report", id: "p1-units-u1-implement" });
    expect(refObject({ id: "p1-review-critic-code#code-6", kind: "finding" })).toEqual({ kind: "finding", id: "p1-review-critic-code#code-6" });
    expect(refObject({ id: "j12", kind: "journal" })).toEqual({ kind: "entry", id: "12" });
    expect(refObject({ id: "p2", kind: "pass" })).toBeNull();
    const journal: JournalEntry[] = [
      { n: "1", stage: "p1-map", question: "Which report?", decision: "the map's", why: "it is the first", refs: [
        { id: "p1-map-map", kind: "launch", found: true },
        // the server finds neither id: no finding, unit or launch is named so whole
        { id: "p1-verdict-critic-code-verdict#judge-1", kind: "judge", found: false },
        { id: "p1-verdict-critic-code-verdict#line-12", kind: "line", found: false },
        { id: "p2", kind: "pass", found: true },
        { id: "p9-gone", kind: "launch", found: false },
      ] },
    ];
    renderOver(fx, { ...run, journal }, path(), JournalView);
    await open(user, 1);
    const refs = block(1, LABELS.refs) as HTMLElement;
    expect(within(refs).getByRole("link", { name: "p1-map-map" })).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-map-map" }));
    expect(within(refs).getByRole("link", { name: "p1-map-map" }).closest("li")).toHaveTextContent("p1-map-mapотчёт запуска · карта");
    for (const name of ["p1-verdict-critic-code-verdict#judge-1", "p1-verdict-critic-code-verdict#line-12"]) {
      const link = within(refs).getByRole("link", { name });
      expect(link).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-verdict-critic-code-verdict" }));
      expect(link.closest("li")).toHaveTextContent(/отчёт критика · code · verdict/);
    }
    expect(within(refs).getByText("p2").tagName).toBe("SPAN");
    // the one id the run holds nothing of
    expect(refs).toHaveTextContent("отчёт p9-gone не найден");
    expect(refs.querySelectorAll("[data-slot=not-found]")).toHaveLength(1);
  });

  test("craft-9: text the run wrote in English is marked `lang=\"en\"` — the question, the decision, the why, a ref's fact; Russian text is not", async () => {
    const user = userEvent.setup({ delay: null });
    const ru: JournalEntry = { n: "144", stage: "p2-review", question: "Какой мир выбрать?", decision: "«Поля»", why: "он из механизма продукта", refs: [] };
    renderOver(fx, { ...run, journal: [...run.journal, ru] }, path(), JournalView);
    const [l1, l2] = lines(row(5));
    expect(l1.firstElementChild?.querySelector('[lang="en"]')).toHaveTextContent("Question 5: which way?");
    expect(l2.querySelector('[lang="en"]')).toHaveTextContent("way 5");
    await open(user, 5);
    expect(decided(5)).toHaveAttribute("lang", "en");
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

  test("p4-review-critic-craft-2#craft-4: open, the decision leads the detail as running text — its list kept, at the reading measure, no label over it — and leaves the row's second line; closed, the line is back", async () => {
    const user = userEvent.setup({ delay: null });
    const decision = "two lanes at a time:\n- `u13` after `u9`, one file between them\n- `u14` after `u13`";
    renderOver(fx, { ...run, journal: run.journal.map((e) => (e.n === "6" ? { ...e, decision } : e)) }, path(), JournalView);
    expect(lines(row(6))).toHaveLength(2);
    await open(user, 6);
    expect(lines(row(6))).toHaveLength(1);
    const lead = decided(6) as HTMLElement;
    expect(lead.querySelector("[data-slot=running-text]")).toHaveClass("text-base", "max-w-measure");
    expect([...lead.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["u13 after u9, one file between them", "u14 after u13"]);
    // it opens the detail, before «Почему», the first label
    expect(lead.compareDocumentPosition(block(6, LABELS.why) as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(labels(6)).toEqual([LABELS.why]);
    await open(user, 6);
    expect(lines(row(6))).toHaveLength(2);
  });
});

describe("craft-3: grouped by pass · stage under the sticky headings", () => {
  test("each group under one sticky heading with its count; the stage said once, never on a row", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const heads = headings(scroller());
    // p3-assess-craft-journal#craft-3: the count carries its noun — over a column of «#1»…«#59» a bare «59» reads as one
    expect(heads.map((h) => h.textContent)).toEqual(["проход 1 · карта59 решений", "проход 1 · ревью40 решений", "проход 2 · ревью44 решения"]);
    for (const h of heads) expect(h).toHaveClass("sticky", "top-0", "h-7");
    // the heading leads its group's rows
    expect(heads[1].parentElement?.querySelector("[data-entry]")).toHaveAttribute("data-entry", "60");
    for (const r of rows()) expect(r).not.toHaveTextContent(/проход|карта|ревью/);
    // a reveal and a focus move land a row at the heading's foot
    expect(scroller()).toHaveClass("scroll-pt-7");
    // improve-7 (5): each group's rows are a list under `list-none`
    expect(row(1).closest("ol")).toHaveAttribute("role", "list");
  });

  test("p2-assess-craft-journal#craft-4, p3-assess-craft-journal#craft-3: a group's count is read and heard with its noun — «1 решение», «12 решений» — one text for the eye and the screen reader, no title repeating it (ux 2)", () => {
    renderOver(fx, { ...run, journal: tga57() }, path(), JournalView);
    const [map, spike] = headings(scroller());
    expect(within(spike).getByRole("heading", { level: 3 })).toHaveAccessibleName(/^проход 1 · разведка\s*1 решение$/);
    expect(within(spike).getByText("1 решение")).toHaveAttribute("data-slot", "group-count");
    expect(within(map).getByText("12 решений")).not.toHaveAttribute("title");
  });

  test("p2-assess-craft-journal#craft-2: the run's text as written — its code in mono on the closed row, as the open row shows it; the plain text whole in the title", () => {
    // tga/a098a7d4 journal.md #3, as written
    const three: JournalEntry = { n: "3", stage: "p1-map", question: "Source configured — which slices does this run port?", decision: "none: every brief `Slice: —`, `## Parity` `—`", why: "the goal reshapes how existing behaviour is shown", refs: [] };
    renderOver(fx, { ...run, journal: [three] }, path(), JournalView);
    const [, second] = lines(row(3));
    expect(second).toHaveTextContent(/^none: every brief Slice: —, ## Parity —$/);
    expect([...second.querySelectorAll("code")].map((c) => c.textContent)).toEqual(["Slice: —", "## Parity", "—"]);
    for (const c of second.querySelectorAll("code")) expect(c).toHaveClass("font-mono");
    expect(second.firstElementChild).toHaveAttribute("title", "none: every brief Slice: —, ## Parity —");
    // English text the run wrote stays marked so (craft-9)
    expect(second.querySelector("[lang=en]")).not.toBeNull();
  });

  test("p3-review-critic-craft#craft-2: tga/a098a7d4's decisions take «Соглашения»' one cut, measured against the row — at 1440 and at 900 a decision that fits stays whole; one past it ends on a clause or a whole word that fits, never mid-word, never on a preposition", () => {
    // tga/a098a7d4 journal.md #1–#14, the rows p3-final-journal*.png show, each decision as written
    const DECISIONS: [string, string][] = [
      ["p1-map", "worktree, K=3"],
      ["p1-map", "no mirror; the run touches no session, bot or proxy"],
      ["p1-map", "none: every brief `Slice: —`, `## Parity` `—`"],
      ["p1-map", "`.env` copied from the start checkout"],
      ["p1-map", "opus, effort high"],
      ["p1-map", "page frames at 1440×900 and 1280×800, light and dark; overlays at 1440 light and dark"],
      ["p1-map", "shapes from the schema, the shot fixtures and the old TGA's volumes; tables at thousands of rows where a fixture lacks them, written into the fixture by the surface's unit"],
      ["p1-map", "28 critics, one per page group: a card or sub-page joins its list (`campaigns` + card, `seo` + card, `warmup` + geo, `chats-launcher` + card, `seo-analyses` + analysis, `settings-schedules` + card), the shell takes palette and bell, sign-in takes «нет доступа», join and upload dialogs share one"],
      ["p1-map", "as Map's Table 1 (`reports/p1-map-map.md`); every frame signed in as `admin@tga.test` except `no-access` (`nobody@tga.test`, fixture `shell`) and `no-access-section` (`nina@tga.test`, fixture `notifications`); the join dialog has no fixture and no frame — judged from code"],
      ["p1-map", "settings flyout (opens on hover, the click step failed), command palette (Ctrl+K cannot be sent), skeletons and route errors — judged from code by their critic"],
      ["p1-map", "the run's own finding `p1-map-own#1` (major): the shot raise must create the queue schema so the final frames show the real states; taken by the shared unit"],
      ["p1-map", "Russian names that carry the job, everywhere the operator reads them (menu, tabs, titles, campaign mode labels, journal actions, running text): «Bot Starter» → «Старты ботов», «Bot Manager» → «Оформление ботов» (tab «Оформление»), «Bot Creator» → «Создание ботов», «Chat Creator» → «Создание чатов», «Chat Launcher» → «Вывод в поиск», «Инкубатор» stays; «t3 code» stays (a tool's own name, like Telegram) and gets a Russian explanation in place; each renamed place's title glossary says what it does and «в старом TGA — <old name>» so operators from the old TGA find it; routes, permissions and enum keys keep their names"],
      ["p1-spike", "none: Map found no external system the UI work depends on; the three pages that call outside services (Cloudflare Access, agent servers, Bot API test send) show their refusal offline, which is the state judged"],
      ["p1-decompose", "chained by `Blocked by`, never open together: u13 after u9 (`src/web/campaigns/campaign-control.tsx` — bots-cards#craft-5 lives there); u14 after u13 (`src/shared/bots/labels.ts`, `src/web/bots/bots-text.ts`); u18 and u19 after u3 (chats notices — u3 owns `src/server/chats/farm/notices.ts`, u19 `src/server/chats/launches/notices.ts`, kinds are u3's); u19 after u18 (`src/shared/chats/` helpers); u8 after u3 (`src/shared/account-label.ts`); u16 after u10 (`src/web/accounts/columns.tsx` renders the geo accounts tab)"],
    ];
    const journal: JournalEntry[] = DECISIONS.map(([stage, decision], k) => ({ n: String(k + 1), stage, question: `Question ${k + 1}?`, decision, why: "because", refs: [] }));
    // the room L2 has, as «Соглашения» derives it: the view region at 1440 beside the 20 rem sidebar, at 900 under the
    // band, less the list's gutter, the view's gutters and the row's margin, its 8 px before and 12 px after the text
    const ROW_EDGE = 24 + 8 + 12;
    const room = { 1440: 1440 - 320 - SCROLLBAR - 2 * 24 - ROW_EDGE, 900: 900 - SCROLLBAR - 2 * 16 - ROW_EDGE };
    // p3-final-journal-narrow.png cut 7 of 13 rows mid-word at 900 («notific…», «Bot Man…», «whic…»)
    const WHOLE = { 1440: [1, 2, 3, 4, 5, 6, 7, 10, 11], 900: [1, 2, 3, 4, 5, 6] };
    const cuts: Record<number, Record<number, string>> = {};
    for (const width of [1440, 900] as const) {
      const restore = lineRoom(room[width]);
      const view = renderOver(fx, { ...run, journal }, path(), JournalView);
      cuts[width] = {};
      for (let n = 1; n <= DECISIONS.length; n++) {
        const line = lines(row(n))[1];
        const text = line.textContent ?? "";
        const title = (line.firstElementChild as HTMLElement).title;
        expect(drawnWidth(line), `${width} #${n}: ${text}`).toBeLessThanOrEqual(room[width]);
        // text the run wrote in English alone stays marked so (craft-9), cut or whole; #8 and #12 hold Russian words
        expect(line.querySelector("[lang=en]") !== null, `${width} #${n}`).toBe(![8, 12].includes(n));
        if (WHOLE[width].includes(n)) expect(text, `${width} #${n} whole`).toBe(title);
        else {
          expect(text, `${width} #${n} cut`).toMatch(/[\p{L}\d)`»]…$/u);
          expect(text, `${width} #${n} cut`).not.toMatch(/[\s(«](?:в|во|на|с|со|к|по|о|от|до|из|у|за|при|для|без|и|а|но|или|of|to|in|on|at|by|for|with|from|into|the|a|an|and|or|but|as)…$/iu);
          expect(title.startsWith(text.replace(/…$/, "")), `${width} #${n}: ${text}`).toBe(true);
          cuts[width][n] = text;
        }
      }
      view.unmount();
      restore();
    }
    // the last clause that fits where it fills half the row; a shorter one gives way to the last whole word that fits
    // (#8: «…joins its list» would leave most of the row empty)
    expect(cuts).toEqual({
      900: {
        7: "shapes from the schema, the shot fixtures and the old TGA's volumes; tables at thousands of rows where a fixture lacks them…",
        8: "28 critics, one per page group: a card or sub-page joins its list (campaigns + card, seo + card, warmup + geo, chats-launcher + card…",
        9: "as Map's Table 1 (reports/p1-map-map.md); every frame signed in as admin@tga.test except no-access…",
        10: "settings flyout (opens on hover, the click step failed), command palette (Ctrl+K cannot be sent), skeletons and route errors…",
        11: "the run's own finding p1-map-own#1 (major): the shot raise must create the queue schema so the final frames show the real states…",
        12: "Russian names that carry the job, everywhere the operator reads them…",
        13: "none: Map found no external system the UI work depends on; the three pages that call outside services…",
        14: "chained by Blocked by, never open together: u13 after u9 (src/web/campaigns/campaign-control.tsx — bots-cards#craft-5 lives…",
      },
      1440: {
        8: "28 critics, one per page group: a card or sub-page joins its list (campaigns + card, seo + card, warmup + geo, chats-launcher + card, seo-analyses + analysis…",
        9: "as Map's Table 1 (reports/p1-map-map.md); every frame signed in as admin@tga.test except no-access…",
        12: "Russian names that carry the job, everywhere the operator reads them (menu, tabs, titles, campaign mode labels, journal actions, running text)…",
        13: "none: Map found no external system the UI work depends on; the three pages that call outside services…",
        14: "chained by Blocked by, never open together: u13 after u9 (src/web/campaigns/campaign-control.tsx — bots-cards#craft-5 lives there); u14 after u13…",
      },
    });
  });

  test("a search narrows a group: its heading reads «shown из total»", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "#12 #120 #121" });
    renderView(fx, KEY, path(), JournalView);
    await loaded(3);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта1 из 59 решений", "проход 2 · ревью2 из 44 решений"]);
  });
});

describe("search, «Этап», and a link to an entry", () => {
  test("search narrows the list; filtered to none names the search, the one narrowing, and offers «Сбросить поиск» (design-9)", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect([...document.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["search", "expand-all"]);
    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    // p3-assess-craft-journal#craft-6: the placeholder names what is searched by the words the view shows — a row's
    // number «#12», the decision, «Основание», the stage —, within the room the toolbar's field leaves at 1440 (cand-20)
    expect(search).toHaveAttribute("placeholder", "#12, решение, основание, этап");
    expect(SEARCH.placeholder).toContain(LABELS.refs.toLowerCase());
    expect(SEARCH.placeholder.length).toBeLessThanOrEqual(34);
    await user.click(search);
    await user.paste("#12");
    // p3-assess-craft-journal#craft-1: a decision's number lands on that decision alone, not on #112–#129
    await loaded(1);
    expect(row(12)).toHaveAccessibleName("Решение #12: Question 12: which way?");
    expect(bar()).toHaveTextContent("1 из 143 решений");
    await user.tripleClick(search);
    await user.paste("ни-одного-такого");
    expect(await screen.findByText("Нет решений, подходящих под поиск")).toBeInTheDocument();
    expect(screen.getByText("Поиск: «ни-одного-такого»")).toBeInTheDocument();
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    await loaded();
  });

  test("verdict-5: the search's hits wear the kit's one mark in all the searched text — the number, the question, the decision, the why", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("40");
    await loaded(1);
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
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("ре");
    await waitFor(() => expect(rows().length).toBeLessThan(143), { timeout: 4000 });
    expect(headings(scroller())[0].querySelector("mark[data-slot=hit]")).toHaveTextContent("ре");
    await open(user, 60);
    expect(panel(60)?.querySelector("dt mark")).toBeNull();
  });

  test("p2-assess-critic-improve#improve-9: no «Этап» filter — the headings say the stages and the search finds one; a stage a browser still keeps narrows nothing", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: { stage: ["p2-review"] }, search: "" });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(screen.queryByRole("combobox", { name: /^Этап/ })).toBeNull();
    expect(screen.getByRole("toolbar", { name: "Поиск по журналу решений" })).toBeInTheDocument();
    expect(bar()).not.toHaveTextContent(" из ");
    // the search still looks in the stage (verdict-6 below marks it in the heading)
    expect(SEARCH.text(run.journal[100])).toContain("проход 2 · ревью");
  });

  test("`entry=` opens the entry, scrolls to it, marks it and focuses it (craft-32); hidden by the search it shows anyway, «вне фильтра»; unknown is named", async () => {
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "#13" });
    const view = renderView(fx, KEY, path({ entry: "120" }), JournalView);
    await loaded(2); // #13, and #120 the address names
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
    await loaded(1);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #999 не найдено: в этом прогоне решения #1–#143.");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: `entry=` moves the list's own scroller and nothing above it, the entry at its group heading's foot", async () => {
    const into = vi.spyOn(window.HTMLElement.prototype, "scrollIntoView");
    // jsdom lays nothing out: the list's box stands 100 px down, each entry 150 px under the one before it
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.slot === "journal-scroll" ? 100 : this.dataset.entry ? 100 + Number(this.dataset.entry) * 150 - scroller().scrollTop : 0;
      return { top, bottom: top + 150, left: 0, right: 0, width: 0, height: 150, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderView(fx, KEY, path({ entry: "40" }), JournalView);
    await loaded();
    const body = document.querySelector("[data-slot=view-body]") as HTMLElement;
    // #40 stands under the 28 px sticky heading and 8 px more: 40 × 150 − 36
    await waitFor(() => expect(scroller().scrollTop).toBe(5964));
    expect(document.activeElement).toBe(row(40));
    expect(body.scrollTop).toBe(0);
    expect(document.querySelector("[data-slot=journal-view]")?.firstElementChild).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(into).not.toHaveBeenCalled();
    rects.mockRestore();
    into.mockRestore();
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1: the list is the containing block of everything in it", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(scroller()).toHaveClass("relative", "overflow-y-auto");
    for (const el of scroller().querySelectorAll<HTMLElement>(".sr-only")) {
      const holder = el.parentElement?.closest(".relative, .absolute, .fixed, .sticky");
      expect(holder && scroller().contains(holder)).toBe(true);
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
    const open = { ...run, closed: false };
    const view = renderOver(fx, open, path(), JournalView);
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveClass("h-strip", "shrink-0");
    expect(strip).toHaveTextContent("");
    const more = [144, 145, 146].map((n) => ({ n: String(n), stage: "p2-assess", question: `Question ${n}?`, decision: `way ${n}`, why: `because ${n}`, refs: [] }));
    view.again({ ...open, version: 2, journal: [...run.journal, ...more] });
    expect(rows()).toHaveLength(143);
    expect(strip).toHaveTextContent("3 новых решения · показать");
    await user.click(within(strip).getByRole("button"));
    expect(rows()).toHaveLength(146);
    expect(row(146)).toHaveAttribute("data-edge");
    expect(strip).toHaveTextContent("");
    // p2-assess-craft-journal#craft-3: the click's result is brought into view — the first row it placed, focused
    // under its heading in the list's own scroller (Strict 1 allows the motion the operator caused)
    expect(row(144)).toHaveFocus();
  });

  test("craft-31: a link to an entry still held in the strip places that entry at once, marked; the others keep waiting", () => {
    const open = { ...run, closed: false };
    const view = renderOver(fx, open, path({ entry: "146" }), JournalView);
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #146 не найдено");
    const more = [144, 145, 146].map((n) => ({ n: String(n), stage: "p2-assess", question: `Question ${n}?`, decision: `way ${n}`, why: `because ${n}`, refs: [] }));
    view.again({ ...open, version: 2, journal: [...run.journal, ...more] });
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
    // p1-assess-craft-journal#craft-8: nothing to search or filter — the toolbar holds no control (ux 2)
    expect(screen.queryByRole("combobox", { name: /^Поиск/ })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /^Этап/ })).toBeNull();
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
    // f25 distill: a closed run's empty journal keeps no empty toolbar line — no decision can come to search
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toBeNull();
  });

  test("p1-assess-craft-journal#craft-6: the status bar names no numbers in view — each row in view prints its own at its right (ux 2)", () => {
    renderOver(fx, run, path(), JournalView);
    expect(rows()).toHaveLength(143);
    expect(bar().querySelector("[data-slot=in-view]")).toBeNull();
    expect(bar()).not.toHaveTextContent(/на экране/);
  });

  test("f25 distill: a closed run's journal draws no held strip — nothing can arrive in it; an open run's keeps its line", () => {
    const a = renderOver(fx, { ...run, closed: true }, path(), JournalView);
    expect(document.querySelector("[data-slot=held-strip]")).toBeNull();
    a.unmount();
    renderOver(fx, { ...run, closed: false }, path(), JournalView);
    expect(document.querySelector("[data-slot=held-strip]")).toHaveClass("h-strip", "shrink-0");
  });

  test("craft-15: a journal that cannot be read fails in the list's place — «Журнал решений не прочитан: …», never empty", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const folder = [{ file: "папка прогона", cause: "EISDIR: illegal operation on a directory, read" }];
    const a = renderOver(fx, { ...small, source: "live", journal: [], errors: folder }, runPath(keyOf(SMALL), { view: "journal" }), JournalView);
    expect(screen.getByRole("alert")).toHaveTextContent("Журнал решений не прочитан: EISDIR: illegal operation on a directory, read");
    expect(screen.queryByText("Решений ещё нет — они появятся на этапе «карта»")).toBeNull();
    // p1-assess-craft-journal#craft-8: nothing to search or filter — the toolbar holds no control (ux 2)
    expect(screen.queryByRole("combobox", { name: /^Поиск/ })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /^Этап/ })).toBeNull();
    a.unmount();
    const b = renderOver(fx, { ...run, source: "record", errors: folder }, path(), JournalView);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(rows()).toHaveLength(143);
    b.unmount();
    renderOver(fx, { ...run, errors: [{ file: "journal.md", cause: "нет доступа" }] }, path(), JournalView);
    expect(screen.getByRole("alert")).toHaveTextContent("Журнал решений не прочитан: нет доступа");
    expect(rows()).toHaveLength(0);
  });

  test("no layout shift: the toolbar and the status bar hold their boxes; the list scrolls with a stable gutter", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toHaveClass("h-7", "shrink-0");
    expect(document.querySelector("[data-toolbar-item=filter-stage] [data-slot=toolbar-sizer]")).toBeNull();
    expect(scroller()).toHaveClass("[scrollbar-gutter:stable]");
    expect(bar()).toHaveClass("h-8", "shrink-0");
  });
});

describe("p1-assess-craft-journal#craft-1: one list, no stage rail", () => {
  test("the stages are said once — each by its group's sticky heading; the list is the view's one column", async () => {
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(document.querySelector("[data-slot=journal-rail]")).toBeNull();
    // the list's scroller, in its frame, stands in the view's own column, between the toolbar and the status bar
    expect(scroller().parentElement?.parentElement).toHaveAttribute("data-slot", "journal-view");
    expect(scroller().parentElement).toHaveClass("min-h-0", "flex-1");
    expect(scroller()).toHaveClass("flex-1");
    expect(headings(document.body)).toHaveLength(3);
  });

  test("improve-7 (2): G typed into the search stays a letter of the search", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const search = screen.getByRole("combobox", { name: /^Поиск/ });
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
    // before the list, the caption's stage glossary is its own stop (craft-1): a glossary opens on focus too
    expect(stops()).toEqual([scroller().querySelector("[data-slot=list-caption] [data-slot=glossary-term]"), row(1)]);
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

  test("craft-7, p1-assess-craft-journal#craft-4, p1-map-craft-journal#craft-7: one caption first in the list's scroller, what the list is — the open row's chevron and its labels say the rest — whole on one line at a 900 px viewport", async () => {
    renderView(fx, KEY, path({ entry: "999" }), JournalView);
    await loaded();
    const caption = scroller().firstElementChild?.firstElementChild as HTMLElement;
    expect(caption).toHaveAttribute("data-slot", "list-caption");
    // p1-review-critic-code-2#code-28: the caption's words, written here, and their count — never the constant itself;
    // p2-assess-craft-journal#craft-1: it names the stages, the one place the journal names the whole set
    expect(caption).toHaveTextContent(/^Что прогон решил без вас, по этапам\.$/);
    expect(caption.textContent?.match(/[а-яё]+/gi)).toHaveLength(7);
    expect(caption.querySelector("[title]")).toHaveAttribute("title", "Что прогон решил без вас, по этапам.");
    expect(caption.nextElementSibling).toHaveAttribute("data-slot", "entry-missing");
    await applyStylesheet();
    // at 900: the page 900 less the view region's gutter (15) and the view's 2 × 16 px — the list is the view's one column
    const column = 900 - SCROLLBAR - 2 * 16;
    const text = caption.lastElementChild as HTMLElement;
    const room = innerWidth(text, scroller(), column) - 24;
    expect(textWidth(CAPTION_TEXT, { size: 12 })).toBeLessThanOrEqual(room);
    // p3-assess-craft-journal#craft-5: the not-found line opens with the list's margin cell, as the caption does, and
    // its text starts on the rows' content edge, after it
    const line = scroller().querySelector("[data-slot=entry-missing]") as HTMLElement;
    expect(leftEdge(line, scroller())).toBe(0);
    expect(line.firstElementChild).toHaveAttribute("data-slot", "list-margin");
    expect(px(getComputedStyle(line.lastElementChild as HTMLElement).paddingLeft)).toBe(8);
  });

  test("p2-assess-craft-journal#craft-1, p3-decompose-design-check#design-3: the one stage glossary, on the caption's «этапам» — the four stage words that leave a question, with their meanings; no heading carries one", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, path(), JournalView);
    await loaded();
    const caption = scroller().querySelector("[data-slot=list-caption]") as HTMLElement;
    const term = within(caption).getByRole("button", { name: "этапам" });
    expect(term).toHaveAttribute("data-slot", "glossary-term");
    expect(scroller().querySelectorAll("[data-slot=glossary-term]")).toHaveLength(1);
    await user.tab();
    act(() => term.focus());
    const tip = await screen.findByRole("tooltip");
    expect([...tip.querySelectorAll("span")].map((s) => s.textContent)).toEqual([
      "карта — обзор и замеры проекта перед работой над целью",
      "разведка — изучение внешнего сервиса или формата, нужного для цели",
      "декомпозиция — разбивка цели прохода на юниты",
      "приёмка — оценка итога прохода: прогон решает, нужен ли ещё проход",
      // the headings read «проход k · <этап>»: how the stages and a pass relate (cold-read)
      "проход — один круг этапов; прогон повторяет его, пока есть что исправлять",
    ]);
    // p3-review-critic-code#code-8: the entries come from the one stage map through `glossaryFrom`, as every state's
    // glossary does — none built by hand
    const words = readFileSync(join(process.cwd(), "src/views/journal/words.ts"), "utf8").replace(/\r\n/g, "\n");
    expect(words).toMatch(/glossaryFrom<GlossedStep>\(STAGE, GLOSSED_STEPS\)/);
    expect(words).not.toMatch(/STAGE_MEANING|meaning: STAGE/);
  });
});

describe("f2: the list idiom's rules on the journal", () => {
  test("p1-review-critic-code-2#code-41: every word the view says or announces lives in its words file — index.tsx holds none outside its comments", () => {
    const code = readFileSync(join(process.cwd(), "src/views/journal/index.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
    expect(SEARCH.placeholder).toBe(SEARCH_PLACEHOLDER);
    expect(SEARCH_PLACEHOLDER).toBe("#12, решение, основание, этап");
    // p1-assess-craft-journal#craft-9, p1-verdict-critic-craft-verdict-2#craft-4: named for all it holds — the search
    // alone since improve-9
    expect(TOOLBAR_LABEL).toBe("Поиск по журналу решений");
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

  test("p1-review-critic-craft#craft-2, p2-verdict-critic-code-verdict-2#code-1: the rows run in the order the server hands them — its one rule of `#` order (server/run.test.ts), never a second in the client — and with nothing filtered a heading reads its total, never «из»", () => {
    // tga/a098a7d4's journal.md writes #7 at line 40, after #12; the server hands it in its place. A journal handed out
    // of order stays as handed: the client sorts nothing of its own
    const journal = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 7].map((n) => entry(n, "p1-map")).concat(entry(13, "p1-spike"));
    const a = renderOver(fx, { ...run, journal }, path(), JournalView);
    expect(rows().map((r) => r.dataset.entry)).toEqual(["1", "2", "3", "4", "5", "6", "8", "9", "10", "11", "12", "7", "13"]);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта12 решений", "проход 1 · разведка1 решение"]);
    a.unmount();
    // a stage the run comes back to is a group of its own, each heading its own total
    renderOver(fx, { ...run, journal: [entry(1, "p1-map"), entry(2, "p1-map"), entry(3, "p1-map"), entry(4, "p1-spike"), entry(5, "p1-map")] }, path(), JournalView);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта3 решения", "проход 1 · разведка1 решение", "проход 1 · карта1 решение"]);
  });

  test("p1-fix-f2-implement#open-3: a journal of one stage says its count once — the view's tab says it, the status bar what a search keeps; its heading counts nothing, a search or not", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, journal: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => entry(n, "p1-map")) }, path(), JournalView);
    const [only] = headings(scroller());
    expect(only).toHaveTextContent(/^проход 1 · карта$/);
    // f25 distill: «Этап» with its one option chosen carries nothing (ux 2)
    expect(screen.queryByRole("combobox", { name: /^Этап/ })).toBeNull();
    expect(only.querySelector("[data-slot=group-count]")).not.toHaveClass("min-w-count");
    await user.type(screen.getByRole("combobox", { name: /^Поиск/ }), "way 7");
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
    // tga/a098a7d4 is closed: no held strip under its list
    const held = document.querySelector("[data-slot=held-strip]");
    const strip = held ? (usedBlockSize(held) as number) : 0;
    const status = usedBlockSize(bar()) as number;
    // the run header with its tabs takes at most 230 px at 1440 (src/app/runpage.test.tsx → design-17)
    const list = 900 - 230 - px(v.paddingTop) - px(v.paddingBottom) - (view.children.length - 1) * px(v.rowGap) - toolbar - strip - status;
    const caption = usedBlockSize(scroller().querySelector("[data-slot=list-caption]") as HTMLElement) as number;
    const head = usedBlockSize(headings(scroller())[0]) as number;
    expect(head).toBe(GROUP_HEADING.height);
    const step = 44 + px(getComputedStyle(row(1).closest("li") as HTMLElement).borderBottomWidth);
    const whole = Math.floor((list - caption - head) / step);
    // the 44 px row is settled, so the count yields: ≥ 15 is read as ≥ 10 (j31, j39)
    expect(whole).toBeGreaterThanOrEqual(10);
  });

});

describe("u28: a set read in one go, and a list that says it goes on", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("p3-assess-craft-conventions#craft-1: «Развернуть все решения» opens the 143 decisions in one press and «Свернуть все решения» closes them — the control «Соглашения» uses", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, run, path(), JournalView);
    const open = () => rows().filter((r) => r.getAttribute("aria-expanded") === "true");
    await user.click(screen.getByRole("button", { name: "Развернуть все решения" }));
    await act(settle);
    expect(open()).toHaveLength(143);
    expect(block(143, LABELS.why)).toHaveTextContent("because 143 keeps the law");
    await user.click(screen.getByRole("button", { name: "Свернуть все решения" }));
    await act(settle);
    expect(open()).toHaveLength(0);
  });

  test("p3-assess-craft-journal#craft-4: while decisions run past the list's edge its bottom wears the overflow cue; at the end it is gone; drawn over the list, it takes no height", async () => {
    // the frame's list: 540 px over the fixture's 143 decisions, row #11 ending flush at its edge
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "journal-scroll" ? 540 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "journal-scroll" ? 28 * 4 + 143 * 44 : 0;
    });
    const { report } = observeResizes();
    renderOver(fx, run, path(), JournalView);
    report();
    await applyStylesheet();
    const cue = document.querySelector("[data-slot=overflow-cue][data-cue-edge=bottom]") as HTMLElement;
    expect(getComputedStyle(cue).visibility).toBe("visible");
    expect(getComputedStyle(cue).position).toBe("absolute");
    scroller().scrollTop = 28 * 4 + 143 * 44 - 540;
    fireEvent.scroll(scroller());
    await waitFor(() => expect(getComputedStyle(cue).visibility).toBe("hidden"));
  });
});

describe("p4-review: the open row's address, the live list's first rows, a closed run's search", () => {
  const at = (view: { probe: { location: { search: string } | null } }) => new URLSearchParams(view.probe.location?.search).get("entry");
  const opened = () => rows().filter((r) => r.getAttribute("aria-expanded") === "true").map((r) => r.dataset.entry);
  /** The view as the run page mounts it: only while the address names it. */
  function Routed({ run: of }: ViewProps) {
    const [params] = useSearchParams();
    return params.get("view") === "journal" ? <JournalView run={of} /> : null;
  }
  const back = async (view: { probe: { navigate: ((delta: number) => void | Promise<void>) | null } }) => {
    await act(async () => void view.probe.navigate?.(-1));
    await act(settle);
  };

  test("p4-review-critic-craft-2#craft-3: opening a row writes its address in place of the last, closing it drops the key; the row clicked stays where it is, unmarked; Back from a link it followed gives the row open and in focus", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, { ...run, journal: run.journal.slice(0, 15) }, path(), Routed);
    await open(user, 5);
    expect(at(view)).toBe("5");
    // the operator's own click is no link: no mark, no scroll, and the search still decides whether the row shows
    expect(row(5)).not.toHaveAttribute("data-target");
    await open(user, 11);
    expect(at(view)).toBe("11");
    // a row the address does not name closes without touching it
    await open(user, 5);
    expect(at(view)).toBe("11");
    await open(user, 11);
    expect(at(view)).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("journal");
    // #11 rests on #10: the link opens it here, and Back returns to #11
    await open(user, 11);
    await user.click(within(block(11, LABELS.refs) as HTMLElement).getByRole("link", { name: "#10" }));
    await act(settle);
    expect(at(view)).toBe("10");
    expect(row(10)).toHaveAttribute("data-target");
    expect(row(10)).toHaveFocus();
    await back(view);
    expect(at(view)).toBe("11");
    expect(row(11)).toHaveFocus();
    // the same link again brings #10 back into view, closed since
    await open(user, 10);
    await open(user, 12);
    await user.click(within(block(11, LABELS.refs) as HTMLElement).getByRole("link", { name: "#10" }));
    await act(settle);
    expect(row(10)).toHaveAttribute("aria-expanded", "true");
    expect(row(10)).toHaveFocus();
    // out of the view and back: the list opens on the row the link stood in
    await open(user, 14);
    await user.click(within(block(14, LABELS.refs) as HTMLElement).getByRole("link", { name: "u15" }));
    await act(settle);
    expect(document.querySelector("[data-slot=journal-view]")).toBeNull();
    await back(view);
    expect(opened()).toEqual(["14"]);
    expect(row(14)).toHaveFocus();
  });

  test("p4-review-critic-craft-2#craft-3: «Развернуть все решения» writes no address; «Свернуть все решения» drops the one it closes; an unknown address stays named until it is closed", async () => {
    const user = userEvent.setup({ delay: null });
    const some = { ...run, journal: run.journal.slice(0, 12) };
    const view = renderOver(fx, some, path(), JournalView);
    await user.click(screen.getByRole("button", { name: "Развернуть все решения" }));
    await act(settle);
    expect(opened()).toHaveLength(12);
    expect(at(view)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Свернуть все решения" }));
    await act(settle);
    await open(user, 3);
    await user.click(screen.getByRole("button", { name: "Свернуть все решения" }));
    await act(settle);
    expect(at(view)).toBeNull();
    view.unmount();
    const missing = renderOver(fx, some, path({ entry: "999" }), JournalView);
    await user.click(screen.getByRole("button", { name: "Развернуть все решения" }));
    await act(settle);
    expect(at(missing)).toBe("999");
    expect(document.querySelector("[data-slot=entry-missing]")).toHaveTextContent("Решение #999 не найдено");
  });

  test("p4-review-critic-craft-2#craft-6: over an open run whose journal is empty the first decisions are placed as they come — no strip, no «Нет решений, подходящих под поиск»; the next ones wait", () => {
    const empty = { ...run, closed: false, journal: [] };
    const view = renderOver(fx, empty, path(), JournalView);
    expect(rows()).toHaveLength(0);
    view.again({ ...empty, version: 2, journal: run.journal.slice(0, 2) });
    expect(rows().map((r) => r.dataset.entry)).toEqual(["1", "2"]);
    expect(document.querySelector("[data-slot=empty-state]")).toBeNull();
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveTextContent("");
    view.again({ ...empty, version: 3, journal: run.journal.slice(0, 3) });
    expect(rows()).toHaveLength(2);
    expect(strip).toHaveTextContent("1 новое решение · показать");
  });

  test("p4-review-critic-craft-2#craft-8: a closed run's one-stage journal, whose status bar draws nothing, counts in its heading while a search runs — «3 из 12 решений» — and nothing without one", () => {
    const one = { ...run, closed: true, journal: tga57().slice(0, 12).map((e, k) => (k < 3 ? { ...e, why: "the frames show it" } : e)) };
    const quiet = renderOver(fx, one, path(), JournalView);
    expect(bar()).toBeNull();
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта"]);
    quiet.unmount();
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "frames" });
    renderOver(fx, one, path(), JournalView);
    expect(rows()).toHaveLength(3);
    expect(headings(scroller()).map((h) => h.textContent)).toEqual(["проход 1 · карта3 из 12 решений"]);
  });

  test("p4-review-critic-craft-2#craft-15: «показать» under a search lands on the first placed row the search keeps; with none kept, on the list's own stop; with no row at all, on the search field", async () => {
    const user = userEvent.setup({ delay: null });
    const come = (why: string[]): JournalEntry[] => why.map((w, k) => ({ n: String(144 + k), stage: "p2-assess", question: `Question ${144 + k}?`, decision: "a way", why: w, refs: [] }));
    const live = { ...run, closed: false, journal: run.journal.slice(0, 15) };
    const press = async (search: string, why: string[]) => {
      writePref(`table:journal:run:${KEY}`, { filters: {}, search });
      const view = renderOver(fx, live, path(), JournalView);
      view.again({ ...live, version: 2, journal: [...live.journal, ...come(why)] });
      await user.click(within(document.querySelector("[data-slot=held-strip]") as HTMLElement).getByRole("button"));
      return view;
    };
    // the fixture's decisions all say «keeps the law»
    const kept = await press("keeps", ["another word", "it keeps the word"]);
    expect(row(144)).toBeNull();
    expect(row(145)).toHaveFocus();
    kept.unmount();
    const none = await press("keeps", ["another word"]);
    expect(row(1)).toHaveFocus();
    none.unmount();
    await press("ни-одного-такого", ["another word"]);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
  });

  test("p4-review-critic-craft-2#craft-31: «Сбросить поиск» goes with the empty state, and focus goes to the search field", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:journal:run:${KEY}`, { filters: {}, search: "ни-одного-такого" });
    renderOver(fx, run, path(), JournalView);
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    expect(rows()).toHaveLength(143);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
  });

  test("p4-review-critic-craft-2#craft-17: the toolbar keeps the list's scrollbar gutter, so its control ends where the rows do", async () => {
    renderOver(fx, run, path(), JournalView);
    await applyStylesheet();
    const toolbar = document.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement;
    const gutter = (el: HTMLElement) => getComputedStyle(el).getPropertyValue("scrollbar-gutter");
    expect(gutter(toolbar)).toBe(gutter(scroller()));
    expect(gutter(toolbar)).toBe("stable");
    // a gutter stands only on a scroll box; the room for a control's 2 px focus ring is taken back by the margin
    expect(ringRoom(toolbar)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
    // so the line is as wide as the rows, in the view's box at 1440 and at 900
    for (const width of Object.values(TOOLBAR_AT)) {
      expect(innerWidth(scroller(), scroller(), width)).toBe(width - SCROLLBAR);
      expect(innerWidth(toolbar, toolbar, width + 2 + 2)).toBe(width - SCROLLBAR);
    }
  });

  /** The view over a clock the test moves: a tick alone re-renders only what reads the clock. */
  function clocked(first: LoadedRun) {
    const store = createLiveStore(fx.transport, { now: () => NOW });
    const tree = (now: number, view: ReactNode) => (
      <UiProvider>
        <ClockProvider now={now}>
          <LiveProvider store={store}>
            <MemoryRouter initialEntries={[path()]}>{view}</MemoryRouter>
          </LiveProvider>
        </ClockProvider>
      </UiProvider>
    );
    let view = <JournalView run={first} />;
    const { rerender } = render(tree(NOW, view));
    return {
      tick: (now: number) => rerender(tree(now, view)),
      again: (next: LoadedRun) => {
        view = <JournalView run={next} />;
        rerender(tree(NOW, view));
      },
    };
  }

  test("p4-review-critic-craft-2#craft-30: a tick of the shared clock groups and searches nothing again — the age alone reads it", () => {
    let reads = 0;
    const counting = Object.defineProperty({ ...run, closed: false }, "journal", {
      enumerable: true,
      get: () => {
        reads += 1;
        return run.journal;
      },
    });
    const { tick } = clocked(counting);
    expect(rows()).toHaveLength(143);
    const before = reads;
    expect(before).toBeGreaterThan(0);
    tick(NOW + 15_000);
    tick(NOW + 30_000);
    expect(reads).toBe(before);
  });

  test("p4-review-critic-craft-2#craft-32: a decision «показать» placed wears the edge mark for «the last minutes» — the span every edge mark has —, not until the tab is left", async () => {
    const user = userEvent.setup({ delay: null });
    const live = { ...run, closed: false, journal: run.journal.slice(0, 15) };
    const { tick, again } = clocked(live);
    again({ ...live, version: 2, journal: [...live.journal, { n: "144", stage: "p2-assess", question: "Question 144?", decision: "a way", why: "because", refs: [] }] });
    await user.click(within(document.querySelector("[data-slot=held-strip]") as HTMLElement).getByRole("button"));
    expect(row(144)).toHaveAttribute("data-edge");
    tick(NOW + EDGE_MS - 1);
    expect(row(144)).toHaveAttribute("data-edge");
    tick(NOW + EDGE_MS);
    expect(row(144)).not.toHaveAttribute("data-edge");
  });
});

/** tga/a098a7d4, the largest real run: 57 decisions over its stages as its journal.md writes them. */
const TGA_STAGES: [string, number][] = [["p1-map", 12], ["p1-spike", 1], ["p1-decompose", 5], ["p1-units", 17], ["p1-review", 2], ["p1-fix", 15], ["p1-verdict", 4], ["integrate", 1]];
const tga57 = (): JournalEntry[] =>
  TGA_STAGES.flatMap(([stage, k]) => Array.from({ length: k }, () => stage)).map((stage, k) => ({ n: String(k + 1), stage, question: `Shot database has no pg-boss schema (${k + 1})`, decision: "the shot raise must create the queue schema", why: "because", refs: [] }));
/** The toolbar's width from the shell: at 1440 the sidebar's 320 px, at 900 none (a band above); the view region's
 * scrollbar gutter; the view's gutters, 24 px a side from a 60 rem sheet, else 16. */
const TOOLBAR_AT = { 1440: 1440 - 320 - SCROLLBAR - 2 * 24, 900: 900 - SCROLLBAR - 2 * 16 } as const;

describe("f25: fewer controls — the toolbar holds the search and «Этап» alone", () => {
  // a stubbed ResizeObserver never reaches the next test
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("p1-assess-craft-journal#craft-2, p1-verdict-critic-craft-verdict-2#craft-1: at tga/a098a7d4's 57 decisions, at 1440 and at 900, an unknown number typed into the search moves nothing on the toolbar; no jump field and no «Последнее решение»; the list's place answers", async () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          callbacks.push(cb);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    // each item as wide as the text it shows, plus its chrome: a word that appears in an item widens it
    let width: number = TOOLBAR_AT[1440];
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const w = this.getAttribute("role") === "toolbar" ? width : this.dataset.toolbarItem !== undefined ? 40 + textWidth(this.textContent ?? "") : 0;
      return { width: w, height: 28, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 28, toJSON: () => ({}) } as DOMRect;
    });
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, journal: tga57() }, path(), JournalView);
    const toolbar = screen.getByRole("toolbar", { name: TOOLBAR_LABEL });
    const measure = () => {
      act(() => callbacks.forEach((cb) => cb()));
      return {
        folded: toolbar.querySelector("[data-slot=toolbar-overflow]") !== null,
        items: [...toolbar.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => [el.dataset.toolbarItem, el.getBoundingClientRect().width]),
      };
    };
    for (const at of [TOOLBAR_AT[1440], TOOLBAR_AT[900]]) {
      width = at;
      const before = measure();
      expect(before.items.map(([id]) => id)).toEqual(["search", "expand-all"]);
      expect(before.folded).toBe(false);
      await user.click(within(toolbar).getByRole("combobox", { name: /^Поиск/ }));
      await user.paste("#999");
      await user.keyboard("{Enter}");
      // «is there a decision #999?» is answered in the list's own place
      expect(await screen.findByText("Нет решений, подходящих под поиск")).toBeInTheDocument();
      expect(measure()).toEqual(before);
      await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    }
    expect(within(toolbar).queryByRole("textbox")).toBeNull();
    expect(within(toolbar).queryByRole("link")).toBeNull();
  });
});
