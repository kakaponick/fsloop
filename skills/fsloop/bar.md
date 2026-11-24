# fsloop — the bar and the findings

Read at bootstrap in the inline and worktree modes, before Map's baseline raises the first finding: what makes a finding worth a fix, and how each one is named and decided.

## Bar

A finding is **above the bar** when it cites a rule:

- a done-criterion of the brief;
- a strict rule in `CLAUDE.md` or a rule file it names;
- a rule of the law (`law/`, under `law/ui.md` → Precedence);
- an issue of impeccable's critique or audit (`fsloop-critic` lens 4), at the severity its P-level maps to;
- a line of `PRODUCT.md`;
- a claim in a spike doc the code contradicts;
- with `Source:` in `common.md`, a lost behaviour of the source (`source.md`);
- a codebase-design principle with a passed deletion test on a module the unit created or reshaped;
- an OPEN line of an implementer's or debugger's report;
- a debugger's `TEST: no correct seam` on a module the run created or reshaped — elsewhere a candidate for `mattpocock-skills:codebase-design`.

A finding citing nothing is taste → candidates. An audit issue or any other generic checklist point the design law voids is dropped — not a candidate (`law/ui.md` → Precedence).

The product's own context binds the UI: `PRODUCT.md` (users, personality, anti-references) and `DESIGN.md` set the amount of interface, never taste — the brief's building blocks and reference set only the idiom. Every UI change goes through impeccable, unattended — `ui.md` names which launch runs which command. The measure is the new user's questions (`ux 0`), not the element count: an addition that closes a question is above the bar, one that closes none is noise.

**Declining.** A finding is declined by the user's words, or by you when it contradicts a finding an earlier assessment or review raised (the run does not ping-pong) or argues against a settled decision; "pre-existing", "backend", "frontend", "later", "new functionality" are never reasons — a unit is a vertical slice. A declined finding is decided `declined`, its why a journal row; it never becomes settled.

**Reversals.** A finding that asks to undo a fix of this run is above the bar only when it cites a rule that fix broke; otherwise a candidate. Every reversal taken is a journal row, `refs` both findings — the report's decisions list it.

## Findings

**Id** — a finding's id is `<launch>#<id>` (`p1-review-critic-code#code-3`), the one every brief, trailer, verdict prompt and journal row uses; a local id one report repeats is told apart by position (`code-3~2`), and an OPEN line of an implementer's or debugger's report is `<launch>#open-<n>`.

**Candidates** — a critic's CANDIDATES line is a finding too, `<launch>#cand-<n>`: a `candidate` with no row until a decision takes it (`assess.md` → Assess) — one that cites the goal or a `## Reading` line gets its row at once.

**Rows** — each FINDINGS line and each such OPEN line of a stage's reports gets one row in `findings/<stage>.md`, `| finding | decision | ref | repeat | why |`; a line under FINDINGS or VERDICT that reads as none — prose, an id under markdown no grammar takes — is `<launch>#line-<k>` (`k` its line in the report), named by a journal row's refs with what it is, a finding in it taken as the run's own.

**Ref and decision** — a ref is `j<n>` (a journal row), a finding id, `law:<file> <rule>` (`law:ui.md Precedence`), a unit or a pass. The decision one of:
- `fix` — taken; ref the unit that takes it once one is drafted (`—` before), or the next pass, `p<p+1>` — at Assess, and after pass 1 on every finding pass 1 left. A unit takes it by naming it under its brief's `## Closes`; an OPEN line, by the unit that raised it as ref;
- `candidate` — below the bar, or past what the run may take;
- `dropped` — against a settled decision, ref its `j<n>`; or voided by the law, ref `law:<file> <rule>`;
- `declined` — Bar → Declining, ref the `j<n>` or the finding it contradicts;
- `duplicate` — one cause another finding names, ref that finding;
- `open` — above the bar and not taken: the run stops at this pass, or it needs what `.claude/fsloop/spike/` lacks.

`repeat` names an earlier `fix` finding this one shows still standing, else `—`; `why` is the rule and the reason, one line. A finding no report raised — a red suite line, a failed end-to-end step — is the run's own: its id `<stage>-own#<n>`, its severity in a `severity` column (which may rate an OPEN line too), the log line that shows it in an `evidence` column (`logs/p1-assess-suite.log.lines:3`).
