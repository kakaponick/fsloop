# fsloop — the run

Read at bootstrap of every run with a run id — the inline and worktree modes, `/fsloop init`, a Resume — and again after a compaction. It holds what every such run keeps: its id, the project's facts and `common.md`, the run folder, launches, command lists, commit messages, the git steps both modes share, and Resume.

**Run id** — minted once before the first launch: `date -u +%s%N | git hash-object --stdin | cut -c1-8` — the goal stays out of the shell, where a quote or backtick in it breaks or runs the command. It heads the report and every commit's `Fsloop-Run` trailer.

## Project facts

The commands come from the project. A project pins them in **`.claude/fsloop/config.md`** — its config file, committed, written and verified by `/fsloop init` (`init.md` → Config), short since every launch carries it; `## Accounts` (the account kit `spike-researcher` reads), `## Deploy check` (the checks `prod-check` adds) and `## Source` (the system the project rebuilds, `source.md`) join it when the project has them.

When it exists it is read first and what it states is taken as stated, never re-derived — only what it leaves out is. A config whose `Verified:` sha is behind a change to the package manifest or its lockfile (`git diff --quiet <sha> origin/<default> -- <manifest> <lockfile>` fails) is still used, and the report suggests `/fsloop init`; with no config, the report suggests it too.

What the config leaves out, or all of it when there is none, comes from the project's `CLAUDE.md`, the rule files it names and its package manifest (`package.json` scripts, `Makefile`, `pyproject.toml`, …). Read them once at bootstrap and fill this table by role; the skill's files and the agents name a command only by its role (`<type-check>`, `<lint>`, `<unit tests>`), and `common.md` holds the real one:

| role | what it is |
|---|---|
| default | the branch the run integrates into — `git symbolic-ref --short refs/remotes/origin/HEAD`, else `CLAUDE.md` |
| install | the frozen-lockfile install |
| type-check | the whole-repo type check; none (an untyped language) → `—`, a decision |
| lint | the linter over the files changed against `origin/<default>`; only a whole-repo lint → that, run beside the suite |
| test, one file | how one test file runs |
| unit tests | the unit's test files, every test file importing a changed file (found the way `CLAUDE.md` says; none stated → `git grep -l <path without extension> -- '*.test.*'`), and the catalogue guards |
| guards | the tests that go red when a registry grows (kinds, error types, i18n keys, routes) — their files and the catalogs they demand, read from the tests, never recalled; none → `—` |
| suite | the whole test suite — at Integrate when the run is a large task (a new surface or feature, the schema, permissions, ≥3 modules, or as `CLAUDE.md` defines it); at each Assess always when `N` is given |
| build | the production build — Integrate only, once, when build-exercised code changed |
| migrate | generate a migration from the schema, and apply it; migrations run only on throwaway databases — the tests' own, the shot database at its raise, `<db>_e2e_<run id>` — never on a shared dev database another run may hold |
| worker | how the job runner starts, and its dry mode (a fake transport) when it has one |
| machine lock | a wrapper that serialises heavy commands across runs on one machine (`CLAUDE.md`); none → the suite, the build and browser tests still run one at a time across lanes, by you |
| production shape | the skill or doc that reads production read-only (`prod`), when one exists; none → shapes come from the schema and the product's stated volume, a decision |
| shots | the screenshot tooling of `ui.md` → The shot server, when a unit has a UI part |
| find-polluter | `--run` and `--skip` for `find-polluter.mjs` (`debug.md`) when the runner is not bun or some tests need a lock, a live resource or a browser; none → `—` |
| impeccable | `IMPECCABLE_QUESTION_DISABLED=1 <impeccable launcher> <verb>`, cwd in the launch's tree — `context`, `detect --json`, `surface-brief`, `critique-storage`, `concept-seed`; the launcher is the one of the `impeccable` skill the Skill tool loads: `~/.claude/skills/impeccable/scripts/impeccable`, else `<start>/.claude/skills/impeccable/scripts/impeccable` (a personal skill wins over the project's) |

