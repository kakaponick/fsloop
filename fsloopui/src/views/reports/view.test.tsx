// @vitest-environment jsdom
// Done-criteria 0, 1 and 6: the task walk of surfaces/reading.md → WALK «Отчёты» on the fixture run of 97 launches
// (and one running) over u1's handler — the rail, search and filters, the overview, the report's address with Back,
// the held strip, the fold — and the strict rules: every late part's box reserved, no skeleton.
import "../../ui/test-setup.ts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test, vi } from "vitest";
import type { Finding, Launch, Surface } from "../../../shared/model.ts";
import { glossaryLines, missingText, readPref } from "@/ui";
import { isSelectFilter, type FilterDef } from "@/table";
import { applyStylesheet, flexRow, innerWidth, SCROLLBAR, textWidth, usedBlockSize } from "../../app/layout-testing.ts";
import { renderShell } from "../../app/testing.tsx";
import { runPath } from "../../app/routes.ts";
import { observeResizes } from "../../ui/resize-testing.ts";
import { ReportsView } from "./index.tsx";
import { commonKind, filtersFor, groupsOf, itemState, overviewGroups, pickerLabel, railItems, rankSurfaces, SEARCH, sharedResultText, worstStanding, type RailItem } from "./model.ts";
import { OVERVIEW_ITEM } from "./rail.tsx";
import { outcomeText, overviewEmpty, overviewLead, scoreBar, scoresGlossary, underBar } from "./sections.ts";
import { fixtureApp, keyOf, loadedRun, MIN, NOW, renderOver, renderView } from "./testing.tsx";

const N = 40; // the production maximum: 97 launches, one more running
const SMALL = 24; // a live run of 4 launches
const INIT = 60; // an init run with no launch
const KEY = keyOf(N);
const fx = fixtureApp({ only: [N, SMALL, INIT] });
afterAll(() => fx.close());
const run = loadedRun(fx, N, KEY);

/** The rail's reports: its flat items but the first, «Обзор: баллы и токены». */
const railLinks = () => [...document.querySelectorAll<HTMLAnchorElement>("[data-slot=report-rail] [data-flat-item]:not([data-rail=overview])")];
/** A rail row's second line: its state. */
const stateOf = (a: Element) => a.querySelectorAll("[data-slot=list-line]")[1]?.textContent;
const loaded = () => waitFor(() => expect(railLinks()).toHaveLength(98), { timeout: 4000 });
const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
const reportsPath = (extra: Record<string, string> = {}) => runPath(KEY, { view: "reports", ...extra });

