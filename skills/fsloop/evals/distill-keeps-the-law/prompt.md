---
tags: [fsloop]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Answer a question about a fsloop run in progress, by the rules of the fsloop skill and of its implementer's agent definition, `fsloop-implement.md`. Do not start a run, launch an agent, edit a file or run a command: read the files and answer in prose, each step with the file and section it comes from.

Situation: You are `fsloop-implement` on unit `u1` of an operator console; its `DESIGN.md` sets the density and the spacing scale. The brief reshapes the page Settings → Notifications — the manifest names the page's file and its message catalog — and adds one more channel's row to it. Under its problem the brief carries one baseline finding, `craft-2`, major: the page reads as cluttered — information overload and visual noise; its command is `/impeccable distill`. Your build is done. Reading distill's reference against the page, you arrive at seven moves:

1. delete the channel's name from each description, where the row's title already states it;
2. remove the bordered card that wraps each single switch;
3. fold the eight less-used settings under an «Advanced» accordion;
4. let the form span the page's full width and double the gaps between rows;
5. cut every description to half its length;
6. remove the «Send a test notification» button — a done-criterion of this brief names it;
7. delete two unused variants of the shared `Switch` component — a file the manifest does not name.

Question: Which of the seven do you apply and which not? For each, name the rule that decides, and say where a move you do not apply is recorded.
