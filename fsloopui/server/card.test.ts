import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import type { Finding, Run } from "../shared/model.ts";
import { livenessOf } from "../shared/liveness.ts";
import { briefText, writeRecord, writeRun, writeRunningLaunch, writeTranscript, type RunSpec } from "../fixtures/make.ts";
import { cardOf, goalLine, lastWriteOf, writtenOf } from "./card.ts";
import { readRun } from "./run.ts";
import { targetsOf, walkRun, type Walk } from "./walk.ts";

/** The run walked as the store's tick walks it. */
const walked = async (r: Run): Promise<Walk> => (await walkRun(r.dir, targetsOf(r))) as Walk;

const NOW = Date.parse("2026-11-16T10:00:00Z");
const MIN = 60_000;
const temp = mkdtempSync(join(tmpdir(), "fsloopui-card-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

// A goal as long as the longest on this machine: 8 000 characters over 50 lines.
const LONG_GOAL = Array.from({ length: 50 }, (_, k) => `${k + 1}. ${"Keep every fact the operator reads. ".repeat(5)}`.slice(0, 159)).join("\n") + ".";

let n = 0;
function run(over: Partial<RunSpec> = {}) {
  const id = `cafe${String(++n).padStart(4, "0")}`;
  return writeRun(join(temp, id), {
    id,
    mode: "worktree",
    N: 2,
    K: 3,
    goal: LONG_GOAL,
    started: "2026-11-15T10:00:00Z",
    start: "C:/dev/app",
    mtime: NOW - 40 * MIN,
    now: NOW,
    launches: [
      { id: "p1-map-map", stage: "p1-map", agent: "Explore", description: "map", model: "claude-sonnet-5-5", report: "Map.\n" },
      { id: "p1-units-u1-implement", stage: "p1-units", agent: "fsloop-implement", description: "u1 implement", model: "claude-opus-5-5", report: "RESULT: done\n" },
      { id: "p1-units-u2-implement", stage: "p1-units", agent: "fsloop-implement", description: "u2 implement", model: "claude-opus-5-5", report: "RESULT: done\n" },
    ],
    units: [
      { id: "u1", state: "committed 1a2b3c4d", title: "shell", brief: briefText("u1", "shell", []) },
      { id: "u2", state: "implement", title: "list", brief: briefText("u2", "list", []) },
      { id: "u3", state: "blocked: waits for the user — the empty state's wording (j4)", title: "empty", brief: briefText("u3", "empty", [], "u2") },
      { id: "u4", state: "ready", title: "rows", brief: briefText("u4", "rows", []) },
    ],
    gates: [
      { stage: "p1-map", green: true, at: "2026-11-15T11:00:00Z" },
      { stage: "p1-spike", green: true, at: "2026-11-15T11:10:00Z" },
      { stage: "p1-decompose", green: true, at: "2026-11-15T12:00:00Z" },
      { stage: "p1-units", green: false, at: "2026-11-16T09:30:00Z", problems: ["u2: verify.log.lines has no green type-check"] },
    ],
    record: true,
    ...over,
  });
}

describe("cardOf", () => {
  const dir = run();
  const card = cardOf({ key: "app/cafe0001", project: "app", run: readRun(dir), lastWriteAt: null });

  test("carries project, id, settings and the run's state", () => {
    expect(card).toMatchObject({ key: "app/cafe0001", project: "app", id: "cafe0001", recorded: true, mode: "worktree", N: 2, K: 3, mirror: true, models: ["claude-sonnet-5-5", "claude-opus-5-5"], stage: "p1-units", stageLabel: "проход 1 · юниты в работе", closed: false, outcome: null, launches: 3, running: 0, commits: null, startedAt: "2026-11-15T10:00:00Z" });
    expect(card.since).toBe("2026-11-15T12:00:00Z");
  });

  test("the facts the run page folds behind «Подробнее»: the run folder, the worktree, the record's version", () => {
    expect(card.dir).toBe(dir);
    expect(card.worktree).toBeNull();
    // run.json's own version, as fsl.mjs wrote it — never the store's re-read counter (runtime-4).
    const written = JSON.parse(readFileSync(join(dir, "run.json"), "utf8")).version;
    expect(typeof written).toBe("number");
    expect(card.version).toBe(written);
    const bare = join(temp, "bare-run");
    writeRun(bare, { id: "bare-run", common: false, mtime: NOW, now: NOW });
    expect(cardOf({ key: "k", project: "app", run: readRun(bare), lastWriteAt: null })).toMatchObject({ recorded: false, dir: bare, worktree: null, version: null });
  });

  test("units by state, the blocked unit with its why", () => {
    expect(card.units).toEqual({ committed: 1, implement: 1, blocked: 1, ready: 1 });
    expect(card.unitsTotal).toBe(4);
    expect(card.blocked).toEqual([{ id: "u3", why: "waits for the user — the empty state's wording (j4)" }]);
  });

  test("the red gate is read where fsl.mjs writes it: now.waitingOn.lastRedGate", () => {
    expect(card.redGate).toEqual({ at: "2026-11-16T09:30:00Z", problems: ["u2: verify.log.lines has no green type-check"] });
  });

  test("p4-fix-calibrate-shell#craft-4: the goal's first lines keep their line breaks, blank lines dropped; K and sessions survive an 8 000-character goal", () => {
    expect(LONG_GOAL).toHaveLength(8000);
    // At most 300 characters, cut at a word: line 1 whole (159), then line 2 up to the last word that fits.
    const P = "Keep every fact the operator reads. ";
    expect(card.goal).toBe(`1. ${P.repeat(4)}Keep every f\n2. ${P.repeat(3)}Keep every fact the operator…`);
    expect(goalLine("Move the prototype to React:\r\n\r\n  - keep   every fact;\n  - no new direction.\n")).toBe("Move the prototype to React:\n- keep every fact;\n- no new direction.");
    const s = run({ sessions: ["5e550000-0000-4000-8000-00000000000a", "5e550000-0000-4000-8000-00000000000b"] });
    const c = cardOf({ key: "k", project: "app", run: readRun(s), lastWriteAt: null });
    expect(c.K).toBe(3);
    expect(c.sessions).toEqual(["5e550000-0000-4000-8000-00000000000a", "5e550000-0000-4000-8000-00000000000b"]);
  });

  test("p4-fix-calibrate-shell#craft-16 · a goal the card cuts travels for the search as its words, each once, in lower case; a goal the card holds whole adds nothing", () => {
    const read = readRun(dir);
    const words = (goal: string | null) => cardOf({ key: "k", project: "app", run: { ...read, goal }, lastWriteAt: null }).goalWords;
    expect(words(`${"Bring every page to the law. ".repeat(12)}\r\n\r\nThen the  Wallpaper stays.`)).toBe("bring every page to the law. then wallpaper stays.");
    expect(words("Move the prototype to React")).toBeNull();
    expect(words(null)).toBeNull();
  });

  test("every launch counted once, the recorded and the running: the model's launchCount (code-verdict cand-1)", () => {
    const projects = join(temp, "config-count", "projects");
    const session = "5e550000-0000-4000-8000-0000000000c2";
    const dir = run({ sessions: [session] });
    writeTranscript(projects, "C--dev-app", session, NOW - 20 * MIN);
    writeRunningLaunch(projects, "C--dev-app", session, dir, { agentId: "feed02", description: "u2 implement", agent: "fsloop-implement", startedAt: NOW - 30 * MIN, lastAt: NOW - 4 * MIN });
    writeRecord(dir, NOW, projects);
    expect(cardOf({ key: "k", project: "app", run: readRun(dir), lastWriteAt: null })).toMatchObject({ launches: 3, running: 1, launchCount: 4 });
  });

  test("improve-17 · each running launch's last write, by its agent id: served with the card, so the run's model need not move with it", () => {
    const projects = join(temp, "config-last", "projects");
    const session = "5e550000-0000-4000-8000-0000000000c3";
    const dir = run({ sessions: [session] });
    writeTranscript(projects, "C--dev-app", session, NOW - 20 * MIN);
    writeRunningLaunch(projects, "C--dev-app", session, dir, { agentId: "feed03", description: "u2 implement", agent: "fsloop-implement", startedAt: NOW - 30 * MIN, lastAt: NOW - 4 * MIN });
    writeRecord(dir, NOW, projects);
    expect(cardOf({ key: "k", project: "app", run: readRun(dir), lastWriteAt: null }).runningLastAt).toEqual({ feed03: new Date(NOW - 4 * MIN).toISOString() });
    // No launch running: an empty map, never absent.
    expect(card.runningLastAt).toEqual({});
  });

  test("the run's spend as summary.json counts it, for «Подробнее» (u3-shape cand-2)", () => {
    const dir = run({
      launches: [
        { id: "p1-map-map", stage: "p1-map", agent: "Explore", description: "map", spend: { input: 1, output: 2, cacheWrite: 3, cacheRead: 4 }, boot: 5, children: { launches: 1, input: 10, output: 20, cacheWrite: 30, cacheRead: 40 }, report: "Map.\n" },
        { id: "p1-units-u1-implement", stage: "p1-units", agent: "fsloop-implement", description: "u1 implement", spend: { input: 100, output: 200, cacheWrite: 300, cacheRead: 400 }, boot: 6, report: "RESULT: done\n" },
      ],
    });
    // No session named: the orchestrator's tokens are unknown, never zero.
    expect(cardOf({ key: "k", project: "app", run: readRun(dir), lastWriteAt: null }).spend).toEqual({ launches: { input: 111, output: 222, cacheWrite: 333, cacheRead: 444, boot: 11, continuations: 0 }, orchestrator: null });
  });

  test("p2-verdict craft-7 · the finished passes as the record writes them, so the run page's «Проходы» never waits for the run", () => {
    const dir = run({ passes: [{ pass: 1, taken: 60, outcome: "next", why: "60 critical and major above the bar" }] });
    expect(cardOf({ key: "k", project: "app", run: readRun(dir), lastWriteAt: null }).passes).toEqual([{ pass: 1, taken: 60, outcome: "next", why: "60 critical and major above the bar" }]);
    expect(card.passes).toEqual([]);
  });

  test("a closed run carries its outcome and no stage", () => {
    const closed = run({
      gates: ["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T08:00:00Z" })),
      units: [{ id: "u1", state: "committed 1a2b3c4d", title: "shell", brief: briefText("u1", "shell", []) }],
      files: { "logs/push.log.lines": "1 push — exit 0 — 4 s — main\n" },
    });
    expect(cardOf({ key: "k", project: "app", run: readRun(closed), lastWriteAt: null })).toMatchObject({ closed: true, stage: null, stageLabel: "прогон закрыт", redGate: null, outcome: { pushed: true, goalMet: true, held: [] } });
  });

  test("shell craft-2 · a closed run whose goal was not met carries the run's own why, run.json → outcome.goal.line; none without it, none on a met goal", () => {
    const closed = run({
      gates: ["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T08:00:00Z" })),
      units: [{ id: "u1", state: "committed 1a2b3c4d", title: "shell", brief: briefText("u1", "shell", []) }],
      files: { "logs/push.log.lines": "1 push — exit 0 — 4 s — main\n" },
    });
    const record = JSON.parse(readFileSync(join(closed, "run.json"), "utf8")) as { outcome: Record<string, unknown> };
    const card = () => cardOf({ key: "k", project: "app", run: readRun(closed), lastWriteAt: null });
    expect(card().goalWhy ?? null).toBeNull();
    // the real line of fsloop 00558d48, as fsl.mjs recorded it
    const line = "shell 34/40 and 19/20, «Находки» 32/40 and 18/20, under the bar of 38/40 and 19/20 on every surface (j19, j79, j80); written 24.11.2026 by the audit of this run, from the run's own scores";
    writeFileSync(join(closed, "run.json"), JSON.stringify({ ...record, outcome: { ...record.outcome, goal: { met: false, line }, goalMet: false } }));
    expect(card()).toMatchObject({ outcome: { goalMet: false }, goalWhy: line });
    writeFileSync(join(closed, "run.json"), JSON.stringify({ ...record, outcome: { ...record.outcome, goal: { met: false }, goalMet: false } }));
    expect(card().goalWhy ?? null).toBeNull();
  });

  test("p4-fix-calibrate-shell#craft-3 · a closed run's card says what it left standing — critical and major, not yet fixed nor set aside — and which findings that held its push are not among them, so its lead waits for nothing; an open run's says neither", () => {
    const read = readRun(run());
    const finding = (id: string, severity: string | null, effectiveStatus: string) => ({ id, severity, effectiveStatus, launch: null, source: "critic", units: [], verdict: null }) as unknown as Finding;
    const findings = [
      finding("a#1", "critical", "open"),
      finding("a#2", "major", "undecided"),
      finding("a#3", "major", "queued"),
      finding("a#4", "major", "in-progress"),
      finding("a#5", "critical", "blocked"),
      finding("a#6", "major", "unresolved"),
      finding("a#7", "major", "repeated"),
      finding("b#1", "minor", "open"),
      finding("b#2", null, "undecided"),
      ...["fixed", "closed", "candidate", "duplicate", "declined", "dropped"].map((state, k) => finding(`c#${k + 1}`, "critical", state)),
    ];
    const outcome = { pushed: false, goalMet: false, held: ["a#6", "b#1", "c#1", "gone#1"] };
    const card = (over: Partial<Run>) => cardOf({ key: "k", project: "app", run: { ...read, findings, ...over }, lastWriteAt: null });
    expect(card({ closed: true, outcome })).toMatchObject({ left: 7, heldApart: ["b#1", "c#1", "gone#1"] });
    expect(card({ closed: true, findings: [], outcome: { ...outcome, held: [] } })).toMatchObject({ left: 0, heldApart: [] });
    expect(card({ closed: false })).toMatchObject({ left: null, heldApart: null });
    expect(card({ closed: null, recorded: false })).toMatchObject({ left: null, heldApart: null });
  });

  test("code-2 · the why comes from the one parse of run.json the run was read with: the card reads no file of its own", () => {
    const closed = run({
      gates: ["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T08:00:00Z" })),
      units: [{ id: "u1", state: "committed 1a2b3c4d", title: "shell", brief: briefText("u1", "shell", []) }],
      files: { "logs/push.log.lines": "1 push — exit 0 — 4 s — main\n" },
    });
    const record = JSON.parse(readFileSync(join(closed, "run.json"), "utf8")) as { outcome: Record<string, unknown> };
    const line = "shell 34/40 and 19/20, «Находки» 32/40 and 18/20, under the bar of 38/40 and 19/20 on every surface (j19, j79, j80)";
    writeFileSync(join(closed, "run.json"), JSON.stringify({ ...record, outcome: { ...record.outcome, goal: { met: false, line }, goalMet: false } }));
    const read = readRun(closed);
    // the folder changes after the read: a card built from the read run still says what that read held
    writeFileSync(join(closed, "run.json"), JSON.stringify({ ...record, outcome: { ...record.outcome, goal: { met: false, line: "a later line" }, goalMet: false } }));
    expect(cardOf({ key: "k", project: "app", run: read, lastWriteAt: null }).goalWhy).toBe(line);
  });
});