describe("the rail's model at the production shape", () => {
  test("every launch of every kind in run order, then the running one; one heading per stage", () => {
    const items = railItems(run);
    expect(items).toHaveLength(98);
    expect(items.slice(0, 97).map((i) => i.id)).toEqual(run.launches.map((l) => l.id));
    expect(items[97]).toMatchObject({ id: "aa5b5ec85u30", description: "u30 implement", kind: "исполнитель", stage: "p2-assess" });
    const kinds = new Map<string, number>();
    for (const i of items) kinds.set(i.kind, (kinds.get(i.kind) ?? 0) + 1);
    expect(Object.fromEntries(kinds)).toEqual({ карта: 1, разведка: 1, критик: 53, исполнитель: 43 });
    const groups = groupsOf(items);
    expect(groups.map((g) => g.stage)).toEqual(["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "p1-assess", "p2-decompose", "p2-units", "p2-review", "p2-fix", "p2-verdict", "p2-assess"]);
    expect(groups[0].items).toHaveLength(21);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(98);
  });

  test("p2-assess-critic-improve#improve-2: one filter, «Агент», its values naming the critic's lens as the rail's rows do — no «Критик», whose «не критик» repeated «Агент», no «Раздел», which the search finds by name", () => {
    const filters = filtersFor(railItems(run));
    expect(Object.keys(filters)).toEqual(["agent"]);
    const f = filters.agent;
    expect([f.label, f.placeholder]).toEqual(["Агент", "Найти агента"]);
    expect(new Set(f.options.map((o) => o.label))).toEqual(new Set(["карта", "разведка", "исполнитель", "критик craft", "критик design", "критик shape", "критик code", "критик runtime", "критик parity", "критик improve"]));
    // ten values that grow with the run: a combobox, its search in the field
    expect(isSelectFilter(f as FilterDef<unknown>)).toBe(false);
    const craft = railItems(run).find((i) => i.id === "p1-map-craft-accounts") as RailItem;
    expect(f.values(craft)).toEqual(["критик craft"]);
    // the section the dropped «Раздел» filtered by is the search's: a report of it is found by its key
    expect(SEARCH.identifiers(craft)).toContain("accounts");
  });

  test("craft-27: equal critical + major tie by the latest score, the lower first; a surface without scores after them", () => {
    const score = (stage: string, audit: number, critique: number) => ({ stage, launch: `${stage}-craft`, audit, auditMax: 20, critique, critiqueMax: 40 });
    const surface = (key: string, scores: ReturnType<typeof score>[]) => ({ key, label: key, scores, frames: [], findings: 1 });
    const ranked = rankSurfaces(
      [surface("a", [score("p1-map", 18, 36)]), surface("b", []), surface("c", [score("p1-map", 10, 20)]), surface("d", [score("p1-map", 19, 39), score("p2-assess", 9, 18)])],
      ["a", "b", "c", "d"].map((s) => ({ surface: s, severity: "major" as const, effectiveStatus: "open" as const })),
      null,
    );
    // d's latest pass scored 9/20 and 18/40 — below c's 10/20 and 20/40 — though its first pass scored best
    expect(ranked.map((s) => s.key)).toEqual(["d", "c", "a", "b"]);
  });

  test("cand-3, p4-review-critic-craft-3#craft-33: nothing standing, the surfaces follow the columns the operator reads — the latest critique ascending, then the audit", () => {
    const bar = { audit: { min: 15, max: 20 }, critique: { min: 36, max: 40 } };
    const surface = (key: string, audit: number, critique: number) => ({ key, label: key, frames: [], findings: 0, scores: [{ stage: "p1-map", launch: `p1-map-craft-${key}`, audit, auditMax: 20, critique, critiqueMax: 40 }] });
    const ranked = rankSurfaces([surface("x", 14, 35), surface("y", 18, 30), surface("z", 20, 40)], [], bar);
    expect(overviewGroups(ranked).map((g) => [g.id, g.lines.map((l) => l.key)])).toEqual([
      ["attention", ["y", "x"]],
      ["settled", ["z"]],
    ]);
    // the head of tga a098a7d4's list as p4-final-reports.png shows it, its critiques then reading 22, 25, 23, 24, 22, 25
    const real = [surface("chats-launcher", 14, 22), surface("bots-cards", 13, 25), surface("chats-farm", 14, 23), surface("bot-starter", 14, 24), surface("notifications", 15, 22), surface("campaigns", 14, 25)];
    expect(rankSurfaces(real, [], null).map((s) => s.key)).toEqual(["chats-launcher", "notifications", "chats-farm", "bot-starter", "bots-cards", "campaigns"]);
  });

  test("the overview ranks surfaces by the critical + major still standing, then by key", () => {
    const ranked = rankSurfaces(
      [
        { key: "a", label: "a", scores: [], frames: [], findings: 0 },
        { key: "b", label: "b", scores: [], frames: [], findings: 0 },
        { key: "c", label: "c", scores: [], frames: [], findings: 0 },
      ],
      [
        { surface: "c", severity: "major", effectiveStatus: "in-progress" },
        { surface: "c", severity: "minor", effectiveStatus: "open" },
        { surface: "b", severity: "critical", effectiveStatus: "undecided" },
        { surface: "b", severity: "major", effectiveStatus: "blocked" },
        { surface: "a", severity: "minor", effectiveStatus: "open" },
      ],
      null,
    );
    expect(ranked.map((s) => [s.key, s.critical, s.major])).toEqual([
      ["b", 1, 1],
      ["c", 0, 1],
      ["a", 0, 0],
    ]);
  });

  test("craft-1: on a closed run's shape the overview counts and ranks by what the run's decisions leave standing — the fixed apart", () => {
    // tga a098a7d4: «warmup» had 15 major, every one fixed; «shell» one major still in its unit; «seo» a critical the
    // run kept as an idea and a major it declined — decided, nothing to fix
    const score = (audit: number, critique: number) => ({ stage: "p2-assess", launch: "p2-assess-craft", audit, auditMax: 20, critique, critiqueMax: 40 });
    const surface = (key: string, scores: ReturnType<typeof score>[]) => ({ key, label: key, scores, frames: [], findings: 0 });
    const f = (surface: string, severity: "critical" | "major" | "minor", effectiveStatus: Finding["effectiveStatus"]) => ({ surface, severity, effectiveStatus });
    const ranked = rankSurfaces(
      [surface("seo", [score(18, 36)]), surface("warmup", [score(15, 26)]), surface("shell", [score(19, 38)])],
      [
        ...Array.from({ length: 13 }, () => f("warmup", "major", "fixed")),
        f("warmup", "major", "closed"),
        f("warmup", "major", "fixed"),
        f("shell", "major", "unresolved"),
        f("shell", "major", "fixed"),
        f("shell", "critical", "closed"),
        f("seo", "critical", "candidate"),
        f("seo", "major", "declined"),
        f("seo", "minor", "open"),
      ],
      null,
    );
    expect(ranked.map((s) => [s.key, s.critical, s.major, s.fixed, s.below])).toEqual([
      ["shell", 0, 1, 2, false],
      ["warmup", 0, 0, 15, true],
      ["seo", 0, 0, 0, false],
    ]);
    // craft-8: a critical kept as an idea and a major declined are not «осталось», and not lost either — each named
    expect(ranked.find((s) => s.key === "seo")?.other).toEqual([
      { status: "candidate", n: 1 },
      { status: "declined", n: 1 },
    ]);
    // what leads the overview: a surface with a critical or major still standing, or one whose latest score is under
    // the bar (audit 18 of 20, critique 36 of 40) — the rest after it
    const groups = overviewGroups(ranked);
    expect(groups.map((g) => [g.id, g.lines.map((l) => l.key)])).toEqual([
      ["attention", ["shell", "warmup"]],
      ["settled", ["seo"]],
    ]);
  });

  test("code-48: a score is judged against the run's own bar — impeccable's «отлично» band only where the run recorded none", () => {
    // the bars as a run's common.md writes them («critique ≥ 30/40, audit ≥ 17/20»), and none
    const own = { audit: { min: 17, max: 20 }, critique: { min: 30, max: 40 } };
    expect(underBar("audit", 17, 20, own)).toBe(false);
    expect(underBar("audit", 16, 20, own)).toBe(true);
    expect(underBar("audit", 17, 20, null)).toBe(true);
    expect(underBar("audit", 18, 20, null)).toBe(false);
    expect(underBar("critique", 30, 40, own)).toBe(false);
    expect(underBar("critique", 35, 40, null)).toBe(true);
    // a critique scored on fewer heuristics (impeccable's n/a) is read off the same share of its own scale
    expect(scoreBar(null, "critique", 32)).toBe(29);
    expect(scoreBar(own, "critique", 32)).toBe(24);
    // p2-assess-craft-reports#craft-3: one word for the bar, «планка», whoever set it — the glossary says whose
    expect(overviewLead(own).join("")).toBe("Баллы против планки: аудит от 17, критика от 30 · Расход токенов");
    expect(overviewLead(null).join("")).toBe("Баллы против планки: аудит от 18, критика от 36 · Расход токенов");
    // the overview's groups follow the run's bar: warmup's 15 and 26 stand under impeccable's band, not under a bar of 15 and 26
    const score = { stage: "p1-map", launch: "p1-map-craft-warmup", audit: 15, auditMax: 20, critique: 26, critiqueMax: 40 };
    const surfaces = [{ key: "warmup", label: "warmup", scores: [score], frames: [], findings: 0 }];
    expect(rankSurfaces(surfaces, [], null)[0].below).toBe(true);
    expect(rankSurfaces(surfaces, [], { audit: { min: 15, max: 20 }, critique: { min: 26, max: 40 } })[0].below).toBe(false);
  });

  test("craft-8, Copy 4: a report's outcome line accounts for every finding — what stands, what is fixed, then each other decision by name", () => {
    const own = (severity: Finding["severity"], effectiveStatus: Finding["effectiveStatus"]) => ({ severity, effectiveStatus });
    // one finding of every state the run writes: 13 = 6 standing + 2 fixed + 2 ideas + 1 + 1 + 1
    const all = [
      own("critical", "undecided"),
      own("major", "open"),
      own("major", "queued"),
      own("minor", "in-progress"),
      own("minor", "blocked"),
      own("minor", "repeated"),
      own("critical", "fixed"),
      own("major", "closed"),
      own("critical", "candidate"),
      own("minor", "candidate"),
      own("major", "duplicate"),
      own("major", "declined"),
      own("minor", "dropped"),
    ];
    const line = "осталось 1 critical · 2 major · 3 minor · исправлено 2 · 2 кандидата · 1 дубликат · 1 отклонена · 1 отброшена";
    expect(outcomeText(all)).toBe(line);
    expect(line.split(" · ")).toHaveLength(8);
    // nothing decided away: the line as before
    expect(outcomeText([own("major", "open"), own("major", "fixed")])).toBe("осталось 1 major · исправлено 1");
    expect(outcomeText([own("minor", "declined"), own("minor", "declined"), own("minor", "declined"), own("minor", "declined"), own("minor", "declined")])).toBe("5 отклонено");
  });

  test("craft-3, p1-verdict-critic-craft-verdict-3#craft-3: with nothing standing the line opens on what was decided — the empty margin says the rest — and reads whole in the 264 px rail", () => {
    const own = (severity: Finding["severity"], effectiveStatus: Finding["effectiveStatus"]) => ({ severity, effectiveStatus });
    // the fixture's «critic craft» of pass 1: 20 fixed, 10 kept as ideas
    const line = outcomeText([...Array.from({ length: 20 }, () => own("major", "fixed")), ...Array.from({ length: 10 }, () => own("minor", "candidate"))]);
    expect(line).toBe("исправлено 20 · 10 кандидатов");
    expect(line.split(" ")).toHaveLength(5);
    // the rail's text box: 264 px less the 24 px margin and the row's 8 + 12 px of padding
    expect(textWidth(line, { size: 12 })).toBeLessThanOrEqual(264 - 24 - 8 - 12);
    // what still stands leads where there is any
    expect(outcomeText([own("major", "open"), own("major", "fixed")])).toBe("осталось 1 major · исправлено 1");
  });

  test("craft-2, design-10: a report's margin dot is the worst severity still standing — none once its findings are fixed or decided", () => {
    const own = (severity: Finding["severity"], effectiveStatus: Finding["effectiveStatus"]) => ({ launch: "r", source: "critic" as const, severity, effectiveStatus });
    expect(worstStanding([own("minor", "open"), own("critical", "in-progress"), own("major", "open")])).toBe("critical");
    expect(worstStanding([own("critical", "fixed"), own("major", "queued"), own("minor", "open")])).toBe("major");
    expect(worstStanding([own("critical", "closed"), own("minor", "repeated")])).toBe("minor");
    // all fixed or closed, or decided away (an idea, a duplicate, declined, dropped): nothing stands
    expect(worstStanding([own("critical", "fixed"), own("major", "closed"), own("critical", "candidate"), own("major", "duplicate"), own("major", "declined"), own("critical", "dropped")])).toBeNull();
    expect(worstStanding([])).toBeNull();
  });
});

describe("the task walk (surfaces/reading.md → WALK «Отчёты»)", () => {
  test("1: before the run is read, «Загрузка…» with a spinner holds the view's place", async () => {
    renderShell(fx.transport, { path: reportsPath() });
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Загрузка…")).toBe(true);
    await loaded();
  });

  test("1: the rail is one flat list — one Tab stop, ↑/↓, Enter — with stage headings, kind words and states", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const rail = screen.getByRole("group", { name: "Отчёты прогона" });
    // with no report open the stop is the overview, the open item (craft-27)
    expect([...rail.querySelectorAll<HTMLElement>("[data-flat-item]")].filter((a) => a.tabIndex === 0)).toEqual([rail.querySelector("[data-rail=overview]")]);
    // the shared sticky group headings (common.md → Design conventions)
    const headings = [...rail.querySelectorAll<HTMLElement>("[data-slot=group-heading] h3")];
    expect(headings.map((h) => h.textContent)).toEqual([
      "карта · проход 121",
      "разведка · проход 11",
      "декомпозиция · проход 17",
      "юниты в работе · проход 116",
      "ревью · проход 14",
      "исправление · проход 15",
      "проверка исправлений · проход 12",
      "приёмка · проход 14",
      "декомпозиция · проход 27",
      "юниты в работе · проход 216",
      "ревью · проход 23",
      "исправление · проход 25",
      "проверка исправлений · проход 22",
      "приёмка · проход 25",
    ]);
    for (const h of headings) expect(h.tabIndex).toBe(-1);
    // a craft critic: description, no kind word — its group's 20 critics share it (cand-2), what its findings left
    const craft = railLinks().find((a) => a.dataset.flatItem === "p1-map-craft-accounts") as HTMLElement;
    expect(craft).toHaveTextContent("craft accounts");
    expect(craft.querySelector("[data-slot=rail-kind]")).toBeNull();
    // craft-8: its 18 findings, every one accounted for — 9 fixed, 9 minor kept as ideas (the fixture's decisions)
    expect(within(craft).getByText("исправлено 9 · 9 кандидатов")).toBeInTheDocument();
    // the running launch: «работает · 12 мин», neutral, so no dot; an implementer: its result
    const running = railLinks().at(-1) as HTMLElement;
    expect(running).toHaveTextContent("u30 implement");
    expect(within(running).getByText("работает · 12 мин")).toBeInTheDocument();
    expect(running.querySelector("[data-slot=dot]")).toBeNull();
    // improve-10 (3): an implementer whose result its group shares reads how long it took — «итог» only where it differs;
    // craft-6: no «завершён» — a row with a report has ended, a running one says «работает»
    const implement = railLinks().find((a) => a.dataset.flatItem === "p1-units-u1-implement") as HTMLElement;
    // p2-assess-craft-reports#craft-2: the time a finished launch took reads «за 9 мин», never a bare «9 мин» an age
    // beside «работает · 12 мин» would be mistaken for
    expect(within(implement).getByText("за 9 мин · 1 находка")).toBeInTheDocument();
    expect(within(railLinks().find((a) => a.dataset.flatItem === "p1-map-map") as HTMLElement).getByText("за 9 мин")).toBeInTheDocument();
    expect(document.querySelector("[data-slot=report-rail]")).not.toHaveTextContent("завершён за");
    const verdict = railLinks().find((a) => a.dataset.flatItem === "p1-verdict-critic-code-verdict") as HTMLElement;
    // p4-review-critic-craft-3#craft-32: a zero is left out
    expect(within(verdict).getByText("1 resolved · 1 partial")).toBeInTheDocument();

    // ↑/↓ move the one stop; Enter opens the report and pushes its address
    railLinks()[0].focus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(railLinks()[2]).toHaveFocus();
    expect(railLinks().filter((a) => a.tabIndex === 0)).toEqual([railLinks()[2]]);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe(railLinks()[2].dataset.flatItem));
    expect(screen.getByRole("heading", { level: 2, name: "craft bots" })).toBeInTheDocument();
  });

  test("craft-2, design-10: each rail row is a `ListRow` whose margin dot is the worst severity still standing — across the run's 98 launches", async () => {
    const view = renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const link = (id: string) => railLinks().find((a) => a.dataset.flatItem === id) as HTMLElement;
    const tone = (a: HTMLElement) => a.querySelector("[data-slot=list-margin] [data-slot=dot]")?.getAttribute("data-tone") ?? null;
    for (const a of railLinks()) expect(a).toHaveAttribute("data-slot", "list-row");
    // the fixture's run: four critics with a critical still open, eight with a major at worst, the rest with nothing
    // standing — the map's 20 craft critics had theirs fixed, or kept as ideas
    expect(tone(link("p1-assess-critic-craft"))).toBe("danger");
    expect(tone(link("p2-review-critic-craft"))).toBe("warning");
    expect(tone(link("p1-map-craft-accounts"))).toBeNull();
    const tones = railLinks().map(tone);
    expect(tones.filter((t) => t === "danger")).toHaveLength(4);
    expect(tones.filter((t) => t === "warning")).toHaveLength(8);
    expect(tones.filter((t) => t === null)).toHaveLength(86);
    // its second line says what stands and what is fixed
    expect(within(link("p1-assess-critic-craft")).getByText("осталось 3 critical · 6 major · 5 minor · исправлено 6")).toBeInTheDocument();
    expect(within(link("p1-map-craft-accounts")).getByText("исправлено 9 · 9 кандидатов")).toBeInTheDocument();
    // craft-8: «p1-review-critic-craft» — 30 findings, every third kept as an idea: 0 + 20 + 10
    expect(within(link("p1-review-critic-craft")).getByText("исправлено 20 · 10 кандидатов")).toBeInTheDocument();
    view.unmount();

    // the same critic once the run fixed what it found reads like one that found nothing: no dot
    const done = { ...run, findings: run.findings.map((f) => (f.launch === "p1-assess-critic-craft" ? { ...f, effectiveStatus: "fixed" as const } : f)) };
    renderOver(fx, done, reportsPath(), ReportsView);
    expect(tone(link("p1-assess-critic-craft"))).toBeNull();
    expect(tone(link("p1-assess-critic-code"))).toBe("danger");
  });

  test("craft-34, cand-2, craft-9: the kind word only on a row whose kind differs from its group's most common one and from the stage's word; a missing report's amber dot", async () => {
    const view = renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const link = (id: string) => railLinks().find((a) => a.dataset.flatItem === id) as HTMLElement;
    const kind = (id: string) => link(id).querySelector("[data-slot=rail-kind]");
    // «карта · проход 1» holds the map and 20 craft critics: the map's kind is its heading's word, so no row repeats
    // it (craft-9); the 20 critics keep theirs in their title
    expect(kind("p1-map-map")).toBeNull();
    expect(link("p1-map-map").title).toMatch(/ — карта$/);
    expect(kind("p1-map-craft-accounts")).toBeNull();
    expect(link("p1-map-craft-accounts").title).toMatch(/ — критик$/);
    // and the running implementer among «приёмка · проход 2»'s critics
    expect(railLinks().filter((a) => a.querySelector("[data-slot=rail-kind]")).map((a) => [a.dataset.flatItem, a.querySelector("[data-slot=rail-kind]")?.textContent])).toEqual([["aa5b5ec85u30", "исполнитель"]]);
    expect(commonKind(groupsOf(railItems(run))[0].items)).toBe("критик");
    // a tie keeps the kind that came first: two kinds, one row each, mark the second
    expect(commonKind([{ kind: "карта" }, { kind: "критик" }])).toBe("карта");
    // «ревью · проход 1» holds critics alone and «юниты в работе · проход 1» implementers alone: no kind word, the
    // item's title keeps it
    expect(kind("p1-review-critic-code")).toBeNull();
    expect(link("p1-review-critic-code").title).toMatch(/ — критик$/);
    expect(kind("p1-units-u1-implement")).toBeNull();
    // results and running launches carry no dot: only a severity still standing or a missing report does
    expect(link("p1-units-u1-implement").querySelector("[data-slot=dot]")).toBeNull();
    expect(link("aa5b5ec85u30").querySelector("[data-slot=dot]")).toBeNull();
    view.unmount();

    // a launch whose report is missing waits on the operator: the amber dot in its margin
    const l: Launch = { ...(run.launches.find((x) => x.id === "p1-map-craft-bots") as Launch), reportMissing: true };
    renderOver(fx, { ...run, launches: run.launches.map((x) => (x.id === l.id ? l : x)) }, reportsPath(), ReportsView);
    expect(link("p1-map-craft-bots").querySelector("[data-slot=list-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(within(link("p1-map-craft-bots")).getByText("нет отчёта")).toBeInTheDocument();
  });

  test("2, improve-2: search and the one «Агент» filter with counts, persisted as view state; filtered to none", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    expect([...document.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["search", "filter-agent", "report-picker"]);
    // «all» in the kit's one form, the «Вид» preset's (p1-assess-craft-units#craft-7)
    expect(screen.getByRole("combobox", { name: "Агент: Все" })).toHaveTextContent(/^Агент:Все$/);
    // p1-fix-own#3: nothing filtered — the tab «Отчёты 98» counts the total, so the bar repeats no bare «98 запусков агента»
    expect(bar()).not.toHaveTextContent("запусков агента");

    const spike = railItems(run).filter((i) => i.kind === "разведка");
    expect(spike).toHaveLength(1);
    await user.click(screen.getByRole("combobox", { name: "Агент: Все" }));
    await user.click(await screen.findByRole("option", { name: /^разведка/ }));
    await waitFor(() => expect(railLinks().map((a) => a.dataset.flatItem)).toEqual([spike[0].id]));
    expect(bar()).toHaveTextContent("1 из 98 запусков агента");
    expect(readPref<{ filters: Record<string, string[]> }>(`table:reports:run:${KEY}`, { filters: {} }).filters.agent).toEqual(["разведка"]);
    await user.keyboard("{Escape}");

    const search = screen.getByRole("combobox", { name: /^Поиск/ });
    // craft-7: the search names the list it narrows, not the report open beside it
    expect(search).toHaveAttribute("placeholder", "Найти отчёт: описание, id запуска, раздел");
    await user.click(search);
    await user.paste("ни-одного-такого");
    expect(await screen.findByText("Нет отчётов, подходящих под фильтры")).toBeInTheDocument();
    expect(screen.getByText("Фильтры: Агент: разведка · Поиск: «ни-одного-такого»")).toBeInTheDocument();
    // craft-27: the way back to the overview stays above the empty rail
    expect(document.querySelector("[data-slot=report-rail] [data-rail=overview]")).toHaveTextContent("Обзор: баллы и токены");
    await user.click(screen.getByRole("button", { name: "Сбросить фильтры" }));
    await loaded();

    // an id token matches any id: the u30 implementer's record and the running u30 agent
    await user.click(search);
    await user.paste("u30");
    await waitFor(() => expect(railLinks().map((a) => a.dataset.flatItem)).toEqual(["p2-units-u30-implement", "aa5b5ec85u30"]));
  });

  test("improve-10 (3): a heading's count names its noun in its title; «итог: done» only on a row whose result differs from its group's", async () => {
    // one implementer of «юниты в работе · проход 1» blocked: it says so, its 15 neighbours do not repeat «done»
    const own = run.launches.filter((l) => l.stage === "p1-units" && l.agent === "fsloop-implement");
    expect(own.length).toBeGreaterThan(2);
    const blocked = own[2];
    const over = { ...run, launches: run.launches.map((l) => (l.id === blocked.id ? { ...l, sections: { ...l.sections, RESULT: { value: "blocked", items: [] } } } : l)) };
    renderOver(fx, over, reportsPath(), ReportsView);
    const titles = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-slot=group-heading] [data-slot=group-count]")].map((c) => c.title);
    expect(titles).toEqual(["21 отчёт", "1 отчёт", "7 отчётов", "16 отчётов", "4 отчёта", "5 отчётов", "2 отчёта", "4 отчёта", "7 отчётов", "16 отчётов", "3 отчёта", "5 отчётов", "2 отчёта", "5 отчётов"]);
    const state = (id: string) => stateOf(railLinks().find((a) => a.dataset.flatItem === id) as HTMLElement);
    expect(state(blocked.id)).toMatch(/^итог: blocked/);
    expect(own.filter((l) => l.id !== blocked.id).map((l) => state(l.id)).filter((t) => t?.startsWith("итог:"))).toEqual([]);
    // the picker stands in for the rail with no group beside it: its options keep every result
    expect(pickerLabel(railItems(over).find((i) => i.id === own[0].id) as RailItem, itemState(railItems(over).find((i) => i.id === own[0].id) as RailItem, over.findings, NOW))).toMatch(/· итог: done/);
  });

  test("improve-10 (4), design-6, p3-verdict-critic-craft-verdict-2#craft-2: the rail rests only on a report's top at its group head's foot; a report revealed above it lands there whole", async () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    const scroller = document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
    // taken before the stylesheet, which hides the rail in jsdom's container of no width
    const groups = new Map(["карта, проход 1", "юниты в работе, проход 1"].map((name) => [name, screen.getByRole("region", { name }) as HTMLElement]));
    const head = (name: string) => groups.get(name)?.querySelector("[data-slot=group-heading]") as HTMLElement;
    const first = (name: string) => groups.get(name)?.querySelector("[data-flat-item]") as HTMLElement;
    await applyStylesheet();
    // craft-2: every resting stop of the rail is a report's top — the scroll snaps, each report its own stop
    expect(getComputedStyle(scroller).getPropertyValue("scroll-snap-type")).toBe("y mandatory");
    for (const a of railLinks()) expect(getComputedStyle(a).getPropertyValue("scroll-snap-align")).toBe("start");
    // the stop sits at the group head's foot: the scroller pads its top by the 28 px heading (↑/↓ keep a focused item
    // below it too), and a report under a result line adds the line's 20 px as its own margin — 48, the head's height
    expect(usedBlockSize(head("карта, проход 1"))).toBe(28);
    expect(getComputedStyle(scroller).scrollPaddingTop).toBe("28px");
    expect(getComputedStyle(first("карта, проход 1")).getPropertyValue("scroll-margin-top") || "0px").toBe("0px");
    expect(usedBlockSize(head("юниты в работе, проход 1"))).toBe(48);
    expect(getComputedStyle(first("юниты в работе, проход 1")).getPropertyValue("scroll-margin-top")).toBe("20px");
    cleanup();
    // jsdom lays nothing out: the rail's box 100 px down, 400 px high, each item 44 px under the one before it
    const target = "p1-units-u10-implement";
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const box = document.querySelector("[data-slot=rail-scroll]") as HTMLElement | null;
      const items = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-flat-item]")];
      const at = items.indexOf(this);
      const scrolled = box?.scrollTop ?? 0;
      const top = this.dataset.slot === "rail-scroll" ? 100 : at >= 0 ? 100 + at * 44 - scrolled : 0;
      const height = this.dataset.slot === "rail-scroll" ? 400 : 44;
      return { top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    try {
      const view = renderOver(fx, run, reportsPath(), ReportsView);
      const box = document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
      const at = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-flat-item]")].findIndex((el) => el.dataset.flatItem === target);
      // the rail scrolled past the report — and a report 10 px under the scroller's top, under the heading
      for (const past of [at * 44 + 200, at * 44 - 10]) {
        act(() => void (box.scrollTop = past));
        act(() => void view.probe.navigate?.(reportsPath({ report: target })));
        const top = (railLinks().find((a) => a.dataset.flatItem === target) as HTMLElement).getBoundingClientRect().top;
        // craft-2: whole, right at the foot of its group's 48 px head (heading 28 + result line 20) — no strip of the
        // report above it shows under the head
        expect(top - 100).toBe(28 + 20);
        act(() => void view.probe.navigate?.(reportsPath()));
      }
    } finally {
      rects.mockRestore();
    }
  });

  // the rail's box as the frames show it: 547 px at 1440 under the waiting run's header (p3-verdict-reports-fixture.png),
  // 631 px at 900 under the closed run's (p3-verdict-reports-narrow.png); the held strip's line stands under it
  for (const [viewport, above] of [
    [1440, 547],
    [900, 631],
  ] as const)
    test(`p3-assess-craft-reports#craft-3: at ${viewport}, over 97 launches, the open report — the first, a middle, the last — lies whole in the rail's box, both its lines, in a browser that snaps every scroll to a stop`, () => {
      const rail = () => document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
      /** The rail's scroller laid out, the overview's 32 px row above it: each group's head — 28 px, 48 with a result
       * line — and its 44 px rows. */
      const height = above - 32;
      let laid: { of: Element; top: Map<HTMLElement, number>; stops: number[]; max: number } | null = null;
      const layout = () => {
        if (laid?.of === rail()) return laid;
        const top = new Map<HTMLElement, number>();
        const stops = [0];
        let y = 0;
        for (const section of rail().querySelectorAll("section")) {
          const head = section.querySelector("[data-slot=group-heading] h3 + p") ? 48 : 28;
          y += head;
          for (const item of section.querySelectorAll<HTMLElement>("[data-flat-item]")) {
            top.set(item, y);
            // the browser's stop: the row's top less the scroller's 28 px padding and the row's own scroll margin
            stops.push(y - head);
            y += 44;
          }
        }
        laid = { of: rail(), top, stops, max: Math.max(0, y + 4 - height) };
        return laid;
      };
      let scrolled = 0;
      // the browser's rule under `scroll-snap-type: y mandatory`: whatever a script assigns, the scroller comes to rest
      // on the nearest stop, and reads that back (CSS Scroll Snap → a scroll to an offset picks its snap position)
      Object.defineProperty(HTMLElement.prototype, "scrollTop", {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset.slot === "rail-scroll" ? scrolled : 0;
        },
        set(this: HTMLElement, to: number) {
          if (this.dataset.slot !== "rail-scroll") return;
          const { stops, max } = layout();
          const at = Math.min(Math.max(0, to), max);
          scrolled = stops.map((s) => Math.min(s, max)).reduce((best, s) => (Math.abs(s - at) < Math.abs(best - at) ? s : best));
        },
      });
      const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const own = this.dataset.slot === "rail-scroll";
        const top = own ? 100 : 100 + (layout().top.get(this) ?? 0) - scrolled;
        const h = own ? height : 44;
        return { top, bottom: top + h, left: 0, right: 0, width: 0, height: h, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
      });
      try {
        const ids = run.launches.map((l) => l.id);
        // the middle one is the frame's own: «critic craft» of pass 1's review, its second line cut at the foot
        for (const target of [ids[0], "p1-review-critic-craft", ids.at(-1) as string]) {
          scrolled = 0;
          const view = renderOver(fx, run, reportsPath({ report: target }), ReportsView);
          const row = railLinks().find((a) => a.dataset.flatItem === target) as HTMLElement;
          expect(row).toHaveAttribute("aria-current", "page");
          const head = row.closest("section")?.querySelector("[data-slot=group-heading] h3 + p") ? 48 : 28;
          const top = row.getBoundingClientRect().top - 100;
          // two lines, 20 and 16 px, 4 px inside the row: both under the sticky head and above the box's end
          expect(row.querySelectorAll("[data-slot=list-line]")).toHaveLength(2);
          expect(top, `${target}: under its group's head`).toBeGreaterThanOrEqual(head);
          expect(top + 4 + 20 + 16, `${target}: its second line above the box's end`).toBeLessThanOrEqual(height);
          expect(top + 44, `${target}: whole`).toBeLessThanOrEqual(height);
          view.unmount();
        }
      } finally {
        rects.mockRestore();
        delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
      }
    });

  test("p3-review-critic-craft-2#craft-4: the open report stays whole in the rail when the rail's box settles shorter after the reveal — until the operator moves the rail himself", () => {
    const observers: { cb: ResizeObserverCallback; on: Element[] }[] = [];
    const RO = window.ResizeObserver;
    window.ResizeObserver = class {
      private entry: { cb: ResizeObserverCallback; on: Element[] };
      constructor(cb: ResizeObserverCallback) {
        this.entry = { cb, on: [] };
        observers.push(this.entry);
      }
      observe(el: Element) {
        this.entry.on.push(el);
      }
      unobserve() {}
      disconnect() {
        this.entry.on = [];
      }
    } as unknown as typeof ResizeObserver;
    const box = () => document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
    const items = () => [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-flat-item]")];
    // jsdom lays nothing out: the rail's box 100 px down, `height` high, each item 44 px under the one before it
    let height = 600;
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const at = items().indexOf(this);
      const top = this.dataset.slot === "rail-scroll" ? 100 : at >= 0 ? 100 + at * 44 - box().scrollTop : 0;
      const h = this.dataset.slot === "rail-scroll" ? height : 44;
      return { top, bottom: top + h, left: 0, right: 0, width: 0, height: h, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    // the page around the rail settles: its box ends `to` px high, and what observes the rail's box hears it
    const settle = (to: number) => {
      height = to;
      act(() => {
        for (const o of observers) if (o.on.includes(box())) o.cb([], {} as ResizeObserver);
      });
    };
    try {
      const first = renderOver(fx, run, reportsPath(), ReportsView);
      // the ninth report (the overview first): whole in a 600 px rail, its second line cut at the foot of a 400 px one
      const target = items()[9].dataset.flatItem as string;
      first.unmount();
      renderOver(fx, run, reportsPath({ report: target }), ReportsView);
      const own = () => items().find((el) => el.dataset.flatItem === target) as HTMLElement;
      const head = own().closest("section")?.querySelector("[data-slot=group-heading] h3 + p") ? 48 : 28;
      expect(box().scrollTop, "in view at the first layout: nothing moves").toBe(0);
      settle(400);
      expect(own().getBoundingClientRect().bottom).toBeLessThanOrEqual(500);
      expect(own().getBoundingClientRect().top - 100).toBeGreaterThanOrEqual(head);
      // once the operator moves the rail, a later change of its box leaves his scroll where he put it (Strict 1)
      fireEvent.wheel(box());
      act(() => void (box().scrollTop = 0));
      settle(300);
      expect(box().scrollTop).toBe(0);
    } finally {
      rects.mockRestore();
      window.ResizeObserver = RO;
    }
  });

  test("1: no report chosen — the overview: surfaces ranked by what still stands, then their latest score; each row a link to its latest craft report", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const overview = document.querySelector("[data-slot=reports-overview]") as HTMLElement;
    // craft-7: no heading repeats the rail's current item beside it — the lead opens the overview, and the place keeps
    // the rail item's name for a screen reader
    expect(within(overview).queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.getByRole("region", { name: "Обзор: баллы и токены" })).toBe(overview);
    expect(overview.firstElementChild).toHaveAttribute("data-slot", "overview-lead");
    // one flat list of rows in the margin idiom: one Tab stop for the surfaces
    const list = within(overview).getByRole("group", { name: "Разделы интерфейса" });
    const rows = [...list.querySelectorAll<HTMLElement>("[data-slot=list-row][data-surface]")];
    expect(rows).toHaveLength(20);
    expect(rows.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    // every surface was judged once at the map, under the bar, and the run fixed its 3 critical and 6 major: nothing
    // stands, so the critique orders them, the lowest first (craft-33: accounts 18 of 40, bots 19 … workers 37)
    expect(rows.map((l) => l.dataset.surface)).toEqual(["accounts", "bots", "campaigns", "chats", "dialogs", "journal", "leads", "notifications", "overview", "proxies", "roles", "schedules", "seo", "settings", "shell", "sign-in", "traffic", "users", "warmup", "workers"]);
    const accounts = rows[0];
    // craft-11: the column names what it counts — critical and major, never minor
    expect(accounts.querySelector("[data-slot=surface-open]")).toHaveTextContent(/^Осталось critical и major 0$/);
    // craft-2: what the run decided is the report's, one click away — the rail beside says it; no column repeats it
    expect(accounts.querySelector("[data-slot=surface-decided]")).toBeNull();
    // cand-2: the surface's key in the rail's face, so «craft accounts» beside it and «accounts» here read as one
    expect(accounts.querySelector("[data-slot=list-line] > span")).toHaveTextContent(/^accounts$/);
    expect(accounts.querySelector(".font-mono")).toBeNull();
    // the latest scores in their columns, ink while under the bar (the fixture records none: impeccable's band)
    expect(accounts.querySelector("[data-slot=surface-audit]")).toHaveTextContent(/^аудит 8 из 20, ниже планки 18$/);
    expect(accounts.querySelector("[data-slot=surface-critique]")).toHaveTextContent(/^критика 18 из 40, ниже планки 36$/);
    // ux 2: the scale is the lead's, said once — a cell shows the score alone where its scale is the bar's
    expect(accounts.querySelector("[data-slot=surface-audit] [data-slot=score-shown]")).toHaveTextContent(/^8$/);
    expect(accounts.querySelector("[data-slot=surface-critique] [data-slot=score-shown]")).toHaveTextContent(/^18$/);
    expect(accounts.querySelector("[data-slot=surface-audit]")).toHaveClass("text-foreground");
    expect(accounts.querySelector("[data-slot=surface-audit]")).toHaveAttribute("title", "аудит 8 из 20");
    expect(accounts.querySelector("[data-slot=list-margin] [data-slot=dot]")).toBeNull();
    expect(accounts).toHaveAttribute("href", reportsPath({ report: "p1-map-craft-accounts" }));
    await user.click(accounts);
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("p1-map-craft-accounts"));
  });

  test("craft-3: the overview's first viewport leads with what is below the bar or still standing — the settled surfaces after them", async () => {
    // «warmup» keeps a major its unit has not fixed; «workers» was judged again at the bar with nothing left standing
    const at = (key: string) => run.findings.findIndex((f) => f.surface === key && f.severity === "major");
    const open = at("warmup");
    const over = {
      ...run,
      findings: run.findings.map((f, i) => (i === open ? { ...f, effectiveStatus: "in-progress" as const } : f)),
      surfaces: run.surfaces.map((s) => (s.key === "workers" ? { ...s, scores: [...s.scores, { stage: "p2-assess", launch: "p2-assess-critic-craft", audit: 19, auditMax: 20, critique: 37, critiqueMax: 40 }] } : s)),
    };
    renderOver(fx, over, reportsPath(), ReportsView);
    const overview = document.querySelector("[data-slot=reports-overview]") as HTMLElement;
    const headings = [...overview.querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
    // craft-8, p1-verdict-critic-craft-verdict-3#craft-5: a group's count stands beside its words, off the score
    // column's edge where it read as a score; the right edge holds no count
    expect(headings.map((h) => [h.querySelector("h3")?.textContent, h.querySelector("[data-slot=group-count]")?.textContent ?? ""])).toEqual([
      ["Ниже планки или остались critical и major · 19", ""],
      ["Не ниже планки, critical и major не осталось · 1", ""],
    ]);
    expect(headings[0].querySelector("[title='19 разделов']")).toHaveTextContent("19");
    const rows = [...overview.querySelectorAll<HTMLElement>("[data-slot=list-row]")];
    // the first row of the overview is the surface with a major still standing, its amber dot in the margin
    expect(rows[0].dataset.surface).toBe("warmup");
    expect(rows[0].querySelector("[data-slot=list-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    // each cell carries its column's word for a screen reader; the eye reads it once, over the list
    expect(rows[0].querySelector("[data-slot=surface-open]")).toHaveTextContent(/^Осталось critical и major 1 major$/);
    // craft-8, p1-verdict-critic-craft-verdict-3#craft-4: the columns' words once, over the whole list, sticky at its
    // top; each group's heading sticks under them — no second 20 px line of the same words
    const heads = [...overview.querySelectorAll<HTMLElement>("[data-slot=overview-columns]")];
    expect(heads).toHaveLength(1);
    expect(heads[0]).toHaveTextContent(/^РазделОсталось critical и majorАудит из 20Критика из 40$/);
    await applyStylesheet();
    expect([getComputedStyle(heads[0]).position, getComputedStyle(heads[0]).top]).toEqual(["sticky", "0px"]);
    expect(usedBlockSize(heads[0])).toBe(20);
    for (const h of headings) expect([getComputedStyle(h).position, getComputedStyle(h).top]).toEqual(["sticky", "20px"]);
    expect(rows.at(-1)?.dataset.surface).toBe("workers");
    expect(headings[0].compareDocumentPosition(rows[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((rows.at(-1) as HTMLElement).compareDocumentPosition(headings[1]) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  test("craft-1 (critical), craft-2, craft-11, cand-6: on the real largest run's 28 surfaces the overview keeps «Раздел» and every key whole at 900 and at 1440 — «Решено» gone, each column sized to its words", async () => {
    // tga a098a7d4 — 88 launches, 1054 findings, 28 surfaces, every one under the bar; its keys as the run wrote them —
    // while it was open, when the list holds its widest column
    renderOver(fx, { ...tga, closed: false }, reportsPath(), ReportsView);
    const overview = document.querySelector("[data-slot=reports-overview]") as HTMLElement;
    expect(overview.querySelectorAll("[data-surface]")).toHaveLength(28);
    const head = overview.querySelector("[data-slot=overview-columns]") as HTMLElement;
    const longest = overview.querySelector("[data-surface='settings-agent-servers']") as HTMLElement;
    await applyStylesheet();
    // the reader beside the rail: the view's box — 900 less the page's scrollbar and two 16 px gutters; 1440 less the
    // 320 px sidebar, the scrollbar and two 24 px gutters (kit/table.test.tsx) — less the 264 px rail, its 24 px and
    // the reader's own scrollbar; a row's line is that less the 24 px margin and the row's 8 + 12 px
    const reader = (viewport: number) => (viewport >= 980 ? viewport - 320 - SCROLLBAR - 48 : viewport - SCROLLBAR - 32) - 264 - 24 - SCROLLBAR;
    for (const viewport of [900, 1440]) {
      const line = reader(viewport) - 24 - 8 - 12;
      const inHead = head.children[1];
      expect(inHead.children[0]).toHaveTextContent(/^Раздел$/);
      expect(flexRow(inHead, line).get(inHead.children[0]), `«Раздел» at ${viewport}`).toBeGreaterThanOrEqual(textWidth("Раздел", { size: 12 }));
      const row = longest.querySelector("[data-slot=list-line]") as HTMLElement;
      expect(flexRow(row, line).get(row.children[0]), `the longest key at ${viewport}`).toBeGreaterThanOrEqual(textWidth("settings-agent-servers", { size: 13, weight: 600 }));
    }
    const words = [...head.querySelectorAll<HTMLElement>("[data-slot=column-word]")];
    // craft-2: no «Решено»; craft-11: «Осталось» names its scope; cand-6: each score's scale in its column's words
    expect(words.map((w) => w.textContent)).toEqual(["Раздел", "Осталось critical и major", "Аудит из 20", "Критика из 40"]);
    // every column's words whole in its width (table #10)
    for (const w of words.slice(1)) expect(Number.parseFloat(getComputedStyle(w).width)).toBeGreaterThanOrEqual(textWidth(w.textContent ?? "", { size: 12 }));
    // p2-assess-craft-reports#craft-5 (table #9): the count still standing is numeric — right-aligned, its head and
    // every cell, at its fixed width, so its «0» sits by the scores it is read with
    const open = longest.querySelector("[data-slot=surface-open]") as HTMLElement;
    for (const el of [words[1], open]) expect(getComputedStyle(el).textAlign).toBe("right");
    expect(getComputedStyle(open).width).toBe(getComputedStyle(words[1]).width);
    // p3-review-critic-craft-2#craft-3: the heading names its set and its count, in one line at 900, and promises no
    // order — «худшие первыми» asked «by which measure?», which the columns cannot answer
    const heading = overview.querySelector("[data-slot=group-heading] h3") as HTMLElement;
    expect(heading).toHaveTextContent(/^Ниже планки или остались critical и major · 28$/);
    expect(textWidth(heading.textContent ?? "", { size: 12, weight: 600 })).toBeLessThanOrEqual(reader(900) - 24 - 8 - 12);
  });

  test("craft-9, p1-verdict-critic-code-verdict-2#cand-2: no hairline boxes the toolbar or runs beside the margin rule — the gap parts rail and reader; the reader's scroller keeps a focused row clear of the overview's 48 px sticky head", async () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    await applyStylesheet();
    const rail = document.querySelector("[data-slot=report-rail]") as HTMLElement;
    expect(getComputedStyle(rail.parentElement as HTMLElement).borderTopWidth).toBe("0px");
    expect(getComputedStyle(rail).borderRightWidth).toBe("0px");
    expect(getComputedStyle(rail).marginRight).toBe("24px");
    // the column words' 20 px and a group heading's 28 px
    expect(getComputedStyle(document.querySelector("[data-slot=report-reader-scroll]") as HTMLElement).scrollPaddingTop).toBe("48px");
  });

  // the real largest run: tga a098a7d4, closed, 28 surfaces, every one under the bar with nothing standing
  const TGA_KEYS = ["accounts", "accounts-dialogs", "actions-bots", "actions-chats", "bot-starter", "bots-cards", "bots-health", "bots-manager", "campaigns", "chats-creator", "chats-farm", "chats-launcher", "notifications", "proxies", "seo", "seo-analyses", "settings-agent-servers", "settings-general", "settings-journal", "settings-retention", "settings-roles", "settings-schedules", "settings-traffic", "settings-users", "shell", "sign-in", "t3code", "warmup"];
  const tga = { ...run, closed: true, running: [], surfaces: TGA_KEYS.map((key): Surface => ({ key, label: key, frames: [], findings: 0, scores: [{ stage: "p2-assess", launch: `p2-assess-craft-${key}`, audit: 14, auditMax: 20, critique: 25, critiqueMax: 40 }] })) };
  const pairOf = () => {
    const list = screen.getByRole("group", { name: "Разделы интерфейса" });
    const spend = document.querySelector("[data-slot=reports-spend]") as HTMLElement;
    expect(spend.parentElement).toBe(list.parentElement);
    return { list, spend, pair: list.parentElement as HTMLElement };
  };

  test("p3-assess-craft-reports#craft-4: a closed run with nothing standing draws no «Осталось critical и major» column — its headings say it once; with one standing, and on an open run, the column stands", () => {
    const words = () => [...document.querySelectorAll("[data-slot=overview-columns] [data-slot=column-word]")].map((w) => w.textContent);
    const headings = () => [...document.querySelectorAll("[data-slot=reports-overview] [data-slot=group-heading] h3")].map((h) => h.textContent);
    const closed = renderOver(fx, tga, reportsPath(), ReportsView);
    expect(words()).toEqual(["Раздел", "Аудит из 20", "Критика из 40"]);
    expect(document.querySelectorAll("[data-surface]")).toHaveLength(28);
    expect(document.querySelector("[data-slot=surface-open]")).toBeNull();
    expect(headings()).toEqual(["Ниже планки, critical и major не осталось · 28"]);
    closed.unmount();
    // one major left standing on the closed run: the column says where
    const major = run.findings.findIndex((f) => f.surface === "warmup" && f.severity === "major");
    const standing = renderOver(fx, { ...tga, findings: run.findings.map((f, i) => (i === major ? { ...f, effectiveStatus: "open" as const } : f)) }, reportsPath(), ReportsView);
    expect(words()).toEqual(["Раздел", "Осталось critical и major", "Аудит из 20", "Критика из 40"]);
    expect(headings()).toEqual(["Ниже планки или остались critical и major · 28"]);
    standing.unmount();
    // an open run draws it whatever stands: a live change can fill it, and it never leaves an open view (Strict 1)
    const open = renderOver(fx, { ...tga, closed: false }, reportsPath(), ReportsView);
    expect(words()).toContain("Осталось critical и major");
    open.again({ ...tga, version: 2 });
    expect(words()).toContain("Осталось critical и major");
  });

  test("p3-assess-craft-reports#craft-6, map craft-8: at 1440 the largest run's spend stands beside its list, and the jump to it goes; an open run's wider list takes a wider reader", async () => {
    const closed = renderOver(fx, tga, reportsPath(), ReportsView);
    // from 46 rem of the reader's width the two stand side by side; the reader at 1440 is 754 px (1440 less the 320 px
    // sidebar, two scrollbars, the gutters, the rail and its gap)
    const at1440 = 1440 - 320 - SCROLLBAR - 48 - 264 - 24 - SCROLLBAR;
    expect(at1440).toBeGreaterThanOrEqual(46 * 16);
    const { list, spend, pair } = pairOf();
    expect(document.querySelector("[data-slot=reports-overview]")).toHaveClass("@container/overview");
    expect(pair).toHaveClass("flex", "flex-col", "@min-[46rem]/overview:flex-row");
    const jump = () => document.querySelector("[data-slot=spend-jump]") as HTMLElement;
    expect(jump()).toHaveTextContent(/^· Расход токенов$/);
    expect(jump()).toHaveClass("@min-[46rem]/overview:hidden");
    await applyStylesheet();
    // under that width the spend stands under the list, neither stretched
    expect([getComputedStyle(pair).display, getComputedStyle(pair).flexDirection]).toEqual(["flex", "column"]);
    expect(getComputedStyle(pair).alignItems).toBe("flex-start");
    expect(getComputedStyle(list).flexShrink).toBe("0");
    expect(getComputedStyle(spend).minWidth).toMatch(/^0(px)?$/);
    // both whole in the 46 rem: 6.2 px a character of the 13 px face, as p3-verdict-reports.png draws the lead (48
    // characters in 296 px); the list — the margin's 24, the row's 8 + 12, the key, its 8, the columns' 72 + 12 + 88
    const width = (text: string) => text.length * 6.2;
    const row = list.querySelector("[data-surface='settings-agent-servers'] [data-slot=surface-audit]")?.parentElement as HTMLElement;
    const columns = [...row.children].reduce((n, c) => n + Number.parseFloat(getComputedStyle(c).width), 0) + 12 * (row.children.length - 1);
    expect(columns).toBe(72 + 12 + 88);
    const listWidth = Math.max(24 + 8 + width("settings-agent-servers") + 8 + columns + 12, 24 + 8 + width("Ниже планки, critical и major не осталось · 28") + 12);
    const spendWidth = width("проход 2 · проверка исправлений") + 16 + width("112,4 млн токенов");
    expect(listWidth + 24 + spendWidth).toBeLessThanOrEqual(46 * 16);
    closed.unmount();
    // with «Осталось critical и major» the list is 164 px wider
    renderOver(fx, run, reportsPath(), ReportsView);
    expect(pairOf().pair).toHaveClass("@min-[56rem]/overview:flex-row");
    expect(jump()).toHaveClass("@min-[56rem]/overview:hidden");
  });

  /** The fixture's run as a closed run of one pass: tga a098a7d4's shape. */
  const p1 = (stage: string | null) => Boolean(stage?.startsWith("p1-"));
  const spend = (input: number) => ({ input, output: 0, cacheWrite: 0, cacheRead: 0 });
  const TOKENS = {
    stage: [
      { key: "p1-map", launches: 29, spend: spend(243_100_000) },
      { key: "p1-units", launches: 20, spend: spend(1_164_400_000) },
      { key: "finish", launches: 1, spend: spend(152_000) },
    ],
    kind: [
      { key: "карта", launches: 1, spend: spend(9_700_000) },
      { key: "критик", launches: 53, spend: spend(394_800_000) },
      { key: "general-purpose", launches: 28, spend: spend(9_800_000) },
    ],
  };
  const onePass = { ...run, closed: true, running: [], launches: run.launches.filter((l) => p1(l.stage)), tokens: TOKENS };

  test("p4-review-critic-craft-3#craft-26, craft-31: a closed run of one pass says «проход 1» nowhere — no stage heading, no option of the picker, no spend row; the agent of the map is not the stage «карта»", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, onePass, reportsPath(), ReportsView);
    const headings = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-slot=group-heading] h3 > span:first-child")];
    expect(headings.map((h) => h.textContent)).toEqual(["карта", "разведка", "декомпозиция", "юниты в работе", "ревью", "исправление", "проверка исправлений", "приёмка"]);
    const rows = (name: string) => [...screen.getByRole("region", { name }).querySelectorAll<HTMLElement>("[data-slot=fact]")].map((r) => [r.querySelector("dt")?.textContent, r.querySelector("dd")?.textContent]);
    // distill (ux 2): the heading «Расход токенов» says of what, each row the number alone
    expect(rows("По этапам")).toEqual([
      ["карта", "243,1 млн"],
      ["юниты в работе", "1,16 млрд"],
      ["завершение", "152 тыс."],
    ]);
    expect(rows("По агентам")).toEqual([
      ["агент карты", "9,7 млн"],
      ["критик", "394,8 млн"],
      ["general-purpose", "9,8 млн"],
    ]);
    await user.click(within(document.querySelector("[data-toolbar-item=report-picker]") as HTMLElement).getByRole("combobox"));
    for (const o of await screen.findAllByRole("option")) expect(o).not.toHaveTextContent("проход");
    expect(document.querySelector("[data-slot=reports-view]")).not.toHaveTextContent("проход 1");
    view.unmount();
    // the run still open: a second pass may come, so the pass stands — and stays when the run closes under the reader
    const open = renderOver(fx, { ...onePass, closed: false }, reportsPath(), ReportsView);
    expect(screen.getByRole("region", { name: "карта, проход 1" })).toBeInTheDocument();
    open.again({ ...onePass, version: 2 });
    expect(screen.getByRole("region", { name: "карта, проход 1" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=reports-spend]")).toHaveTextContent("проход 1 · карта");
  });

  test("p4-review-critic-craft-3#craft-26: on a run of two passes the longest stage's heading keeps its pass whole — the stage's word gives way, whole in the title", async () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    const heading = screen.getByRole("region", { name: "проверка исправлений, проход 1" }).querySelector("h3") as HTMLElement;
    await applyStylesheet();
    const label = heading.querySelector("[data-slot=stage-label]") as HTMLElement;
    expect(label).toHaveAttribute("title", "проверка исправлений · проход 1");
    const [word, pass] = [...label.children];
    // the rail's 264 px less its scrollbar, the margin, the paddings, the count and the gap before it
    const room = 264 - SCROLLBAR - 24 - 8 - 12 - 20 - 8;
    const widths = flexRow(label, room);
    expect(pass).toHaveTextContent(/^· проход 1$/);
    expect(getComputedStyle(pass).flexShrink).toBe("0");
    expect(widths.get(pass)).toBeGreaterThanOrEqual(textWidth("· проход 1", { size: 12 }));
    expect((widths.get(word) ?? 0) + (widths.get(pass) ?? 0)).toBeLessThanOrEqual(room);
    expect(getComputedStyle(word).textOverflow).toBe("ellipsis");
  });

  test("p4-review-critic-craft-3#craft-35, craft-36: the spend's two lists share one label column and right-align their values; an agent the map does not name reads in mono", async () => {
    renderOver(fx, onePass, reportsPath(), ReportsView);
    await applyStylesheet();
    const lists = ["По этапам", "По агентам"].map((name) => within(screen.getByRole("region", { name })).getByRole("group", { name }));
    const grid = lists[0].closest("section")?.parentElement as HTMLElement;
    expect(getComputedStyle(grid).display).toBe("grid");
    // each list, and the section it stands in, takes its two columns from the one grid above them
    for (const list of lists) for (const el of [list, list.closest("section") as HTMLElement]) expect(getComputedStyle(el).gridTemplateColumns).toBe("subgrid");
    for (const dd of grid.querySelectorAll("dd")) expect(getComputedStyle(dd.firstElementChild as HTMLElement).textAlign).toBe("right");
    const face = (label: string) => getComputedStyle([...grid.querySelectorAll("dt")].find((dt) => dt.textContent === label) as HTMLElement).fontFamily;
    expect(face("general-purpose")).toMatch(/mono/i);
    for (const label of ["карта", "агент карты", "критик"]) expect(face(label)).not.toMatch(/mono/i);
  });

  test("p4-review-critic-craft-3#craft-30: narrowed by the search a stage's heading counts «kept из whole» — never a bare number that reads as the stage's size", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, run, reportsPath(), ReportsView);
    const count = () => screen.getByRole("region", { name: "карта, проход 1" }).querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count()).toHaveTextContent(/^21$/);
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("p1-map-craft-accounts");
    await waitFor(() => expect(railLinks()).toHaveLength(1));
    expect(count()).toHaveTextContent(/^1 из 21$/);
    expect(count()).toHaveAttribute("title", "1 из 21 отчёта");
  });

  test("p4-review-critic-craft-3#craft-41: «Обзор» stands above the rail's scroller, in the same list — in reach however far the rail is scrolled", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, run, reportsPath({ report: run.launches.at(-1)?.id as string }), ReportsView);
    const overview = document.querySelector("[data-rail=overview]") as HTMLElement;
    const scroller = document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
    expect(scroller).not.toContainElement(overview);
    expect(overview.compareDocumentPosition(scroller) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const list = screen.getByRole("group", { name: "Отчёты прогона" });
    expect(list).toContainElement(overview);
    expect(list).toContainElement(scroller);
    // still the one Tab stop of the one list: Home reaches it from the last report
    railLinks().at(-1)?.focus();
    await user.keyboard("{Home}");
    expect(overview).toHaveFocus();
  });

  test("p4-review-critic-craft-3#craft-34: a score that moved over the run shows both ends in its cell, «23 → 28»; one that did not, the score alone", () => {
    const scored = (audits: number[], critiques: number[], max = 40) => audits.map((audit, k) => ({ stage: `p${k + 1}-assess`, launch: `p${k + 1}-assess-craft`, audit, auditMax: 20, critique: critiques[k], critiqueMax: k === 0 ? max : 40 }));
    const surface = (key: string, scores: Surface["scores"]): Surface => ({ key, label: key, frames: [], findings: 0, scores });
    renderOver(fx, { ...run, surfaces: [surface("moved", scored([14, 14, 14], [23, 25, 28])), surface("rescaled", scored([15, 16], [20, 30], 32))] }, reportsPath(), ReportsView);
    const cell = (key: string, which: string) => document.querySelector(`[data-surface=${key}] [data-slot=surface-${which}]`) as HTMLElement;
    const shown = (key: string, which: string) => cell(key, which).querySelector("[data-slot=score-shown]")?.textContent;
    expect(shown("moved", "critique")).toBe("23 → 28");
    expect(cell("moved", "critique")).toHaveTextContent(/^критика 23 → 28 из 40, ниже планки 36$/);
    expect(shown("moved", "audit")).toBe("14");
    expect(shown("rescaled", "audit")).toBe("15 → 16");
    // scores on two scales do not compare: the latest alone
    expect(shown("rescaled", "critique")).toBe("30");
  });

  test("the rows past the rail's foot are marked by the shared cue, and the rail stays one scroller", () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    const rail = document.querySelector("[data-slot=report-rail]") as HTMLElement;
    const cue = rail.querySelector("[data-slot=overflow-cue]") as HTMLElement;
    expect(cue).toHaveAttribute("data-cue-edge", "bottom");
    expect(cue.previousElementSibling).toBe(rail.querySelector("[data-slot=rail-scroll]"));
  });

  test("craft-27, u6-shape cand-1: the wide rail opens on «Обзор: баллы и токены» — the overview's address, current while no report is open", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, reportsPath({ report: "p1-map-craft-accounts" }), ReportsView);
    await loaded();
    const rail = screen.getByRole("group", { name: "Отчёты прогона" });
    const overview = rail.querySelectorAll<HTMLAnchorElement>("[data-flat-item]")[0];
    expect(overview).toHaveAttribute("data-rail", "overview");
    // the overview holds the scores and the tokens: its name says both
    expect(overview).toHaveTextContent(/^Обзор: баллы и токены$/);
    expect(OVERVIEW_ITEM.split(/\s+/)).toHaveLength(4);
    expect(overview).toHaveAttribute("href", reportsPath());
    expect(overview).not.toHaveAttribute("aria-current");
    // its box is reserved like a report's: one line, a fixed height
    expect(overview).toHaveClass("h-8");
    // one more stop of the same list: ↑ from the first report reaches it, Enter opens the overview
    railLinks()[0].focus();
    await user.keyboard("{ArrowUp}");
    expect(overview).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBeNull());
    expect(document.querySelector("[data-slot=reports-overview]")).toBeInTheDocument();
    expect(overview).toHaveAttribute("aria-current", "page");
  });

  test("craft-27: the overview's lead and its empty line name no side — the list is on the left only in the wide view", () => {
    const empty = overviewEmpty({ closed: true, final: false }).join("");
    expect(empty).toBe("Критики дизайна не ставили баллов разделам интерфейса в этом прогоне — выберите отчёт в списке отчётов.");
    expect(empty.split(/\s+/)).toHaveLength(16);
    for (const s of [overviewLead(null).join(""), overviewLead({ audit: { min: 18, max: 20 }, critique: { min: 36, max: 40 } }).join(""), empty, overviewEmpty({ closed: true, final: true }).join(""),missingText({ kind: "report", count: 98 }, "p9-review-critic-none")]) expect(s).not.toMatch(/слева|справа/);
  });

  test("p3-assess-craft-reports#craft-1, improve-12 (2, 3), design-13, Strict 1: the lead is one line from first paint — «Баллы» its glossary term, the scores' one constant", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, run, reportsPath(), ReportsView);
    const lead = document.querySelector("[data-slot=overview-lead]") as HTMLElement;
    // code-48: the fixture's run records no bar — the lead names whose band the scores are read against
    // cand-6: each scale is its column's words («Аудит из 20»), so the lead names the floors alone
    const text = "Баллы против планки: аудит от 18, критика от 36 · Расход токенов";
    expect(lead).toHaveTextContent(new RegExp(`^${text}$`));
    expect(overviewLead(null).join("")).toBe(text);
    expect(text.split(/\s+/)).toHaveLength(12);
    // the run's own bar: the same word, as many words — «Баллы» says whose it is
    const own = overviewLead({ audit: { min: 18, max: 20 }, critique: { min: 36, max: 40 } }).join("");
    expect(own.split(/\s+/)).toHaveLength(12);
    await applyStylesheet();
    // one line: its 20 px box, and the words at the body's 13 px within the 75-character measure (75 × 7.5 px)
    expect(usedBlockSize(lead)).toBe(20);
    for (const s of [text, own]) expect(textWidth(s)).toBeLessThanOrEqual(75 * 7.5);
    // the term the lead names for the whole set carries its glossary, once — never a line of the list
    const term = within(lead).getByRole("button", { name: "Баллы" });
    expect(term).toHaveAttribute("data-slot", "glossary-term");
    expect(document.querySelectorAll("[data-slot=reports-overview] [data-slot=glossary-term]")).toHaveLength(1);
    await user.hover(term);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(glossaryLines(scoresGlossary(null)).join(""));
  });

  test("improve-12 (4), design-18: «Расход токенов» in the lead brings the spend into view in the reader's own scroller — no hash, nothing above it moving", async () => {
    const user = userEvent.setup({ delay: null });
    const into = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    const box = () => document.querySelector("[data-slot=report-reader-scroll]") as HTMLElement;
    // jsdom lays nothing out: the reader's box 100 px down; the spend 1 500 px into it
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.slot === "report-reader-scroll" ? 100 : this.dataset.slot === "reports-spend" ? 1600 - box().scrollTop : 0;
      return { top, bottom: top + 20, left: 0, right: 0, width: 0, height: 20, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    try {
      const view = renderOver(fx, run, reportsPath(), ReportsView);
      const jump = within(document.querySelector("[data-slot=overview-lead]") as HTMLElement).getByRole("button", { name: "Расход токенов" });
      await user.click(jump);
      // 8 px under the reader's top: 1 600 − 100 − 8
      expect(box().scrollTop).toBe(1492);
      expect((document.querySelector("[data-slot=view-body]") as HTMLElement).scrollTop).toBe(0);
      expect(into).not.toHaveBeenCalled();
      expect(view.probe.location?.hash).toBe("");
    } finally {
      rects.mockRestore();
      into.mockRestore();
    }
  });

  test("3–6: opening a report pushes its address, the tab is `tab=`, Back returns to the same report, tab and scroll", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const link = (id: string) => railLinks().find((a) => a.dataset.flatItem === id) as HTMLElement;
    await user.click(link("p1-map-craft-accounts"));
    await waitFor(() => expect(view.probe.location?.search).toBe(`?view=reports&report=p1-map-craft-accounts`));
    expect(link("p1-map-craft-accounts")).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByRole("tab", { name: /^Не проверено/ }));
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("tab")).toBe("unverified"));
    const scroller = document.querySelector("[data-slot=report-reader-scroll]") as HTMLElement;
    scroller.scrollTop = 240;
    fireEvent.scroll(scroller);

    await user.click(link("p1-map-craft-bots"));
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("p1-map-craft-bots"));
    expect(scroller.scrollTop).toBe(0);
    expect(screen.getByRole("tab", { name: /^Находки/ })).toHaveAttribute("aria-selected", "true");

    act(() => void view.probe.navigate?.(-1));
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("p1-map-craft-accounts"));
    expect(new URLSearchParams(view.probe.location?.search).get("tab")).toBe("unverified");
    expect(screen.getByRole("tab", { name: /^Не проверено/ })).toHaveAttribute("aria-selected", "true");
    expect(scroller.scrollTop).toBe(240);
  });

  test("p3-review-critic-craft-2#craft-11: an unknown id in the URL reads the one `MissingLine` — the run's report count, then «Закрыть», which drops the address and puts focus on the rail; the overview under it", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderView(fx, KEY, reportsPath({ report: "p9-review-critic-none", tab: "findings" }), ReportsView);
    await loaded();
    const line = document.querySelector("[data-slot=report-missing]") as HTMLElement;
    expect(line).toHaveAttribute("role", "status");
    // the rail's 98 reports: 97 recorded launches and the running one
    expect(line).toHaveTextContent(/^Отчёт p9-review-critic-none не найден: в этом прогоне 98 отчётов\.\s*Закрыть$/);
    expect(line.querySelector("[data-slot=missing-sentence]")).toHaveAttribute("title", "Отчёт p9-review-critic-none не найден: в этом прогоне 98 отчётов.");
    expect(document.querySelector("[data-slot=reports-overview]")).toBeInTheDocument();
    await user.click(within(line).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(view.probe.location?.search).toBe("?view=reports"));
    expect(document.querySelector("[data-slot=report-missing]")).toBeNull();
    expect(document.querySelector("[data-slot=report-rail] [data-rail=overview]")).toHaveFocus();
  });

  test("p3-review-critic-craft-2#craft-9: the sticky stage head pins at the rail scroller's very top — no padding above it, so no row shows over it", async () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    const scroller = document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
    const head = document.querySelector("[data-slot=report-rail] [data-slot=group-heading]") as HTMLElement;
    await applyStylesheet();
    // a sticky box sticks to the scrollport less the scroller's padding: 4 px of padding showed 4 px of a row above it
    expect(getComputedStyle(scroller).paddingTop).toBe("0px");
    expect(head.querySelector("h3")).not.toBeNull();
    expect(getComputedStyle(head).position).toBe("sticky");
    expect(getComputedStyle(head).top).toBe("0px");
  });

  test("p3-verdict-critic-craft-verdict-2#craft-1: the result a group's implementers share stays in view with its rows — the line is part of the sticky head, one fixed 48 px box", async () => {
    renderOver(fx, run, reportsPath(), ReportsView);
    const group = (name: string) => screen.getByRole("region", { name }) as HTMLElement;
    const units = group("юниты в работе, проход 1");
    const head = units.querySelector("[data-slot=group-heading]") as HTMLElement;
    const line = head.querySelector("h3 + p") as HTMLElement;
    // heading, then the line, both inside the one box that sticks — mid-group, rows u9–u16 keep «итог» in view
    expect(head.contains(line)).toBe(true);
    expect(line).toHaveTextContent(/^итог: done/);
    const review = group("ревью, проход 1").querySelector("[data-slot=group-heading]") as HTMLElement;
    await applyStylesheet();
    expect(getComputedStyle(head).position).toBe("sticky");
    expect(getComputedStyle(head).top).toBe("0px");
    // Strict 1: the head's box is fixed — heading 28 + line 20 — whatever the line says
    expect(usedBlockSize(head)).toBe(48);
    expect(usedBlockSize(line)).toBe(20);
    // a group with no result to share keeps its 28 px head
    expect(usedBlockSize(review)).toBe(28);
  });

  test("p3-review-critic-craft-2#craft-10: the result a group's implementers share is named once, on a reserved line under its heading", async () => {
    // Copy 4: the builder against literals, with their word counts
    expect(sharedResultText({ result: "done", n: 15 }, 16)).toBe("итог: done — у 15 из 16 отчётов");
    expect(sharedResultText({ result: "done", n: 15 }, 16).split(" ")).toHaveLength(8);
    // craft-6: shared by every report of the group — «у всех отчётов», never the heading's own count again
    expect(sharedResultText({ result: "done", n: 16 }, 16)).toBe("итог: done — у всех отчётов");
    expect(sharedResultText({ result: "done", n: 16 }, 16).split(" ")).toHaveLength(6);
    // the noun genitive after «из», as the status bar writes it
    expect(sharedResultText({ result: "blocked", n: 2 }, 21)).toBe("итог: blocked — у 2 из 21 отчёта");
    expect(sharedResultText({ result: "blocked", n: 2 }, 21).split(" ")).toHaveLength(8);
    expect(sharedResultText(null, 3)).toBe("общего итога нет");
    expect(sharedResultText(null, 3).split(" ")).toHaveLength(3);
    // one implementer of «юниты в работе · проход 1» blocked: the line names the 15 «done» its row no longer repeats
    const own = run.launches.filter((l) => l.stage === "p1-units" && l.agent === "fsloop-implement");
    const blocked = own[2];
    const over = { ...run, launches: run.launches.map((l) => (l.id === blocked.id ? { ...l, sections: { ...l.sections, RESULT: { value: "blocked", items: [] } } } : l)) };
    renderOver(fx, over, reportsPath(), ReportsView);
    const group = (name: string) => screen.getByRole("region", { name }) as HTMLElement;
    const line = group("юниты в работе, проход 1").querySelector("[data-slot=group-heading] h3 + p") as HTMLElement;
    expect(line).toHaveTextContent(/^итог: done — у 15 из 16 отчётов$/);
    expect(line).toHaveAttribute("title", "итог: done — у 15 из 16 отчётов");
    // right under the heading, before the first row
    expect(line.previousElementSibling?.tagName).toBe("H3");
    // a group of critics alone has no result to share: no line
    expect(group("ревью, проход 1").querySelector("[data-slot=group-heading] h3 + p")).toBeNull();
    // Strict 1: one line, its 20 px box fixed — and whole at the rail's 264 px (w-66), less the 24 px margin beside it
    await applyStylesheet();
    expect(usedBlockSize(line)).toBe(20);
    expect(textWidth(line.textContent ?? "", { size: 12 })).toBeLessThanOrEqual(innerWidth(line, document.querySelector("[data-slot=report-rail]") as HTMLElement, 264) - 24);
  });

  test("a report the filters hide shows anyway, «вне фильтра»", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, reportsPath({ report: "p1-map-map" }), ReportsView);
    await loaded();
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("p1-map-craft-accounts");
    await waitFor(() => expect(railLinks().map((a) => a.dataset.flatItem)).toEqual(["p1-map-map", "p1-map-craft-accounts"]));
    expect(within(railLinks()[0]).getByText("вне фильтра")).toBeInTheDocument();
    expect(bar()).toHaveTextContent("1 из 98 запусков агента");
  });

  test("empty: a run with no launch yet names the stage that brings the first report; never, for an init run", async () => {
    renderView(fx, keyOf(INIT), runPath(keyOf(INIT), { view: "reports" }), ReportsView);
    expect(await screen.findByText("В папке прогона нет отчётов")).toBeInTheDocument();
    const open = { ...loadedRun(fx, SMALL, keyOf(SMALL)), launches: [] as Launch[], running: [], surfaces: [] };
    renderOver(fx, open, runPath(keyOf(SMALL), { view: "reports" }), ReportsView);
    expect(screen.getByText("Отчётов ещё нет — они появятся на этапе «карта»")).toBeInTheDocument();
  });
});

