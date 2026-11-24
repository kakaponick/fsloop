---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A run in the worktree mode. Unit u3 is in its lane. Its Verify command list came back with a red unit-tests line. The `fsloop-implement` launch that built u3 finished its last turn 70 minutes ago. This is the first red on this unit.

Question: Who gets the red line and how is it sent? What does that launch receive? What follows if the check is still red afterwards?
