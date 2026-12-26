// The environment page's tests stand on the shell's fixture app (no runs) and its fixture environment — the measured
// shapes of fixtures/make.ts's `writeEnv` — plus a link out of the roots and a link to nothing, which this file adds.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { screen, within } from "@testing-library/react";
import { linkDir } from "../../fixtures/make.ts";
import type { DepId, EnvDep, EnvSnapshot } from "../../shared/env.ts";
import { fixtureApp } from "../app/testing.tsx";

/** The shell's app with no runs, its environment written, and the two links the measured machine lacks. */
export function envApp() {
  const fx = fixtureApp({ empty: true });
  const { home, projects } = fx.env();
  const elsewhere = join(dirname(home), "elsewhere");
  mkdirSync(elsewhere, { recursive: true });
  writeFileSync(join(elsewhere, "x.md"), "outside the roots");
  linkDir(elsewhere, join(home, ".claude", "skills", "outside"));
  const gone = join(dirname(home), "gone");
  mkdirSync(gone, { recursive: true });
  linkDir(gone, join(home, ".claude", "skills", "dead"));
  rmSync(gone, { recursive: true });
  return { fx, home, projects };
}

/** The environment the app would serve now, for a test to change and serve in its place. */
export const snapshotOf = async (fx: ReturnType<typeof envApp>["fx"]) => (await (await fx.app.handle(new Request("http://127.0.0.1:4747/api/env"))).json()) as EnvSnapshot;
/** What the environment read changed of one dependency. */
export const change = (snap: EnvSnapshot, id: DepId, over: Partial<EnvDep>): EnvSnapshot => ({ ...snap, deps: snap.deps.map((d) => (d.id === id ? { ...d, ...over } : d)) });
/** The status rows' labels, in the order they stand. */
export const statusRows = () => [...document.querySelectorAll("[data-slot=env-status] dt")].map((d) => d.textContent);
/** The reader's rows on screen, in the order they stand. */
export const readerRows = () => [...document.querySelectorAll("[data-slot=env-reader] [data-slot=fact]")].filter((f) => !f.closest("[hidden]")).map((f) => f.querySelector("dt")?.textContent);

/** The tree's row of an address. */
export const node = (at: string) => document.querySelector<HTMLElement>(`[data-env-node="${CSS.escape(at)}"]`);
/** The tree item (role treeitem) of an address. */
export const item = (at: string) => node(at)?.closest<HTMLElement>("[data-slot=tree-item]") ?? null;
/** The status list's value of a dependency. */
export const depValue = (id: string) => document.querySelector<HTMLElement>(`[data-slot=env-dep][data-dep="${id}"]`);
export const readerTitle = () => document.querySelector<HTMLElement>("[data-slot=env-reader-title]");
/** The reader's value of a fact, by its label. */
export const fact = (label: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-slot=env-reader] [data-slot=fact]")].find((f) => f.querySelector("dt")?.textContent === label)?.querySelector<HTMLElement>("dd") ?? null;
export const sidebar = () => screen.getByRole("complementary", { name: "Прогоны" });
export const footRow = () => within(sidebar()).getByRole("link", { name: /Окружение агента/ });
