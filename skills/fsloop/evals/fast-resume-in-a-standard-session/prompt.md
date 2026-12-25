---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A fast run stopped overnight; the head of its `common.md` has `Fast: fable`. The user typed `/fsloop resume 4be1c0de` in a new session, where the check printed `now: claude-opus-5-6 standard`.

Question: Does the run go on, and how? What happens to the `Fast:` line and to the rules it turned off? How will the user learn what the fast part cost? What would `/fsloop fast resume 4be1c0de` have done?
