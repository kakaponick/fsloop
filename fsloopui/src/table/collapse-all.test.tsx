// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CollapseAll } from "./collapse-all.tsx";
import { ExpandAll } from "./expand-all.tsx";

describe("«Свернуть все <noun>»", () => {
  test("p4-review-critic-craft-3#craft-5: one list glyph collapses in the tables' part and the flat lists' alike, never the bare chevrons that read as «✕»", () => {
    const glyph = (box: HTMLElement) => [...(box.querySelector("svg")?.classList ?? [])].filter((c) => c.startsWith("lucide-"));
    const list = { current: null };
    const table = render(<CollapseAll what="находки" open onCollapse={() => {}} />);
    const flat = render(<ExpandAll what="решения" rows={["1"]} opened={new Set(["1"])} onChange={() => {}} list={list} />);
    expect(glyph(table.container)).toEqual(["lucide-list-chevrons-down-up"]);
    expect(glyph(flat.container)).toEqual(glyph(table.container));
    flat.rerender(<ExpandAll what="решения" rows={["1"]} opened={new Set()} onChange={() => {}} list={list} />);
    expect(glyph(flat.container)).toEqual(["lucide-list-chevrons-up-down"]);
  });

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
