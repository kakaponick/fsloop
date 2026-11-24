// @vitest-environment jsdom
// The kit page (/kit in dev) on ui-sdk alone, showing the list idiom's shared parts in their states (design-22):
// `ListRow` at one, two and three lines, `GroupHeading` with and without its fact line, `ListCaption`, `ExpandRow`
// opening in place, and `FactList` led by its `lead` row.
import "../ui/test-setup.ts";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { applyStylesheet, usedBlockSize } from "../app/layout-testing.ts";
import { UiProvider } from "../ui/provider.tsx";
import { SECTIONS } from "./Kit.tsx";

const kitDir = __dirname;

function section(id: string) {
  const Body = SECTIONS.find((s) => s.id === id)?.Body;
  if (!Body) throw new Error(`no kit section «${id}»`);
  const { container } = render(<Body />, { wrapper: UiProvider });
  return container;
}

describe("the kit page on ui-sdk (design-22)", () => {
  test("no file of the kit imports a shadcn component", () => {
    const files = readdirSync(kitDir).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    expect(files.filter((f) => readFileSync(join(kitDir, f), "utf8").includes(["components", "ui", ""].join("/")))).toEqual([]);
  });

  test("the list section shows ListRow at 32, 44 and 60 px, under group headings of 28 and 48 px, with its caption first", async () => {
    const root = section("lists");
    await applyStylesheet();
    const rows = [...root.querySelectorAll("[data-slot=list-row]")];
    expect(new Set(rows.map((r) => usedBlockSize(r)))).toEqual(new Set([32, 44, 60]));
    const headings = [...root.querySelectorAll("[data-slot=group-heading]")];
    expect(new Set(headings.map((h) => usedBlockSize(h)))).toEqual(new Set([28, 48]));
    expect(root.querySelector("[data-slot=list-caption]")).toHaveTextContent("Прогоны всех проектов");
    // a heading's count, tabular in its box, its noun in its title: «Ждут вас» holds one run
    expect(within(headings[0] as HTMLElement).getByText("1")).toHaveAttribute("title", "1 прогон");
  });

  test("an ExpandRow opens in place under itself and closes again; Enter toggles it", async () => {
    const user = userEvent.setup();
    const root = section("lists");
    const row = within(root).getByRole("button", { name: "Решение #7: Какой путь выбрать?" });
    expect(row).toHaveAttribute("aria-expanded", "false");
    await user.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(within(root).getByText("Путь через общий компонент: одна часть на все списки прогона.")).toBeVisible();
    row.focus();
    await user.keyboard("{Enter}");
    expect(row).toHaveAttribute("aria-expanded", "false");
  });

  test("the fact list opens with its lead row at title-xl, the outcome rows after it", () => {
    const root = section("facts");
    const lead = root.querySelector("[data-slot=fact-lead]");
    expect(lead).toHaveTextContent("Ждёт вас");
    expect(lead?.querySelector("dd")).toHaveClass("title-xl");
    expect(screen.getByText("u7 — tsc упал на fsloopui/src/app")).toHaveAttribute("data-slot", "fact-lead-detail");
    const labels = [...root.querySelectorAll("[data-slot=fact] dt")].map((dt) => dt.textContent);
    expect(labels.slice(0, 3)).toEqual(["Этап", "Активность", "Юниты"]);
  });
});