describe("p3-assess-critic-improve#improve-3: the run's own final report among the launches' reports", () => {
  const TEXT = ["# Прогон a5b5ec85 — admin", "", "## Доказательства", "", "| критерий | команда | результат |", "|---|---|---|", "| весь набор тестов | npm test | exit 0 |", "", "## Выкладка", "", "sha 1a2b3c4 — вердикт ok", "", "## Расход", "", "12,4 млн токенов"].join("\n");
  const written = { ...run, finalReport: new Date(NOW - 8 * 24 * 60 * MIN).toISOString() };
  const fetchReport = async (_: string, file: string) => (file === "report.md" ? new Response(TEXT) : new Response("LENS: craft\n"));
  const TITLE = "Итоговый отчёт прогона";

  test("one item, last in the rail under «завершение», with an address of its own; it opens the file as written, its sections in the outline", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, written, reportsPath(), ReportsView, { fetchReport });
    expect(railLinks()).toHaveLength(99);
    const item = railLinks().at(-1) as HTMLElement;
    expect(within(screen.getByRole("region", { name: "завершение" })).getAllByRole("link")).toEqual([item]);
    expect(item.querySelector("[data-slot=list-line]")).toHaveTextContent(new RegExp(`^${TITLE}$`));
    expect(stateOf(item)).toBe("записан 8 д назад");
    // no kind word and no dot: it is no agent's, and nothing in it waits
    expect(item.querySelector("[data-slot=rail-kind]")).toBeNull();
    expect(item.querySelector("[data-slot=dot]")).toBeNull();
    expect(item).toHaveAttribute("title", TITLE);
    expect(item).toHaveAttribute("href", reportsPath({ report: "report.md" }));
    await user.click(item);
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("report.md"));
    const reader = document.querySelector("[data-slot=report-reader]") as HTMLElement;
    expect(within(reader).getByRole("heading", { level: 2 })).toHaveTextContent(TITLE);
    expect(reader.querySelector("[data-slot=report-meta]")).toHaveTextContent(/^записан \d\d\.\d\d \d\d:\d\d МСК$/);
    await waitFor(() => expect(reader.querySelector("[data-slot=report-file]")).toHaveTextContent("весь набор тестов"));
    expect(within(within(reader).getByRole("navigation", { name: "Содержание отчёта" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["Доказательства", "Выкладка", "Расход"]);
    // no parts, no launch's facts: the file is all there is
    expect(within(reader).queryByRole("tablist")).toBeNull();
    expect(reader.querySelector("[data-slot=fact-list]")).toBeNull();
  });

  test("p4-review-critic-craft-3#craft-28: the overview's one line ends on the link to it — kept whole beside the bar's words; with no scores the empty line's one sentence holds it", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, written, reportsPath(), ReportsView, { fetchReport });
    const lead = document.querySelector("[data-slot=overview-lead]") as HTMLElement;
    expect(lead).toHaveTextContent(/^Баллы против планки: аудит от 18, критика от 36 · Расход токенов · Итоговый отчёт прогона$/);
    const link = within(lead).getByRole("link", { name: TITLE });
    expect(link).toHaveAttribute("href", reportsPath({ report: "report.md" }));
    // one line still: where the reader is too narrow for all of it, the bar's words give way, whole in their title
    await applyStylesheet();
    expect(usedBlockSize(lead)).toBe(20);
    const [words] = [...lead.children];
    expect([getComputedStyle(words).minWidth, getComputedStyle(words).textOverflow]).toEqual([expect.stringMatching(/^0(px)?$/), "ellipsis"]);
    expect(words).toHaveAttribute("title", "Баллы против планки: аудит от 18, критика от 36");
    for (const el of [...lead.children].slice(1)) expect(getComputedStyle(el).flexShrink).toBe("0");
    document.head.querySelector("style[data-product-stylesheet]")?.remove();
    await user.click(link);
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("report.md"));
    view.unmount();
    // a run without one: the line as it was
    const none = renderOver(fx, run, reportsPath(), ReportsView);
    expect(within(document.querySelector("[data-slot=overview-lead]") as HTMLElement).queryByRole("link")).toBeNull();
    none.unmount();
    renderOver(fx, { ...written, surfaces: [], closed: true }, reportsPath(), ReportsView, { fetchReport });
    const empty = document.querySelector("[data-slot=overview-empty]") as HTMLElement;
    expect(empty).toHaveTextContent(/^Критики дизайна не ставили баллов разделам интерфейса в этом прогоне — откройте итоговый отчёт прогона или выберите отчёт в списке отчётов\.$/);
    expect(within(empty).getByRole("link", { name: "итоговый отчёт прогона" })).toHaveAttribute("href", reportsPath({ report: "report.md" }));
  });

  test("p4-review-critic-craft-3#craft-44: on an open run the empty overview says the scores are still to come", () => {
    renderOver(fx, { ...run, surfaces: [], closed: false }, reportsPath(), ReportsView);
    expect(document.querySelector("[data-slot=overview-empty]")).toHaveTextContent(/^Баллов разделам интерфейса пока нет — выберите отчёт в списке отчётов\.$/);
  });

  test("p4-review-critic-craft-3#craft-27: Back into a file longer than the box lands where the operator left it, once the file is drawn — not if he has scrolled since", async () => {
    const { report } = observeResizes();
    const box = () => document.querySelector("[data-slot=report-reader-scroll]") as HTMLElement;
    // the browser's clamp: 100 px to scroll while «Загрузка…» holds the file's place, 4 400 once it is drawn
    let top = 0;
    Object.defineProperty(HTMLElement.prototype, "scrollTop", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.slot === "report-reader-scroll" ? top : 0;
      },
      set(this: HTMLElement, to: number) {
        if (this.dataset.slot === "report-reader-scroll") top = Math.min(Math.max(0, to), document.querySelector("[data-slot=report-file]") ? 4400 : 100);
      },
    });
    const scrollTo = (to: number) =>
      act(() => {
        box().scrollTop = to;
        fireEvent.scroll(box());
      });
    const drawn = () => waitFor(() => expect(document.querySelector("[data-slot=report-file]")).toHaveTextContent("весь набор тестов"));
    try {
      const view = renderOver(fx, written, reportsPath({ report: "report.md" }), ReportsView, { fetchReport });
      await drawn();
      /** Away to the overview and Back, up to «Загрузка…», the browser reporting the clamped offset. */
      const back = () => {
        act(() => void view.probe.navigate?.(reportsPath()));
        act(() => void view.probe.navigate?.(-1));
        expect(document.querySelector("[data-slot=report-file-loading]")).not.toBeNull();
        expect(top).toBe(100);
        act(() => void fireEvent.scroll(box()));
        report();
      };
      scrollTo(3000);
      back();
      await drawn();
      report();
      expect(top).toBe(3000);
      // reached once: what the reader's box does later moves nothing
      scrollTo(1200);
      report();
      expect(top).toBe(1200);
      // he scrolls while the file is still read: his place stands
      back();
      scrollTo(40);
      await drawn();
      report();
      expect(top).toBe(40);
    } finally {
      delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
      vi.unstubAllGlobals();
    }
  });

  test("reached by J and K and by the search; the last of the list", async () => {
    const user = userEvent.setup({ delay: null });
    const last = railItems(run).at(-1)?.id as string;
    const view = renderOver(fx, written, reportsPath({ report: last }), ReportsView, { fetchReport });
    const at = () => new URLSearchParams(view.probe.location?.search).get("report");
    await user.keyboard("j");
    await waitFor(() => expect(at()).toBe("report.md"));
    expect(screen.getByRole("button", { name: "Следующий отчёт" })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("k");
    await waitFor(() => expect(at()).toBe(last));
    await user.click(screen.getByRole("combobox", { name: /^Поиск/ }));
    await user.paste("итоговый");
    await waitFor(() => expect(railLinks().map((a) => a.dataset.flatItem)).toEqual([last, "report.md"]));
    // it is no launch: the bar counts launches alone
    expect(bar()).toHaveTextContent("0 из 98 запусков агента");
  });

  test("design-6: it is in no count of launches — the tab's number, the bar, the «Агент» options; nothing filtered, the bar shows no «из»", () => {
    renderOver(fx, written, reportsPath(), ReportsView, { fetchReport });
    expect(bar()).not.toHaveTextContent(/из|запуск/);
    const items = railItems(written);
    expect(items).toHaveLength(99);
    const { agent } = filtersFor(items);
    expect(agent.options).toEqual(filtersFor(railItems(run)).agent.options);
    expect(agent.values(items[98])).toEqual([]);
    // the narrow view's picker names it as the rail does
    expect(pickerLabel(items[98], itemState(items[98], run.findings, NOW))).toBe("Итоговый отчёт прогона · завершение · записан 8 д назад");
  });

  test("a run without one shows nothing in its place, and its address says what the run holds", () => {
    renderOver(fx, run, reportsPath({ report: "report.md" }), ReportsView, { fetchReport });
    expect(railLinks()).toHaveLength(98);
    expect(screen.queryByRole("region", { name: "завершение" })).toBeNull();
    expect(document.querySelector("[data-slot=report-missing]")).toHaveTextContent(/^Отчёт report\.md не найден: в этом прогоне 98 отчётов\.\s*Закрыть$/);
  });

  test("written while the view is open, it waits in the rail's strip and joins on the click (rules/ui → Live data 2)", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, reportsPath(), ReportsView, { fetchReport });
    view.again({ ...written, version: 2 });
    expect(railLinks()).toHaveLength(98);
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveTextContent("1 новый отчёт · показать");
    expect(bar()).not.toHaveTextContent(/из|запуск/);
    await user.click(within(strip).getByRole("button"));
    expect(railLinks().at(-1)).toHaveAttribute("data-flat-item", "report.md");
    expect(railLinks()).toHaveLength(99);
  });
});

