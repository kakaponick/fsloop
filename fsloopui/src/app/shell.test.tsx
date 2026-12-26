// @vitest-environment jsdom
// The task walk of surfaces/shell.md → WALK, steps 1–11, one test each.
import "../ui/test-setup.ts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { writeRun } from "../../fixtures/make.ts";
import { emptyRootText, runNotFound } from "./words.ts";
import { applyStylesheet, usedBlockSize } from "./layout-testing.ts";
import { fixtureApp, json, keyOf, MIN, NOW, renderShell, type FixtureApp } from "./testing.tsx";

let fx: FixtureApp | null = null;
const open = (options: Parameters<typeof fixtureApp>[0] = { only: [0, 3, 7, 24] }) => (fx = fixtureApp(options));
afterEach(() => {
  fx?.close();
  fx = null;
});

const sidebar = () => screen.getByRole("complementary", { name: "Прогоны" });
const rowHrefs = () => [...sidebar().querySelectorAll("a[data-slot=list-row]")].map((r) => r.getAttribute("href"));
const header = () => document.querySelector("[data-slot=run-header]") as HTMLElement;
const body = () => screen.getByRole("tabpanel", { name: "Раздел прогона" });
const fact = (label: string) => {
  const dt = [...header().querySelectorAll("dt")].find((el) => el.textContent === label);
  return dt?.nextElementSibling?.textContent ?? null;
};
const leadDetail = () => header().querySelector("[data-slot=fact-lead-detail]")?.textContent ?? null;
const loaded = () => screen.findByRole("tab", { name: /Находки/ });

