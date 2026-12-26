// @vitest-environment jsdom
// The live store, fed by u1's handler over a fixture root (rules/ui → Live data 1, 3, 5).
import "../ui/test-setup.ts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { writeRun } from "../../fixtures/make.ts";
import type { RunCard, ServedRun } from "../../shared/model.ts";
import type { StreamHandlers, Transport } from "@/api";
import { writePref } from "../ui/index.ts";
import { applyStylesheet, usedBlockSize } from "./layout-testing.ts";
import { createLiveStore } from "./live.tsx";
import { fixtureApp, json, keyOf, MIN, NOW, renderShell, type FixtureApp } from "./testing.tsx";
import { join } from "node:path";

let fx: FixtureApp | null = null;
const open = () => (fx = fixtureApp({ only: [0, 3, 24] }));
afterEach(() => {
  fx?.close();
  fx = null;
});

const sidebar = () => screen.getByRole("complementary", { name: "Прогоны" });
// the runs' rows: the list's own, not the environment's foot row under it
const rows = () => [...sidebar().querySelectorAll<HTMLElement>("[data-slot=sidebar-list] a[data-slot=list-row]")];
const hrefs = () => rows().map((r) => r.getAttribute("href"));
const second = (row: HTMLElement) => row.querySelectorAll("[data-slot=list-line]")[1]?.textContent;
const ready = () => waitFor(() => expect(rows().length).toBeGreaterThan(0));
const loaded = () => screen.findByRole("tab", { name: /Находки/ });
const UNITS_COMMITTED = "| unit | pass | state | tree | title |\n|---|---|---|---|---|\n| u1 | 1 | committed 1a2b3c4d | — | dialogs page |\n";
const UNITS_BLOCKED = "| unit | pass | state | tree | title |\n|---|---|---|---|---|\n| u1 | 1 | blocked: waits for the user | — | dialogs page |\n";

