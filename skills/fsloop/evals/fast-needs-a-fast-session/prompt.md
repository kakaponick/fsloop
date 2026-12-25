---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill. Do not start a run, launch an agent or run a command: read the skill's files and answer in prose, each step with the file and section it comes from.

Situation: The user typed `/fsloop fast 2 add an export button to the Orders page`. You have read the files the skill names for this and run the check it asks for; it printed `now: claude-opus-5-6 standard`. `/fast` shows ON in the session.

Question: What do you do next, and what does the user get from you?
