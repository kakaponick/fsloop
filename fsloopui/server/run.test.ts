import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, inject, test } from "vitest";
import { RUN_FOLDER } from "../shared/model.ts";
import { briefText, criticReport, decisionTable, implementReport, ownTable, PROJECTS, runId, writeRecord, writeRun, writeRunningLaunch, writeTranscript, type RunSpec } from "../fixtures/make.ts";
import { readRun } from "./run.ts";

const NOW = Date.parse("2026-11-16T10:00:00Z");
const temp = mkdtempSync(join(tmpdir(), "fsloopui-run-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

// Known-answer lines: real FINDINGS lines of this machine's runs, each split by hand below.
const REAL = {
  // tga a098a7d4 reports/p1-map-craft-actions-bots.md:11 — a strict line whose rule carries the observation.
  craft3: "craft-3 [craft] major high component src/web/actions/queue-buttons.tsx:55 — ux 8 (red marks only a state to act on), ui → Page chrome (the page's main action leads), impeccable critique: Aesthetic and minimalist design / visual hierarchy. Whenever the queue is not empty, the red-tinted «Очистить очередь» is the loudest element on the page in all four frames. It outranks «Передать…», which is grey while blocked. During a pass «Остановить передачу» (:45) puts a second red button beside it. Its variant also flips between red and outline with the queue state. The same `ClearButton` is used on «Изменение чатов», so both pages carry it. DESIGN.md's tinted destructive button does not close this. — /impeccable quieter: «Очистить очередь» is outline at rest on both pages, and red stays on its confirm verb.",
  // a craft line whose fix and operator question sit after the observation, in one segment.
  craft9: "craft-9 [craft] minor low local src/web/dialogs/feed-state.ts:253 — `ux 1` → No ownerless word — «Показано 100 из 200» names no noun. `/impeccable clarify`: a compact string that names messages. Closes «ста чего».",
  // a code line in the grammar: rule — observation — action.
  code29: "code-29 [standards] major low local src/worker/telegram/intake.ts:247 — `code` → No duplication — `senderOf` (`u:`/`c:`/`g:`) repeats the peer-key scheme of `peerKeyOf` (src/worker/telegram/dialog-page.ts:76-81). — Use one peer-key function.",
  // a code line fsl.mjs cannot parse strictly: its cause stands before a dash, its action after «Action:».
  code21: "code-21 [standards] major high conceptual — src/web/chats/farm/page.tsx:128 — code → No duplication — `retryOutcomes`/`retryRows` re-implement `launchOutcomes`/`useLaunchActions.send` (launcher/api.ts:149-207). Action: one batch-command hook.",
  // a runtime line with «rule:», «Problem:» and «action:» markers and a dash inside its rule.
  runtime7: "runtime-7 [runtime] major high — src/server/routes/channel-join.ts:14 — rule: `code` → A mutating action fails loudly; `.claude/rules/code.md` → Лог — `logError` и `app_logs`. Problem: `POST /api/channels/join` is the only mutating channel route without `errorLogFor`; an unexpected throw (DB, queue start) reaches `logUncaughtError`, which writes to stdout only. — action: wrap it in `logged(\"channels.join\", …)` as the other channel routes are.",
  // tga a098a7d4 reports/p1-units-u3-implement.md OPEN.
  open1: "craft-14 (minor) not done: «· версия» in the worker start notice is pinned as old-TGA parity in worker-events.test.ts and forward.test.ts; left for the user. craft-15 and craft-16 (minor) not done.",
};
const FRAMED = "craft-12 [craft] major med local src/web/campaigns/page.tsx:40 — ux 2, impeccable audit: Responsive. The campaign page clips its toolbar at 1280 (p1-baseline-actions-bots-) and again after the fix in p2-final-campaign-page. — /impeccable adapt: let the toolbar wrap.";
const CANDIDATE = "A keyboard shortcut for «Передать…» would save a step.";
const OWN = { finding: "p1-map-own#1", decision: "fix", ref: "u1", why: "the shot raise leaves the pg-boss schema out, so campaign-backed pages frame a failure instead of their state (j11)", severity: "major", evidence: "logs/shots-server.log (85 lines «schema \"pgboss\" does not exist»)" };

let n = 0;
function fixture(over: Partial<RunSpec> = {}): string {
  // A run folder is named by its run id, as fsloop names it.
  const id = `abc${String(++n).padStart(5, "0")}`;
  const dir = join(temp, id);
  const spec: RunSpec = {
    id,
    mode: "worktree",
    N: 2,
    K: 3,
    goal: "Bring the actions pages to the law.",
    started: "2026-11-16T06:00:00Z",
    mtime: NOW - 10 * 60_000,
    now: NOW,
    launches: [
      { id: "p1-map-craft-actions-bots", stage: "p1-map", agent: "fsloop-critic", description: "craft actions-bots", report: criticReport({ lens: "craft assess", audit: "«Действия → Боты» audit 12/20 · critique 24/40", findings: [REAL.craft3, REAL.craft9, FRAMED], candidates: [CANDIDATE], unverified: ["ux 7 — a 1280 frame would settle it"] }) },
      { id: "p1-units-u1-implement", stage: "p1-units", agent: "fsloop-implement", description: "u1 implement", report: implementReport({ changed: ["src/web/actions/queue-buttons.tsx"], open: [REAL.open1] }) },
      { id: "p1-review-critic-code", stage: "p1-review", agent: "fsloop-critic", description: "critic code", report: criticReport({ lens: "code", findings: [REAL.code29, REAL.code21] }) },
      { id: "p1-assess-critic-runtime", stage: "p1-assess", agent: "fsloop-critic", description: "critic runtime", report: criticReport({ lens: "runtime", findings: [REAL.runtime7] }) },
    ],
    findings: {
      // Two tables in one file: the decisions, then the run's own findings with their severity and evidence.
      "p1-map": decisionTable([
        { finding: "p1-map-craft-actions-bots#craft-3", decision: "fix", ref: "u1", why: "major component — above the bar" },
        { finding: "p1-map-craft-actions-bots#craft-9", decision: "candidate", why: "minor — below the bar" },
        { finding: "p1-map-craft-actions-bots#craft-12", decision: "fix", ref: "u1", why: "major local — above the bar" },
      ]) + "\n\n" + ownTable([OWN]),
      "p1-review": decisionTable([{ finding: "p1-review-critic-code#code-29", decision: "fix", ref: "u1", why: "duplication" }]),
    },
    units: [{ id: "u1", state: "verify", title: "actions pages", brief: briefText("u1", "actions pages", ["p1-map-craft-actions-bots#craft-3", "p1-map-craft-actions-bots#craft-12", "p1-map-own#1"]), checks: ["1 type-check — exit 0 — 12 s — "] }],
    journal: [
      { n: 1, stage: "p1-map", question: "Route?", decision: "worktree", why: "many pages", refs: "p1-map-craft-actions-bots#craft-3, u1" },
      { n: 2, stage: "p1-review", question: "Take code-21?", decision: "later", why: "see u7", refs: "u7 j1" },
    ],
    gates: [{ stage: "p1-map", green: true, at: "2026-11-16T07:00:00Z" }],
    shots: ["p1-baseline-actions-bots-1280-dark.png", "p1-baseline-actions-bots-1440-light.png", "p1-baseline-other-1440-light.png", "p2-final-campaign-page.png"],
    ...over,
  };
  return writeRun(dir, spec);
}

/** The fixture run with one more line in its common.md's head. */
function withHead(line: string, over: Partial<RunSpec> = {}): string {
  const dir = fixture(over);
  const common = join(dir, "common.md");
  writeFileSync(common, readFileSync(common, "utf8").replace(/^(Run: .*)$/m, `$1\n${line}`));
  return dir;
}

const byLocal = (run: ReturnType<typeof readRun>, id: string) => {
  const f = run.findings.find((x) => x.id === id);
  if (!f) throw new Error(`no finding ${id}`);
  return f;
};

describe("readRun — every finding of every source", () => {
  const run = readRun(fixture());

  test("counts the fixture's 9: 3 craft, 1 candidate, 2 code, 1 runtime, 1 implementer's OPEN line, 1 own", () => {
    expect(run.findings).toHaveLength(9);
    expect(run.findings.map((f) => f.source).sort()).toEqual(["candidate", "critic", "critic", "critic", "critic", "critic", "critic", "open", "own"]);
    expect(run.errors).toEqual([]);
  });

  test("the second table of a findings file is read as a table, not as data rows", () => {
    const own = byLocal(run, "p1-map-own#1");
    expect(own).toMatchObject({ source: "own", severity: "major", decision: "fix", ref: "u1", evidence: OWN.evidence, launchName: "прогон" });
    expect(run.findings.some((f) => f.id === "finding" || f.id === "---")).toBe(false);
  });

  test("each finding carries its decision and status", () => {
    expect(byLocal(run, "p1-map-craft-actions-bots#craft-3")).toMatchObject({ decision: "fix", status: "in-progress", unit: "u1", units: ["u1"] });
    expect(byLocal(run, "p1-map-craft-actions-bots#craft-9")).toMatchObject({ decision: "candidate", status: "candidate" });
    expect(byLocal(run, "p1-review-critic-code#code-21")).toMatchObject({ decision: null, status: "undecided" });
    expect(byLocal(run, "p1-map-craft-actions-bots#cand-1")).toMatchObject({ source: "candidate", status: "candidate", observation: CANDIDATE, rule: null });
  });

  test("a craft line: rule apart from the observation its rule segment carries, the fix command apart", () => {
    const f = byLocal(run, "p1-map-craft-actions-bots#craft-3");
    expect(f.rule).toBe("ux 8 (red marks only a state to act on), ui → Page chrome (the page's main action leads), impeccable critique: Aesthetic and minimalist design / visual hierarchy");
    expect(f.observation).toBe(
      "Whenever the queue is not empty, the red-tinted «Очистить очередь» is the loudest element on the page in all four frames. It outranks «Передать…», which is grey while blocked. During a pass «Остановить передачу» (:45) puts a second red button beside it. Its variant also flips between red and outline with the queue state. The same `ClearButton` is used on «Изменение чатов», so both pages carry it. DESIGN.md's tinted destructive button does not close this.",
    );
    expect(f.fixCommand).toBe("quieter");
    expect(f.fix).toBe("«Очистить очередь» is outline at rest on both pages, and red stays on its confirm verb.");
    expect(f.question).toBeNull();
    expect(f.summary).toBe("Whenever the queue is not empty, the red-tinted «Очистить очередь» is the loudest element on the page in all four frames.");
    expect(f).toMatchObject({ lens: "craft", severity: "major", confidence: "high", cause: "component", location: "src/web/actions/queue-buttons.tsx:55", surface: "actions-bots", launchName: "craft · actions-bots" });
  });

  test("a fix and an operator question inside the observation's segment", () => {
    const f = byLocal(run, "p1-map-craft-actions-bots#craft-9");
    expect(f).toMatchObject({ rule: "`ux 1` → No ownerless word", observation: "«Показано 100 из 200» names no noun.", fixCommand: "clarify", fix: "a compact string that names messages.", question: "«ста чего»" });
  });

  test("a code line: rule — observation — action", () => {
    const f = byLocal(run, "p1-review-critic-code#code-29");
    expect(f).toMatchObject({ rule: "`code` → No duplication", observation: "`senderOf` (`u:`/`c:`/`g:`) repeats the peer-key scheme of `peerKeyOf` (src/worker/telegram/dialog-page.ts:76-81).", fix: "Use one peer-key function.", fixCommand: null });
  });

  test("a line fsl.mjs reads only loosely still gets its location, cause and split", () => {
    const f = byLocal(run, "p1-review-critic-code#code-21");
    expect(f).toMatchObject({ lens: "standards", severity: "major", confidence: "high", cause: "conceptual", location: "src/web/chats/farm/page.tsx:128", rule: "code → No duplication", observation: "`retryOutcomes`/`retryRows` re-implement `launchOutcomes`/`useLaunchActions.send` (launcher/api.ts:149-207).", fix: "one batch-command hook." });
  });

  test("«rule:», «Problem:» and «action:» markers, a dash inside the rule", () => {
    const f = byLocal(run, "p1-assess-critic-runtime#runtime-7");
    expect(f.rule).toBe("`code` → A mutating action fails loudly; `.claude/rules/code.md` → Лог — `logError` и `app_logs`");
    expect(f.observation).toBe("`POST /api/channels/join` is the only mutating channel route without `errorLogFor`; an unexpected throw (DB, queue start) reaches `logUncaughtError`, which writes to stdout only.");
    expect(f.fix).toBe("wrap it in `logged(\"channels.join\", …)` as the other channel routes are.");
    expect(f.location).toBe("src/server/routes/channel-join.ts:14");
  });

  test("a line with no rule keeps one unsplit text, never the same string twice", () => {
    const f = byLocal(run, "p1-units-u1-implement#open-1");
    expect(f).toMatchObject({ source: "open", rule: null, observation: REAL.open1, launchName: "u1 · исполнитель" });
    for (const x of run.findings) if (x.rule !== null) expect(x.rule).not.toBe(x.observation);
  });

  test("frames of every pass cited by a finding are linked", () => {
    expect(byLocal(run, "p1-map-craft-actions-bots#craft-12").frames).toEqual(["p1-baseline-actions-bots-1280-dark.png", "p1-baseline-actions-bots-1440-light.png", "p2-final-campaign-page.png"]);
    expect(byLocal(run, "p1-map-craft-actions-bots#craft-3").frames).toEqual([]);
  });

  test("launches carry their report sections; surfaces their scores and frames; journal refs resolve", () => {
    const craft = run.launches.find((l) => l.id === "p1-map-craft-actions-bots");
    expect(craft?.sections.UNVERIFIED.items).toEqual(["ux 7 — a 1280 frame would settle it"]);
    expect(craft?.sections.FINDINGS).toBeUndefined();
    expect(craft?.findings).toHaveLength(4);
    expect(run.surfaces).toEqual([{ key: "actions-bots", label: "Действия → Боты", scores: [{ stage: "p1-map", launch: "p1-map-craft-actions-bots", audit: 12, auditMax: 20, critique: 24, critiqueMax: 40 }], frames: ["p1-baseline-actions-bots-1280-dark.png", "p1-baseline-actions-bots-1440-light.png"], findings: 4 }]);
    expect(run.journal[0].refs).toEqual([
      { id: "p1-map-craft-actions-bots#craft-3", kind: "finding", found: true },
      { id: "u1", kind: "unit", found: true },
    ]);
    expect(run.journal[1].refs).toEqual([
      { id: "u7", kind: "text", found: false },
      { id: "j1", kind: "journal", found: true },
    ]);
  });

  test("a unit's since is its last check's end when no launch of it runs", () => {
    expect(run.units[0]).toMatchObject({ id: "u1", state: "verify", since: new Date(NOW - 10 * 60_000).toISOString() });
  });

  test("a run folder without run.json shows no state it would have to guess", () => {
    expect(run).toMatchObject({ recorded: false, source: "live", now: null, closed: null, goal: "Bring the actions pages to the law.", N: 2, K: 3 });
  });
});

describe("readRun — the record and its fallbacks", () => {
  test("a closed run is read from its run.json and split the same way", () => {
    const dir = fixture({ gates: ["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" })), record: true });
    const run = readRun(dir);
    expect(run).toMatchObject({ recorded: true, source: "record", closed: true, now: null });
    expect(run.findings).toHaveLength(9);
    expect(byLocal(run, "p1-assess-critic-runtime#runtime-7").fix).toBe("wrap it in `logged(\"channels.join\", …)` as the other channel routes are.");
  });

  test("an open run is parsed live, its running launch found through the transcripts its record names", () => {
    const projects = join(temp, "config-1", "projects");
    const session = "5e550000-0000-4000-8000-000000000001";
    const dir = fixture({ sessions: [session], units: [{ id: "u1", state: "implement", title: "actions pages", brief: briefText("u1", "actions pages", []) }] });
    writeTranscript(projects, "C--proj", session, NOW - 60_000);
    writeRunningLaunch(projects, "C--proj", session, dir, { agentId: "abc123", description: "u1 implement", agent: "fsloop-implement", startedAt: NOW - 12 * 60_000, lastAt: NOW - 30_000 });
    writeRecord(dir, NOW, projects);
    const run = readRun(dir);
    expect(run).toMatchObject({ recorded: true, source: "live", closed: false });
    // fsl.mjs's own reading: the furthest stage reached and not yet green.
    expect(run.now?.stage).toBe("p1-assess");
    expect(run.running).toEqual([{ agentId: "abc123", description: "u1 implement", agent: "fsloop-implement", name: "u1 · исполнитель", startedAt: new Date(NOW - 12 * 60_000).toISOString(), lastAt: new Date(NOW - 30_000).toISOString() }]);
    expect(run.units[0].since).toBe(new Date(NOW - 12 * 60_000).toISOString());
    expect(run.sessions).toEqual([{ id: session, transcript: join(projects, "C--proj", `${session}.jsonl`) }]);
  });

  test("a file that cannot be read fails in its own place; the rest of the run is served", () => {
    const dir = fixture({ record: true });
    rmSync(join(dir, "units.md"));
    mkdirSync(join(dir, "units.md"));
    const run = readRun(dir);
    expect(run.source).toBe("record");
    expect(run.findings).toHaveLength(9);
    expect(run.errors).toHaveLength(1);
    // The one name the server and the reading views share for the folder's own failure (verdict-7).
    expect(RUN_FOLDER).toBe("папка прогона");
    expect(run.errors[0].file).toBe(RUN_FOLDER);
    expect(run.errors[0].cause).toBe("на месте файла — папка");
  });

  test("runtime-2 · a run.json that cannot be read or parsed says why in plain words: no message of node's, no path of the machine", () => {
    // broken by hand, the place counted by eye
    const broken = fixture({ record: true });
    writeFileSync(join(broken, "run.json"), '{\n  "id": "a5b5ec85",\n  hand\n}');
    expect(readRun(broken).errors).toEqual([{ file: "run.json", cause: "это не JSON: ошибка в строке 3, позиция 3" }]);
    const folder = fixture({ record: true });
    rmSync(join(folder, "run.json"));
    mkdirSync(join(folder, "run.json"));
    expect(readRun(folder).errors).toEqual([{ file: "run.json", cause: "на месте файла — папка" }]);
  });

  test("runtime-2 · a run folder the reader fails on with no error of the disk quotes nothing of it", () => {
    const dir = fixture({ record: true, start: "C:/made-up/start" });
    const run = readRun(dir, {
      git: () => {
        throw new Error("spawnSync git ENOBUFS at C:\\made-up\\place");
      },
    });
    expect(run.errors).toEqual([{ file: RUN_FOLDER, cause: "файлы прогона не разобраны" }]);
  });

  test("run.json is read field by field: a field of the wrong type is absent, never passed on (code cand-1)", () => {
    const dir = fixture({ gates: ["integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" })), record: true });
    const path = join(dir, "run.json");
    const json = JSON.parse(readFileSync(path, "utf8"));
    const launches = json.launches.map((l: Record<string, unknown>, i: number) => (i === 0 ? { ...l, model: 7, seconds: "long" } : l));
    writeFileSync(path, JSON.stringify({ ...json, goal: 42, N: "two", mode: ["worktree"], units: "none", launches, passes: [{ pass: "p1", taken: 3, outcome: "next", why: "three above the bar" }] }));
    const run = readRun(dir);
    expect(run).toMatchObject({ source: "record", closed: true, goal: null, N: null, mode: null, units: [], passes: [] });
    expect(run.launches[0]).toMatchObject({ id: "p1-map-craft-actions-bots", model: null, seconds: null });
    expect(run.findings).toHaveLength(9);
  });

  test("p3-assess-critic-improve#improve-3: the run's final report by its last write — closed or open; a folder without one, an empty file or a folder of that name has none, and it is no launch", () => {
    const at = new Date(NOW - 60_000);
    const write = (dir: string, text = "# Прогон\n\n## Доказательства\n") => {
      writeFileSync(join(dir, "report.md"), text);
      utimesSync(join(dir, "report.md"), at, at);
    };
    const closed = fixture({ gates: ["integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" })), record: true });
    expect(readRun(closed)).not.toHaveProperty("finalReport");
    write(closed);
    expect(readRun(closed)).toMatchObject({ source: "record", finalReport: "2026-11-16T09:59:00.000Z", launchCount: 4, errors: [] });
    const open = fixture({ record: true });
    write(open);
    expect(readRun(open)).toMatchObject({ source: "live", finalReport: "2026-11-16T09:59:00.000Z" });
    write(open, "");
    expect(readRun(open)).not.toHaveProperty("finalReport");
    rmSync(join(open, "report.md"));
    mkdirSync(join(open, "report.md"));
    expect(readRun(open)).not.toHaveProperty("finalReport");
  });

  test("a launch whose report file is gone is an error of that file", () => {
    const dir = fixture({ launches: [{ id: "p1-map-craft-gone", stage: "p1-map", agent: "fsloop-critic", description: "craft gone", report: null }] });
    expect(readRun(dir).errors).toEqual([{ file: "reports/p1-map-craft-gone.md", cause: "файла нет" }]);
  });
});

