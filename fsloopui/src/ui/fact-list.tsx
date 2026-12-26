// The fact list (ui → Roles: fact list; ux 9; rules/ui → Layout 3): one label–value table — one label column, one
// value column, one fact to a row. A lead fact may open it — the object's state at the display step, `title-xl`, with
// an sm ink-2 second line, spanning both columns so its size never widens the label column (design-8). Outcome rows
// follow, then the facts; the facts the user decides by least fold behind one «Подробнее» row at its end, on ui-sdk's
// collapsible, open or closed as the user last left it (browser storage). Every row is 28 px: one sm line of 20 px
// with 4 px above and below. A label that names a term a new user cannot read alone carries its glossary (ui →
// Glossary: on the label that names the term, never on the value). The label column is as wide as every label, in
// ink-3, the folded ones included, so opening «Подробнее» moves no value (Strict 1).
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Tone } from "../../shared/states.ts";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS } from "./button.tsx";
import { MarginCell } from "./list.tsx";
import { usePref } from "./storage.ts";
import { GlossaryTooltip, type GlossaryEntry } from "./tooltip.tsx";

export interface Fact {
  label: string;
  value: ReactNode;
  /** The values this fact can show that a new user cannot read alone: the label carries them as its glossary. */
  glossary?: readonly GlossaryEntry[];
  /** A state, its next action, a red gate: an outcome row, placed first (ux 9). */
  outcome?: boolean;
  /** A stable key when two facts share a label. */
  key?: string;
  /** In a list with `margin`: the fact's state, its dot in the row's margin cell. */
  tone?: Tone;
}

/** The one fact that leads the list: «Ждёт вас», else «Итог», else «Этап» on the run page. */
export interface LeadFact {
  label: string;
  value: ReactNode;
  /** Its second line: the cause, or what closed it and when. */
  detail?: ReactNode;
}

export interface FactListProps {
  facts: readonly Fact[];
  /** The fact at the display step, first in the list. */
  lead?: LeadFact;
  /** The facts behind «Подробнее». */
  more?: readonly Fact[];
  /** The storage key of the fold's open state: one per kind of page («run», «report»). */
  foldKey?: string;
  /** The list's name: it is a named group for assistive technology. */
  label?: string;
  /** Every row opens with the list idiom's margin cell, a fact's `tone` its dot there (the environment's status). */
  margin?: boolean;
  className?: string;
}

export const MORE = "Подробнее";

/** A fold's one state rule (p3-review-critic-code#code-14): open or closed as the user last left it, under
 * `fold:<key>` in browser storage, closed unless the caller's `initial` says open. `Fold` and `FactList` keep their
 * state by it, and whoever reads a fold's state — the run page's header — reads it by it. */
export function useFold(key: string, initial = false): [boolean, (open: boolean) => void] {
  return usePref(`fold:${key}`, initial);
}

/** The fold's trigger, the one part every fold draws (the design check: a fold behind «Подробнее»): a chevron and
 * «Подробнее» in ink-3, on ui-sdk's collapsible trigger — FactList's last row, a page's sections. */
export function FoldTrigger() {
  return (
    <CollapsibleTrigger className={cn("group/more -ml-1 inline-flex h-6 cursor-pointer items-center gap-1 rounded-sm px-1 text-sm text-muted-foreground hover:text-foreground", CONTROL_FOCUS)}>
      <ChevronRightIcon aria-hidden="true" className="size-3.5 transition-transform duration-(--duration-fast) ease-(--ease) group-data-[open]/more:rotate-90 motion-reduce:transition-none" />
      {MORE}
    </CollapsibleTrigger>
  );
}

export interface FoldProps {
  /** The storage key of its open state: `fold:<key>`, open or closed as the user last left it. */
  foldKey: string;
  /** What it folds, for assistive technology. */
  label: string;
  children: ReactNode;
  className?: string;
}

/** Sections behind «Подробнее» (`ux 9` → Provenance: once done it lives behind «Details»): the trigger on its own
 * reserved 28 px line, what it opens under it — so opening moves nothing above it, the trigger included (Strict 1). */
