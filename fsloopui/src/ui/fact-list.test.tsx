// @vitest-environment jsdom
// p1-decompose-design-check#design-8: the run page's lead is one `lead` row of `FactList`, first in the list, at
// `title-xl` with an sm ink-2 second line; the rows under it are 28 px, the label column as wide as its widest label,
// in ink-3. The fold behind «Подробнее» stands on ui-sdk's collapsible.
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { FactList } from "./fact-list.tsx";

const facts = [
  { label: "Активность", value: "работает · 2 мин", outcome: true },
  { label: "Режим", value: "worktree" },
];

describe("design-8: the fact list's lead row and its 28 px rows", () => {
  test("one lead fact opens the list at title-xl, its second line sm ink-2; the facts follow", () => {
    const { container } = render(
      <FactList label="Прогон" lead={{ label: "Ждёт вас", value: "проверка этапа не пройдена", detail: "юнит u7 заблокирован · с 23.10 19:41 МСК" }} facts={facts} />,
    );
    const list = container.querySelector("[data-slot=fact-list]") as HTMLElement;
    const lead = list.firstElementChild as HTMLElement;
    expect(lead).toHaveAttribute("data-slot", "fact-lead");
    expect(lead.querySelector("dt")).toHaveTextContent(/^Ждёт вас$/);
    expect(lead.querySelector("dt")).toHaveClass("title-xl");
    const [value, detail] = [...lead.querySelectorAll("dd")];
    expect(value).toHaveTextContent(/^проверка этапа не пройдена$/);
    expect(value).toHaveClass("title-xl", "text-foreground");
    expect(detail).toHaveTextContent(/^юнит u7 заблокирован · с 23\.10 19:41 МСК$/);
    expect(detail).toHaveClass("text-sm", "text-ink-2");
    // the lead spans both columns, so its size never widens the label column
    expect(lead).toHaveClass("col-span-2");
    expect([...list.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Ждёт вас", "Активность", "Режим"]);
  });

  test("a lead with no second line draws none; without a lead the outcome rows open the list", () => {
    const { container, rerender } = render(<FactList lead={{ label: "Этап", value: "ревью · проход 1 из 3" }} facts={facts} />);
    expect(container.querySelectorAll("[data-slot=fact-lead] dd")).toHaveLength(1);
    rerender(<FactList facts={facts} />);
    expect(container.querySelector("[data-slot=fact-lead]")).toBeNull();
    expect(container.querySelector("[data-slot=fact-list] > [data-slot=fact] dt")).toHaveTextContent("Активность");
  });

  test("every row is 28 px: label and value one sm line of 20 px with 4 px above and below; the label in ink-3 at the column's content width", () => {
    const { container } = render(<FactList facts={facts} />);
    const list = container.querySelector("[data-slot=fact-list]") as HTMLElement;
    expect(list).toHaveClass("grid-cols-[auto_minmax(0,1fr)]", "gap-x-4", "gap-y-0");
    for (const cell of list.querySelectorAll("[data-slot=fact] > dt, [data-slot=fact] > dd")) expect(cell).toHaveClass("min-h-7", "py-1", "text-sm");
    for (const dt of list.querySelectorAll("[data-slot=fact] > dt")) expect(dt).toHaveClass("text-muted-foreground");
  });

  test("«Подробнее» is ui-sdk's collapsible trigger on its own 28 px row; it opens the folded facts in place and says so", async () => {
    const user = userEvent.setup();
    const { container } = render(<FactList facts={facts} more={[{ label: "Версия", value: "4" }]} foldKey="design-8" />);
    const trigger = screen.getByRole("button", { name: "Подробнее" });
    expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger.parentElement).toHaveClass("h-7", "col-span-2");
    expect(screen.queryByText("Версия")).toBeNull();
    await user.click(trigger);
    await act(settle);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("data-open");
    expect(screen.getByText("Версия")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=fact-list]")).toHaveAttribute("data-slot", "fact-list");
  });
});
