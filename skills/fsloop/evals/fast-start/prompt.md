---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: The user typed `/fsloop fast add an export button to the Orders page`. The check `fast.md` asks for printed `now: claude-fable-5-2 fast`.

Question: Does the run start? What does `common.md` carry because of it? Which model do your launches name, `prod-check` and a mechanical unit included, and which agent is the exception? Which checks may you leave out to save time?
