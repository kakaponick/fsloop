// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CollapseAll } from "./collapse-all.tsx";

describe("«Свернуть все <noun>»", () => {
  test("p2-fix-critic-ui-sdk#code-15: with no row open it is the blocked action — focusable, data-disabled, its click does nothing; with one open it runs", async () => {
    const user = userEvent.setup({ delay: null });
    const collapse = vi.fn();
    const view = render(<CollapseAll what="находки" open={false} onCollapse={collapse} />);
    await user.tab();
    const button = screen.getByRole("button", { name: "Свернуть все находки" });
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("data-disabled");
    await user.click(button);
    await user.keyboard("{Enter}");
    expect(collapse).not.toHaveBeenCalled();
    view.rerender(<CollapseAll what="находки" open onCollapse={collapse} />);
    expect(button).not.toHaveAttribute("data-disabled");
    await user.click(button);
    expect(collapse).toHaveBeenCalledTimes(1);
  });
});
