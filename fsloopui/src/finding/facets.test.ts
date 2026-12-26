// The findings filter and the shared rule of what a run left standing (shared/left.ts) give one answer: the count on a
// closed run's lead opens «Находки» on exactly that many (rules/ui → Conventions 3, 7).
import { expect, test } from "vitest";
import type { Finding } from "../../shared/model.ts";
import { leftStanding } from "../../shared/left.ts";
import { FINDING_STATUS, type FindingStatus } from "../../shared/states.ts";
import { countFindings, FIX_STATES, LEFT } from "./facets.ts";

test("p4-fix-calibrate-shell#craft-3 · for every severity and every state, «Находки» filtered by `LEFT` shows the finding exactly when the card counts it", () => {
  const all = (["critical", "major", "minor", null] as const).flatMap((severity) =>
    (Object.keys(FINDING_STATUS) as FindingStatus[]).map((effectiveStatus) => ({ id: `${severity} ${effectiveStatus}`, severity, effectiveStatus, launch: null, source: "critic", units: [], verdict: null }) as unknown as Finding),
  );
  expect(all.filter((f) => countFindings([f], LEFT) > 0).map((f) => f.id)).toEqual(leftStanding(all).map((f) => f.id));
  // two severities, seven states
  expect(countFindings(all, LEFT)).toBe(14);
});

test("«В исправление» is what stands less what waits for a decision", () => {
  expect(FIX_STATES).toEqual(["queued", "in-progress", "blocked", "unresolved", "repeated"]);
});
