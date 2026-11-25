// @vitest-environment jsdom
import "./test-setup.ts";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { HeldStrip, type HeldNoun } from "./held-strip.tsx";

/** What ui-sdk's live regions read out (common.md j30 fact 2). */
const announced = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");

const RUN: HeldNoun = { forms: NOUNS.run, gender: "m" };

describe("the held-order strip", () => {
  test("p2-fix-critic-ui-sdk#code-12: rows that come to wait are announced in the strip's words; the strip is no live region of its own", async () => {
    const view = render(<HeldStrip counts={{ fresh: 0, moved: 0, left: 0 }} noun={RUN} onApply={() => {}} />);
    const strip = document.querySelector("[data-slot=held-strip]") as HTMLElement;
    expect(strip).not.toHaveAttribute("aria-live");
    view.rerender(<HeldStrip counts={{ fresh: 2, moved: 1, left: 0 }} noun={RUN} onApply={() => {}} />);
    await waitFor(() => expect(announced()).toContain("2 новых прогона · 1 прогон сместился · показать"));
    expect(strip.querySelector("button")?.textContent).toContain("2 новых прогона · 1 прогон сместился · показать");
  });
});
