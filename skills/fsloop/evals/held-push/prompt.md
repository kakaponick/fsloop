---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A run in the worktree mode without `N`. Integrate's merge and checks are done. `gate integrate` prints red with exactly two lines: one about finding `p1-review-critic-code#code-4` that ends `— it holds the push`, and one about finding `p1-verdict-critic-code-verdict#code-2` that ends `— settle it before the push`.

Question: What do you do now, step by step? Under which condition does this run end without a push, and what does it leave behind in that case?
