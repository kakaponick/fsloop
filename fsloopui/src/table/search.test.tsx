// @vitest-environment jsdom
// The table's search as the in-field key cap's second host (p3-review-critic-code#code-3, moved here from
// src/ui/field-cap.test.tsx by p2-fix-f16-implement#open-2), and the kit's own imports of the shared packing and hits.
import "../ui/test-setup.ts";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { UiProvider } from "../ui/provider.tsx";
import { SearchBox } from "./search.tsx";

const cap = () => document.querySelector("[data-slot=field-cap]") as HTMLElement | null;

describe("p3-review-critic-code#code-3: the table's search draws the one in-field key cap", () => {
  test("«/» focuses the search in any layout; the cap is hidden and unread while the field is focused", () => {
    render(<SearchBox value="" onChange={() => {}} placeholder="Текст, id, юнит" history={[]} onCommit={() => {}} />, { wrapper: UiProvider });
    expect(cap()).toHaveTextContent(/^\/$/);
    fireEvent.keyDown(document.body, { code: "Slash", key: "." });
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
    expect(cap()).toHaveAttribute("aria-hidden", "true");
  });
});

describe("p2-fix-critic-ui-sdk#code-6: the search is ui-sdk's Autocomplete — its history the field's listbox, its clear the Autocomplete's", () => {
  function Host({ history = ["f-01", "f-02"], start = "" }: { history?: string[]; start?: string }) {
    const [value, setValue] = useState(start);
    const [kept, setKept] = useState<string[]>([]);
    return (
      <>
        <SearchBox value={value} onChange={setValue} placeholder="Текст, id, юнит" history={history} onCommit={(term) => setKept((k) => [...k, term])} />
        <output data-testid="kept">{kept.join(",")}</output>
      </>
    );
  }
  const field = () => screen.getByRole("combobox", { name: "Поиск: Текст, id, юнит" });

  test("↓ opens the recent terms as the field's own listbox, focus staying in the field; a term chosen fills the field and joins the history", async () => {
    const user = userEvent.setup();
    render(<Host />, { wrapper: UiProvider });
    await user.click(field());
    await user.keyboard("{ArrowDown}");
    const list = await screen.findByRole("listbox");
    expect(field()).toHaveFocus();
    expect(field()).toHaveAttribute("aria-expanded", "true");
    expect(within(list).getByText("Недавние запросы")).toBeInTheDocument();
    await user.click(within(list).getByRole("option", { name: "f-02" }));
    expect(field()).toHaveValue("f-02");
    expect(field()).toHaveFocus();
    expect(screen.getByTestId("kept")).toHaveTextContent("f-02");
  });

  test("before any term the list says how one is kept; the history button opens it too", async () => {
    const user = userEvent.setup();
    render(<Host history={[]} />, { wrapper: UiProvider });
    await user.click(screen.getByRole("button", { name: "Недавние запросы" }));
    expect(await screen.findByText("Запросов ещё нет — Enter в поле поиска сохраняет запрос")).toBeInTheDocument();
  });

  test("Escape closes an open list and keeps the text; on a closed list it clears the text, as before", async () => {
    const user = userEvent.setup();
    render(<Host start="abc" />, { wrapper: UiProvider });
    await user.click(field());
    await user.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(field()).toHaveValue("abc");
    await user.keyboard("{Escape}");
    expect(field()).toHaveValue("");
  });

  test("the clear button is the Autocomplete's: it empties the field and puts focus back in it; typing opens no list of its own", async () => {
    const user = userEvent.setup();
    render(<Host start="abc" />, { wrapper: UiProvider });
    const clear = screen.getByRole("button", { name: "Сбросить поиск" });
    expect(clear).toHaveAttribute("data-slot", "autocomplete-clear");
    await user.click(clear);
    expect(field()).toHaveValue("");
    expect(field()).toHaveFocus();
    await user.keyboard("f");
    expect(screen.queryByRole("listbox")).toBeNull();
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