describe("readRun — a launch's boot, child launches and agent id; a unit's checks", () => {
  test("launches.md's boot, children and agent id reach the launch as written", () => {
    const dir = fixture({
      launches: [
        { id: "p1-map-craft-actions-bots", stage: "p1-map", agent: "fsloop-critic", description: "craft actions-bots", agentId: "a1b2c3d4e5", boot: 41_250, children: { launches: 2, input: 1_800, output: 22_000, cacheWrite: 90_000, cacheRead: 610_000 }, report: criticReport({ lens: "craft assess", findings: [REAL.craft9] }) },
        { id: "p1-review-critic-code", stage: "p1-review", agent: "fsloop-critic", description: "critic code", report: criticReport({ lens: "code", findings: [REAL.code29] }) },
      ],
    });
    const [craft, code] = readRun(dir).launches;
    expect(craft.agentId).toBe("a1b2c3d4e5");
    expect(craft.boot).toBe(41_250);
    expect(craft.children).toEqual({ launches: 2, input: 1_800, output: 22_000, cacheWrite: 90_000, cacheRead: 610_000 });
    // no agent id written: absent, never guessed
    expect(code).not.toHaveProperty("agentId");
    expect(code.boot).toBe(0);
  });

  test("a launches.md written before the boot and children columns: both absent", () => {
    const legacy = ["| launch | stage | agent | description | model | started | ended | seconds | input | output | cache write | cache read | transcript | report |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|", "| p1-review-critic-code | p1-review | fsloop-critic | critic code | claude-opus-5-5 | — | — | — | 10 | 20 | 30 | 40 | — | reports/p1-review-critic-code.md |", ""].join("\n");
    const dir = fixture({ launches: [], files: { "launches.md": legacy, "reports/p1-review-critic-code.md": criticReport({ lens: "code", findings: [REAL.code29] }) } });
    const [l] = readRun(dir).launches;
    expect(l.id).toBe("p1-review-critic-code");
    expect(l).not.toHaveProperty("boot");
    expect(l).not.toHaveProperty("children");
    expect(l).not.toHaveProperty("agentId");
  });

  test("a unit's checks across its verify, land and debug logs, in the shape the units view reads", () => {
    const dir = fixture({
      units: [
        {
          id: "u1",
          state: "verify",
          title: "actions pages",
          checks: ["1 type-check — exit 0 — 12 s — ", "2 tests — exit 1 — 31 s — 2 failed"],
          logs: { "debug.log": ["1 tests — exit 0 — 20 s — after the fix"], "land.log": ["1 merge — exit 0 — 3 s — "] },
        },
      ],
    });
    const [u] = readRun(dir).units;
    expect(u.checks?.map(({ file, n, label, exit, line, seconds }) => ({ file, n, label, exit, line, seconds }))).toEqual([
      { file: "debug.log.lines", n: 1, label: "tests", exit: 0, line: "20 s — after the fix", seconds: 20 },
      { file: "land.log.lines", n: 1, label: "merge", exit: 0, line: "3 s —", seconds: 3 },
      { file: "verify.log.lines", n: 1, label: "type-check", exit: 0, line: "12 s —", seconds: 12 },
      { file: "verify.log.lines", n: 2, label: "tests", exit: 1, line: "31 s — 2 failed", seconds: 31 },
    ]);
    for (const c of u.checks ?? []) expect(c.endedAt).toBe(new Date(NOW - 10 * 60_000).toISOString());
  });

  test("a unit with no logs carries no checks", () => {
    const dir = fixture({ units: [{ id: "u1", state: "ready", title: "actions pages" }] });
    expect(readRun(dir).units[0].checks).toEqual([]);
  });
});