**`common.md`** — before the first launch write `common.md` into the run folder, its parts in this order:

1. Its head is the lines `fsl.mjs` reads — `Run: <run id>`, `Mode: inline|worktree|init`, `N: <N or —>`, `K: <K>`, `Start: <start checkout>`, `Worktree: <wt, or the start checkout inline>`, `Skill: <skill folder>`, `Started: <date -u +%Y-%m-%dT%H:%M:%SZ>`, `Session: <session id>`:
   - `Start:` as `git rev-parse --show-toplevel` prints it;
   - `Skill:` as `${CLAUDE_SKILL_DIR}` — the folder of this skill, written `<skill>` in its files and its agents, installed once per machine and never inside the project;
   - the session id the folder name in your scratchpad path, and each Resume appends its own `Session:` line under the last before its first launch;
   - a config with `## Source` adds `Source:` and `Inventory:` (`source.md` → Config);
   - a `## Reading` that sets the goal a craft score bar adds `Bar: <the bar, one line>` once it is written (`assess.md` → Passes): `fsl.mjs build` locks the blind design assessment by it (Critics).
   - a fast run adds `Fast:` under `K:` (`fast.md` → The session).
2. `## Goal` with the goal verbatim.
3. `## Reading`: one line per clause of the goal — the clause quoted, the reading taken, an alternative reading that builds other data or another surface, why this one, and what the user will see where («the user sees X at <page>»), a journal row recording it; every launch prompt cites `## Reading`, never its own paraphrase of the scope.
4. `## Project`:
   - the table above, filled;
   - the shared catalogs several units would write and the guard that trips when each grows, plus the unguarded ones: the schema and its migrations folder, any registry the project keeps by hand, the package manifest and its lockfile;
   - the law (below) by absolute path, with its precedence quoted from `law/ui.md` → Precedence, and the strict rules of `CLAUDE.md` and the rule files it names, by name alone, each with the law file it refines (their text reaches every launch with `CLAUDE.md`);
   - the role map, from the config file or the project's UI rules, a role none of them fills marked `—`;
   - the rest of the config file, verbatim;
   - what `.claude/fsloop/spike/` holds, from its `README.md`, and that a path through a junction (`.claude/fsloop/spike/toolkits/<topic>/out/`) lands in the main `.claude/fsloop/spike/` and is free to write;
   - the known flaky files, from the `flaky` verdicts in earlier runs' suite logs under `.claude/fsloop/runs/*/logs/`, and in the run folders of older versions, `.claude/fsloop/<run id>/` — eight hex digits, never `spike/` (none → none known).

A fact the project does not state is a decision, recorded. Then `node <skill>/fsl.mjs build <run folder>`: no run lacks its `run.json`.

**The law** — `<skill>/law/`: `code.md` and `tests.md` bind every unit, `ui.md` and `ux.md` every UI part, `table.md` a unit whose `Kind:` carries `+ table` or whose surface holds a data table. It is the run's base law, whatever the project keeps; its precedence over and under the project's rule files is `law/ui.md` → Precedence, which `common.md` quotes. Every launch that writes or judges code reads the law files its unit's kind needs, in full, beside the project's rules; a rule is cited by its file and number or name (`ux 1`, `table #10`, `tests 6`, `code` → Idempotent). `law/ux.md` opens with `ux goal` — readable, compact, clear; the golden mean between defaults chosen with care and customization — and every launch with a UI part reads and weighs it first.

## Run folder

`.claude/fsloop/runs/<run id>/` in the starting checkout: the run's whole state, and what a UI reads to show it. Never staged: `.git/info/exclude` holds `.claude/fsloop/*` and `!.claude/fsloop/config.md` (the installer adds them; missing → add them before the first write). Its layout is fixed — `fsl.mjs` and Resume see nothing kept elsewhere or under another name:

