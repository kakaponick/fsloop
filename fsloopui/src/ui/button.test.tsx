// @vitest-environment jsdom
import "./test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { Button } from "./button.tsx";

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
});