export function Fold({ foldKey, label, children, className }: FoldProps) {
  const [open, setOpen] = useFold(foldKey);
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => setOpen(next)}
      render={<div data-slot="fold" role="group" aria-label={label} className={cn("flex min-w-0 flex-col gap-4", className)} />}
    >
      <div className="flex h-7 items-center">
        <FoldTrigger />
      </div>
      <CollapsiblePanel className="flex min-w-0 flex-col gap-4">{children}</CollapsiblePanel>
    </Collapsible>
  );
}

/** A folded label's room in the label column: zero height, drawn as generated content — no text anyone reads — and
 * wrapping as the label itself would, so the column sizes as if every label were shown. */
function LabelSizer({ text }: { text: string }) {
  return <span aria-hidden="true" data-slot="label-sizer" data-text={text} className="invisible block h-0 overflow-hidden after:content-[attr(data-text)]" />;
}

/** One sm line of 20 px with 4 px above and below: a 28 px row. */
const CELL = "min-h-7 py-1 text-sm";

function Row({ fact, sizers = [], margin = false }: { fact: Fact; sizers?: readonly string[]; margin?: boolean }) {
  const label = (
    <>
      {fact.glossary ? <GlossaryTooltip term={fact.label} entries={fact.glossary} className="text-left" /> : fact.label}
      {sizers.map((text) => (
        <LabelSizer key={text} text={text} />
      ))}
    </>
  );
  return (
    <div className="contents" data-slot="fact" data-outcome={fact.outcome ? "" : undefined}>
      <dt className={cn(CELL, "text-muted-foreground", margin && "flex")}>
        {margin ? (
          <>
            {/* the cell spans the row's 28 px, so the margin's rule runs on from row to row */}
            <MarginCell tone={fact.tone} className="-my-1 py-1" />
            <span className="self-baseline pl-2">{label}</span>
          </>
        ) : (
          label
        )}
      </dt>
      <dd className={cn(CELL, "m-0 min-w-0 break-words")}>{fact.value}</dd>
    </div>
  );
}

/** The lead: «<label>: <value>» at the display step on one line, its second line under it — both columns wide. */
function Lead({ lead }: { lead: LeadFact }) {
  return (
    <div data-slot="fact-lead" className="col-span-2 flex min-w-0 flex-wrap items-baseline gap-x-2 pb-2">
      <dt className="title-xl text-ink-2 after:content-[':']">{lead.label}</dt>
      <dd className="m-0 min-w-0 title-xl break-words text-foreground">{lead.value}</dd>
      {lead.detail && (
        // `min-w-0`: a wrapping row's item is as wide as its longest line otherwise, so a line would run past the column
        // instead of being cut in it (craft-1)
        <dd data-slot="fact-lead-detail" className="m-0 min-w-0 basis-full text-sm text-ink-2">
          {lead.detail}
        </dd>
      )}
    </div>
  );
}

const LIST = "m-0 grid grid-cols-[auto_minmax(0,1fr)] content-start items-baseline gap-x-4 gap-y-0";

export function FactList({ facts, lead, more = [], foldKey = "facts", label, margin = false, className }: FactListProps) {
  const [open, setOpen] = useFold(foldKey);
  const ordered = [...facts.filter((f) => f.outcome), ...facts.filter((f) => !f.outcome)];
  // the folded labels hold their room in the first label's cell, open or closed
  const sizers = [...new Set(more.map((f) => f.label))];
  // a bare <dl> has no role, so its name would go unread: a named list is a named group (craft-8)
  const list = <dl data-slot="fact-list" role={label ? "group" : undefined} aria-label={label} className={cn(LIST, className)} />;
  const rows = (
    <>
      {lead && <Lead lead={lead} />}
      {ordered.map((fact, i) => (
        <Row key={fact.key ?? fact.label} fact={fact} sizers={i === 0 ? sizers : undefined} margin={margin} />
      ))}
    </>
  );
  return (
    <Collapsible open={open} onOpenChange={(next) => setOpen(next)} render={list}>
      {rows}
      {more.length > 0 && (
        <>
          <div className="col-span-2 flex h-7 items-center">
            <FoldTrigger />
          </div>
          <CollapsiblePanel className="contents">
            {more.map((fact) => (
              <Row key={fact.key ?? fact.label} fact={fact} margin={margin} />
            ))}
          </CollapsiblePanel>
        </>
      )}
    </Collapsible>
  );
}
