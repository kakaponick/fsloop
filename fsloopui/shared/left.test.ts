import { describe, expect, test } from "vitest";
import type { Finding } from "./model.ts";
import { isMajorUp, leftStanding, STANDING_STATES } from "./left.ts";
import { FINDING_STATUS } from "./states.ts";

const finding = (id: string, severity: Finding["severity"], effectiveStatus: string) => ({ id, severity, effectiveStatus }) as Finding;

describe("what a run left standing", () => {
  test("a finding stands until it is fixed, closed or set aside: taken to fix and not done, open, or with no decision", () => {
    expect(STANDING_STATES).toEqual(["queued", "in-progress", "blocked", "unresolved", "repeated", "open", "undecided"]);
    // every other state of the map ends it
    expect(Object.keys(FINDING_STATUS).filter((s) => !(STANDING_STATES as readonly string[]).includes(s))).toEqual(["candidate", "fixed", "closed", "duplicate", "declined", "dropped"]);
  });

  test("«major и выше» is critical and major; a severity not on record is neither", () => {
    expect((["critical", "major", "minor", null] as const).map(isMajorUp)).toEqual([true, true, false, false]);
  });

  test("what a closed run left: major and above, still standing", () => {
    const findings = [finding("a#1", "critical", "open"), finding("a#2", "major", "repeated"), finding("a#3", "minor", "open"), finding("a#4", null, "undecided"), finding("a#5", "critical", "fixed"), finding("a#6", "major", "declined")];
    expect(leftStanding(findings).map((f) => f.id)).toEqual(["a#1", "a#2"]);
    expect(leftStanding([])).toEqual([]);
  });
});