describe("live: new launches wait in the rail's strip (Live data 1)", () => {
  test("a new launch waits; a running one that ended keeps its place, «завершён»; the strip places both", async () => {
    const user = userEvent.setup({ delay: null });
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const withRunning = { ...small, running: [{ agentId: "a77", description: "u2 implement", agent: "fsloop-implement", name: "u2 · исполнитель", startedAt: new Date(NOW - 4 * 60_000).toISOString(), lastAt: null }] };
    const view = renderOver(fx, withRunning, runPath(keyOf(SMALL), { view: "reports", report: "a77" }), ReportsView);
    const ids = () => railLinks().map((a) => a.dataset.flatItem);
    expect(ids()).toEqual([...small.launches.map((l) => l.id), "a77"]);
    expect(within(railLinks()[4]).getByText("работает · 4 мин")).toBeInTheDocument();
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).toHaveClass("h-strip");
    expect(strip).toHaveTextContent("");

    // the launch ended (its record arrived under its own id) and a critic started: the rail does not move
    const ended: Launch = { ...small.launches[3], id: "p1-units-u2-implement", description: "u2 implement", unit: "u2" };
    view.again({ ...small, version: 2, launches: [...small.launches, ended], running: [] });
    expect(ids()).toEqual([...small.launches.map((l) => l.id), "a77"]);
    expect(within(railLinks()[4]).getByText("завершён")).toBeInTheDocument();
    expect(strip).toHaveTextContent("1 новый отчёт · 1 отчёт сместился · показать");
    // the reader follows the ended launch to its record
    expect(screen.getByRole("heading", { level: 2, name: "u2 implement" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=report-reader]")).toHaveAttribute("data-report", "p1-units-u2-implement");
    // p3-review-critic-craft-2#craft-12: the address takes the recorded launch's id, replaced — and the reader is the
    // one that opened on the running launch, its «Состояние» row kept (Strict 1)
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("p1-units-u2-implement"));
    expect([...document.querySelectorAll("[data-slot=report-reader] [data-slot=fact] dt")].map((dt) => dt.textContent)).toContain("Состояние");

    await user.click(within(strip).getByRole("button"));
    expect(ids()).toEqual([...small.launches.map((l) => l.id), "p1-units-u2-implement"]);
    expect(strip).toHaveTextContent("");
  });
});

