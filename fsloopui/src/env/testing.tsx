// The environment page's tests stand on the shell's fixture app (no runs) and its fixture environment — the measured
// shapes of fixtures/make.ts's `writeEnv` — plus a link out of the roots and a link to nothing, which this file adds.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { screen, within } from "@testing-library/react";
import { linkDir } from "../../fixtures/make.ts";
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
