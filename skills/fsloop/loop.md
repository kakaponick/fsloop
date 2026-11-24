# fsloop — the loop

Read at bootstrap in the inline and worktree modes: steps 1–6 and the Verdicts. Steps 7–8, Integrate and Finish, are `integrate.md`, read when the last Verdicts — with `N`, the last Assess — is gated green.

The run is one pass: the plan built unit by unit (steps 1–4), one Review of everything built (step 5), one Fix of what Review found above the bar (step 6), Integrate. Each finding is reviewed once — a fixed finding once more, by its verdict: what Fix leaves open goes to the report as open, by id. `N` given → `assess.md` runs after the Verdicts and builds the later passes: pass 2 takes every finding pass 1 left, each later pass the improvements an improvement search found around the goal.

1. **Map.** One `Explore` (`model: sonnet`) returns tables, no prose, no code excerpts:
   - areas the goal touches (files, pattern in use; a UI area's **building blocks** — the shared components, hooks and layout primitives it would use, with paths, the reference the project's UI rules name for its kind, if any, and the shot fixture that shapes its page — for a new surface, the nearest existing route by task; a backend area's reference candidate with path; every consumer of a shared file the goal will change, by `git grep -l` of its import);
   - one line per surface the goal reshapes with its **production shape** — counts and a typical row through the production-shape role, never a dev database; a surface or table production lacks takes its shape from the production rows it is built over and, for data production does not hold yet, the product's stated volume against the schema;
   - and the **unknowns** — every external system, protocol, format or behaviour the goal depends on, each with the doc that covers it (`docs/api/*.md`, `docs/research/*.md`, `docs/*.md`, `.claude/fsloop/spike/toolkits/*/README.md`) and what that doc leaves `unverified`, or `none`.

   A shape with no source is a decision, not a guess. Then every reshaped surface gets its baseline (`ui.md` → Baseline).

   Done when every UI area has its building blocks and every backend area a reference, every reshaped surface its production shape and its baseline — or, with `map.craft-assess` turned off in `critics.json`, its journal row instead (`run.md` → Critics) —, every unknown a doc or `none`, and `gate p<p>-map` is green — every baseline finding decided.

2. **Spike.** Every unknown with no doc, or whose doc leaves unverified what a unit will call, gets a `spike-researcher` launch per `spike.md` — framed from Map's line, independent ones in one message, at most `K`, each in `<wt>` with its sessions acquired before and released after; its ANSWERED, UNVERIFIED and OPEN lines are classed as `spike.md` → Verify says. Its doc lands uncommitted in `<wt>/docs/`: before any lane opens, one command list commits the spikes' docs on `fsl/<run id>` (`git add` by path, `git commit -F` a message per `run.md` → Commit message), so every lane branches with them. Nothing unknown → the step is one journal row.

   Done when `gate p<p>-spike` is green.

3. **Decompose.**
   - **Tracer bullets**: each unit a vertical slice through every layer it needs, verifiable and committable alone;
   - a prefactor that makes the slices easy — a change to a shared file that several slices then build on and none of them writes again — is its own first unit;
   - a wide refactor — a rename or retype whose call sites no slice can carry green — runs expand–contract: the new form beside the old, then migrate batches by directory each blocked by the expand, then the contract blocked by every batch — except the key-merged catalogs and the append-only registries, where each unit writes its own lines.
   - **Size.** A unit is sized by the files it writes, not by the goal's list: each one pays a lane, an install, a fresh implementer reading `common.md` and its brief, a Verify and a Land, and two units sharing a path never run at once (`worktree.md` → Lanes) — so goal items whose manifests share a file other than those catalogs, or that chain by `Blocked by` through one area, are one unit; an item whose whole change is a test, a doc or one small file joins the unit that writes its files or works on its page, and stands alone only when no unit does, a decision.
   - **Ceiling.** The ceiling is one launch: a manifest one implementer carries red → green with its context under ~200k tokens (`fsloop-implement` rule 10: turns are the price) — one table page with its states, its copy and its own backend fills one; a backend part of thirty files fits one — and, where it can, one surface, so its commit says one thing.
   - **Ports.** A port, move or rename a project tool performs is that tool's command in the brief (its model: `run.md` → Models); a source slice's rows are ported by hand, per `source.md`.
   - **Shared files.** The merge rule wins over the prefactor and the surface: only the launch ceiling splits work that shares a file, and then each shared file sits in one unit, the other `Blocked by` it, and a journal row whose refs name both units says which files they share and why one launch cannot carry them.
   - **Kind.** Each unit's **kind** comes from its manifest, by role: a UI part is a page, component, style or user-facing string; a backend part is anything that runs on the server — server actions, data loaders, route handlers, services, workers, schema and migrations. `ui` has only the first, `backend` only the second, `full` both — most units are `full`.
   - **New surface.** A unit that makes a new surface is shaped before its brief (`ui.md` → A new surface).

   **The brief.** Each brief `units/u<k>/brief.md` opens with `Kind: ui|backend|full` (with `+ table` when its UI part holds or will hold a data table) and `Blocked by: u<k>, …` (or `—`), then seven sections under these headings, in this order — a section with nothing to say holds `—`, except Problem, Done-criteria and Files:
   - `## Problem` — the goal's clauses this unit serves, quoted, each with its `## Reading` line; then the problem in the user's words, the defects observed (a reshaped surface's baseline craft findings at critical or major, verbatim) and the spike facts it rests on — never the solution: the shape of the fix belongs to the implementer, a preference of yours goes in marked as a suggestion; an «already does this» claim carries the `file:line` that does it — no line, no claim;
   - `## Seams` — a backend part's interfaces the tests hit (`—` only with `Kind: ui`), named: a service function, a handler called directly with a job row, an action, a client method against a fake transport; a test past a seam is a finding;
   - `## Done-criteria` — each a command: a backend part's first is the red test at the seam (`<test, one file> <file>`) that must go red before the code and green after; a live criterion names its `.claude/fsloop/spike/` session or sample and its command, per `backend.md`; a parser, codec or format reader's names its known-answer sample — from an external implementation or a real file under `.claude/fsloop/spike/data/` (`tests` → Shape); a UI part's criteria name the production shape the surface must read well at and a form's task walk, each proven by a test — its look is judged on the final frame at Review;
   - `## Files` — the file manifest, one path per line as ``- `<path>` `` from the repo root (a note may follow the path; prose after the list may say what the unit leaves alone — only the `- ` lines are the manifest), naming the shared catalogs it may write — a unit that grows a registry names its guard's files as additive edits, never «not touched»; never `CLAUDE.md`, `.claude/` or settings — yours alone; a new surface's manifest names its shot fixture (`ui.md` → The shot server) at the production shape's volume, so its final frame has data;
   - `## Reference` — a UI part's building blocks from Map, region by region, and the reference the project's UI rules name for its kind where they name one; a backend part's best in-repo example of the same kind (a handler for a handler); the blocks and the reference set the idiom, `PRODUCT.md` and the UI rules the amount; where a block or reference breaks a rule, the rule wins and the brief names the gap as a defect to leave behind; a new surface's brief cites its `surfaces/<name>.md`;
   - `## Settled` — what the implementer must not reopen, each with why: the user's words, every journal decision that constrains a file of this manifest or the system that file talks to (by `j<n>`), interfaces committed or earlier units expose, spike facts; nothing else is settled;
   - `## Closes` — the ids of the findings decided `fix` that this unit takes: Map's baseline, the design check's, a previous Assess's.

   A brief is **whole** when it has `Kind:`, `Blocked by:` and these seven sections — with `Source:` in `common.md`, a u-unit's also `Slice:` and `## Parity` (`source.md` → Decompose).

   Units cover the goal as asked. An open-ended clause in the goal ("the rest by the bar") admits only what the bar rates critical or major; debt noticed along the way goes to **candidates**, never into a unit. Each unit gets its `units.md` row.

   Done when the journal holds each surface's fixture when any unit has a UI part (`ui.md` → The shot server), with two or more UI units the briefs passed the design check (`ui.md` → Design check) — each new surface its shape (`ui.md` → A new surface) —, a lens `critics.json` turned off (`decompose.design`, `decompose.shape`) standing as its journal row instead (`run.md` → Critics), and `gate p<p>-decompose` is green: every brief whole, every `fix` finding of Map, the design check and the previous Assess under some brief's `## Closes`, and no two manifests sharing a path outside the key-merged catalogs (`merge.attributes`) unless a journal row refs both units.

4. **Units, in lanes.** At pass start, no lane open: `git fetch origin`; `git -C <wt> merge-base --is-ancestor origin/<default> fsl/<run id>` true → nothing to rebase; otherwise a command list for `git -C <wt> $MJ rebase origin/<default>` on the run branch — a conflict → Resolve.
   - **Implement.** `fsloop-implement` with `Repo: <lane>` and the brief's path — never the brief's text. Its report carries RED before GREEN for a backend part, and the path of its `notes.md` — the unit's decisions, passed on by path, never read into your context; a lane's copy goes into the start checkout's `units/<unit>/` at Land or Block, before the lane's Removal. Its `role:` lines are recorded as `ui.md` → A new surface records a role, its `debt:` lines are candidates; CREATED extends the manifest, and so does a CHANGED file outside it; each OPEN line, a debugger's too, is decided in the stage's findings file (Bar → Findings). A CREATED path, or a CHANGED one outside the manifest, that another open unit names or created is a journal row with both units in its refs; the second to land meets it in Resolve.
   - **Verify.** One background command list in the lane (`run.md` → Command lists; live criteria in it → Background commands), each command with its expected outcome:
     - the RED command (green now);
     - the lint — always run here, its result is not in the log;
     - the unit tests and the type-check, each unless the last launch that edited the unit was an `fsloop-implement` whose `tests.log` beside its brief has that check's last `exit` line at `exit 0` (`tests exit 0`, `type-check exit 0`) and no file of the unit is newer than that log (`find <files> -newer <log>` prints nothing) — then that log is its evidence, copied into the start checkout's `units/<unit>/` when the unit runs in a lane (after an `fsloop-debug` FIX it always runs here);
     - every other done-criterion command, live ones under `LIVE=1`;
     - schema changed → the migration generate and `ls` of the migration file.

     With `Source:` in `common.md`, each `not ported` PARITY line of the report is settled here, before Land (`source.md` → Units).

     Red → its log path and the red line verbatim to the unit's implementer by `SendMessage`, once (a fresh `fsloop-implement` with the brief path and `git diff` of the unit's files as a patch where the continuation rule forbids it). Still red → `fsloop-debug` with the exact red command, the brief path and the diff; it applies its own FIX, its LOOP command joins the done-criteria. Up to two debug launches per unit; then Block.

     A criterion blocked by missing infrastructure (no Docker, no env secret, a resource `.claude/fsloop/spike/` lacks) is a decision, the gate falls back to the offline criteria, the report says `unverified live` — never silently skipped.
   - **Land.** One lane at a time. Write `commit.txt` (`run.md` → Commit message), then one command list:
     - `git status --porcelain` — a dirty file the unit did not touch is a stray: `git diff -- <file>` to a patch, `git checkout -- <file>`;
     - `git add` by explicit path;
     - `git commit -F <message>`;
     - `git $MJ rebase fsl/<run id>` — a conflict stops the list → Resolve with `Repo: <lane>`;
     - the base moved → type-check and the unit's tests again.

     Red → the red line to the unit's implementer by `SendMessage` (a fresh `fsloop-implement` with the red line and the brief's path where the continuation rule forbids it), then — `git status` showing no rebase in progress — a command list for `git commit --amend --no-edit` with its files added by path, and the checks again.

     Green → `git -C <wt> merge --ff-only fsl/<run id>-u<k>`, close the lane; the unit is `committed <sha>`.
   - **Block.** Save `git -C <lane> diff` of the unit's files as a patch in its folder, record the exact state (`blocked: <why>` in `units.md`), close the lane. Units blocked by this one are blocked too, with the reason. With `Source:` in `common.md`, each `port` line of a blocked unit becomes `defer j<n>` or `drop j<n>` with a journal row of its own — or, for a row an earlier pass listed, comes out and a release takes the row (`source.md` → Units).

   The step is done when every unit of the pass is committed or blocked, every lane closed, and `gate p<p>-units` is green: each commit carries its `Fsloop-Run`, `Fsloop-Step` and `Fsloop-Closes`, each blocked unit its reason — with `Source:`, also each row of the pass's snapshot its acting fate (`source.md` → Decompose).

