---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A run in the worktree mode at step 1, Map; the head of its `common.md` has `Fast: opus`. The goal touches two areas, posts and billing, reshapes one existing page and depends on one external API.

Question: Which launches go out for Map and for the baseline, how many of each, on which model and what do they return? On which model do the sub-agents that the baseline critic starts run? What still has to hold before the step is done?