describe("the shell's walk", () => {
  test("1 · `/` is replaced, not pushed, by the most recently active open run", async () => {
    const app = open();
    const { probe } = renderShell(app.transport, { path: "/" });
    await waitFor(() => expect(probe.location?.pathname).toBe("/r/fsloop/077e72d5"));
    expect(probe.type).toBe("REPLACE");
  });

  test("2 · the header and its fact rows draw from the card at once; the body holds «Загрузка…» until the run is read", async () => {
    const app = open();
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    app.answer((path) => (path.startsWith("/api/run?") ? held.then(() => app.app.handle(new Request(`http://127.0.0.1${path}`))) : null));
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await waitFor(() => expect(header()).not.toBeNull());
    expect(within(header()).getByRole("heading", { level: 1 })).toHaveTextContent("fsloop·077e72d5");
    // the lead row: the stage, since when on its second line — after the settings that did not take (craft-5)
    expect(fact("Этап")).toBe("ревью · проход 1 из 2");
    // verdict craft-2 · since when first, then the settings that did not take as one amber fact
    expect(leadDetail()).toBe("с 15:38 МСК · 2 настройки не сработали");
    expect(fact("Юниты")).toBe("0 из 1 юнита закоммичено · 1 в работе");
    expect(within(body()).getByRole("status")).toHaveTextContent("Загрузка…");
    await act(async () => release());
    await loaded();
    expect(fact("Этап")).toBe("ревью · проход 1 из 2");
  });

  test("3 · loaded: the tab strip with counts, «Находки» the default view", async () => {
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    const findings = await loaded();
    expect(findings).toHaveAttribute("aria-selected", "true");
    const run = app.app.store.run(keyOf(24));
    const counts = screen.getAllByRole("tab").map((t) => t.querySelector("[data-slot=tab-count]")?.textContent);
    expect(counts).toEqual([run?.findings.length, run?.units.length, run?.launches.length, run?.conventions.length, run?.journal.length].map(String));
  });

  test("4 · live: a new run waits in the strip at the sidebar's end and is placed on click", async () => {
    const user = userEvent.setup();
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    writeRun(join(app.root, "shop", ".claude", "fsloop", "runs", "ne000001"), { id: "ne000001", goal: "New run", started: new Date(NOW - 2 * MIN).toISOString(), mtime: NOW - MIN, now: NOW, record: true });
    app.pulse();
    app.pulse();
    await user.click(await within(sidebar()).findByRole("button", { name: "1 новый прогон · показать" }));
    expect(rowHrefs()).toContain("/r/shop/ne000001");
  });

  test("6 · lost connection (craft-4): one line at the shell's top with the data's time; nothing ages or regroups while lost; gone on reconnect", async () => {
    const app = open();
    const { setClock } = renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    const before = rowHrefs();
    act(() => app.drop());
    const lost = await screen.findByRole("status", { name: "Нет связи с сервером fsloopUI · данные от 19:41 МСК" });
    // The shell's own line, in the sidebar's head: there in every frame of the page. craft-6 · it stands in the head's
    // reserved slot in place of the product's name, the search beside it keeping its width.
    const head = lost.closest("[data-slot=sidebar-head]") as HTMLElement;
    expect(head).not.toBeNull();
    expect(lost.closest("[data-slot=head-slot]")).toHaveClass("w-20", "shrink-0");
    expect(within(head).queryByText("fsloopUI")).toBeNull();
    expect(lost.lastElementChild).toHaveTextContent(/^Нет связи$/);
    // Forty minutes on the stream is still down: no card turns «молчит», nothing regroups, the page claims nothing
    // past the data's time.
    act(() => setClock(NOW + 40 * MIN));
    const row = within(sidebar()).getByRole("link", { name: /077e72d5/ });
    expect(row).toHaveAccessibleName(/^fsloop · 077e72d5 · нет связи · /);
    expect(row.querySelector("[data-slot=list-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "neutral");
    expect(rowHrefs()).toEqual(before);
    expect(fact("Активность")).toBe("данные от 19:41 МСК · последняя запись 19:38 МСК");
    act(() => app.restore());
    await waitFor(() => expect(screen.queryByRole("status", { name: /Нет связи/ })).toBeNull());
    // Connected again, the shared clock speaks: forty minutes without a write is «молчит».
    expect(within(sidebar()).getByRole("link", { name: /077e72d5/ })).toHaveAccessibleName(/^fsloop · 077e72d5 · молчит · 4\d мин · /);
  });

  test("6 · craft-4 · the lost line stands in the frames without a run page too: not found", async () => {
    const app = open();
    renderShell(app.transport, { path: "/r/fsloop/deadbeef" });
    await screen.findByText(runNotFound("deadbeef", [app.root]).title);
    act(() => app.drop());
    expect(await within(sidebar()).findByRole("status", { name: /^Нет связи с сервером fsloopUI/ })).toBeInTheDocument();
  });

  test("5 · opening a view or another run pushes history; Back restores the run and the view", async () => {
    const user = userEvent.setup();
    const app = open();
    const { probe } = renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    await user.click(screen.getByRole("tab", { name: /Юниты/ }));
    expect(probe.location?.search).toBe("?view=units");
    expect(probe.type).toBe("PUSH");
    await user.click(within(sidebar()).getByRole("link", { name: /37d5a31e/ }));
    expect(probe.location?.pathname).toBe("/r/shop/37d5a31e");
    expect(probe.type).toBe("PUSH");
    await loaded();
    act(() => void probe.navigate?.(-1));
    await waitFor(() => expect(probe.location?.pathname).toBe("/r/fsloop/077e72d5"));
    expect(probe.location?.search).toBe("?view=units");
    expect(await screen.findByRole("tab", { name: /Юниты/ })).toHaveAttribute("aria-selected", "true");
  });

  test("7 · the open run's folder vanishes: the frame turns to not-found, the card stays marked until the strip is clicked; craft-23 · «1 прогон пропал · убрать»", async () => {
    const user = userEvent.setup();
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    rmSync(app.dirOf(24), { recursive: true, force: true });
    app.pulse();
    expect(await screen.findByText(runNotFound("077e72d5", [app.root]).title)).toBeInTheDocument();
    expect(screen.getByText(runNotFound("077e72d5", [app.root]).text)).toBeInTheDocument();
    const card = within(sidebar()).getByRole("link", { name: /077e72d5/ });
    expect(within(card).getByText("папки больше нет")).toBeInTheDocument();
    // craft-23 · a vanished card is no move: it is counted as leaving the list in the sidebar's own word — the list
    // has no filter — and the strip's verb is «убрать».
    await user.click(await within(sidebar()).findByRole("button", { name: "1 прогон пропал · убрать" }));
    expect(within(sidebar()).queryByRole("link", { name: /077e72d5/ })).toBeNull();
  });

  test("8 · a read error says what and why, with «Повторить»", async () => {
    const user = userEvent.setup();
    const app = open();
    app.answer((path) => (path.startsWith("/api/run?") ? Promise.resolve(json(500, { error: "нет доступа к run.json" })) : null));
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    expect(await within(await screen.findByRole("tabpanel", { name: "Раздел прогона" })).findByText("Прогон 077e72d5 не прочитан: нет доступа к run.json")).toBeInTheDocument();
    // The card comes with the list, which the server answers after its first walk (improve-17): the failed run's
    // answer, given at once here, may come first.
    await waitFor(() => expect(fact("Этап")).toBe("ревью · проход 1 из 2"));
    // craft-16 · a run that is not read has no settings to open: no control stands whose dialog would load without end
    expect(screen.queryByRole("button", { name: /Модели агентов|Критики прогона/ })).toBeNull();
    // the strip keeps its row, so the tabs stand where they will once the run is read
    const row = () => screen.getByRole("tablist", { name: "Разделы прогона" }).closest("[data-slot=tabs-row]");
    const kept = row();
    expect(kept).not.toBeNull();
    app.answer(null);
    await user.click(within(body()).getByRole("button", { name: "Повторить" }));
    await loaded();
    expect(row()).toBe(kept);
    expect(screen.getByRole("button", { name: "Модели агентов" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Критики прогона" })).toBeInTheDocument();
  });

  test("9 · a folder without run.json opens: identity, «не записано» with a neutral dot, the views empty because not yet", async () => {
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(7)}` });
    await loaded();
    expect(within(header()).getByRole("heading", { level: 1 })).toHaveTextContent("shop·5f63818a");
    expect(fact("Этап")).toBe("не записано");
    expect(leadDetail()).toBe("в папке нет run.json");
    expect(header().querySelector("dd [data-slot=dot]")).toHaveAttribute("data-tone", "neutral");
    expect(within(body()).getByText("Критики ещё не писали отчётов — находки появятся на этапе «карта»")).toBeInTheDocument();
  });

  test("10 · design-17 · below the shell's one breakpoint: a 40 px band, its list in a popover, above a page that scrolls as one under a sticky tab strip", async () => {
    const app = open();
    const { container } = renderShell(app.transport, { path: `/r/${keyOf(24)}`, wide: false });
    await loaded();
    const shell = container.querySelector("[data-slot=shell]") as HTMLElement;
    // One column, the band first, below 980 px; the 20 rem column beside the page above it.
    expect(shell).toHaveClass("grid", "grid-rows-[auto_minmax(0,1fr)]", "min-[980px]:grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]", "min-[980px]:grid-rows-1");
    await applyStylesheet();
    expect(usedBlockSize(sidebar().querySelector("[data-slot=band]") as HTMLElement)).toBe(40);
    expect(sidebar().querySelector("[data-slot=sidebar-list]")).toBeNull();
    expect(within(sidebar()).getByRole("button", { name: "Прогоны · 4" })).toHaveAttribute("aria-expanded", "false");
    expect(sidebar().compareDocumentPosition(screen.getByRole("main")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // calibrate craft-19 · at every width: a wide window 650 px tall is a short page too (42 rem — 672 px)
    // review craft-3 cand-9 · on a page at least that tall the view takes what the header and its tabs leave, so its
    // pager and status bar stand in the first viewport (900 × 900); only on a shorter page is the page the one scroller,
    // its gutter kept, the view the page's height under the strip, the header (no cap of its own) scrolling away.
    const SHORT = "[@media(max-height:42rem)]";
    const main = screen.getByRole("main");
    expect(main).toHaveClass("overflow-y-auto", `${SHORT}:[scrollbar-gutter:stable]`, `${SHORT}:[--view-flex:0_0_calc(100%_-_var(--spacing)*10)]`);
    expect(main.className).not.toMatch(/(^| )max-\[979px\]:\[--view-flex/);
    expect(body()).toHaveClass("[flex:var(--view-flex,1_1_0%)]");
    // craft-17 · one gutter where the page scrolls as one: the page's; the view keeps its own where it scrolls alone
    expect(main).toHaveClass(`${SHORT}:[--view-gutter:auto]`);
    expect(body()).toHaveClass("[scrollbar-gutter:var(--view-gutter,stable)]");
    expect(body()).not.toHaveClass("[scrollbar-gutter:stable]");
    expect(header().className).not.toMatch(/max-h|overflow/);
    // craft-3 · the sticky strip is one row: the tab list and the run's settings controls at its end
    expect(screen.getByRole("tablist", { name: "Разделы прогона" }).closest("[data-slot=tabs-row]")).toHaveClass("sticky", "top-0", "h-10", "bg-background");
  });

  test("code-37 · the shell's own words live in words.ts: no list, region or tab-strip name is written inline", () => {
    for (const file of ["sidebar.tsx", "shell.tsx", "run-page.tsx"]) {
      const source = readFileSync(join(process.cwd(), "src", "app", file), "utf8").replace(/\r\n/g, "\n");
      expect(source.match(/["'`](Список прогонов|Прогоны|Раздел прогона|Разделы прогона|Прогон)["'`]/g), file).toBeNull();
    }
  });

  test("12 · surfaces/env.md · `/env` is the shell's second page: the sidebar keeps the runs, the page region holds the environment, the tab names it", async () => {
    const app = open();
    const { probe } = renderShell(app.transport, { path: "/env" });
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/impeccable"));
    expect(await screen.findByRole("heading", { level: 1, name: "Окружение агента" })).toBeInTheDocument();
    expect(screen.getByRole("main").querySelector("[data-slot=env-page]")).not.toBeNull();
    await waitFor(() => expect(rowHrefs()).toContain(`/r/${keyOf(24)}`));
    expect(document.title).toBe("fsloopUI · Окружение агента");
    // a run picked in the sidebar leaves for its page; Back returns here at the same address
    await userEvent.click(within(sidebar()).getAllByRole("link").find((a) => a.getAttribute("href") === `/r/${keyOf(24)}`) as HTMLElement);
    await loaded();
    act(() => probe.navigate?.(-1));
    await waitFor(() => expect(probe.location?.search).toBe("?at=user:skills/impeccable"));
  });

  test("11 · no runs under the root: which root, and that a new run appears by itself", async () => {
    const app = open({ empty: true });
    renderShell(app.transport, { path: "/" });
    expect(await screen.findByText(emptyRootText([app.root]))).toBeInTheDocument();
    // calibrate craft-24 · said once, by the page's title: the sidebar's list is empty beside it
    expect(screen.getAllByText("Прогонов пока нет")).toEqual([screen.getByRole("heading", { level: 1 })]);
    expect(sidebar().querySelector("[data-slot=sidebar-list]")).toHaveTextContent(/^$/);
    // nor does a search kept from another day blame itself for a list that is empty without it
    await userEvent.type(within(sidebar()).getByRole("combobox", { name: /^Поиск/ }), "admin");
    expect(sidebar().querySelector("[data-slot=sidebar-list]")).toHaveTextContent(/^$/);
  });
});
