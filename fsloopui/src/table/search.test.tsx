// @vitest-environment jsdom
// The table's search as the in-field key cap's second host (p3-review-critic-code#code-3, moved here from
// src/ui/field-cap.test.tsx by p2-fix-f16-implement#open-2), and the kit's own imports of the shared packing and hits.
import "../ui/test-setup.ts";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { UiProvider } from "../ui/provider.tsx";
import { SearchBox } from "./search.tsx";

const cap = () => document.querySelector("[data-slot=field-cap]") as HTMLElement | null;

describe("p3-review-critic-code#code-3: the table's search draws the one in-field key cap", () => {
  test("«/» focuses the search in any layout; the cap is hidden and unread while the field is focused", () => {
    render(<SearchBox value="" onChange={() => {}} placeholder="Текст, id, юнит" history={[]} onCommit={() => {}} />, { wrapper: UiProvider });
    expect(cap()).toHaveTextContent(/^\/$/);
    fireEvent.keyDown(document.body, { code: "Slash", key: "." });
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(cap()).toHaveAttribute("aria-hidden", "true");
  });
});

describe("p2-fix-f16-implement#open-2: the kit reads `pack` and `hitRanges` where they live, in `@/ui`", () => {
  const here = __dirname;
  const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

  test("no re-export of them stays in src/table; its importers name `@/ui`'s modules", () => {
    expect(existsSync(join(here, "pack.ts"))).toBe(false);
    expect(read(join(here, "query.ts"))).not.toMatch(/hitRanges/);
    expect(read(join(here, "toolbar.tsx"))).toMatch(/from "@\/ui\/pack\.ts"/);
    expect(read(join(here, "search.tsx"))).toMatch(/from "@\/ui\/hits\.ts"/);
    expect(read(join(here, "index.ts"))).not.toMatch(/from "\.\/pack\.ts"/);
  });

  test("no file of src/ui imports a module of src/table", () => {
    const ui = join(here, "../ui");
    for (const file of readdirSync(ui)) expect(read(join(ui, file)), file).not.toMatch(/["']\.\.\/table\//);
  });
});
