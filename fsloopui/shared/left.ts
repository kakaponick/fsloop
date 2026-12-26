// What a run left standing: the one rule behind the count on a closed run's card (server/card.ts), the filter «Находки»
// opens on from it (src/finding/facets.ts), and what the reports count as «осталось» (src/views/reports/sections.ts) —
// so none says another number than the rest (rules/ui → Conventions 3, 7).
import type { Finding } from "./model.ts";
import type { FindingStatus } from "./states.ts";

/** A finding still standing: taken to fix and not yet done, left open for the operator, or with no decision yet. */
export const STANDING_STATES: readonly FindingStatus[] = ["queued", "in-progress", "blocked", "unresolved", "repeated", "open", "undecided"];

/** «major и выше»: critical and major together. */
export const isMajorUp = (severity: Finding["severity"]): boolean => severity === "critical" || severity === "major";

/** What a closed run left: major and above, still standing. */
export const leftStanding = <F extends Pick<Finding, "severity" | "effectiveStatus">>(findings: readonly F[]): F[] =>
  findings.filter((f) => isMajorUp(f.severity) && STANDING_STATES.includes(f.effectiveStatus));
