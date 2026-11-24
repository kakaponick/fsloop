// @vitest-environment jsdom
// improve-2 (p2-assess-critic-improve), design-10 (p3-decompose-design-check): one shared toggle group — the verdict
// control and a report's severity filter — on ui-sdk's toggle group: one Tab stop, ←/→ move between the choices without
// pressing, the pressed one is the operator's own, in pencil; a choice's key cap in a tooltip that opens on that
// toggle's own hover and focus, below the toggles.
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { applyStylesheet } from "../app/layout-testing.ts";
import { ChoiceToggles, type Choice } from "./choice-toggles.tsx";
import { renderUi } from "./test-utils.tsx";

const VERDICTS: Choice<string>[] = [
  { value: "agree", label: "согласен", keyCode: "Digit1" },
  { value: "disagree", label: "не согласен", keyCode: "Digit2" },
  { value: "wrong-severity", label: "не та серьёзность", keyCode: "Digit3" },
  { value: "false-positive", label: "ложная находка", keyCode: "Digit4" },
];
const SEVERITIES: Choice<string>[] = [
  { value: "all", label: "все" },
  { value: "critical", label: "critical" },
  { value: "major", label: "major" },
];

function Host({ choices, first, hint, onChoose }: { choices: Choice<string>[]; first: string | null; hint?: string; onChoose?: (v: string) => void }) {
  const [value, setValue] = useState(first);
  return (
    <ChoiceToggles
      label="Ваша оценка"
      value={value}
      choices={choices}
      keyHint={hint}
      onChoose={(v) => {
        setValue(v);
        onChoose?.(v);
      }}
    />
  );
}

const toggles = () => within(screen.getByRole("group", { name: "Ваша оценка" })).getAllByRole("button");

describe("improve-2: the shared choice toggles on ui-sdk", () => {
  test("design-10: the pressed item is the operator's own, in pencil — with a key tooltip around every item, and without one", async () => {
    for (const [choices, hint] of [
      [VERDICTS, "Оценить клавишей"],
      [SEVERITIES, undefined],
    ] as const) {
      const view = renderUi(<Host choices={[...choices]} first={choices[1].value} hint={hint} />);
      const all = toggles();
      expect(all.map((t) => t.textContent)).toEqual(choices.map((c) => c.label));
      expect(all[1]).toHaveAttribute("aria-pressed", "true");
      expect(all[1]).toHaveAttribute("data-pressed");
      expect(all[0]).toHaveAttribute("aria-pressed", "false");
      for (const t of all) {
        expect(t).toHaveAttribute("data-slot", "toggle");
        expect(t).toHaveClass("h-7", "font-normal", "data-[pressed]:bg-pencil", "data-[pressed]:text-primary-foreground");
      }
      // the theme's pencil and on-pencil ink, whatever their values: read off a span that wears the tokens
      const pencil = document.body.appendChild(Object.assign(document.createElement("span"), { className: "bg-pencil text-primary-foreground" }));
      await applyStylesheet();
      expect(getComputedStyle(all[1]).backgroundColor).toBe(getComputedStyle(pencil).backgroundColor);
      expect(getComputedStyle(all[1]).color).toBe(getComputedStyle(pencil).color);
      expect(getComputedStyle(all[0]).backgroundColor).not.toBe(getComputedStyle(pencil).backgroundColor);
      pencil.remove();
      view.unmount();
    }
  });

  test("improve-2 (2): each toggle's key cap opens in its own tooltip on its focus — «Оценить клавишей» and the cap; ← moves focus, never the choice", async () => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    renderUi(<Host choices={VERDICTS} first="disagree" hint="Оценить клавишей" onChoose={chosen} />);
    // Tab lands on the pressed item, the group's one stop
    await user.tab();
    await act(settle);
    expect(screen.getByRole("button", { name: "не согласен" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Оценить клавишей2$/);
    await user.keyboard("{ArrowLeft}");
    await act(settle);
    expect(screen.getByRole("button", { name: "согласен" })).toHaveFocus();
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent(/^Оценить клавишей1$/);
    expect(within(tip).getByText("1")).toHaveAttribute("data-slot", "kbd");
    expect(chosen).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "не согласен" })).toHaveAttribute("aria-pressed", "true");
  });

  test("improve-2 (2): a toggle's tooltip opens on its own hover; a group without keys has none", async () => {
    const user = userEvent.setup();
    const view = renderUi(<Host choices={VERDICTS} first={null} hint="Оценить клавишей" />);
    await user.hover(screen.getByRole("button", { name: "ложная находка" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Оценить клавишей4$/);
    view.unmount();
    renderUi(<Host choices={SEVERITIES} first="all" />);
    await user.tab();
    await user.hover(screen.getByRole("button", { name: "major" }));
    await act(settle);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  test("p3-review-critic-craft#craft-5: the key hint opens below its toggles — never over the heading and the line above them, which the toggles answer", async () => {
    const user = userEvent.setup();
    renderUi(<Host choices={VERDICTS} first={null} hint="Оценить клавишей" />);
    await user.tab();
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent(/^Оценить клавишей1$/);
    expect(tip).toHaveAttribute("data-side", "bottom");
  });

  test("a choice reports itself — the pressed one too, which a single group would otherwise clear", async () => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    renderUi(<Host choices={VERDICTS} first="agree" hint="Оценить клавишей" onChoose={chosen} />);
    await user.click(screen.getByRole("button", { name: "согласен" }));
    await user.click(screen.getByRole("button", { name: "ложная находка" }));
    expect(chosen.mock.calls).toEqual([["agree"], ["false-positive"]]);
    expect(screen.getByRole("button", { name: "ложная находка" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "согласен" })).toHaveAttribute("aria-pressed", "false");
  });
});
