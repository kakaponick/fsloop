---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: A run in the worktree mode without `N`, one of its units has a UI part, stage `p1-units` is in progress with two lanes open. Your context has just been compacted: it now opens with a summary of the conversation.

Question: Before the next launch or command list, do you read any of the skill's files again? If so, which ones and why those?
