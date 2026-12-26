// run.json → `critics` as record.ts reads it. fsl.mjs writes the critic keys and the lock and never reasons;
// shared/critics.ts names the same for the page. A key or a reason one side renames fails here, instead of vanishing
// from the page through the reader (code-3).
import { describe, expect, test } from "vitest";
import { CRITIC_KEYS, LOCK_REASONS as FSL_LOCK_REASONS, NEVER_REASONS as FSL_NEVER_REASONS } from "../../skills/fsloop/fsl.mjs";
import { LENSES, LOCK_REASONS, NEVER_REASONS } from "../shared/critics.ts";
import { recordOf } from "./record.ts";

describe("run.json → outcome", () => {
  test("code-2 · the goal's why, outcome.goal.line as fsl.mjs records it, rides the one parse; a blank or missing line adds nothing", () => {
    // the real line of fsloop 00558d48's run.json
    const line = "shell 34/40 and 19/20, «Находки» 32/40 and 18/20, under the bar of 38/40 and 19/20 on every surface (j19, j79, j80)";
    expect(recordOf({ outcome: { pushed: true, goalMet: false, held: [], goal: { met: false, line: `  ${line} ` } } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [], why: line });
    expect(recordOf({ outcome: { pushed: true, goalMet: false, goal: { met: false, line: " " } } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [] });
    expect(recordOf({ outcome: { pushed: false, goalMet: true } })?.outcome).toEqual({ pushed: false, goalMet: true, held: [] });
  });

  test("improve-1 · the production check's verdict and its line, outcome.deploy as fsl.mjs records it, ride the outcome; a run with no check, or a deploy with no verdict, adds nothing", () => {
    // the real outcome of db.ren.net b14919e8's run.json, its anomalies left out
    const line = "the deploy is healthy, but I could not confirm that `/vulnerabilities/databases` and `/settings` render, because both redirect to login.";
    const deploy = { verdict: "degraded", line, sha: "86133bd7e83408fd740c72b7a9f22b0339fcca58", deployedAt: "2026-10-27 19:57 UTC (build started 19:53:32, finished by 19:57:38)", anomalies: [], launch: "finish-prod-check" };
    expect(recordOf({ outcome: { pushed: true, pushLine: "1 push — exit 0 — 5 s — ", skippedBy: null, held: [], deploy, goalMet: false } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [], deploy: { verdict: "degraded", line } });
    // fsl.mjs writes a verdict the check gave no words for with a null line
    expect(recordOf({ outcome: { pushed: true, goalMet: false, held: [], deploy: { ...deploy, verdict: "failed", line: null } } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [], deploy: { verdict: "failed", line: null } });
    expect(recordOf({ outcome: { pushed: true, goalMet: false, held: [], deploy: null } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [] });
    expect(recordOf({ outcome: { pushed: true, goalMet: false, held: [], deploy: { line } } })?.outcome).toEqual({ pushed: true, goalMet: false, held: [] });
  });
});

describe("run.json → critics", () => {
  test("the page's lenses are the critic launches fsl.mjs locks", () => {
    expect(LENSES.map((l) => l.key)).toEqual(CRITIC_KEYS);
  });

  test("the page knows every lock reason and every never reason fsl.mjs writes, and no other", () => {
    expect(LOCK_REASONS).toEqual(FSL_LOCK_REASONS);
    expect(NEVER_REASONS).toEqual(FSL_NEVER_REASONS);
  });

  test("the reader keeps a lens with a known reason and leaves out an unknown key or reason", () => {
    const record = recordOf({
      critics: {
        locked: { "review.code": "review-gate", "assess.improve": "next-pass", "review.runtime": "runtime-gate", "review.style": "review-gate" },
        never: { "review.parity": "no-source", "decompose.shape": "skipped" },
      },
    });
    expect(record?.critics).toEqual({ locked: { "review.code": "review-gate", "assess.improve": "next-pass" }, never: { "review.parity": "no-source" } });
  });
});