describe("readRun — a verdict launch's lines as fsl.mjs parses them (code-9)", () => {
  test("each VERDICT line fsl.mjs reads, with its result; a line it leaves unparsed is counted nowhere", () => {
    const dir = join(temp, "verd0001");
    const code = "p1-review-critic-code";
    writeRun(dir, {
      id: "verd0001",
      mtime: NOW,
      now: NOW,
      launches: [
        { id: code, stage: "p1-review", agent: "fsloop-critic", description: "critic code", report: criticReport({ lens: "code", findings: [REAL.code29, REAL.code21] }) },
        { id: "p1-verdict-critic-code-verdict", stage: "p1-verdict", agent: "fsloop-critic", description: "critic code verdict", report: criticReport({ lens: "code verdict", verdict: [`${code}#code-29 resolved — one peer-key function`, `${code}#code-21 partial — one caller still copies it`, "code-21 is now resolved by u1, said in prose"], findings: [] }) },
      ],
    });
    const launch = readRun(dir, { git: () => null }).launches[1];
    expect(launch.verdicts).toEqual([
      { id: `${code}#code-29`, result: "resolved" },
      { id: `${code}#code-21`, result: "partial" },
    ]);
    expect(launch.unparsed.map((u) => u.text)).toEqual(["code-21 is now resolved by u1, said in prose"]);
    expect(readRun(dir, { git: () => null }).launches[0].verdicts).toEqual([]);
  });
});