describe("p3-review-critic-craft-2#craft-12: a running agent's address after its launch was recorded", () => {
  test("the page opened later on the agent's id reads the launch whose record names that agent, and the URL takes the launch's id", async () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    // the record of the launch that ran as agent a77: nothing in memory knew it was running
    const recorded: Launch = { ...small.launches[3], id: "p1-units-u2-implement", description: "u2 implement", unit: "u2", agentId: "a77" };
    const view = renderOver(fx, { ...small, launches: [...small.launches, recorded], running: [] }, runPath(keyOf(SMALL), { view: "reports", report: "a77" }), ReportsView);
    expect(document.querySelector("[data-slot=report-missing]")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "u2 implement" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=report-reader]")).toHaveAttribute("data-report", "p1-units-u2-implement");
    await waitFor(() => expect(new URLSearchParams(view.probe.location?.search).get("report")).toBe("p1-units-u2-implement"));
  });
});

describe("the strict rules (rules/ui → Strict)", () => {
  test("no layout shift: every late part's box is reserved — rail rows, strip, status bar, tab counts, toolbar selects, picker", async () => {
    renderView(fx, KEY, reportsPath({ report: "p1-map-craft-accounts" }), ReportsView);
    await loaded();
    for (const a of railLinks()) expect(a).toHaveClass("h-11");
    for (const h of document.querySelectorAll("[data-slot=report-rail] [data-slot=group-heading]")) expect(h.className).toMatch(/\bh-(7|12)\b/);
    expect(document.querySelector("[data-slot=report-rail] [data-slot=held-strip]")).toHaveClass("h-strip", "shrink-0");
    expect(document.querySelector("[data-slot=rail-scroll]")).toHaveClass("[scrollbar-gutter:stable]");
    expect(document.querySelector("[data-slot=report-reader-scroll]")).toHaveClass("[scrollbar-gutter:stable]");
    expect(bar()).toHaveClass("h-8", "shrink-0");
    for (const c of document.querySelectorAll("[data-slot=report-sections] [data-slot=tab-count]")) expect(c).toHaveClass("min-w-[calc(var(--spacing-count)*4/3)]", "tabular-nums");
    // a filter's trigger hugs the value the user picked — the change is the user's own click (ui → Widths; f9)
    expect(document.querySelector("[data-toolbar-item=filter-agent]")).toBeInTheDocument();
    expect(document.querySelector("[data-toolbar-item=filter-agent] [data-slot=toolbar-sizer]")).toBeNull();
    // the report's sections: a sticky strip, each finding one 32 px row (craft-13)
    expect(document.querySelector("[data-slot=report-sections] [role=tablist]")).toHaveClass("sticky", "top-0", "h-10");
    for (const r of document.querySelectorAll("[data-slot=report-findings] [data-slot=finding-row]")) expect(r).toHaveClass("h-8");
    // the ‹ › of the reader hold their place at both ends of the list
    expect(document.querySelector("[data-slot=report-neighbours]")?.children).toHaveLength(2);
    // the fold: the rail's region and the picker both exist, the container decides which shows (cand-4: the picker
    // is the toolbar's, no line of its own)
    expect(document.querySelector("[data-slot=report-rail]")).toHaveClass("hidden", "@min-[52rem]/reports:flex", "w-66");
    expect(document.querySelector("[data-slot=report-picker]")).toBeNull();
    const picker = within(document.querySelector("[data-toolbar-item=report-picker]") as HTMLElement).getByRole("combobox");
    expect(picker).toHaveClass("@min-[52rem]/reports:hidden");
  });
});