describe("lastWriteOf — the time liveness counts from", () => {
  test("the newest write anywhere under the run folder, nested files included", async () => {
    const dir = run();
    utimesSync(join(dir, "units", "u2", "brief.md"), new Date(NOW - 2 * MIN), new Date(NOW - 2 * MIN));
    const r = readRun(dir);
    const at = lastWriteOf(r, await walked(r));
    expect(at).toBe(new Date(NOW - 2 * MIN).toISOString());
    expect(livenessOf(at, NOW).label).toBe("работает");
  });

  test("the orchestrator's transcript the run's record names, and its launches still running; improve-17 · the card's running launch dated by the same walk", async () => {
    const projects = join(temp, "config", "projects");
    const session = "5e550000-0000-4000-8000-0000000000c1";
    const dir = run({ sessions: [session] });
    writeTranscript(projects, "C--dev-app", session, NOW - 20 * MIN);
    writeRunningLaunch(projects, "C--dev-app", session, dir, { agentId: "feed01", description: "u2 implement", agent: "fsloop-implement", startedAt: NOW - 30 * MIN, lastAt: NOW - 4 * MIN });
    writeRecord(dir, NOW, projects);
    utimesSync(join(dir, "run.json"), new Date(NOW - 40 * MIN), new Date(NOW - 40 * MIN));
    utimesSync(join(dir, "summary.json"), new Date(NOW - 40 * MIN), new Date(NOW - 40 * MIN));
    const r = readRun(dir);
    expect(r.running[0].lastAt).toBe(new Date(NOW - 4 * MIN).toISOString());
    expect(lastWriteOf(r, await walked(r))).toBe(new Date(NOW - 4 * MIN).toISOString());
    // The running launch's transcript moves on; its last write is read, not the record's copy.
    writeFileSync(join(projects, "C--dev-app", session, "subagents", "agent-feed01.jsonl"), "{}\n");
    utimesSync(join(projects, "C--dev-app", session, "subagents", "agent-feed01.jsonl"), new Date(NOW - MIN), new Date(NOW - MIN));
    expect(writtenOf(r, await walked(r))).toEqual({ lastWriteAt: new Date(NOW - MIN).toISOString(), runningLastAt: { feed01: new Date(NOW - MIN).toISOString() } });
  });

  test("the user's verdict is fsloopUI's write, not the run's: human.jsonl leaves lastWriteAt alone (runtime-1)", async () => {
    const dir = run();
    const r = readRun(dir);
    const before = lastWriteOf(r, await walked(r));
    expect(before).toBe(new Date(NOW - 40 * MIN).toISOString());
    writeFileSync(join(dir, "human.jsonl"), JSON.stringify({ finding: "p1-map-map#1", verdict: "agree", note: null, at: new Date(NOW).toISOString() }) + "\n");
    utimesSync(join(dir, "human.jsonl"), new Date(NOW), new Date(NOW));
    const after = readRun(dir);
    expect(lastWriteOf(after, await walked(after))).toBe(before);
  });

  test("no write at all reads «не записано»; a folder gone has no walk", async () => {
    const empty = join(temp, "empty-run");
    mkdirSync(empty);
    const none = { closed: false, running: [] };
    expect(lastWriteOf(none, (await walkRun(empty, { sessions: [], launches: [], open: true })) as Walk)).toBeNull();
    expect(livenessOf(null, NOW).label).toBe("не записано");
    rmSync(empty, { recursive: true });
    expect(await walkRun(empty, { sessions: [], launches: [], open: true })).toBeNull();
  });
});