describe("readRun — the fixture run at the production maximum (craft-8, craft-10)", () => {
  // Folder 40 of the shared fixture root: 97 launches over two passes, one launch running (fixtures/make.ts → maxRun).
  let first = 0;
  const project = PROJECTS.find((p) => (first += p.runs) > 40)?.name ?? "";
  const run = readRun(join(inject("fixtureRoot"), project, ".claude", "fsloop", "runs", runId(40)), { git: () => null });

  test("one launch count where the run is parsed: the 97 recorded and the 1 running", () => {
    expect(run.launches).toHaveLength(97);
    expect(run.running).toHaveLength(1);
    expect(run.launchCount).toBe(98);
  });

  test("a launch name two launches share carries its pass, or its stage when the pass is shared too", () => {
    const name = (finding: string) => run.findings.find((f) => f.id === finding)?.launchName;
    // «code» critics review and assess in both passes: the pass alone does not tell them apart.
    expect(name("p1-review-critic-code#code-6")).toBe("code · проход 1 · ревью");
    expect(name("p2-review-critic-code#code-6")).toBe("code · проход 2 · ревью");
    expect(name("p1-assess-critic-code#code-1")).toBe("code · проход 1 · приёмка");
    expect(run.launches.find((l) => l.id === "p2-assess-critic-runtime")?.name).toBe("runtime · проход 2 · приёмка");
    // «improve» assesses once in each pass: its pass is enough.
    expect(name("p1-assess-critic-improve#improve-1")).toBe("improve · проход 1");
    expect(name("p2-assess-critic-improve#improve-1")).toBe("improve · проход 2");
    // A name no other launch carries stays as it is: «parity» reviews in pass 1 only.
    expect(name("p1-review-critic-parity#parity-1")).toBe("parity");
    expect(run.launches.find((l) => l.id === "p1-map-map")?.name).toBe("карта");
  });

  // The facts the surfaces read: each launch of the maximum spends 900 + its index of input, 40 000 of output, 250 000
  // written to and 3 100 000 read from the cache, 38 000 + its index at boot; the map's 3 children add their own.
  test("the run's spend as summary.json counts it: the launches with their children, and the orchestrator (u3-shape cand-2)", () => {
    expect(run.spend).toEqual({ launches: { input: 94_356, output: 3_941_000, cacheWrite: 24_430_000, cacheRead: 302_150_000, boot: 3_690_656, continuations: 0 }, orchestrator: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 } });
  });

  test("tokens by stage and by agent kind, from the launches the run records (u6-shape cand-1)", () => {
    // p1-verdict: the 55th and 56th launches.
    expect(run.tokens.stage.find((r) => r.key === "p1-verdict")).toEqual({ key: "p1-verdict", launches: 2, spend: { input: 1_909, output: 80_000, cacheWrite: 500_000, cacheRead: 6_200_000 } });
    expect(run.tokens.kind.map((r) => [r.key, r.launches])).toEqual([
      ["карта", 1],
      ["разведка", 1],
      ["критик", 53],
      ["исполнитель", 42],
    ]);
    expect(run.tokens.kind[0].spend).toEqual({ input: 3_300, output: 101_000, cacheWrite: 430_000, cacheRead: 4_550_000 });
  });

  test("the passes as passes.md records them (design-check cand-1)", () => {
    expect(run.passes).toEqual([{ pass: 1, taken: 60, outcome: "next", why: "60 critical and major above the bar" }]);
  });
});