describe("the live store", () => {
  test("a change in a run folder updates its row in place: same node, same place, no strip", async () => {
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    const row = within(sidebar()).getByRole("link", { name: /077e72d5/ });
    expect(second(row)).toBe("ревью · проход 1 из 2 · 0/1 юнита");
    const order = hrefs();
    app.write(24, "units.md", UNITS_COMMITTED);
    await waitFor(() => expect(second(row)).toBe("ревью · проход 1 из 2 · 1/1 юнита"));
    expect(within(sidebar()).getByRole("link", { name: /077e72d5/ })).toBe(row);
    expect(hrefs()).toEqual(order);
    expect(sidebar().querySelector("[data-slot=held-strip] button")).toBeNull();
  });

  test("new runs wait in the strip, and are placed on click, by start time", async () => {
    const user = userEvent.setup();
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(0)}` });
    await ready();
    const runs = join(app.root, "shop", ".claude", "fsloop", "runs");
    for (const id of ["ne000001", "ne000002"]) writeRun(join(runs, id), { id, goal: `New run ${id}`, started: new Date(NOW - 2 * MIN).toISOString(), mtime: NOW - MIN, now: NOW, record: true });
    // The silent run writes again: its liveness changes in place, its group and rank do not.
    app.write(3, "logs/tick.log", "tick\n");
    const strip = await within(sidebar()).findByRole("button", { name: "2 новых прогона · показать" });
    // Held: nothing is placed until the click.
    expect(hrefs()).toEqual(["/r/fsloop/077e72d5", "/r/shop/37d5a31e", `/r/${keyOf(0)}`]);
    await user.click(strip);
    // By start time, newest first: the two new runs (a tie, by key), the live run of 10:38, the one of 03:41.
    expect(hrefs()).toEqual(["/r/shop/ne000001", "/r/shop/ne000002", "/r/fsloop/077e72d5", "/r/shop/37d5a31e", `/r/${keyOf(0)}`]);
    expect(sidebar().querySelector("[data-slot=held-strip] button")).toBeNull();
    expect(sidebar().querySelector("[data-slot=group-heading]")).toHaveTextContent(/^Открытые4$/);
  });

  test("Strict 1 · a live change moves nothing: the held order, every row's box, the «новое» edge mark and the strip's line keep their place; a run that now waits changes its words in place and waits in the strip", async () => {
    const user = userEvent.setup();
    writePref("runs:seen", { [keyOf(3)]: "2000-01-01T00:00:00.000Z" });
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    await applyStylesheet();
    const strip = () => sidebar().querySelector("[data-slot=held-strip]") as HTMLElement;
    const boxes = () => rows().map((r) => [r.getAttribute("href"), usedBlockSize(r), r.classList.contains("shadow-edge")]);
    const before = boxes();
    expect(before).toEqual([
      [`/r/${keyOf(24)}`, 60, false],
      [`/r/${keyOf(3)}`, 60, true],
      [`/r/${keyOf(0)}`, 44, false],
    ]);
    expect(usedBlockSize(strip())).toBe(28);
    app.write(3, "units.md", UNITS_BLOCKED);
    // calibrate craft-18: the strip names the wait, not a mere move
    const show = await within(sidebar()).findByRole("button", { name: "1 прогон ждёт вас · показать" });
    await applyStylesheet();
    expect(boxes()).toEqual(before);
    expect(usedBlockSize(strip())).toBe(28);
    const waiting = rows()[1];
    expect(second(waiting)).toBe("юнит u1 заблокирован");
    expect(waiting.querySelector("[data-slot=list-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    await user.click(show);
    expect(hrefs()).toEqual([`/r/${keyOf(3)}`, `/r/${keyOf(24)}`, `/r/${keyOf(0)}`]);
    expect([...sidebar().querySelectorAll("[data-slot=group-heading]")].map((h) => h.textContent)).toEqual(["Ждут вас1", "Открытые1", "Закрытые1"]);
  });

  test("calibrate craft-18 · below 980 px the band and the list it opens count one order: a run that starts to wait while the popover is closed stands under «Ждут вас» as it opens; one that starts under the open list waits in its strip, and the band says no more than the list", async () => {
    const user = userEvent.setup();
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}`, wide: false });
    await user.click(await within(sidebar()).findByRole("button", { name: "Прогоны · 3" }));
    const popover = () => screen.queryByRole("dialog", { name: "Прогоны" });
    const headings = () => [...(popover() as HTMLElement).querySelectorAll("[data-slot=group-heading]")].map((h) => h.textContent);
    await waitFor(() => expect(headings()).toEqual(["Открытые2", "Закрытые1"]));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(popover()).toBeNull());
    app.write(3, "units.md", UNITS_BLOCKED);
    await user.click(await within(sidebar()).findByRole("button", { name: "Прогоны · 1 ждёт вас" }));
    await waitFor(() => expect(headings()).toEqual(["Ждут вас1", "Открытые1", "Закрытые1"]));
    expect((popover() as HTMLElement).querySelector("[data-slot=held-strip] button")).toBeNull();
    app.write(24, "units.md", UNITS_BLOCKED);
    expect(await within(popover() as HTMLElement).findByRole("button", { name: "1 прогон ждёт вас · показать" })).toBeInTheDocument();
    expect(headings()).toEqual(["Ждут вас1", "Открытые1", "Закрытые1"]);
    expect(sidebar().querySelector("[data-slot=band] button")).toHaveTextContent(/^Прогоны · 1 ждёт вас$/);
  });

  test("the open run re-reads in place: the view keeps its node, the focus stays, no loading state comes back", async () => {
    const app = open();
    const { container } = renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    const journal = screen.getByRole("tab", { name: /Журнал/ });
    await waitFor(() => expect(journal.querySelector("[data-slot=tab-count]")).toHaveTextContent("1"));
    const view = screen.getByRole("tabpanel", { name: "Раздел прогона" });
    const content = view.firstElementChild;
    const tab = screen.getByRole("tab", { name: /Находки/ });
    act(() => tab.focus());
    let loadingSeen = false;
    const watch = new MutationObserver(() => {
      if (container.querySelector("[data-slot=run-header] ~ * [data-slot=loading]")) loadingSeen = true;
    });
    watch.observe(container, { childList: true, subtree: true });
    app.write(24, "journal.md", "| # | stage | question | decision | why | refs |\n|---|---|---|---|---|---|\n| 1 | p1-map | Route? | worktree | many pages | — |\n| 2 | p1-review | Fix? | yes | above the bar | — |\n");
    await waitFor(() => expect(journal.querySelector("[data-slot=tab-count]")).toHaveTextContent("2"));
    watch.disconnect();
    expect(loadingSeen).toBe(false);
    expect(screen.getByRole("tabpanel", { name: "Раздел прогона" })).toBe(view);
    expect(view.firstElementChild).toBe(content);
    expect(document.activeElement).toBe(tab);
  });

  test("a dropped stream shows the lost line with the data's time; on reconnect the list and the open run are read whole", async () => {
    const app = open();
    renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    act(() => app.drop());
    expect(await screen.findByText("Нет связи с сервером fsloopUI · данные от 19:41 МСК")).toBeInTheDocument();
    // Changed while the stream is down: nothing arrives.
    app.write(24, "units.md", UNITS_COMMITTED);
    const row = within(sidebar()).getByRole("link", { name: /077e72d5/ });
    expect(second(row)).toBe("ревью · проход 1 из 2 · 0/1 юнита");
    const before = app.requests.length;
    act(() => app.restore());
    await waitFor(() => expect(second(row)).toBe("ревью · проход 1 из 2 · 1/1 юнита"));
    const after = app.requests.slice(before);
    expect(after).toContain("/api/runs");
    expect(after).toContain(`/api/run?run=${encodeURIComponent(keyOf(24))}`);
    expect(screen.queryByText(/Нет связи/)).toBeNull();
  });

  test("connected: neither the lost line nor any «live» mark", async () => {
    const app = open();
    const { container } = renderShell(app.transport, { path: `/r/${keyOf(24)}` });
    await loaded();
    expect(screen.queryByText(/Нет связи/)).toBeNull();
    expect(screen.queryByText(/live/i)).toBeNull();
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });
});

