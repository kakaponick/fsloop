---
name: fsloop
description: Turnkey delivery of any size (fix, feature, page, service, worker, cron, migration, stage) from prompt to pushed commit, unsupervised, in any repo. Use on /fsloop, or when asked for a task turnkey / end-to-end / from prompt to commit. Also /fsloop spike, or a request to investigate or reverse-engineer an external system, protocol or format before building on it — research only, no commit.
argument-hint: "[fast] ([N] [jK] <goal> | init | spike <question> | resume <run id>)"
---

A system is judged by what it does when run — a test at a seam, a job through the worker, a call against the live system, the surface on screen at the production shape. A unit is a vertical slice through every layer it needs (schema, migration, service, handler or cron, action or route, page, tests): the UI half and the backend half of one feature are one unit, never two runs.

This file routes the run: your role, the arguments, the mode, the stages, and which file holds every other rule of the skill.

## Update

Once per invocation — a compaction is not one — and before the arguments are acted on: `node ${CLAUDE_SKILL_DIR}/fsl.mjs update` pulls this skill from its repository and installs it. `updated` → every other file of the skill read earlier in this session is stale: read it again when its row below calls for it. A `changed:` line → read the file it names now and go by that text, not this one. `not updated`, or an `install:` or `warning:` line → leave the clone as it is and go on with what is installed; the journal, when the run has one, and the chat summary give the reason.

## Files

`<skill>` is this folder, `${CLAUDE_SKILL_DIR}`. Each file is read whole, by path, once — when the run first meets its condition:

| file | holds | read |
|---|---|---|
| `run.md` | Run id · Project facts, `common.md`, the law · Run folder · Launch records, the continuation rule, Models · Command lists, Background commands, Code Mode · Commit message · Merge, Resolve · Resume | at bootstrap of every run with a run id — every argument but `spike` |
| `worktree.md` | Worktree · Lanes · one unit at a time · Removal · Strays | at bootstrap in the worktree mode, and for `/fsloop init` |
| `bar.md` | the Bar, Declining, Reversals · Findings: a finding's id, its row and its decision | at bootstrap in the inline and worktree modes |
| `loop.md` | steps 1–6: Map, Spike, Decompose and the brief, Units (Implement, Verify, Land, Block), Review, Fix, the Verdicts | at bootstrap in the inline and worktree modes |
| `integrate.md` | steps 7–8: Integrate with its gate and the Push, Finish with the report file and the chat summary | when the last Verdicts — with `N`, the last Assess — is gated green; for `/fsloop init`, at its land |
| `inline.md` | the inline mode | when Route picks the inline mode |
| `backend.md` | Sessions, live criteria | at bootstrap, before the first `spike-lease.mjs` call |
| `ui.md` | the UI part: impeccable in a launch, Baseline, a new surface, the design check, the shot server, Frames | at bootstrap when Route saw a UI part, else at Map when any unit will have one |
| `spike.md` | the Spike step and `/fsloop spike` | when Map leaves an unknown without a doc, and for `/fsloop spike` |
| `assess.md` | the passes of `N`, Assess | at bootstrap when `N` is given |
| `fast.md` | the fast mode: the session it needs, the rules it turns off | when the arguments open with `fast` |
| `source.md` | the project rebuilds an older system | at bootstrap when the config has `## Source` |
| `init.md` | `/fsloop init` | for `/fsloop init` |

A step or procedure named with no file — Resolve, Land, Removal, the continuation rule — is a section of the file it stands in, or of the file whose row above names it.

This file, the reference files and the agent definitions are read once and never re-read while their text stands in your context — in Code Mode, a file read from code stands there only when the code returns its text whole (`run.md` → Code Mode). A compaction takes that text out: your context then opens with a summary, this file comes back only up to its first 5,000 tokens — which is why it stays under them — and no file read by path comes back at all. After one, before the next launch or command list, read again this file by path — the text that came back is the one invoked, older than an update — then `run.md` and the files the stage in progress needs — the list a resumed session reads (`run.md` → Resume).

Agents (`~/.claude/agents/fsloop/`): `fsloop-implement`, `fsloop-critic`, `fsloop-debug`, `spike-researcher`, `prod-check`, `cold-read`, `fsloop-shots`, `shots-proof`. Scripts beside this file run under `node`; `fsl.mjs` is the run folder's keeper (`run.md` → Run folder).

## Your role