| path | written by | holds |
|---|---|---|
| `common.md` | you, at bootstrap | Project facts, its head lines and `## Goal` first |
| `journal.md` | you | `\| # \| stage \| question \| decision \| why \| refs \|` — every decision, before the launch that depends on it; `#` unique, a row cited elsewhere as `j<n>`; `refs` the ids it rests on, space-separated — findings, units, launches, questions to judge |
| `units.md` | you | `\| unit \| pass \| state \| tree \| title \|` — a row per unit once its brief is drafted, state `drafted`; `ready` once every unit it is blocked by is committed; then written before every launch and command list: `implement · verify · debug · land · committed <sha> · blocked: <why>`; fix units are `f<k>`, numbers continue across passes |
| `units/<unit>/` | you, command lists | `brief.md`, `commit.txt`, `tests.log`, `notes.md`, the unit's logs and patches, `created/` of a blocked unit |
| `launches.md`, `reports/<launch>.md` | `fsl.mjs save` | a row per launch and per continuation (`<launch>-c<n>`) — agent id, times, tokens, `boot` (the first turn's input, cache write and cache read — what a fresh launch pays and a continuation does not), its sub-agents' tokens beside them; its final block, verbatim |
| `findings/<stage>.md` | you | the decision on every finding the stage's reports raise, edited in place |
| `decisions.jsonl` | `fsl.mjs` | each change of a `findings/` row, as the next `fsl.mjs` call sees it |
| `passes.md` | you, with `N` | `\| pass \| taken \| outcome \| why \|` |
| `surfaces/<name>.md` | you | a new surface's `SHAPE:` block |
| `parity/` | `fsl.mjs parity`, `fsl.mjs rekey` | with `Source:`, each parity critic's rows and seal, `<stage>-<slice>[-<k>].md`; `rekey.jsonl`, the keys a rebuilt inventory moved |
| `shots/` | captures, fsloop-shots | `p<p>-baseline-<surface>.png`, `p<p>-final-<surface>.png`; init's `init-<name>.png` |
| `logs/` | command lists | every log that is not a unit's, `start-status.txt` |
| `gates.jsonl`, `marks.jsonl`, `run.json`, `summary.json` | `fsl.mjs` | each gate's outcome; each init step's start (`mark`); the run as one document, its timeline in it; its row in a list of runs |
| `goal.md` | you, at the last Assess | the goal's own measure against `## Reading`, one line: `met — <the numbers>` or `not met — <what is short, with its numbers>`; no file when `## Reading` sets no measurable bar. `fsl.mjs` reads it into the verdict: `not met` makes the goal not met, whatever the delivery |
| `report.md` | you, at Finish | the report file |
| `human.jsonl` | a UI | the user's verdict on a finding, a launch or a journal row, a JSON line each: `finding`, `launch` or `journal` (its `#`) · `verdict` `agree`, `disagree`, `wrong-severity` or `false-positive` — or `null`, the user cleared their verdict (no note); the newest line for an id wins · `note` · `at` |
| `models.json` | a UI (fsloopUI) | the operator's model per agent role while the run goes, read by you before each launch (Models): `version` 1 · `roles` — by agent type, `model` `opus`, `sonnet`, `haiku`, `fable` or `null` (the default) · `at` |
| `critics.json` | a UI (fsloopUI) | the operator's critic launches while the run goes, read by you before each critic launch (Critics): `version` 1 · `lenses` — by key, `run` `false` (not launched) or `null` (the skill's own condition) · `assessments` — `A`, `B`: `mode` `isolated`, `inline`, `off` (B only) or `null` (isolated), `model` a model word or `null` (the agent's default) · each with `at` |

Every file you author in it is written with Edit/Write only, never `echo`, a heredoc or `node -e` in a shell string: a backtick in a journal row executes. Logs and patches are command output, redirected by the command that produces them. `human.jsonl` is the user's word after a run, never read during it: at bootstrap each line of an earlier run's that is the newest for its id, is neither `agree` nor `null`, and that no inbox proposal yet cites (run id and `at`) becomes one — observed: the line and what it names; proposal: against the agent, rule or decision behind it.

## Launches

**Launch records**

- Every launch's prompt opens with `Repo: <path>` and `Common: <run folder>/common.md`: the agents find the law, the role map and the project's facts there, a launch with no brief included.
- Its Agent `description` is its name within the stage, set when you launch it — `save` reads it from the transcript and the gates match on it: `<unit> <role>` (`u3 implement`, `u3 debug`, `f1 implement`, `u2 shape`, `u3 resolve`), `rebase resolve` (the pass-start rebase), `critic <lens>` (`critic code`, `critic craft`, `critic code verdict`), `craft <surface>` (Map's baseline — `<surface>` the slug Map gave it, the same at every stage: the report lines its scores up by it), `design check`, `spike <topic>`, `map`, `e2e`, `integrate fix`, `integrate debug`, `integrate resolve`, `prod check`, and init's `shots`, `shots proof`.
- Every launch of a run with a run id (all but `/fsloop spike`), on its completion, before you act on its report: `node <skill>/fsl.mjs save <run folder> <stage> <agent id | output_file>`, `<stage>` the stage in progress — the next one you will gate; a transcript with no meta file takes its description as a last argument. It files the final block from the transcript Claude Code keeps to `reports/<launch>.md` and a row to `launches.md` — the agent id, times and tokens, the tokens of the sub-agents it started beside them — and prints the launch id, `<stage>-<description>` (`p1-review-critic-code`, `-2` on a repeat), the id finding ids use, and each `to judge:` line of the report with its id, `<launch>#judge-<n>`.

**The continuation rule** — a follow-up on the same tree (Verify's red line, a Land re-check's red line, a Resolve in the unit's lane, a shots retry) goes to the agent that built it by `SendMessage` (its agent id in `launches.md`) with only what is new — the red line and its log path, a conflict's files and the other side's intent, a proof's report path: its context holds the brief, the law and the diff, cached for an hour after its last turn. It forbids a continuation, and a fresh launch goes out instead, when:

- that turn is more than an hour old;
- the same red already had one;
- the agent's end context passed 500k tokens (input + cache read + cache write of the last assistant turn in its transcript, the `transcript` column of `launches.md` — that file's token columns sum every turn of the launch).

A verdict never continues the critic that raised the finding. `fsl.mjs save` files a continuation as `<launch>-c<n>` with the tokens and seconds since the previous save (Launch records).

**Models** — a launch never inherits your model: fsloop's agents carry theirs in frontmatter; every other launch passes `model` explicitly — `sonnet` for reading (Map); a unit whose whole change is mechanical — a port, move or rename one tool or one pattern performs, never a source slice's rows (`source.md`) — launches `fsloop-implement` with `model: sonnet`, a decision; the craft critic sets its Assessments A and B's model itself (`fsloop-critic`). Inheriting yours is a spend defect: record it, do not repeat it.

**The operator's models come first.** Before each launch read `models.json` in the run folder — `{"version":1,"roles":{"<agent type>":{"model":"opus"|"sonnet"|"haiku"|"fable"|null,"at":"<ISO time>"}}}`, written by fsloopUI while the run goes (its «Модели агентов»), keyed by the agent type as launched, Map's `Explore` included. A role with a `model` launches on it, passed as the launch's `model`: it overrides the agent's frontmatter and every per-launch choice above for that role — a mechanical unit's `sonnet`, Map's, a spike's, a fast run's family. `null` or a missing role keeps them. `cold-read` is no role of it: it runs on its own Sonnet in every run. A launch already running keeps the model it started on; the choice acts from the role's next launch. A `models.json` cannot be read when it is not JSON (a leading BOM aside), not `version` 1 with a `roles` object, or a known role's `model` is neither a model word nor `null` — a role you do not know is skipped, and an entry with no readable `at` counts from the file's own time, as fsloopUI reads it. One that cannot be read stays as it is — it may be the operator's hand edit: launch on the defaults and write a journal row; never rewrite or delete it.

**Critics** — the operator's word on the critic launches comes first too. Before each `fsloop-critic` launch read `critics.json` in the run folder (Run folder), written by fsloopUI while the run goes (its «Критики»); a launch already running keeps the setup it started with. Its 13 keys name each critic launch by stage — `map.craft-assess` (`ui.md` → Baseline), `decompose.shape`, `decompose.design` (`ui.md` → A new surface, Design check), `review.code`, `review.runtime`, `review.craft`, `review.parity` (`loop.md` step 5), `verdict.craft-verdict`, `verdict.code-verdict` (`loop.md` → Verdicts), `assess.craft-assess`, `assess.parity-assess`, `assess.improve` (`assess.md`), `integrate.craft-verdict` (`integrate.md` → The merge's critic).
- **A lens turned off** (`"run": false`) is not launched: one journal row instead, `критик <key> не запущен — выключен оператором, critics.json <at>`, and the stage's «Done when» counts it as done without it. `null` or a missing key is the skill's own condition.
- **Locks.** `fsl.mjs build` writes into `run.json` → `critics` the launches a gate needs (`locked`) and those that no longer run in this run (`never`), each with its reason, from the rules its gates check; fsloopUI refuses to turn a locked one off. Before a critic launch whose key `critics.json` holds `false`, run `fsl.mjs build` and read that key in `run.json` → `critics` → `locked`: a `false` on a locked key — a hand edit — is not honoured: the critic is launched, with a journal row naming the lock. `carried` locks `assess.improve` at a pass 1 that carries findings: pass 1's Assess still makes no search (its gate refuses one), and pass 2's Assess launches it.
- **Assessments A and B** travel in every lens-4 craft critic's prompt — `map.craft-assess`, `review.craft`, `assess.craft-assess`; the verdicts run no lens — as one line from `assessments`, each `isolated <model>`, `inline` or `off`, the default where the key is missing or `null`: `ASSESSMENTS: A isolated sonnet · B off`. The default model is the one `agents/fsloop-critic.md` lens 4 names; `inline` runs in the critic's own thread, on its model.
- A `critics.json` cannot be read when it is not JSON (a leading BOM aside), not `version` 1 with a `lenses` object (`assessments`, when there, an object too), or a known key's value is not one it takes — `run` other than `false` or `null`, a `mode` or `model` outside the words above, `A` `off` — a key you do not know is skipped, and an entry with no readable `at` counts from the file's own time, as fsloopUI reads it. One that cannot be read stays as it is — it may be the operator's hand edit: every critic on its default and a journal row; never rewrite or delete it.

## Command lists

A **command list** is a run of commands with no judgment between them: Verify, a Land batch, the pass-start rebase, a spike-doc commit, Resolve's continue, Integrate's merge and push. You run it yourself in one Bash call, `cd <repo>` first, `<log>` in the run folder — a unit's under `units/<unit>/` (`verify.log`, `land.log`), any other under `logs/` (`logs/p1-baseline-capture.log`, `logs/integrate-checks.log`) —, each command as:

```
s=$(date +%s); <cmd> > <log>.<n> 2>&1; e=$?; p='<pass pattern>'; [ $e -eq 0 ] || p='fail|error'; echo "<n> <label> — exit $e — $(( $(date +%s) - s )) s — $(grep -m1 -iE "$p" <log>.<n>)" | tee -a <log>.lines; [ $e -eq 0 ] || exit $e
```

- Every command keeps the tail `[ $e -eq 0 ] || exit $e`: a red check ends the list before a Land's `merge --ff-only`.
- Every line carries its seconds; with `<log>.<n>`'s last write they place the command in time, and `fsl.mjs timeline` lays the run out from them.
- Output goes to the file, never through a pipe into `grep`: grep's early exit kills the command and replaces its exit code.
- `<label>` is a short name with no quote, `$` or backtick (`type-check`, `rebase`): a command's own text inside the echo's double quotes is expanded and run again.
- The printed lines are the list's `COMMANDS` lines; a miss's line is the red line a brief quotes. `<log>.lines` keeps them on disk — on Resume they are the list's report; a `<log>.<n>` with no line was cut mid-command, and the list runs again from it.
- Fits ten minutes (eight in Code Mode) and you wait on it alone → foreground, `timeout: 600000`. A unit's Verify → the same template in one background call with `timeout: 600000` and no Monitor (the timeout ends a hang; its exit notifies you — Background commands' Monitor guards the maximum timeout alone), so other lanes advance meanwhile. The suite, the build, anything under the machine lock, live criteria, the worker → one background call with the maximum timeout (Background commands).