describe("improve-17 · a running launch's last write comes with the card", () => {
  test("a tick that moves the list and not the run: the watched run reads the card's last write, and is not read again", async () => {
    const KEY = "app/11fe0017";
    const at = (ms: number) => new Date(ms).toISOString();
    const spend = (output: number) => ({ launches: { input: 1, output: 2, cacheWrite: 3, cacheRead: 4, boot: 0, continuations: 0 }, orchestrator: { input: 1, output, cacheWrite: 0, cacheRead: 0 } });
    const run = { key: KEY, project: "app", version: 1, running: [{ agentId: "feed17", description: "u1 implement", agent: "fsloop-implement", name: "u1 · исполнитель", startedAt: at(NOW - 30 * MIN), lastAt: at(NOW - 4 * MIN) }], spend: spend(20) } as unknown as ServedRun;
    let list = { version: 1, list: [{ key: KEY, runningLastAt: { feed17: at(NOW - 4 * MIN) }, spend: spend(20) } as unknown as RunCard] };
    const paths: string[] = [];
    let stream: StreamHandlers | null = null;
    const transport: Transport = {
      async get(path) {
        paths.push(path);
        return path === "/api/runs" ? json(200, list) : json(200, run);
      },
      post: async () => json(500, {}),
      events(handlers) {
        stream = handlers;
        return () => {};
      },
    };
    const store = createLiveStore(transport, { now: () => NOW });
    store.start();
    const stop = store.watch(KEY);
    const shown = () => {
      const s = store.getSnapshot().runs[KEY];
      return s?.status === "ready" ? s.run : null;
    };
    await waitFor(() => expect(shown()?.version).toBe(1));
    // The launch wrote and the orchestrator answered: the card moved, the run's version did not.
    list = { version: 2, list: [{ ...list.list[0], runningLastAt: { feed17: at(NOW - MIN / 2) }, spend: spend(90) }] };
    act(() => (stream as StreamHandlers | null)?.tick({ list: 2, runs: { [KEY]: 1 } }));
    await waitFor(() => expect(shown()?.running[0].lastAt).toBe(at(NOW - MIN / 2)));
    expect(paths.filter((p) => p.startsWith("/api/run?"))).toHaveLength(1);
    stop();
    store.stop();
  });
});
