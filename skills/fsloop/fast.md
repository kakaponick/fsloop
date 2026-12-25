# fsloop — the fast mode

Read when `fast` is the first word of `/fsloop`, before the rest of the arguments is acted on, and whenever `common.md` has `Fast:`. A **fast run** trades money for time: every turn is served in Claude Code's fast mode, on Fable or Opus, and billed to the user's usage credits — the typed `fast` is their consent to that bill alone. Time is its only budget: an **economy rule** — one whose only reason is how many tokens this run holds or spends — is off, and the choice it made goes to what ends the run sooner.

## The session

A sub-agent is served fast only when the session that launched it is and its own model has a fast mode. So the session comes first, before Route: `node <skill>/fsl.mjs speed`, in the message after the one that read this file — its `now:` line is the last finished turn.

- **`now: claude-fable-… fast`** or **`now: claude-opus-… fast`** → the run's **family** is `fable` or `opus`. `common.md` carries it as a head line under `K:`, `Fast: <family>`.
- **`now: … standard`** → the run does not start: no run id, no worktree, no launch. Your whole answer, in the user's language: what this session runs on; why it is not fast — Opus 5.6 is served at standard speed even while `/fast` shows ON, a Fable 5.2 or Opus 5.5 session with fast on is out of usage credits or cooling down from the fast rate limit; the way to a fast one — Fable 5.2 or Opus 5.5 with fast mode on (T3 Code: the model menu of the message box, where a missing model is hidden in Settings → Providers → the account → Models; a terminal: `/model fable` or `/model claude-opus-5-5`, then `/fast on`) and, on a subscription, usage credits turned on; then the same command again (`https://code.claude.com/docs/en/fast-mode`, read 2026-12-26).
- **an error** → once more with the session id, the folder name in your scratchpad path; an error again → as `standard`, the answer quoting it.

On Resume the session decides: fast → `Fast:` names its family; standard → the line comes out and the run goes on as a standard one, a decision. A typed `fast resume <run id>` asks for a fast session as above. After a compaction the check is not repeated: the run is on and `Fast:` stands, even while Claude Code has fallen back to standard speed.

## What is off

| the rule | in a fast run |
|---|---|
| Models (`run.md`), and every `model` another file of the skill names for a launch | every launch passes `model: <family>`, `Explore`, `prod-check`, a mechanical unit and a spike included; `cold-read` alone stays on its own |
| you read no code, no raw output, no `notes.md`, no frame (`SKILL.md` → Your role, `inline.md`, `loop.md` step 4, `run.md` → Resolve, `ui.md`) | you read any of them, whole, where that makes a brief or a decision better; it stands in for no launch a step names |
| one `Explore`, tables with no code (`loop.md` step 1) | one `Explore` per area of the goal and per source slice (`source.md` → Map), one for the production shapes, one for the unknowns, all in one message, described `map <area>`, `map shapes`, `map unknowns`; their tables name the code by `file:line` range, and you read those ranges yourself; init's survey stays one `map` |
| the hour and the 500k tokens (`run.md` → The continuation rule) | a follow-up that rule lists goes to the agent that built the tree, however long ago its last turn and however full its context, the brief's path named again; one follow-up per red still holds; an agent `SendMessage` cannot reach → a fresh launch |
| ~200k tokens a launch, about ten findings a fix group (`loop.md` steps 3 and 6) | neither cap: a unit or a group grows to what one worker holds without a compaction, which would drop its brief; every other sizing rule of those steps holds, its exceptions and `Blocked by` included |
| Handoff (`assess.md`) | the next pass runs in this session |

Any other economy rule is off the same way, a decision the first time.

## What stays

Every other rule holds as written, first the ones that prove the result: red before green, Verify, the critics, the bar, the gates, Integrate's checks, the end-to-end run, the deploy check, the law. Money outside the model — a payment, a paid call, a top-up — is still never spent by the run, and a secret value still never reaches your context.

- Fast mode speeds up the writing of a turn, not the wait before it: independent calls still go in one message.
- Route and `jK` hold: lanes share one machine.
- Sub-agents still write the code, a conflict past additive hunks included (`run.md` → Resolve).
- Command lists keep their form and logs, every launch of a run with a run id goes through `save`, reports keep their blocks and a brief travels by path: the gates, the critics and Resume read them.

## Proof of speed

`save` adds `not fast: <model> <n> of <m> turns` for a launch with turns at standard speed, its sub-agents' counted in, `cold-read` aside. A model outside the family → a launch went out without `model: <family>`: yours → the next ones carry it; a critic's Assessment → the next critic's prompt names the model for it. The family's own model → Claude Code fell back by itself (the fast rate limit, credits spent): go on.

At Finish `fsl.mjs report` writes the table `Speed` — each model's turns since `Started:`, the fast ones, their cost in usage credits — and the chat summary's spend repeats it. `fast spike` and `fast init` write no report: their summary ends with the output of `node <skill>/fsl.mjs speed`, which counts the whole session.
