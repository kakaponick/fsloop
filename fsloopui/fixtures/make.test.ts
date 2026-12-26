import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { MAKE_NOW } from "./global-setup.ts";
import { livenessOf } from "../shared/liveness.ts";
import { cardOf, lastWriteOf } from "../server/card.ts";
import { discover } from "../server/discover.ts";
import { startServer } from "../server/main.ts";
import { readRun } from "../server/run.ts";
import { targetsOf, walkRun, type Walk } from "../server/walk.ts";
import { ENV_PLANTED, ENV_PROJECTS, makeFixtureRoot, runId, unitCommits, writeEnv } from "./make.ts";

describe("unitCommits", () => {
  test("code-6 · a commit's Fsloop-Closes trailer names every id the brief's «## Closes» names, two on one line too — the set the record's unit closes", () => {
    const brief = ["Kind: full", "", "## Closes", "", "- p1-review-critic-code#code-1, p1-review-critic-code#code-2", "- p1-review-critic-craft#craft-3", ""].join("\n");
    const [commit] = unitCommits({ id: "c0de0006", mtime: MAKE_NOW, now: MAKE_NOW, units: [{ id: "u1", state: "committed", brief }] });
    expect(commit.message.split("\n").filter((l) => l.startsWith("Fsloop-Closes:"))).toEqual(["Fsloop-Closes: p1-review-critic-code#code-1 p1-review-critic-code#code-2 p1-review-critic-craft#craft-3"]);
  });
});

const NOW = MAKE_NOW;
/** Six hours: the age past which the fixture root's open runs are «long silent». */
const LONG_SILENT = 6 * 60 * 60_000;
// The whole root at NOW, written by makeFixtureRoot once in the global setup (fixtures/global-setup.ts), not in this
// file's hook; the global setup removes it after the run. This file is its only reader and writes it again last.
const root = inject("makeFixtureRoot");

/** Every file under the root with its content hash and mtime: equal for two equal roots. */
function snapshot(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else out.push(`${relative(dir, p)} ${Math.round(s.mtimeMs)} ${createHash("sha1").update(readFileSync(p)).digest("hex")}`);
    }
  };
  walk(dir);
  return out;
}

describe("writeEnv — the agent's environment, as this machine measured it (surfaces/env.md → RANGES)", () => {
  const temp = mkdtempSync(join(tmpdir(), "fsloopui-make-env-"));
  afterAll(() => rmSync(temp, { recursive: true, force: true }));
  const home = join(temp, "home");
  const projects = join(temp, "dev");
  const made = writeEnv({ home, projects, now: NOW });
  const P = (...p: string[]) => join(projects, ...p);

  test("impeccable and fsloop behind links in ~/.claude/skills; the account reaches fsloop two hops deep", () => {
    expect(lstatSync(join(home, ".claude", "skills", "impeccable")).isSymbolicLink()).toBe(true);
    expect(realpathSync(join(home, ".claude", "skills", "impeccable"))).toBe(realpathSync(join(home, ".agents", "skills", "impeccable")));
    const accountFsloop = join(made.account, "skills", "fsloop");
    expect(lstatSync(accountFsloop).isSymbolicLink()).toBe(true);
    expect(lstatSync(join(home, ".claude", "skills", "fsloop")).isSymbolicLink()).toBe(true);
    expect(realpathSync(accountFsloop)).toBe(realpathSync(P("fsloop", "skills", "fsloop")));
  });

  test("four projects carry an older impeccable; settings.local.json registers a script that does not exist; one plugin is off", () => {
    for (const name of ["shop", "bots", "admin", "trigger"]) expect(readFileSync(P(name, ".claude", "skills", "impeccable", "scripts", "VERSION"), "utf8").trim()).toBe("0.1.14");
    expect(readFileSync(join(home, ".agents", "skills", "impeccable", "scripts", "VERSION"), "utf8").trim()).toBe("0.1.16");
    const local = readFileSync(join(home, ".claude", "settings.local.json"), "utf8");
    expect(local).toContain("skills/impeccable/scripts/hook.mjs");
    expect(existsSync(join(home, ".agents", "skills", "impeccable", "scripts", "hook.mjs"))).toBe(false);
    const settings = JSON.parse(readFileSync(join(home, ".claude", "settings.json"), "utf8"));
    expect(settings.enabledPlugins).toMatchObject({ "mattpocock-skills@mattpocock": true, "claude-md-management@claude-plugins-official": false });
    // every project holds a run folder, so the server finds it
    for (const name of ENV_PROJECTS) expect(readdirSync(P(name, ".claude", "fsloop", "runs")).length).toBeGreaterThan(0);
  });

  test("each planted value lies where a real machine keeps its secrets, and nowhere it may be served from unmasked", () => {
    expect(readFileSync(join(home, ".claude", ".credentials.json"), "utf8")).toContain(ENV_PLANTED.credentials);
    expect(readFileSync(join(home, ".claude.json"), "utf8")).toContain(ENV_PLANTED.claudeJson);
    expect(readFileSync(join(home, ".secrets", "api.env"), "utf8")).toContain(ENV_PLANTED.secrets);
    expect(readFileSync(join(home, ".claude", "settings.json"), "utf8")).toContain(ENV_PLANTED.settingsEnv);
    expect(readFileSync(join(home, ".claude", "skills", "notes", "README.md"), "utf8")).toContain(ENV_PLANTED.skAnt);
    // no token shape whole in the tree's own text: each is built at run time
    const source = readFileSync(join(import.meta.dirname, "make.ts"), "utf8");
    for (const v of [ENV_PLANTED.skAnt, ENV_PLANTED.ghp]) expect(source).not.toContain(v);
  });

  test("every file it writes is dated now", () => {
    expect(statSync(join(home, ".claude", "skills", "find-skills", "SKILL.md")).mtimeMs).toBe(NOW);
    expect(statSync(P("fsloop", "skills", "fsloop", "SKILL.md")).mtimeMs).toBe(NOW);
  });
});

