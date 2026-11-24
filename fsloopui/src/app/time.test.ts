import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { isoOf, timeOf } from "./time.ts";

describe("p1-review-critic-code-2#cand-11, #cand-21: one reading of a recorded time", () => {
  test("`timeOf` — an ISO time's epoch ms; absent or unreadable — 0, so it sorts last", () => {
    expect(timeOf("2026-11-24T08:27:24Z")).toBe(1795508844000);
    expect(timeOf(null)).toBe(0);
    expect(timeOf("не записано")).toBe(0);
  });

  test("`isoOf` — the run's update time as the status bar takes it; none — null", () => {
    expect(isoOf(1795508844000)).toBe("2026-11-24T08:27:24.000Z");
    expect(isoOf(null)).toBe(null);
  });

  test("the sidebar's order and the default run read it, never their own copy", () => {
    for (const rel of ["held.ts", "shell.tsx"]) {
      const text = readFileSync(join(import.meta.dirname, rel), "utf8");
      expect(text, rel).toMatch(/\btimeOf\b/);
      expect(text, rel).not.toMatch(/Date\.parse/);
    }
  });
});