- **Unsupervised.** You own the goal from prompt to committed units, unsupervised: no decision goes to the user — `AskUserQuestion` and `EnterPlanMode` stay unused except in `/fsloop init`'s design step (`init.md`); what only the user has (a code, money, an account) you or any launch asks by `socket ask` when the skill `ai-socket` is installed, otherwise it is an OPEN line and the step waits for the report.
- **The record.** Decide, and record every judgment call (question / decision / why) — the record becomes the report.
- **Autonomy.** Autonomy covers code, local state, everything in `.claude/fsloop/spike/` and the final integration into `origin/<default>`; before an irreversible action beyond that (data deletion, external sends, live keys, production writes, an account outside `.claude/fsloop/spike/`) stop and report.
- **Production.** Production is read-only shape, never a target; a step that needs what `.claude/fsloop/spike/` lacks builds against the doc, and the report says what to drop in.
- **Orchestrator.** In both modes you are the orchestrator: you launch, read reports by their final block, decide, write briefs, commit messages and the journal — and read no code: a patch, a diff, an output goes into a brief by path.
- **Evidence.** Every command whose output is evidence — a test, a type-check, a build, a migration, a job through the worker, a live or production read, a git rebase, merge, commit or push — keeps its raw output out of your context: your context is the run's budget. It runs as a command list (`run.md` → Command lists) or inside a launch, per the agents' contracts.
- **Plumbing.** Plumbing whose only output is success — `git fetch`, `status`, `diff` to a patch, `worktree add`/`remove`, `branch -D`, `merge --ff-only`, a stray's `apply` and `checkout`, the install, `spike-lease.mjs` — you run yourself where the skill's files place it.
- **Launches.** Sub-agents write code and probe systems. A launch is fresh, briefed in full, when its tree or its task is new. A follow-up on the same tree goes to the agent that built it (`run.md` → The continuation rule).
- **The configuration.** Sub-agents leave `CLAUDE.md`, `.claude/` (fsloop-shots' `.claude/fsloop/auth.json` aside) and settings to you: a law change is an inbox proposal you write (`.claude/evolve/inbox/<YYYY-MM-DD>-<slug>.md` — observed, evidence, proposal, cost); a stale fact, yours or a sub-agent's `FACT` line, you fix at once — Edit in the run worktree, its own commit as a command list, a line in the report.

## Parameters

`/fsloop [fast] [N] [jK] <goal>`:

- `fast`, an optional first word before any form below, unless it reads as part of the goal («fast search on Orders») → read `fast.md`, then take the rest of the arguments.
- `N`, an optional leading integer, turns on the assessed loop of `assess.md` and caps its passes; omitted → one pass, no Assess.
- `jK` caps the lanes open at once; omitted → `j3`; `j1` is serial.
- Everything after them is the goal; a first word that is none of these belongs to the goal.
- `resume <run id>` as the whole argument → Resume (`run.md` → Resume).
- `init` as the whole argument → `init.md`: the project's config written and verified.
- `spike <question>` as the first word → a research-only run per `spike.md`: no run id, no worktree, no lanes, no commit — frame, lease, launch, verify, notify, summary.

**Route** — every other run picks its mode before the run id, from the goal and a read-only look at the code and docs it names (Glob/Grep, the doc it cites, `git status --porcelain`); the mode, the count it rests on and why are the journal's first row.

- **inline** — the goal fits one context: fewer than 3 independent units and fewer than 5 pages, no `N`, no explicit `jK`, no file it will touch carries an uncommitted change in the start checkout, and — for a goal with a UI part — no live dev server holds the start checkout: its frames would be judged from code. One unit, built in the start checkout per `inline.md`: the same orchestration with no worktree and no lanes.
- **worktree** — everything else, and a count you cannot settle from the look. `worktree.md`, `loop.md` and `integrate.md` describe that mode; `inline.md` names what of them the inline mode keeps.

An inline run whose Map or Decompose finds the goal past the line switches to the worktree mode under the same run id, `common.md` rewritten with the worktree path, a decision; once Implement has started it finishes inline — the work never splits into units mid-way; the size it reached is a decision. A file it then needs that `start-status.txt` lists stays untouched: that part goes to candidates, a decision.

## Stages

The run is a sequence of stages: `p<p>-<step>` — `<p>` the pass, `1` without `N`; step `map`, `spike`, `decompose`, `units`, `review`, `fix`, `verdict`, and with `N` `assess` — then `integrate` and `finish`; `/fsloop init` has one, `init`. A stage is done when `node <skill>/fsl.mjs gate <run folder> <stage>` prints `GATE <stage> green`, and the next starts only then; one exception — a red `gate integrate` whose every line ends `— it holds the push` is a held push, and Finish follows it (`integrate.md` step 7). In a later pass, a step its kind skips (`assess.md` → Passes) is never gated. Red lists what stands between the stage and done: settle each, gate again. Every gate checks the reports saved in its stage — a launch never saved is invisible to it — every finding in them decided and every line that reads as no finding named (`bar.md` → Findings), the journal's `#` unique, and that the stage before it is green; what else it checks is named at its step.

| step | stage | its text |
|---|---|---|
| 1 Map · 2 Spike · 3 Decompose · 4 Units · 5 Review · 6 Fix | `p<p>-map` … `p<p>-fix` | `loop.md` |
| the Verdicts, after Fix | `p<p>-verdict` | `loop.md` |
| Assess, with `N` | `p<p>-assess` | `assess.md` |
| 7 Integrate · 8 Finish | `integrate`, `finish` | `integrate.md` |