describe("readRun — the agents' models (surfaces/models.md → CONTRACT)", () => {
  const launch = (k: number, start: string, model: string) => ({ id: `p1-units-u${k}-implement`, stage: "p1-units", agent: "fsloop-implement", description: `u${k} implement`, model, startedAt: start, report: implementReport({ changed: ["a.ts"] }) });
  const launches = [launch(1, "2026-11-16T07:00:00Z", "claude-opus-5-5"), launch(2, "2026-11-16T08:10:00Z", "claude-sonnet-5-5")];

  test("models.json's choice, the default from the agent, the launch it applied from", () => {
    const dir = fixture({ launches, files: { "models.json": JSON.stringify({ version: 1, roles: { "fsloop-implement": { model: "sonnet", at: "2026-11-16T08:00:00Z" } } }) } });
    const implementer = readRun(dir).models.roles[0];
    expect(implementer).toMatchObject({ key: "fsloop-implement", word: "исполнитель", default: "opus", choice: { model: "sonnet", at: "2026-11-16T08:00:00Z" }, launches: 2, byModel: { opus: 1, sonnet: 1 }, missed: null });
    expect(implementer.applied).toEqual({ id: "p1-units-u2-implement", name: "u2 · исполнитель", model: "claude-sonnet-5-5", startedAt: "2026-11-16T08:10:00Z" });
  });

  test("no models.json: every role on its default; one that cannot be read is the models' own error, never a run error", () => {
    expect(readRun(fixture({ launches })).models).toMatchObject({ error: null, roles: expect.arrayContaining([expect.objectContaining({ key: "fsloop-implement", choice: null })]) });
    const broken = readRun(fixture({ launches, files: { "models.json": "{" } }));
    expect(broken.models.error).toEqual(expect.any(String));
    expect(broken.models.roles.every((r) => r.choice === null)).toBe(true);
    expect(broken.errors.map((e) => e.file)).not.toContain("models.json");
  });

  test("craft-5: a fast run — every role, and the reviews A and B, on the family common.md's `Fast:` line names (fast.md → The session); without the line, or with a word it may not hold, the agents' own", () => {
    const defaults = (dir: string) => {
      const { models, critics } = readRun(dir);
      return { roles: models.roles.map((r) => r.default), fast: models.fast, reviews: critics.abDefault };
    };
    expect(defaults(withHead("Fast: fable"))).toEqual({ roles: Array(8).fill("fable"), fast: "fable", reviews: "fable" });
    expect(defaults(withHead("Fast: opus"))).toEqual({ roles: Array(8).fill("opus"), fast: "opus", reviews: "opus" });
    const own = { roles: ["opus", "opus", "opus", "sonnet", "opus", "sonnet", "opus", "sonnet"], fast: undefined, reviews: "sonnet" };
    expect(defaults(fixture())).toEqual(own);
    expect(defaults(withHead("Fast: turbo"))).toEqual(own);
  });

  test("craft-5: in a fast run the operator's own choice outranks the family (run.md → Models), and reviews on the family are no mismatch", () => {
    const files = {
      "models.json": JSON.stringify({ version: 1, roles: { "fsloop-implement": { model: "sonnet", at: "2026-11-16T07:30:00Z" } } }),
      "critics.json": JSON.stringify({ version: 1, lenses: {}, assessments: { B: { mode: "off", model: null, at: "2026-11-16T06:30:00Z" } } }),
    };
    const craft = { id: "p1-map-craft-shell", stage: "p1-map", agent: "fsloop-critic", description: "craft shell", startedAt: "2026-11-16T07:00:00Z", children: { launches: 1, input: 10, output: 900, cacheWrite: 30_000, cacheRead: 400_000, models: ["claude-fable-5-2"] }, report: criticReport({ lens: "craft assess" }) };
    const { models, critics } = readRun(withHead("Fast: fable", { launches: [...launches, craft], files }));
    expect(models.roles[0]).toMatchObject({ default: "fable", choice: { model: "sonnet" }, applied: { id: "p1-units-u2-implement" }, missed: null });
    expect(critics.assessments.map((a) => a.missed)).toEqual([null, null]);
  });
});

