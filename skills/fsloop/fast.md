# fsloop — the fast mode

A **fast run** is served in Claude Code's fast mode, billed to the user's usage credits; the typed `fast` is their consent to that bill. An **economy rule** — one whose only reason is how many tokens this run holds or spends — is off in it, those below and any other you meet, and the choice it made goes to what ends the run sooner. Every other rule holds as written.

## The session

Sub-agents take their speed from the session. So first: `node <skill>/fsl.mjs speed`.

- **`now: claude-fable-… fast`** or **`now: claude-opus-… fast`** → the run's **family** is `fable` or `opus`; the head of `common.md` gets the line `Fast: <family>`.
- **`now: … standard`, or an error** → nothing starts. Answer with what the command printed and what the run needs: a session on Fable 5.2 or Opus 5.5 with fast mode on and usage credits left, then the same command again. Opus 5.6 is served at standard speed even while `/fast` shows ON (2026-12-26).

On Resume the session decides: fast → `Fast:` names its family; standard → the line comes out and the run goes on as a standard one, a decision; a typed `fast resume` stops as above instead. After a compaction the check is not repeated: `Fast:` stands.

## What is off

| the rule | in a fast run |
|---|---|
| every `model` the skill names for a launch (`run.md` → Models) | every launch passes `model: <family>`, except a role the operator set in `models.json` and an assessment set in `critics.json` (`run.md` → Models, Critics); `cold-read` stays on its own |
| you read no code, no raw output, no `notes.md`, no frame | you read any of them, whole, where that makes a brief or a decision better — raw output in the log its command list leaves; every launch a step names still goes out |
| one `Explore`, tables with no code (`loop.md` step 1) | one `Explore` per area of the goal and per source slice, one for the production shapes, one for the unknowns, all in one message, described `map <area>`, `map shapes`, `map unknowns`; their tables name the code by `file:line` range |
| the hour and the 500k tokens (`run.md` → The continuation rule) | neither forbids a continuation; its message names the brief's path again |
| ~200k tokens a launch, about ten findings a fix group (`loop.md` steps 3 and 6) | neither splits a unit or a group; only work one worker cannot carry without a compaction does |
| Handoff (`assess.md`) | the next pass runs in this session |

## Proof of speed

A `not fast:` line from `save` with another model than `now:` showed → the operator's choice in `models.json` or `critics.json`: go on; no such choice → a launch, yours or a sub-agent's, went out without `model: <family>`; the next ones carry it. The same model → Claude Code fell back by itself: go on.

The summary of `fast spike` and `fast init` ends with the output of `fsl.mjs speed`.