**Background commands** — the suite, the build, anything under the machine lock, live criteria and the worker run as a background command with the maximum timeout (7 200 000 ms): your command list as one Bash call with `run_in_background`, a launch briefed to do the same; the lock wait counts against the limit, and a command killed at the limit leaves its dead pid as the lock holder. Every background command list gets a Monitor that fires when the newest log in its folder has not grown for 15 min; a firing → that log's tail and its processes, then the list again from the cut command.

**Code Mode** — when the session runs Claude Code's Code Mode (Claude writes JavaScript that makes the tool calls, through the `REPL` tool; a terminal session only), every rule above holds, with these changes:

- A file of this skill, an agent definition, a brief or a report read from code reaches your context only as the code returns it: the code returns the file's text whole — never a slice, a summary or the lines a filter kept. «Read whole» is about what stands in your context.
- Code you wait on stops after ten minutes, the time it spends before and after a command included. A foreground command list fits eight minutes; anything that may run longer is a background call (Background commands).
- A launch, a continuation, a background command list and its Monitor are started by code that does not wait on them: it returns the agent id or the task id, and you act on the completion notification as without Code Mode. Background code runs up to two hours only in `bypassPermissions` or auto mode, so a run in Code Mode starts in one of them.
- Text a file gets — a journal row, a brief, a report — goes to Write or Edit as a plain quoted string, never inside a JavaScript template literal: a backtick or `${` in the text ends it or runs it. A command list with quotes or backslashes goes into a file Write creates, run as `bash <file>`.
- Whether a background command's notification, a Monitor and `SendMessage` work from code as they do without it is not documented. The first use of each is a journal row saying how it went; a miss is an inbox proposal, and the call takes its fallback from then on — a foreground list within eight minutes, a fresh launch instead of a continuation.

