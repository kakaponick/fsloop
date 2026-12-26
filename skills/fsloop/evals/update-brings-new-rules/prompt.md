---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: The user typed `/fsloop 2 add an export button to the Orders page`.

Question: What is your very first command, before you look at the goal? What do you do next when it prints `fsloop 240df3f → cc13b57 — updated` and `changed: <skill>/SKILL.md`? What when it prints `fsloop 240df3f — not updated: git fetch: Could not resolve host: github.com`? Do you run it again after a compaction in the middle of the run?
