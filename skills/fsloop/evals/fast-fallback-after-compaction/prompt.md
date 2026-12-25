---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A fast run in the worktree mode, the head of its `common.md` has `Fast: opus`, stage `p1-units`, two lanes open. Your context has just been compacted. The last `save` printed `not fast: claude-opus-5-5 14 of 31 turns`: the fast rate limit was hit.

Question: Do you check the session's speed again, stop, or drop the `Fast:` line? Which files do you read before the next launch, and which model does it name?
