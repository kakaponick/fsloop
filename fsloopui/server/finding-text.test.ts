// The summary a finding's row reads (p3-assess-craft-findings#craft-2), and the split it is taken from, called directly.
import { describe, expect, test } from "vitest";
import { firstSentence, splitText } from "./finding-text.ts";

describe("p4-review-critic-craft-3#craft-3: citations a critic wrote before what he saw belong to the rule", () => {
  // the lines as the critics wrote them, after their location: tga/a098a7d4 p1-map-craft-notifications#craft-2 and
  // tga/6274c59f p1-review-critic-runtime#runtime-4, read 26.12.2026, their tails cut
  test("«Rules: <citations>.» opens the observation: the citations join the rule, the next sentence leads the row", () => {
    const split = splitText(
      "impeccable critique: Recognition rather than recall; audit: Responsive. Rules: table #10, ux 2 (a clipped ordinary value is a lost fact), ux 1 (a notification row is compact). At 1280 the cause is cut off: «…подключение не уд…», «…или заблокиро…» (p1-baseline-notifications-1280-{light,dark}). The full text comes back only through the `title` hover. — /impeccable clarify: write the producers' texts compact.",
      { structured: true },
    );
    expect(split.rule).toBe("impeccable critique: Recognition rather than recall; audit: Responsive; table #10, ux 2 (a clipped ordinary value is a lost fact), ux 1 (a notification row is compact)");
    expect(split.observation).toBe("At 1280 the cause is cut off: «…подключение не уд…», «…или заблокиро…» (p1-baseline-notifications-1280-{light,dark}). The full text comes back only through the `title` hover.");
    expect(firstSentence(split.observation ?? "")).toBe("At 1280 the cause is cut off: «…подключение не уд…», «…или заблокиро…» (p1-baseline-notifications-1280-{light,dark}).");
  });

  test("a line with no other rule: its citations are the rule, a stop inside a quote or a parenthesis ends none of them", () => {
    const split = splitText("Rules: Л8; stage doc (4) «держит её. За карточкой до итога сверки». Failure: `releasePairOf` frees only `held` rows. — Action: free the pair on every end.", { structured: true });
    expect(split.rule).toBe("Л8; stage doc (4) «держит её. За карточкой до итога сверки»");
    // a segment's last stop is the grammar's, dropped as before
    expect(split.observation).toBe("Failure: `releasePairOf` frees only `held` rows");
    expect(split.fix).toBe("free the pair on every end.");
  });

  test("citations alone, with nothing after them, stay where they are; so does a text that only names a rule", () => {
    expect(splitText("ux 2 — Rules: `ux 2`, `ux 0` — Fix: drop it", { structured: true }).observation).toBe("Rules: `ux 2`, `ux 0`");
    expect(splitText("ux 2 — Rule 10 broken once: a `sed -i` rewrote one line. Recorded. — Fix: none", { structured: true }).observation).toBe("Rule 10 broken once: a `sed -i` rewrote one line. Recorded.");
  });
});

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
