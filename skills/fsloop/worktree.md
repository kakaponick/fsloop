# fsloop — worktrees and lanes

Read at bootstrap in the worktree mode, and for `/fsloop init`, whose run builds in a worktree of its own. The inline mode has no worktree, lanes or strays and skips this file; `inline.md` names the one rule of it that mode keeps.

**Worktree** — the run never edits the checkout it was started in; that checkout belongs to the user and to other sessions.

- **Create.** Before the first launch: `git fetch origin`, then `git worktree add -b fsl/<run id> <repo parent>/fsl/<run id> origin/<default>` — `<repo parent>` always absolute: under `git -C` a relative path lands inside the repo.
- **Base.** A local `<default>` ahead of `origin/<default>` holds other threads' commits: the base stays `origin/<default>` unless the goal builds on them — then the local `<default>`, a decision, and those commits ride the run's push, each named in the report as another thread's.
- **Set up**, in it:
  - the install command (some bundlers reject a junction to another checkout's dependencies);
  - the untracked env files — copied from the start checkout, or written from the example env with local values and fresh secrets, third-party keys empty, either way a decision;
  - `node <skill>/spike-lease.mjs link <wt>` — a mirror of `.claude/fsloop/spike/` without `sessions/` (see `backend.md` → Sessions);
  - then, when Route saw a UI part, the shot server's warm-up (`ui.md` → The shot server → Warm-up) in the background, so it compiles while Map reads.
- No migration at bootstrap: tests carry their own database.
- **Paths.** Tools default to the starting checkout — yours and every launch's (`run.md` → Launch records): pass the path to Glob/Grep, run shell as `cd <path> && …` or `git -C <path>`, treat a path outside it as foreign.

**Lanes** — every unit in flight owns one.

- **Make:** `git -C <wt> worktree add -b fsl/<run id>-u<k> <repo parent>/fsl/<run id>-u<k> fsl/<run id>` (`-`, not `/`: `fsl/<run id>` is itself a branch), install, env files copied from `<wt>`, `spike-lease.mjs link <lane>`, `common.md`, `units/u<k>/brief.md` and the `surfaces/*.md` it cites mirrored into `<lane>/.claude/fsloop/runs/<run id>/` at the same paths (untracked, so the lane has none), then `spike-lease.mjs acquire <lane> <session>` for each session the brief names.
- **Open** a lane for a **ready** unit (every unit it is blocked by committed) while fewer than `K` are open and no open unit's manifest or CREATED shares a path with its manifest — the key-merged catalogs and the append-only registries excepted (`run.md` → Merge).
- **One round, one list.** Every lane of one opening round opens in one background command list (`logs/p<p>-lanes.log`, `run.md` → Command lists' template as a unit's Verify — `timeout: 3600000` (one install takes up to seven minutes), no Monitor — one label per lane and step: `u3-worktree`, `u3-install`, …) while you write the `units.md` rows and the journal; a lane's implement launches once its lines read `exit 0`; a red line ends the list: that unit is `blocked: <why>`, the lanes it cut short open with the next round.
- **Launch** every newly opened lane's implement in one message; on each completion advance that unit alone, then open lanes again.
- `<wt>` receives only landed units and stays clean while lanes are open.
- Lanes share the machine: the suite, browser tests and the build run one at a time across lanes and runs, under the machine lock.
- **Close**, at Land or Block: Removal of `<lane>` and `fsl/<run id>-u<k>`.

**Isolation** — a lane buys isolation between units in flight — the run's only isolation: every launch runs without the Agent tool's `isolation`, whose worktrees have no install, env, mirror or Removal.

**One unit at a time** — when one unit at a time is in flight — the run or the fix list has one unit, or `j1` — that unit runs in `<wt>` itself:

- no lane, install, env or mirror;
- `spike-lease.mjs acquire <wt> <session>`;
- its run-folder files are read from the start checkout's run folder;
- Land commits on `fsl/<run id>` with no rebase and no `merge --ff-only`;
- Block saves `git -C <wt> diff` of its files as a patch, then `git -C <wt> checkout -- <files>` and its CREATED files moved into `units/<unit>/created/`.

A decision, recorded.

**Removal** of a tree and its branch, in order:

1. the tree's shot teardown when it raised a shot database, and every process started in it stopped (dev server, watcher, test runner) — a file one holds leaves the folder half-deleted;
2. `spike-lease.mjs unlink <tree>`;
3. only after it printed `unlinked` or `nothing linked` and `<tree>/.claude/fsloop/spike` is gone, `git -C <start> worktree remove --force <tree>`, `git -C <start> branch -D <branch>`.

A removal over a standing mirror walks its junctions and empties the main `.claude/fsloop/spike/`: a failed unlink is a blocker — move the real folder it names out of the mirror, unlink again.

Done when `git worktree list` no longer names the tree **and** `test -e <tree>` fails: git drops the entry even when it could not delete the folder, so a folder still on disk is the half-deleted rest — stop what holds it, then `node -e "require('fs').rmSync(process.argv[1],{recursive:true,force:true})" <tree>` (it unlinks junctions, never walks them); a checkout is never removed by `rm -rf` / `Remove-Item -Recurse`. `gate finish` names every tree, folder and branch of the run still standing.

**Strays** — `git -C <start> status --porcelain` at every launch and every completion; a file changed since the previous snapshot *and* named by an open unit's manifest or CREATED is that unit's stray — `git -C <start> diff -- <file>` to a patch in the unit's folder, `git -C <lane> apply <patch>`, `git -C <start> checkout -- <file>` (untracked → move); named by two open units, the patch is saved, applied to neither, both recorded. A second stray from the same brief → block the unit. Any other change in the starting checkout is the user's: never touched, listed in the report.
