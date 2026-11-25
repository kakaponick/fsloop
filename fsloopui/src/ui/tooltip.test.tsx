// @vitest-environment jsdom
import "./test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { Button } from "./button.tsx";
import { Hint } from "./tooltip.tsx";

async function hintOf(keys: readonly string[]) {
  const user = userEvent.setup({ delay: null });
  const view = render(
    <Hint label="Действие" keys={keys}>
      <Button aria-label="Действие">x</Button>
    </Hint>,
  );
  await user.tab();
  const tip = await screen.findByRole("tooltip");
  const trigger = screen.getByRole("button", { name: "Действие" });
  return { tip, trigger, view };
}

describe("Hint's keys", () => {
  test.each([
    [["Escape"], "Escape", "Esc"],
    [["ArrowLeft"], "ArrowLeft", "←"],
    [["Digit1"], "1", "1"],
    [["Slash"], "/", "/"],
    [["KeyJ"], "J", "J"],
  ] as const)("p2-fix-critic-ui-sdk#code-16: %j — the trigger names it in aria-keyshortcuts «%s», its cap «%s» is hidden from screen readers", async (keys, aria, cap) => {
    const { tip, trigger } = await hintOf(keys);
    expect(trigger).toHaveAttribute("aria-keyshortcuts", aria);
    const caps = tip.querySelector("[data-slot=tooltip-shortcut]");
    expect(caps).not.toBeNull();
    expect(caps).toHaveAttribute("aria-hidden", "true");
    expect(caps).toHaveTextContent(cap);
    expect(tip).toHaveTextContent(`Действие${cap}`);
  });

  test("p2-fix-critic-ui-sdk#code-16: keys that each do it are alternatives: «1 2 3 4»", async () => {
    const { tip, trigger } = await hintOf(["Digit1", "Digit2", "Digit3", "Digit4"]);
    expect(trigger).toHaveAttribute("aria-keyshortcuts", "1 2 3 4");
    expect(tip).toHaveTextContent("Действие1234");
  });

  test("a hint without keys sets no aria-keyshortcuts", async () => {
    const { trigger } = await hintOf([]);
    expect(trigger).not.toHaveAttribute("aria-keyshortcuts");
  });
});
