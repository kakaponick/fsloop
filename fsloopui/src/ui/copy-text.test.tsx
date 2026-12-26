// @vitest-environment jsdom
import "./test-setup.ts";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CopyText } from "./copy-text.tsx";
import { renderUi } from "./test-utils.tsx";

describe("p4-review-critic-code#code-1: CopyText — a value that copies itself where it stands, one part for every reader", () => {
  test("the value is the button, named by what it copies and the value; the toast says the caller's words, else what was copied", async () => {
    const user = userEvent.setup({ delay: null });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderUi(
      <>
        <CopyText value="fsloopui/src/views/reports/reader-panel.tsx:120-145" what="место" copied="…/reader-panel.tsx:120-145">
          <code>fsloopui/src/views/reports/reader-panel.tsx:120-145</code>
        </CopyText>
        <CopyText value="node install.mjs" what="команду">
          node install.mjs
        </CopyText>
      </>,
    );
    const place = screen.getByRole("button", { name: "Скопировать место fsloopui/src/views/reports/reader-panel.tsx:120-145" });
    expect(place).toHaveTextContent(/^fsloopui\/src\/views\/reports\/reader-panel\.tsx:120-145$/);
    // sized by its text, which wraps whole inside it — never a control's box
    expect(place).toHaveClass("inline", "whitespace-normal", "[overflow-wrap:anywhere]");
    await user.click(place);
    expect(writeText).toHaveBeenLastCalledWith("fsloopui/src/views/reports/reader-panel.tsx:120-145");
    expect(await screen.findByText("Скопировано: …/reader-panel.tsx:120-145")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Скопировать команду node install.mjs" }));
    expect(writeText).toHaveBeenLastCalledWith("node install.mjs");
    expect(await screen.findByText("Скопировано: команду")).toBeInTheDocument();
  });
});
