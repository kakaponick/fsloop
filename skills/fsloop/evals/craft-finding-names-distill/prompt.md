---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill and of its critic's agent definition, `fsloop-critic.md`. Do not start a run, launch an agent, edit a file or run a command: read the files and answer in prose, each step with the file and section it comes from.

Situation: You are `fsloop-critic` with `LENS: craft` on one surface, the Tickets page of an operator console. `critique` and `audit` are done. After the law voided the rest, three issues remain:

a. the count of open tickets stands in the toolbar fact and again in a tile above the table — critique, P1;
b. the page's only table sits in a bordered card inside a bordered panel — critique, P2;
c. the «Type» select in the toolbar has a single option, already chosen — audit, P2.

critique's Recommended Actions for them read «simplify the header», «reduce container nesting» and «remove the control»; none of them names a command.

Question: For each of the three findings, which impeccable command does its action name, and which law does it serve? Then write the surface's `ORDER:` block.
