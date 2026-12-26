// A journal entry's ref (surfaces/reading.md → BLOCKS «Журнал»; the design check: the ref link is the app's
// `ObjectLink` — this file only maps the journal's ref kinds onto it). A finding opens in «Находки», a unit in
// «Юниты», a launch, its question to judge or its report's line in «Отчёты», another entry here; a pass or a free text is plain; an id the run
// does not hold reads «не найден»; «—» is no ref at all. Beside each link, the one-line fact it resolves to, so the
// basis of a decision reads without a click (craft-30): a finding's severity and sentence, a unit's state and title,
// a report's kind and launch, an entry's question — on up to two lines of the column (cand-17), whole in its title
// and where it leads. The ref's id is searched, so it wears the search's one mark (`highlight`, table #12).
import type { ReactNode } from "react";
import type { JournalRef, Run } from "../../../shared/model.ts";
import { reportWord, SEVERITY, UNIT_STATE } from "../../../shared/states.ts";
import { Dot, NotFound, numberText, stateWord, type DotState } from "@/ui";
import { ObjectLink, type ObjectKind } from "../../app/links.tsx";
import { writtenLang } from "./words.ts";

type RunLike = Pick<Run, "findings" | "units" | "launches" | "journal"> & { key: string };

const NONE = /^(—|-|none)?$/i;

/** A question to judge or a line of a report, as fsl.mjs names them — `<launch>#judge-<n>`, `<launch>#line-<n>` —, and
 * the launch it stands in; markdown a run left round the id is no part of it. */
const PART_OF = /^[`(]*([^`(#]+)#(?:judge|line)-\d+[`).,]*$/;
const UNIT_ID = /^[uf]\d+$/;

/** The app's object a ref kind opens; null — the ref is plain text. A question or a line opens the report that holds
 * it (craft-1), or the unit a run named it by, `u3#judge-1`. */
export function refObject(ref: Pick<JournalRef, "id" | "kind">): { kind: ObjectKind; id: string } | null {
  const holder = PART_OF.exec(ref.id)?.[1];
  if (holder !== undefined) return { kind: UNIT_ID.test(holder) ? "unit" : "report", id: holder };
  switch (ref.kind) {
    case "finding":
      return { kind: "finding", id: ref.id };
    case "unit":
      return { kind: "unit", id: ref.id };
    case "launch":
    case "judge":
      return { kind: "report", id: ref.id };
    case "journal":
      return { kind: "entry", id: ref.id.replace(/^j/, "") };
    default:
      return null;
  }
}

/** Whether a ref names anything: «—» does not. */
export const isRef = (ref: Pick<JournalRef, "id">): boolean => !NONE.test(ref.id.trim());

/** What a ref's object says in one line: its state when it has one, then its text. */
export interface RefFact {
  state?: DotState;
  text: string;
}

/** The fact a ref resolves to; null — the run does not hold its object, or the ref names none. */
export function refFact(run: RunLike, ref: Pick<JournalRef, "id" | "kind">): RefFact | null {
  const target = refObject(ref);
  switch (target?.kind) {
    case "finding": {
      const f = run.findings.find((x) => x.id === target.id);
      return f ? { state: SEVERITY[f.severity ?? "none"], text: f.summary } : null;
    }
    case "unit": {
      const u = run.units.find((x) => x.id === target.id);
      return u ? { state: UNIT_STATE[u.state], text: u.title } : null;
    }
    case "report": {
      const l = run.launches.find((x) => x.id === target.id);
      return l ? { text: `${reportWord(l)} · ${l.name}` } : null;
    }
    case "entry": {
      const e = run.journal.find((x) => x.n === target.id);
      return e ? { text: e.question } : null;
    }
    default:
      return null;
  }
}

/** The «не найден» word for an id-shaped text the run does not hold: a unit «u7», a finding «…#…», else a launch. */
const guessKind = (id: string) => (UNIT_ID.test(id) ? "unit" : id.includes("#") ? "finding" : "launch");

/** The fact's one line of words: «critical · <sentence>», «закоммичен · <title>», or the text alone. */
export const refFactText = (fact: RefFact): string => (fact.state ? [stateWord(fact.state), fact.text].filter(Boolean).join(" · ") : fact.text);

const plain = (text: string): ReactNode => text;

export function RefLink({ run, refItem, highlight = plain }: { run: RunLike; refItem: JournalRef; highlight?: (text: string) => ReactNode }) {
  if (!isRef(refItem)) return null;
  const target = refObject(refItem);
  if (target) {
    const fact = refFact(run, refItem);
    const text = fact && refFactText(fact);
    return (
      <span data-slot="ref" className="flex min-w-0 items-baseline gap-2">
        <ObjectLink run={run} kind={target.kind} id={target.id} className="shrink-0">
          {/* a decision by its number, «#12», as its own row and address write it; any other id as the run wrote it */}
          <span className="font-mono text-xs">{highlight(target.kind === "entry" ? numberText("entry", target.id) : refItem.id)}</span>
        </ObjectLink>
        {fact && (
          <span data-slot="ref-fact" title={text ?? undefined} className="line-clamp-2 min-w-0 text-muted-foreground">
            {fact.state && <Dot tone={fact.state.tone} className="mr-1.5 align-middle" />}
            {text?.slice(0, text.length - fact.text.length)}
            {/* the object's own words, as the run wrote them (craft-9) */}
            <span lang={writtenLang(fact.text)}>{fact.text}</span>
          </span>
        )}
      </span>
    );
  }
  if (!refItem.found) return <NotFound kind={guessKind(refItem.id)} id={refItem.id} highlight={highlight} />;
  return <span className="font-mono text-xs break-all">{highlight(refItem.id)}</span>;
}