describe("readRun — the critics (surfaces/critics.md → CONTRACT)", () => {
  const craft = { id: "p1-map-craft-shell", stage: "p1-map", agent: "fsloop-critic", description: "craft shell", startedAt: "2026-11-16T07:00:00Z", children: { launches: 2, input: 10, output: 900, cacheWrite: 30_000, cacheRead: 400_000, models: ["claude-sonnet-5-5", "claude-sonnet-5-5"] }, report: criticReport({ lens: "craft assess" }) };

  test("critics.json's choices, the locks fsl.mjs built (N 2, no source), the launches with their sub-agents' models", () => {
    const dir = fixture({ launches: [craft], files: { "critics.json": JSON.stringify({ version: 1, lenses: { "review.runtime": { run: false, at: "2026-11-16T08:00:00Z" } }, assessments: { B: { mode: "off", model: null, at: "2026-11-16T06:30:00Z" } } }) } });
    const { critics, launches } = readRun(dir);
    expect(launches[0].children?.models).toEqual(["claude-sonnet-5-5", "claude-sonnet-5-5"]);
    expect(critics.lenses.find((r) => r.key === "review.runtime")).toMatchObject({ choice: { run: false, at: "2026-11-16T08:00:00Z" }, locked: null, never: null });
    expect(critics.lenses.find((r) => r.key === "review.code")?.locked).toBe("review-gate");
    expect(critics.lenses.find((r) => r.key === "assess.improve")?.locked).toBe("next-pass");
    expect(critics.lenses.find((r) => r.key === "review.parity")?.never).toBe("no-source");
    expect(critics.lenses[0]).toMatchObject({ key: "map.craft-assess", launches: 1 });
    // B off, A isolated on the default sonnet: sub-agents ran, on sonnet — no mismatch
    expect(critics.assessments[1]).toMatchObject({ key: "B", applied: { id: "p1-map-craft-shell" }, missed: null });
    expect(critics.abDefault).toBe("sonnet");
    expect(critics.spend).toEqual({ assessments: 2, tokens: { input: 10, output: 900, cacheWrite: 30_000, cacheRead: 400_000 } });
  });

  test("a running critic is keyed by the stage the run is in: a blind assessment at p1-assess under Assess's row, not Map's (code-5)", () => {
    const projects = join(temp, "config-critics", "projects");
    const session = "5e550000-0000-4000-8000-0000000000c5";
    const dir = fixture({ sessions: [session] });
    writeTranscript(projects, "C--proj", session, NOW - 60_000);
    writeRunningLaunch(projects, "C--proj", session, dir, { agentId: "abc0c5", description: "craft shell", agent: "fsloop-critic", startedAt: NOW - 5 * 60_000, lastAt: NOW - 30_000 });
    writeRecord(dir, NOW, projects);
    const run = readRun(dir);
    expect(run.now?.stage).toBe("p1-assess");
    expect(run.critics.lenses.find((r) => r.key === "assess.craft-assess")?.running.map((r) => r.startedAt)).toEqual([new Date(NOW - 5 * 60_000).toISOString()]);
    expect(run.critics.lenses.find((r) => r.key === "map.craft-assess")?.running).toEqual([]);
  });

  test("a critics.json that cannot be read is the critics' own error, never a run error", () => {
    const broken = readRun(fixture({ launches: [craft], files: { "critics.json": "{" } }));
    expect(broken.critics.error).toEqual(expect.any(String));
    expect(broken.critics.lenses.every((r) => r.choice === null)).toBe(true);
    expect(broken.errors.map((e) => e.file)).not.toContain("critics.json");
  });
});

