// @vitest-environment jsdom
import "./test-setup.ts";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { applyStylesheet } from "../app/layout-testing.ts";
import { Button } from "./button.tsx";
import { forceColours } from "./forced-colours-testing.ts";

describe("the product Button", () => {
  test("p2-fix-critic-ui-sdk#code-15: a blocked button stays focusable, carries data-disabled, and its click does nothing", async () => {
    const user = userEvent.setup({ delay: null });
    const pressed = vi.fn();
    render(
      <>
        <Button>Раньше</Button>
        <Button disabled onClick={pressed}>
          Действие
        </Button>
      </>,
    );
    await user.tab();
    await user.tab();
    const blocked = screen.getByRole("button", { name: "Действие" });
    expect(blocked).toHaveFocus();
    expect(blocked).toHaveAttribute("data-disabled");
    expect(blocked).toHaveAttribute("aria-disabled", "true");
    await user.click(blocked);
    await user.keyboard("{Enter} ");
    expect(pressed).not.toHaveBeenCalled();
  });

  test("p4-review-critic-craft#craft-30: in forced colours, where the ring's shadow is not painted, the focused control keeps an outline the system colours, and only while it is focused; outside them the ring alone", async () => {
    render(<Button>Развернуть</Button>);
    const button = screen.getByRole("button", { name: "Развернуть" });
    act(() => button.focus());
    await applyStylesheet();
    expect(getComputedStyle(button).outlineStyle).toBe("none");
    expect(button).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");
    forceColours();
    expect([getComputedStyle(button).outlineStyle, getComputedStyle(button).outlineWidth]).toEqual(["solid", "2px"]);
    act(() => button.blur());
    expect(getComputedStyle(button).outlineStyle).not.toBe("solid");
  });
});
