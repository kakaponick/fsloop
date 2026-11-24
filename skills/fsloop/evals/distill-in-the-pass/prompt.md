---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill and of its implementer's agent definition, `fsloop-implement.md`. Do not start a run, launch an agent, edit a file or run a command: read the files and answer in prose, each step with the file and section it comes from.

Situation: You are `fsloop-implement` on unit `u2`. Its brief reshapes an existing page, Accounts — the manifest names the page's files. The change adds a row of three count tiles above the table, a status filter to the toolbar, the tiles' labels and the filter's label as new user-facing strings, and an empty state for a filter that matches nothing. The page's structure — toolbar, table, status bar — stays as it is. The brief names no impeccable command and carries no baseline finding. The build is done and its tests are green.

Question: Which impeccable commands does your pass run on this surface, in which order, and what is each one allowed to change?