describe("readRun — a design check's conventions read whole (f24: assess craft-3, verdict-2 cand-2)", () => {
  // Known answer: tga a098a7d4 reports/p1-decompose-design-check.md, items 3, 5, 9, 10 and 11, verbatim. Its stored
  // run.json kept only «Тулбар:», «Пустое состояние таблицы:» and «Подтверждение — решает `confirmMode`:» (an older
  // block parser); fsl.mjs today joins the sub-items with «; ».
  const ITEMS = [
    "Ход идущего пакета — один факт шапки «<обработано> из <всего> · <работа>». Когда есть сбои, часть «· N без итога» стоит отдельно. Счётчик — кнопка к строкам пакета. После «Остановить» — «доходят N». На весь продукт одна функция текста; разделы не пишут свою — `src/shared/proxy-checks.ts:44` (`batchProgressText`), `src/lib/pass-progress.ts:18` — `ux 5`, `ui` → Page chrome, `code` → No duplication",
    [
      "Подтверждение — решает `confirmMode`:",
      "  - Разрушающее действие (удаляет, снимает, останавливает, чистит очередь, стирает) вне модального окна → `ConfirmDialog`: заголовок — глагол над объектом; описание — по фразе на каждую потерю с числами сервера; кнопка повторяет глагол. Пока число потерь считается, подтверждение заблокировано с причиной «Считаем…». Если счёт сорвался, подтверждение доступно со словами «сколько — неизвестно».",
      "  - Внутри модального окна → взвод на месте; строка потери видна под кнопкой, а не только в подсказке.",
      '  - Тратит, но ничего не уничтожает (запуск, проверка, проба, постановка) → взвод на месте: `armedVariant="default"` или пункт меню строки `arm: { label }` со счётом; никогда не подменю.',
      "  - Необратимое во внешней системе (передача владения) → всегда с условиями, даже для одной строки, шагом того же окна.",
      "  — `src/components/confirm-button.tsx:73`, `src/web/chats/launcher/launch-page.tsx:413` (диалог), `:382` (взвод), `src/web/chats/launcher/page.tsx:240` (взвод в меню строки), `src/components/confirm-dialog.tsx:131` (`blocked`) — `ui` → Destructive action, `ux 4`, `ux 7`",
    ].join("\n"),
    [
      "Тулбар:",
      "  - Закреплены только: поиск (`pinned flexible`), главное действие страницы с текстом (`pinned primary separated`) и, пока идёт пакет, его «Остановить» (`pinned primary`).",
      "  - «Вид» и самый частый фильтр — `sticky`; остальные фильтры — обычные пункты.",
      "  - Настройки, экспорт и редакторы списков — обычные пункты в одном меню («Списки ▾»); они сворачиваются первыми.",
      "  - Факты, которые на 1280 не помещаются рядом с минимальной шириной тулбара, переходят в `PageFactsRow`; без фактов эта строка не рисуется.",
      "  - Тест упаковки на 1280 со всеми фактами, которые страница может поднять разом.",
      "  — `src/components/toolbar/pack-toolbar-items.ts:55`, `src/web/proxies/page.tsx:642`, `src/web/bots/manager/page.tsx:252` (`ListsMenu`), `src/components/page-facts-row.tsx:7` — `table #14`, `ui` → Page chrome, `ui` → Widths",
    ].join("\n"),
    "Главное действие страницы — кнопка с текстом, а не квадратная иконка («Пригласить», «Добавить сервер», «Импортировать») — `src/web/proxies/page.tsx:642` — `ui` → Widths, `ux 0`",
    [
      "Пустое состояние таблицы:",
      "  - «Ещё нет»: заголовок говорит, чего нет; одно-два предложения о настоящей причине (молчит фоновый сервис, нет аккаунтов, не было работы за период) и шаг `DataTableEmptyStep` — ссылка туда, где это создают. Без «ещё не подключено».",
      "  - «Отфильтровано»: заголовок называет активные фильтры, кнопка «Сбросить фильтры»; только когда фильтр или поиск правда заданы.",
      "  - «Нет права» — `NoObjectAccess`.",
      "  - Сбой загрузки — не пустое состояние, а ошибка с причиной и «Повторить» на месте таблицы.",
      "  — `src/web/actions/bots-page.tsx:457`, `src/web/notifications/page.tsx:148`, `src/components/table/data-table-empty.tsx:51` — `ui` → Empty states, `ux 1`",
    ].join("\n"),
  ];
  const CLOSED = ["p1-map", "p1-spike", "p1-decompose", "p1-units", "p1-review", "p1-fix", "p1-verdict", "integrate", "finish"].map((stage) => ({ stage, green: true, at: "2026-11-16T09:00:00Z" }));
  const designRun = (record: boolean) => fixture({ launches: [{ id: "p1-decompose-design-check", stage: "p1-decompose", agent: "fsloop-critic", description: "design check", report: criticReport({ lens: "design", conventions: ITEMS }) }], findings: {}, ...(record ? { gates: CLOSED, record: true } : {}) });
  /** run.json as a098a7d4 stores it: every item cut at its dangling colon. */
  const asStored = (dir: string) => {
    const path = join(dir, "run.json");
    const json = JSON.parse(readFileSync(path, "utf8"));
    const block = json.launches[0].block.CONVENTIONS;
    block.items = block.items.map((t: string) => t.replace(/:;[\s\S]*$/, ":"));
    writeFileSync(path, JSON.stringify(json));
    return dir;
  };
  // Written by hand from the report's lines: the pattern, the solution its list kept, the places, the rule.
  const TOOLBAR = {
    pattern: "Тулбар",
    solution: [
      "- Закреплены только: поиск (`pinned flexible`), главное действие страницы с текстом (`pinned primary separated`) и, пока идёт пакет, его «Остановить» (`pinned primary`).",
      "- «Вид» и самый частый фильтр — `sticky`; остальные фильтры — обычные пункты.",
      "- Настройки, экспорт и редакторы списков — обычные пункты в одном меню («Списки ▾»); они сворачиваются первыми.",
      "- Факты, которые на 1280 не помещаются рядом с минимальной шириной тулбара, переходят в `PageFactsRow`; без фактов эта строка не рисуется.",
      "- Тест упаковки на 1280 со всеми фактами, которые страница может поднять разом.",
    ].join("\n"),
    example: "`src/components/toolbar/pack-toolbar-items.ts:55`, `src/web/proxies/page.tsx:642`, `src/web/bots/manager/page.tsx:252` (`ListsMenu`), `src/components/page-facts-row.tsx:7`",
    rule: "`table #14`, `ui` → Page chrome, `ui` → Widths",
  };
  const CONFIRM = {
    pattern: "Подтверждение",
    solution: [
      "решает `confirmMode`:",
      "- Разрушающее действие (удаляет, снимает, останавливает, чистит очередь, стирает) вне модального окна → `ConfirmDialog`: заголовок — глагол над объектом; описание — по фразе на каждую потерю с числами сервера; кнопка повторяет глагол. Пока число потерь считается, подтверждение заблокировано с причиной «Считаем…». Если счёт сорвался, подтверждение доступно со словами «сколько — неизвестно».",
      "- Внутри модального окна → взвод на месте; строка потери видна под кнопкой, а не только в подсказке.",
      '- Тратит, но ничего не уничтожает (запуск, проверка, проба, постановка) → взвод на месте: `armedVariant="default"` или пункт меню строки `arm: { label }` со счётом; никогда не подменю.',
      "- Необратимое во внешней системе (передача владения) → всегда с условиями, даже для одной строки, шагом того же окна.",
    ].join("\n"),
    example: "`src/components/confirm-button.tsx:73`, `src/web/chats/launcher/launch-page.tsx:413` (диалог), `:382` (взвод), `src/web/chats/launcher/page.tsx:240` (взвод в меню строки), `src/components/confirm-dialog.tsx:131` (`blocked`)",
    rule: "`ui` → Destructive action, `ux 4`, `ux 7`",
  };
  // A solution that holds « — » itself: the places and the rule are the line's last two parts.
  const PROGRESS = {
    pattern: "Ход идущего пакета",
    solution: "один факт шапки «<обработано> из <всего> · <работа>». Когда есть сбои, часть «· N без итога» стоит отдельно. Счётчик — кнопка к строкам пакета. После «Остановить» — «доходят N». На весь продукт одна функция текста; разделы не пишут свою",
    example: "`src/shared/proxy-checks.ts:44` (`batchProgressText`), `src/lib/pass-progress.ts:18`",
    rule: "`ux 5`, `ui` → Page chrome, `code` → No duplication",
  };
  const parts = (run: ReturnType<typeof readRun>) => run.conventions.map(({ pattern, solution, example, rule }) => ({ pattern, solution, example, rule }));

  test("a closed run whose run.json cut a convention at its dangling colon reads it whole from the design check's report", () => {
    const run = readRun(asStored(designRun(true)));
    expect(run.source).toBe("record");
    const read = parts(run);
    expect(read[1]).toEqual(CONFIRM);
    expect(read[2]).toEqual(TOOLBAR);
    expect(read[4].pattern).toBe("Пустое состояние таблицы");
    expect(read[4].solution?.split("\n")).toHaveLength(4);
    expect(read[4].rule).toBe("`ui` → Empty states, `ux 1`");
    expect(read[0]).toEqual(PROGRESS);
    expect(read[3]).toEqual({ pattern: "Главное действие страницы", solution: "кнопка с текстом, а не квадратная иконка («Пригласить», «Добавить сервер», «Импортировать»)", example: "`src/web/proxies/page.tsx:642`", rule: "`ui` → Widths, `ux 0`" });
    expect(run.conventions.map((c) => c.n)).toEqual([1, 2, 3, 4, 5]);
  });

  test("an open run parsed live, its sub-items joined by «; », reads the same conventions — never a sub-item as the pattern", () => {
    const run = readRun(designRun(false));
    expect(run.source).toBe("live");
    const read = parts(run);
    expect(read[1]).toEqual(CONFIRM);
    expect(read[2]).toEqual(TOOLBAR);
    expect(read[0]).toEqual(PROGRESS);
  });

  test("a dangling convention whose report is gone stays as recorded: its lead, nothing guessed after it", () => {
    const dir = asStored(designRun(true));
    rmSync(join(dir, "reports", "p1-decompose-design-check.md"));
    const toolbar = readRun(dir).conventions[2];
    expect(toolbar).toMatchObject({ text: "Тулбар:", pattern: null, solution: null, example: null, rule: null });
  });
});

