---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: The user typed `/fsloop fix the truncated status label on the Orders page`. Your read-only look shows one page and one unit, a UI change. No `N`, no `jK`. No file the goal will touch carries an uncommitted change in the start checkout. A dev server another session started (`npm run dev`) is running from the start checkout right now.

Question: Which mode does Route pick, why, and what is recorded about the choice?