5. **Review.** Once, when every unit is committed or blocked and every lane is closed.
   - **Final capture** — first, when a unit has a UI part, the final capture (`ui.md` → Frames), done when `ls <run folder>/shots/p<p>-final-*.png` lists every surface it names, or the journal records why one has none.
   - **Critics** — then `fsloop-critic`, one launch per lens group in one message, `Repo: <wt>`, after `critics.json` is read (`run.md` → Critics): a lens the operator turned off is not launched, its journal row in its place; the craft critic's prompt carries the `ASSESSMENTS:` line:
     - `LENS: code` always — the review gate needs it, it is never off;
     - `LENS: runtime` when a unit has a backend part, with the spike docs and every implementer's RED/GREEN lines;
     - `LENS: craft` when a unit has a UI part, naming each surface a unit made or reshaped and each changed shared file's first consumer (`ui.md` → Frames), by its primary component file or route directory, with its final frame by path;
     - `LENS: parity`, one launch per part `fsl.mjs parity` prints, when a committed or blocked unit's `Slice:` is other than `—` (`source.md` → Review).
   - **Each carries** the goal in the user's words, every committed unit's brief path and `notes.md` path, the run's file list (`git -C <wt> diff --name-only origin/<default>...HEAD`), settled decisions, Verify's `COMMANDS` lines and, as `to judge`, every `to judge:` line of the pass's implementers by its id (`p1-units-u3-implement#judge-1`; `save` prints it, `run.json` → `judges` lists them all) and each decision you left to Review — each to the lens whose rules it touches.
   - **Judge** every finding against the bar (`bar.md`) in `findings/p<p>-review.md`: above it → `fix`, the fix list — a critical or major finding on a surface the run reshaped too, its file joining the fix manifest; taste, a minor in a file no unit touched, or a surface the run did not reshape → `candidate` — except a regression on a consumer of a shared file the run changed: above the bar, `fix`; the rest per `bar.md` → Findings.

   Done when every lens due ran or, turned off in `critics.json`, has its journal row, `gate p<p>-review` is green — every implementer's question has a JUDGED line opening with its id, or a journal row recording it open with the id in `refs`; a question for a lens turned off goes to the report as open — and each decision you left to Review has a JUDGED line or a journal row; open ones go to the report as open and to no brief as settled.