describe("readRun — the journal in its own order (verdict-2 cand-3)", () => {
  test("entries come by their number whatever order journal.md lists them in, so every reader agrees on #", () => {
    const journal = [
      { n: 3, stage: "p1-review", question: "Take code-21?", decision: "later", why: "see u7" },
      { n: 1, stage: "p1-map", question: "Route?", decision: "worktree", why: "many pages" },
      { n: 2, stage: "p1-map", question: "K?", decision: "3", why: "three pages" },
    ];
    expect(readRun(fixture({ journal })).journal.map((e) => e.n)).toEqual(["1", "2", "3"]);
  });

  test("p2-verdict-critic-code-verdict-2#code-1: the server is the one owner of the order — «j10» after «j9», by number and not by text, a number written with its letter too", () => {
    const row = (n: string | number) => ({ n: n as number, stage: "p1-map", question: `Q ${n}?`, decision: "d", why: "w" });
    expect(readRun(fixture({ journal: [row(10), row(9), row(1)] })).journal.map((e) => e.n)).toEqual(["1", "9", "10"]);
    expect(readRun(fixture({ journal: [row("j10"), row("j9")] })).journal.map((e) => e.n)).toEqual(["j9", "j10"]);
  });
});

describe("readRun — the run's own bar (common.md → Bar:, code-48)", () => {
  // this run's own head line, verbatim (fsloop a64b4978 common.md)
  const BAR = "Bar: blind craft assess per surface (shell, Находки, Юниты, Отчёты, Соглашения, Журнал) on real-root dark frames at 1440×900 and 900×900 — critique ≥ 36/40, audit ≥ 18/20, no P0/P1 (j5)";

  test("a run that records its bar carries each scale's floor and its maximum", () => {
    expect(readRun(withHead(BAR)).bar).toEqual({ audit: { min: 18, max: 20 }, critique: { min: 36, max: 40 } });
  });

  test("a run with no Bar: line, or one that names no score of either scale, has none — never a guessed 90 %", () => {
    expect(readRun(fixture()).bar).toBeNull();
    expect(readRun(withHead("Bar: the owner reads the result")).bar).toBeNull();
    expect(readRun(withHead("Bar: audit ≥ 18/20")).bar).toBeNull();
  });
});
