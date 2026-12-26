// The held-order strip (ui → Live data; rules/ui → Live data 1–2): a live list never moves under the reader. New
// rows, rows whose place changed and rows that left the filter wait here, one line at the list's end — «2 новых
// прогона · 1 прогон сместился · показать» — and are placed on click. The verb names what the click does:
// «показать» (new or moved only), «убрать» (left the filter only), «обновить список» (both). The line is always
// reserved, so the strip's arrival moves nothing (Strict 1). A narrow host (the sidebar) reads the compact form. A row
// that left is named in the host's word: «вне фильтра» where a filter took it out, «пропал» where a list has no filter.
// A row that started to wait on the operator leads the line, «1 прогон ждёт вас», whatever else it did.
// Its words are announced as they change (code-12), so the button's name is not re-read on every count.
import { count, num, plural, type Forms } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { useAnnounce } from "./announce.ts";
import { CONTROL_FOCUS_INSET } from "./button.tsx";

export type NounGender = "m" | "f" | "n";

export interface HeldCounts {
  /** Rows that arrived. */
  fresh: number;
  /** Rows whose sort place changed. */
  moved: number;
  /** Rows a change took out of the active filter or search, still shown «вне фильтра». */
  left: number;
  /** Rows, new or placed before, that started to wait on the operator: counted here alone, and first in the line
   * (calibrate craft-18). */
  waits?: number;
}

export interface HeldNoun {
  forms: Forms;
  gender: NounGender;
}

const NEW_ONE: Record<NounGender, string> = { m: "новый", f: "новая", n: "новое" };
const MOVED_ONE: Record<NounGender, string> = { m: "сместился", f: "сместилась", n: "сместилось" };
const GONE_ONE: Record<NounGender, string> = { m: "пропал", f: "пропала", n: "пропало" };

/** What became of a row that left, in the host's word: «filter» — a filter or a search took it out, «вне фильтра»;
 * «gone» — a list with no filter lost it from the data, «пропал» (the sidebar's runs). */
export type HeldLeftKind = "filter" | "gone";

export type HeldVerb = "показать" | "убрать" | "обновить список";

export function heldVerb({ fresh, moved, left, waits = 0 }: HeldCounts): HeldVerb | null {
  const arrived = fresh + moved + waits > 0;
  if (arrived && left > 0) return "обновить список";
  if (left > 0) return "убрать";
  if (arrived) return "показать";
  return null;
}

/** The strip's words, full or compact (the noun dropped); null when nothing waits. */
export function heldStripText(counts: HeldCounts, noun: HeldNoun, { compact = false, leftKind = "filter" }: { compact?: boolean; leftKind?: HeldLeftKind } = {}): string | null {
  const verb = heldVerb(counts);
  if (!verb) return null;
  const one = (n: number) => plural(n, noun.forms) === noun.forms[0];
  const parts: string[] = [];
  const waits = counts.waits ?? 0;
  if (waits > 0) parts.push(`${compact ? num(waits) : count(waits, noun.forms)} ${one(waits) ? "ждёт" : "ждут"} вас`);
  if (counts.fresh > 0) {
    const adjective = one(counts.fresh) ? NEW_ONE[noun.gender] : "новых";
    parts.push(compact ? `${num(counts.fresh)} ${adjective}` : `${num(counts.fresh)} ${adjective} ${plural(counts.fresh, noun.forms)}`);
  }
  if (counts.moved > 0) {
    const verbForm = one(counts.moved) ? MOVED_ONE[noun.gender] : "сместились";
    parts.push(compact ? `${num(counts.moved)} ${verbForm}` : `${count(counts.moved, noun.forms)} ${verbForm}`);
  }
  if (counts.left > 0) {
    const word = leftKind === "gone" ? (one(counts.left) ? GONE_ONE[noun.gender] : "пропали") : "вне фильтра";
    parts.push(compact ? `${num(counts.left)} ${word}` : `${count(counts.left, noun.forms)} ${word}`);
  }
  parts.push(verb);
  return parts.join(" · ");
}

export interface HeldStripProps {
  counts: HeldCounts;
  noun: HeldNoun;
  /** The host's word for the rows that left: «вне фильтра» by default, «пропал» for a list with no filter. */
  leftKind?: HeldLeftKind;
  /** Places the held rows: new and moved ones in their places, rows that left the filter gone. */
  onApply: () => void;
  className?: string;
}

export function HeldStrip({ counts, noun, leftKind = "filter", onApply, className }: HeldStripProps) {
  const full = heldStripText(counts, noun, { leftKind });
  const compact = heldStripText(counts, noun, { compact: true, leftKind });
  useAnnounce(full);
  return (
    // the rule marks rows waiting; with none the strip keeps its box and draws nothing (craft-3, Strict 1)
    <div data-slot="held-strip" className={cn("@container flex h-strip shrink-0 items-center text-xs", full && "border-t", className)}>
      {full && (
        <button
          type="button"
          title={full}
          aria-label={full}
          onClick={onApply}
          className={cn("flex h-full w-full min-w-0 items-center px-2 text-left text-muted-foreground hover:bg-muted hover:text-foreground", CONTROL_FOCUS_INSET)}
        >
          <span className="hidden truncate @md:inline">{full}</span>
          <span className="truncate @md:hidden">{compact}</span>
        </button>
      )}
    </div>
  );
}