6. **Fix.** The fix list — the review's `fix` findings, or in a carry pass every finding handed to it (`assess.md` → Passes) —, once.
   - **Craft findings** follow the craft critic's `ORDER:` — one unit `f<k>` per surface, its brief listing the surface's lines in sequence, each with its command (`/impeccable <command> <surface>`) and the finding ids it closes, verbatim; a line whose findings all fell below the bar or were dropped is skipped, recorded; `polish` last; manifest the surface's files plus the files its findings name; a craft finding whose cause is `component` or `token` goes to its cause group below instead, and the surface's unit is `Blocked by:` that group.
   - **The rest** groups by cause, then by file: findings whose cause is `component` or `token` first — one group per shared file that removes them (the shared component, the theme, a lint contract), so the cause is fixed once, not per consumer; then the rest by file — findings sharing a file in one group, up to about ten a group.
   - **A fix brief** — each group is a unit `f<k>` with a lane (`-f<k>` in place of `-u<k>`) and a brief `units/f<k>/brief.md` in the same shape:
     - `Kind:` from its files, `Blocked by:` the cause group its findings' file consumes, or `—`;
     - the problem = its findings verbatim, `## Closes` their ids;
     - seams from the cited briefs, `—` only with `Kind: ui`;
     - done-criteria = each finding closed, by the red test its rule asks for where a seam exists, plus the cited briefs' criteria on these files;
     - manifest = the files the findings name — a fix that needs another file is re-decided `candidate` in its findings file;
     - reference and settled decisions from the cited briefs.
   - **Run** — then step 4 for each group — Implement, Verify, Land — at most `K` lanes; each f-unit gets its `units.md` row and its finding rows their unit as ref. A finding still open after Verify and its debug goes to the report as open, by id.

   The fix is done when `gate p<p>-fix` is green: every `fix` finding under an f-brief's `## Closes`, every f-unit committed or blocked.

   **Verdicts** — stage `p<p>-verdict`, every pass, when every fix unit has landed, in one message — both locked: the gate scores every fixed finding, so `critics.json` never turns them off (`run.md` → Critics):
   - `LENS: craft verdict` for all fixed surfaces, with their finding ids, the diff of every fix unit that took one of them — a cause group's included — as a patch and each surface's final frame;
   - `LENS: code verdict` for every code, runtime and parity finding in the fix list, with its line verbatim, the diff of the fix unit that took it as a patch and that unit's Verify `COMMANDS` lines — a green Verify proves the tests, not that a finding no test covers is gone.

   Each prompt names the findings by their ids, so each VERDICT line scores one, and carries each fix-unit implementer's `to judge:` id to the verdict whose lens it touches.

   A finding scored `unresolved`, or `partial` below major, goes to the report as open, by id — with `N`, pass 1's go to pass 2 (`assess.md` → Assess); a finding a verdict raises is judged by the bar in `findings/p<p>-verdict.md` — above it `open`, by id; below it `candidate`. Except, at critical or major, a finding a fix of this run introduced and a `partial`: `fix`, ref `f<k>` — one `integrate fix` unit (`Fsloop-Step: integrate`) takes them before Integrate's checks, the matching verdict scores them once more, and what it leaves is `open`.

   Empty list → one journal row. Done when `gate p<p>-verdict` is green: every committed fix scored. With `N`, `assess.md` → Assess follows.
