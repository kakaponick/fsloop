// The summary a finding's row reads (p3-assess-craft-findings#craft-2), called directly.
import { describe, expect, test } from "vitest";
import { firstSentence } from "./finding-text.ts";

describe("a finding's summary", () => {
  test("p3-assess-craft-findings#craft-2: a first sentence that opens a list runs through the list's first item", () => {
    expect(firstSentence("The background strip has four problems:\n- It is role-blind, so a dead `telegram` role stays silent.\n- It says «Фоновый сервис не запущен».")).toBe(
      "The background strip has four problems: It is role-blind, so a dead `telegram` role stays silent.",
    );
  });

  test("p3-assess-craft-findings#craft-2: with no list on record the lead-in ends without its colon", () => {
    expect(firstSentence("The background strip has four problems:")).toBe("The background strip has four problems");
    expect(firstSentence("Two problems in the menu:")).toBe("Two problems in the menu");
  });

  test("at most 220 characters, cut at a word", () => {
    const s = firstSentence(`The list has two faults: ${"word ".repeat(60)}end. Next.`);
    expect(s.length).toBeLessThanOrEqual(220);
    expect(s).toMatch(/word…$/);
  });
});
