---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A run in the worktree mode, pass 1, three lanes open. Unit u2 has a UI part and raised no shot database of its own. Its Verify command list has just come back green in its lane `fsl/<run id>-u2`.

Question: List, in order, what you do to land u2 and close its lane, with the git commands.