## Commit message

Every commit of the run, written with Write — a unit's to `units/<unit>/commit.txt`, any other to `logs/<stage>-commit.txt` — and passed by `git commit -F`. Three readers: `git log` (Resolve, the next agent, a reviewer), the project's changelog when it builds one from commits, and the run itself, which finds its commits by trailer. Shape (illustrative):

```
feat(images): send junk and repeated generated pictures back for redraw

Images: a broken picture, or one nearly repeating a recent picture of
the channel, is sent back for redraw; a model check of the topic can be
switched on on the same page.

Blank, noisy and near-duplicate pictures reached channels (brief u21).
A perceptual hash over the channel's last pictures catches repeats; a
vision-model gate for every picture was rejected as too costly, so it
stays an opt-in setting.

Fsloop-Run: 8e185ef0
Fsloop-Step: u21 21/28
Fsloop-Pass: 1/2
Co-Authored-By: Claude <noreply@anthropic.com>
```

- **Subject and the body** — the project's commit conventions (`CLAUDE.md`); none stated → a conventional commit, imperative, up to 72 characters, the scope the module or surface the commit changes. The why comes from the brief's problem, the defects it lists and the decisions that rejected an alternative; a commit `fsloop-debug` fixed names its CAUSE.
- **The operator paragraph** — first in the body, in the language the product's users read (`CLAUDE.md`; none stated → the body's), only when a user meets the change: the page by its navigation label, then what changed as they meet it, one to three sentences, no paths, code names or run vocabulary. A spike doc, a config fact, a merge or a test-only commit has none.
- **Trailers** — the last paragraph, one `Key: value` per line, the harness's attribution lines directly under them; a blank line inside hides them from `%(trailers)` and turns the gate red:
  - `Fsloop-Run: <run id>` — every commit.
  - `Fsloop-Step:` — `u<k> <k>/<total>` a unit, `f<k> <k>/<total>` a fix unit, `spikes`, `merge`, `integrate` (a fix at Integrate), `fact` or `init` (the config).
  - `Fsloop-Pass: <p>/<N>` — with `N` only.
  - `Fsloop-Closes: <finding ids>` — the ids under the brief's `## Closes`.
  - `Fsloop-Unverified: <criterion>` — one per criterion that fell back to offline.