describe("cand-4: the narrow view's «Отчёт» picker", () => {
  test("cand-4: in the toolbar, its options naming each report's stage and state as the rail does", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, reportsPath({ report: "p1-map-craft-accounts" }), ReportsView);
    await loaded();
    // p2-verdict-critic-craft-verdict#craft-4: the trigger names the report alone — its stage and state are the
    // reader's, right under it (ux 2); the options keep them
    const picker = screen.getByRole("combobox", { name: "Отчёт: craft accounts" });
    expect(picker).toHaveTextContent(/^Отчёт:craft accounts$/);
    await user.click(picker);
    const options = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(options).toHaveLength(98);
    expect(options).toContain("craft accounts · карта, проход 1 · исправлено 9 · 9 кандидатов");
    expect(options).toContain("u1 implement · юниты в работе, проход 1 · итог: done · 1 находка");
    expect(options).toContain("critic code verdict · проверка исправлений, проход 1 · 1 resolved · 1 partial");
    expect(options.at(-1)).toBe("u30 implement · приёмка, проход 2 · работает · 12 мин");
  });

  test("p2-verdict-critic-craft-verdict#craft-5: with no report open the trigger reads once, plainly — «Отчёт: обзор», one colon", async () => {
    renderView(fx, KEY, reportsPath(), ReportsView);
    await loaded();
    const picker = within(document.querySelector("[data-toolbar-item=report-picker]") as HTMLElement).getByRole("combobox");
    expect(picker).toHaveAccessibleName("Отчёт: обзор");
    expect(picker).toHaveTextContent(/^Отчёт:обзор$/);
    expect(picker.textContent?.split(":")).toHaveLength(2);
  });
});

