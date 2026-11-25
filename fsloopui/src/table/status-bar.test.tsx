// @vitest-environment jsdom
import "../ui/test-setup.ts";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import type { HeldNoun } from "@/ui";
import { StatusBar } from "./status-bar.tsx";

/** What ui-sdk's live regions read out (common.md j30 fact 2). */
const announced = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");

const FINDING: HeldNoun = { forms: NOUNS.finding, gender: "f" };

describe("the status bar's selection", () => {
  test("p2-fix-critic-ui-sdk#code-12: a changed selection is announced; its slot shows the count as plain text, no live region", async () => {
    const view = render(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={{ count: 0, noun: FINDING }} />);
    view.rerender(<StatusBar shown={40} total={40} noun={NOUNS.finding} selected={{ count: 3, noun: FINDING }} />);
    await waitFor(() => expect(announced()).toContain("Выбрано 3 находки"));
    const slot = document.querySelector("[data-slot=selected]") as HTMLElement;
    expect(slot).not.toHaveAttribute("aria-live");
    expect(slot.textContent).toContain("Выбрано 3 находки");
  });
});