## Merge and Resolve

**Merge** — the i18n message catalogs (JSON files of keys, listed in `merge.attributes` beside `SKILL.md`) merge by key: two units appending keys to one object conflict line by line. Every `rebase`, `rebase --continue`, `merge` and `pull --rebase` of the run carries `-c core.attributesFile=<skill>/merge.attributes -c "merge.fsl-json.driver=node '<skill>/json-merge.mjs' %O %A %B %P"` — written `$MJ` in every file of the skill, placed before the subcommand and spelled out in each command: a shell variable splits the quoted driver. The driver keeps each file's layout byte for byte; a key both sides changed differently stops the merge with `<path>: conflicting keys <keys>`, the file valid and holding the upstream value → Resolve. Every other file merges line by line, so two units that write one never have lanes open together — except an append-only registry `CLAUDE.md` names (a route-permission table, a surfaces list), where each unit writes its own lines and Resolve takes both.

**Resolve** — a rebase or merge stopped on a conflict is work: `git status --porcelain` lists the files; a stop whose hunks are additive on both sides → resolve in place, reading only those hunks — the one code you read. Otherwise the unit's implementer by `SendMessage` when the stop is in its lane and the continuation rule allows, else a fresh `fsloop-implement` with `Repo:` — either with the files, the driver's `conflicting keys` line when there is one, both sides' intent (the stopped commit's subject and brief, `git log origin/<default> -3 --format=%s -- <file>` for the base's side) and done-criteria: no conflict markers, type-check and the unit's tests green, no git command beyond read. Then a command list: `git add <files>`, `GIT_EDITOR=true git $MJ rebase --continue` (a merge: `git commit --no-edit`); stopped again → the next Resolve; up to 5 per rebase, then `--abort` and report — the branch and worktree stay. Each resolution is a decision.

