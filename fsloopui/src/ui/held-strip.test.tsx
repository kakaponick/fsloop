// @vitest-environment jsdom
import "./test-setup.ts";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { HeldStrip, heldStripText, type HeldNoun } from "./held-strip.tsx";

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

  test("p4-fix-calibrate-shell#craft-18: rows that started to wait on the operator lead the line in their own words, agreed; the verb places them as any other", () => {
    const text = (waits: number, rest = { fresh: 0, moved: 0, left: 0 }, compact = false) => heldStripText({ ...rest, waits }, RUN, { compact, leftKind: "gone" });
    expect(text(1)).toBe("1 прогон ждёт вас · показать");
    expect(text(1)?.split(" ")).toHaveLength(6);
    expect(text(3)).toBe("3 прогона ждут вас · показать");
    expect(text(21)).toBe("21 прогон ждёт вас · показать");
    expect(text(1, { fresh: 2, moved: 1, left: 0 })).toBe("1 прогон ждёт вас · 2 новых прогона · 1 прогон сместился · показать");
    expect(text(1, { fresh: 0, moved: 0, left: 1 })).toBe("1 прогон ждёт вас · 1 прогон пропал · обновить список");
    expect(text(1, undefined, true)).toBe("1 ждёт вас · показать");
    expect(text(0)).toBeNull();
  });
});