describe("makeFixtureRoot", () => {
  let runs: ReturnType<typeof discover>;
  let models: ReturnType<typeof readRun>[];
  let walks: (Walk | null)[];
  let first: string[];
  beforeAll(async () => {
    runs = discover([root]);
    models = runs.map((r) => readRun(r.dir, { git: () => null }));
    // Each run walked as the server's tick walks it: what its card's last write is read from.
    walks = await Promise.all(models.map((run) => walkRun(run.dir, targetsOf(run))));
    first = snapshot(root);
  });
  const lastWrite = (run: ReturnType<typeof readRun>) => lastWriteOf(run, walks[models.indexOf(run)] as Walk);

  test("5 projects, 63 run folders", () => {
    expect(new Set(runs.map((r) => r.project))).toEqual(new Set(["shop", "fsloop", "bots", "admin", "trigger"]));
    expect(runs).toHaveLength(63);
  });

  test("3 live, 4 open and long silent, 53 closed, 3 without run.json — liveness from mtimes set by now", () => {
    const states = models.map((run) => {
      const l = livenessOf(lastWrite(run), NOW, { closed: run.closed === true });
      // the fixture's long-silent runs: silent for 6 hours or more — the fixture's own shape, no state of the product
      return run.recorded ? l.state + (l.state === "silent" && l.age !== null && l.age >= LONG_SILENT ? "-long" : "") : "unrecorded";
    });
    const tally = (s: string) => states.filter((x) => x === s).length;
    expect({ working: tally("working"), silentLong: tally("silent-long"), closed: tally("closed"), unrecorded: tally("unrecorded") }).toEqual({ working: 3, silentLong: 4, closed: 53, unrecorded: 3 });
  });

  const maximum = () => {
    const max = models.filter((r) => r.findings.length > 700);
    expect(max).toHaveLength(1);
    return max[0];
  };

  test("the maximum run holds 723 findings of every source and lens", () => {
    const max = maximum();
    expect(max.findings).toHaveLength(723);
    expect(new Set(max.findings.map((f) => f.source))).toEqual(new Set(["critic", "candidate", "open", "own"]));
    expect(new Set(max.findings.map((f) => f.lens).filter(Boolean))).toEqual(new Set(["craft", "standards", "runtime", "parity", "improve", "spec"]));
  });

  test("the maximum run holds 42 units across 2 passes, 97 launches, 1 running", () => {
    const max = maximum();
    expect(max.units).toHaveLength(42);
    expect(new Set(max.units.map((u) => u.pass))).toEqual(new Set([1, 2]));
    expect(max.launches).toHaveLength(97);
    expect(max.running).toHaveLength(1);
  });

  test("the maximum run holds 143 journal rows and 26 conventions", () => {
    const max = maximum();
    expect(max.journal).toHaveLength(143);
    expect(max.conventions).toHaveLength(26);
  });

  test("improve-16: the maximum run's goal has the longest real goal's shape, 8 617 characters over 50 lines; its frames span both passes", () => {
    const max = maximum();
    expect(max.goal).toHaveLength(8617);
    expect(max.goal?.split("\n")).toHaveLength(50);
    expect(new Set(max.frames.map((f) => f.slice(0, 3)))).toEqual(new Set(["p1-", "p2-"]));
  });

  test("improve-16: no goal line of any run ends inside a word — each ends a clause, as written goals do", () => {
    const cut = models.flatMap((run) => (run.goal ?? "").split("\n").filter((line) => line.trim() && !/[.;:!?»)]$/.test(line.trimEnd())).map((line) => `${run.id}: …${line.slice(-30)}`));
    expect(cut).toEqual([]);
  });

  test("improve-16: one open silent run also waits for the user", () => {
    const waiting = runs.flatMap((r, i) => {
      const run = models[i];
      const silent = livenessOf(lastWrite(run), NOW, { closed: run.closed === true }).state === "silent";
      const card = cardOf({ key: r.key, project: r.project, run, lastWriteAt: null });
      return silent && (card.blocked.length > 0 || card.redGate) ? [{ key: r.key, blocked: card.blocked }] : [];
    });
    expect(waiting).toHaveLength(1);
    expect(waiting[0].blocked[0].why).toMatch(/^waits for the user — /);
  });

  test("improve-16: a report of admin/a5b5ec85 other than p1-review-critic-craft carries three top-level headings, so the reader draws an outline", () => {
    const max = maximum();
    const outlined = max.launches.flatMap((l) => {
      const text = l.report ? readFileSync(join(max.dir, l.report), "utf8") : "";
      const levels = [...text.matchAll(/^(#{1,6}) \S/gm)].map((m) => m[1].length);
      const top = Math.min(...levels);
      return levels.filter((n) => n === top).length >= 3 ? [l.id] : [];
    });
    expect(outlined.filter((id) => id !== "p1-review-critic-craft")).not.toEqual([]);
  });

  test("improve-16: every committed unit carries its commit in the record the server reads", () => {
    // as the server reads it: run.json for a closed run, a live parse with git for an open one
    const read = runs.map((r) => readRun(r.dir));
    const committed = read.flatMap((run) => run.units.filter((u) => u.state === "committed").map((u) => ({ run: run.id, unit: u.id, commits: u.commits.length, ofRun: run.commits })));
    expect(committed.length).toBeGreaterThan(80);
    expect(committed.filter((c) => c.commits === 0 || !c.ofRun)).toEqual([]);
    const max = read.find((run) => run.id === "a5b5ec85");
    expect(max?.commits).toBe(30);
  });

  test("kept for the frames and the end-to-end check: admin/a5b5ec85 with u22 committed, u23 blocked and p1-review-critic-craft; shop/37d5a31e and shop/a49bc6c7 open and silent", () => {
    const at = (key: string) => models[runs.findIndex((r) => r.key === key)];
    const max = at("admin/a5b5ec85");
    expect([max.findings.length, max.units.length, max.journal.length]).toEqual([723, 42, 143]);
    expect(max.units.find((u) => u.id === "u22")?.state).toBe("committed");
    expect(max.units.find((u) => u.id === "u23")?.state).toBe("blocked");
    expect(max.launches.map((l) => l.id)).toContain("p1-review-critic-craft");
    for (const key of ["shop/37d5a31e", "shop/a49bc6c7"]) {
      const run = at(key);
      expect(livenessOf(lastWrite(run), NOW, { closed: run.closed === true }).state).toBe("silent");
    }
  });

  test("the maximum run waits on a red gate and a blocked unit", () => {
    const card = cardOf({ key: "k", project: "admin", run: maximum(), lastWriteAt: null });
    expect(card.redGate?.problems).toEqual(["p2-assess-critic-code#code-2 has no decision row"]);
    expect(card.blocked.map((b) => b.id)).toEqual(["u23"]);
  });

  test("one empty init run", () => {
    const init = models.filter((r) => r.mode === "init");
    expect(init).toHaveLength(1);
    expect(init[0]).toMatchObject({ launches: [], findings: [], units: [], closed: false });
  });

  test("improve-1 · two closed runs that did not meet their goal say why without a goal line: one pushed, its production check degraded; one whose push a held finding, among those left standing, stopped", () => {
    const at = (key: string) => models[runs.findIndex((r) => r.key === key)];
    const degraded = at(`shop/${runId(10)}`);
    expect(degraded.closed).toBe(true);
    expect(degraded.outcome).toEqual({ pushed: true, goalMet: false, held: [], deploy: { verdict: "degraded", line: "the deploy is healthy, but I could not confirm that `/settings` renders, because it redirects to login." } });
    const held = at(`shop/${runId(5)}`);
    expect(held.closed).toBe(true);
    expect(held.outcome).toEqual({ pushed: false, goalMet: false, held: ["p1-review-critic-code#code-2"] });
    expect(held.findings.find((f) => f.id === "p1-review-critic-code#code-2")).toMatchObject({ severity: "major", status: "open" });
    // the goals met and unmet over the root stay as they were: the two were unmet by a push that failed
    const closed = models.filter((r) => r.closed);
    expect([closed.filter((r) => r.outcome?.goalMet).length, closed.filter((r) => r.outcome?.goalMet === false).length]).toEqual([45, 8]);
  });

  test("u13 · the agents' models: an open run with two roles chosen — one applied, one missed — and a closed run with one", () => {
    const at = (key: string) => models[runs.findIndex((r) => r.key === key)];
    // folder 24, the live run of «fsloop»: its craft critics are «dialogs» and «roles», an hour after its start
    const open = at(`fsloop/${runId(24)}`).models;
    expect(open.error).toBeNull();
    expect(open.roles.filter((r) => r.choice).map((r) => [r.key, r.choice?.model, r.applied?.name ?? null, r.missed?.family ?? null])).toEqual([
      ["fsloop-implement", "opus", "u1 · исполнитель", null],
      // verdict craft-1 (f19): «craft · dialogs» is the launch that went on opus, so the haiku choice applies from none yet
      ["fsloop-critic", "haiku", null, "opus"],
    ]);
    const closed = at(`shop/${runId(0)}`);
    expect(closed.closed).toBe(true);
    expect(closed.models.roles.filter((r) => r.choice).map((r) => [r.key, r.choice?.model, r.applied?.name ?? null, r.missed])).toEqual([["fsloop-critic", "opus", "code", null]]);
  });

  test("u14 · the critics: an open run with one lens off and applied, one off yet launched, A/B changed — and a closed run with one", () => {
    const at = (key: string) => models[runs.findIndex((r) => r.key === key)];
    const open = at(`fsloop/${runId(24)}`).critics;
    expect(open.error).toBeNull();
    const chosen = open.lenses.filter((r) => r.choice).map((r) => [r.key, r.applied?.kind === "stage" ? r.applied.stage : null, r.missed?.name ?? null]);
    expect(chosen).toEqual([
      ["map.craft-assess", null, "craft · schedules"],
      ["decompose.design", "p1-decompose", null],
    ]);
    expect(open.assessments.map((a) => [a.key, a.choice?.mode, a.applied?.name ?? null, a.missed])).toEqual([
      ["A", "inline", "craft · dialogs", null],
      ["B", "off", "craft · dialogs", null],
    ]);
    // the live run of «fsloop» has N 2 and no source: its locks came from fsl.mjs build. Pass 1 leaves two candidates
    // (p1-map-craft-dialogs#cand-1, p1-map-craft-schedules#cand-1) for pass 2, so gate p1-assess neither asks for nor
    // allows the improvement search, and pass 2 is the last: no Assess launches it, and `criticLocks` shuts it as
    // «unasked» (runtime-3) — the page reads that reason, it infers none (u21 improve-6)
    expect(open.lenses.find((r) => r.key === "assess.improve")).toMatchObject({ locked: null, never: "unasked" });
    expect(open.lenses.find((r) => r.key === "review.parity")?.never).toBe("no-source");
    const closed = at(`shop/${runId(0)}`).critics;
    expect(closed.lenses.filter((r) => r.choice).map((r) => [r.key, r.applied?.kind === "stage" ? r.applied.stage : null, r.skipped])).toEqual([["review.runtime", "p1-review", 1]]);
  });

  test("the server answers /api/runs with the 63 cards, bound to 127.0.0.1 only", async () => {
    const s = await startServer({ roots: [root], port: 0, intervalMs: 60_000 });
    try {
      expect((s.server.address() as { address: string }).address).toBe("127.0.0.1");
      const body = await (await fetch(`${s.url}api/runs`)).json();
      expect(body.list).toHaveLength(63);
    } finally {
      await s.close();
    }
  });

  // Last: it writes the root again.
  test("is deterministic: the same now writes the same folders", () => {
    // One folder of each kind, written again at the same place (the record names its paths): the maximum (40),
    // live (24), live through its transcript (30), long silent (3), the empty init (60), closed (0), without run.json (7, 33, 55).
    makeFixtureRoot(root, { now: NOW, only: [0, 3, 7, 24, 30, 33, 40, 55, 60] });
    const second = snapshot(root);
    expect(second.length).toBeGreaterThan(250);
    expect(first.filter((line) => second.includes(line))).toEqual(second);
  });
});