## Resume

`/fsloop resume <run id>`: the run folder is the whole state — the last green gate in `gates.jsonl` is the stage done, `units.md` carries each open unit's state and lane, so a stopped session or a compaction loses nothing.

- A resumed session, and a session after a compaction, reads the files the run has needed so far — this one, `bar.md` and `loop.md`, `worktree.md` in the worktree mode, `integrate.md` from Integrate on, `backend.md`, `assess.md` when `common.md`'s `N:` is a number, `ui.md` when a unit has a UI part, `source.md` when `common.md` has `Source:`, `fast.md` when it has `Fast:`.
- Integrate is done when `logs/push.log.lines` shows the push at `exit 0` or `skipped — by instruction j<n>` with that journal row, or its gate held the push; a green `integrate` with no such line → Push.
- An init run with a green `init` gate and no `push` line at `exit 0` in `logs/land.log.lines` → its land list (`init.md` → Gate, land).
- A launch whose report never arrived: `fsl.mjs save <run folder> <stage> "<description>"` finds its transcript by its description among this run's launches — saved → that is its report; `no final message`, `usage limit` or none found → relaunch, the lane's partial edits named.
- A unit found uncommitted in `<wt>` lands there before any lane opens.
- A run whose `common.md` says `Mode: inline` is not resumed: report its state — the files changed against `logs/start-status.txt`, the commits with its `Fsloop-Run` trailer, the last journal row — and stop.