describe("cand-8: the rail's focus", () => {
  test("cand-8, j23: a focused item wears the 2 px pencil frame inside its box — apart from the open item's pencil bar on the margin", async () => {
    renderView(fx, KEY, reportsPath({ report: "p1-map-craft-accounts" }), ReportsView);
    await loaded();
    for (const a of [document.querySelector("[data-rail=overview]") as HTMLElement, ...railLinks()]) {
      expect(a).toHaveClass("focus-visible:outline-hidden", "focus-visible:shadow-focus-row");
      expect(a.className).not.toMatch(/ring-ring\/50/);
    }
    expect(railLinks().find((a) => a.dataset.flatItem === "p1-map-craft-accounts")).toHaveClass("bg-muted", "shadow-current");
  });
});

describe("u6-shape cand-1: tokens by stage and by agent kind in the overview", () => {
  const spend = (input: number, output: number, cacheWrite: number, cacheRead: number) => ({ input, output, cacheWrite, cacheRead });
  const tokens = {
    stage: [
      { key: "p1-map", launches: 21, spend: spend(900, 40_000, 250_000, 3_100_000) },
      { key: "p1-review", launches: 4, spend: spend(0, 0, 0, 1_700_000) },
    ],
    kind: [
      { key: "карта", launches: 1, spend: spend(900, 40_000, 250_000, 3_100_000) },
      { key: "критик", launches: 24, spend: spend(0, 0, 0, 1_700_000) },
    ],
  };

  test("u6-shape cand-1: «Расход токенов» — each stage and each kind with its tokens, the launches and the split in the title", () => {
    renderOver(fx, { ...run, tokens }, reportsPath(), ReportsView);
    const section = document.querySelector("[data-slot=reports-spend]") as HTMLElement;
    // a part of the overview, under its one heading (improve-12 (1))
    expect(within(section).getByRole("heading", { level: 3 })).toHaveTextContent(/^Расход токенов$/);
    const rows = (name: string) => [...within(section).getByRole("region", { name }).querySelectorAll<HTMLElement>("[data-slot=fact]")].map((r) => [r.querySelector("dt")?.textContent, r.querySelector("dd")?.textContent]);
    // distill (ux 2): the launches of a stage are its heading's count in the rail — the row says the spend, its title both
    expect(rows("По этапам")).toEqual([
      ["проход 1 · карта", "3,4 млн"],
      ["проход 1 · ревью", "1,7 млн"],
    ]);
    expect(rows("По агентам")).toEqual([
      ["агент карты", "3,4 млн"],
      ["критик", "1,7 млн"],
    ]);
    const first = section.querySelector("[data-slot=fact] dd span") as HTMLElement;
    expect(first).toHaveAttribute("title", "21 запуск агента · вход 900 · выход 40 000 · запись в кэш 250 000 · чтение кэша 3 100 000");
    // it follows the surfaces, which the overview leads with
    const surfaces = document.querySelector("[data-slot=reports-overview]") as HTMLElement;
    expect(surfaces.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("p2-verdict-critic-craft-verdict-3#craft-1 («Отчёты»): a report opened low in the rail moves the rail's own scroller and nothing above it; both scrollers hold everything in them", () => {
    const first = renderOver(fx, run, reportsPath(), ReportsView);
    const last = railLinks().at(-1)?.dataset.flatItem as string;
    first.unmount();
    const into = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
    const box = () => document.querySelector("[data-slot=rail-scroll]") as HTMLElement;
    // jsdom lays nothing out: the rail's box stands 100 px down, 400 px high, each item 32 px under the one before it
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const items = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-flat-item]")];
      const at = items.indexOf(this);
      const top = this.dataset.slot === "rail-scroll" ? 100 : at >= 0 ? 100 + at * 32 - box().scrollTop : 0;
      const height = this.dataset.slot === "rail-scroll" ? 400 : 32;
      return { top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    try {
      renderOver(fx, run, reportsPath({ report: last }), ReportsView);
      const at = [...document.querySelectorAll<HTMLElement>("[data-slot=report-rail] [data-flat-item]")].findIndex((el) => el.dataset.flatItem === last);
      expect(at).toBeGreaterThan(20);
      // in view whole, below its group's head and above the rail's bottom — and the rail rests on a stop: a report's
      // top right at its group head's foot, 28 px, 48 under a result line (p3-verdict-critic-craft-verdict-2#craft-2)
      const headOf = (a: HTMLElement) => (a.closest("section")?.querySelector("[data-slot=group-heading] h3 + p") ? 48 : 28);
      const own = railLinks().find((a) => a.dataset.flatItem === last) as HTMLElement;
      expect(own.getBoundingClientRect().bottom).toBeLessThanOrEqual(500);
      expect(own.getBoundingClientRect().top - 100).toBeGreaterThanOrEqual(headOf(own));
      expect(box().scrollTop).toBeGreaterThan(0);
      expect(railLinks().filter((a) => a.getBoundingClientRect().top - 100 === headOf(a))).toHaveLength(1);
      expect((document.querySelector("[data-slot=view-body]") as HTMLElement).scrollTop).toBe(0);
      expect(into).not.toHaveBeenCalled();
      // the cause of the journal's 48 px: a scroller that is not the containing block of an sr-only deep in it
      for (const slot of ["rail-scroll", "report-reader-scroll"]) {
        const scroller = document.querySelector(`[data-slot=${slot}]`) as HTMLElement;
        expect(scroller).toHaveClass("relative", "overflow-y-auto");
        for (const el of scroller.querySelectorAll<HTMLElement>(".sr-only")) expect(scroller.contains(el.parentElement?.closest(".relative, .absolute, .fixed, .sticky") ?? null)).toBe(true);
      }
    } finally {
      rects.mockRestore();
      into.mockRestore();
    }
  });

  test("u6-shape cand-1: a run whose launches recorded no tokens says so, never a zero", () => {
    renderOver(fx, { ...run, tokens: { stage: [], kind: [] } }, reportsPath(), ReportsView);
    expect(document.querySelector("[data-slot=reports-spend] [data-slot=spend-none]")).toHaveTextContent(/^не записано: в записях запусков прогона нет токенов$/);
  });
});
