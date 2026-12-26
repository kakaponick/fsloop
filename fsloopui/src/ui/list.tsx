// The list idiom of the world «Поля» (surfaces/shell.md → WORLD signature, table and list idiom; common.md → Design
// conventions): every flat list — the runs, the report rail, the conventions, the journal, a report's or a unit's
// findings — opens each row and heading with one 24 px margin cell (`MarginCell`), ruled on its right, so the rule runs
// the list's full height and the eye scans one column for every row's state. A row is one, two or three lines at 32,
// 44 or 60 px, ruled under itself by the list's hairline (`ROW_RULE`); it is one link or one item of the `FlatList`, and
// nothing inside it takes focus. Its marks — the current row's pencil bar, the edge mark — are the caller's `markProps`
// on the row.
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { mergeProps, renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import { ChevronRightIcon } from "lucide-react";
import {
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { firstSentence as sentenceOf, LIST_MARK } from "../../shared/first-sentence.ts";
import type { Tone } from "../../shared/states.ts";
import { count as countText, num, ofCount, type Forms } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { Button } from "./button.tsx";
import { FLAT_ASIDE, OneGroup } from "./flat-list.tsx";
import { LINK_CLIP, LinkButton } from "./link-button.tsx";
import { hitRanges } from "./hits.ts";
import { FOCUS_ROW, markProps, OPEN_FRAME, OutOfFilter, type MarkState } from "./marks.tsx";
import { RunningText } from "./running-text.tsx";
import { Dot } from "./status-dot.tsx";
import { Hint } from "./tooltip.tsx";

/** A line of a row: its text, or a node with the whole text for its title. */
export type ListLine = string | { text: ReactNode; title: string };

const textOf = (line: ListLine): ReactNode => (typeof line === "string" ? line : line.text);
const titleOf = (line: ListLine): string => (typeof line === "string" ? line : line.title);

/** The row's hairline (DESIGN.md → Elevation: rows are ruled by a hairline), the list's one rule: drawn over the row's
 * own foot, so it takes no box from the row's 4 + 20 + 16 + 4 and moves nothing; a focused row's own frame stands in
 * for it, and an open row gives it to its `OPEN_FRAME`. No caller adds a rule of its own; one a caller still passes
 * gives way to it (`border-b-0`), so a row is never ruled twice. */
export const ROW_RULE = "relative border-b-0 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border focus-visible:after:hidden";

export interface MarginCellProps extends ComponentPropsWithoutRef<"span"> {
  /** The row's state: its lead dot, centred on a 20 px first line. None — the margin stays empty. */
  tone?: Tone;
  /** Off in a list of settings, whose rows carry no state, no current and no edge mark: the 24 px stay, holding only
   * the mismatch dot, with no rule beside them — on its rows and its headings alike (critics craft-5). */
  ruled?: boolean;
}

/** The margin cell (DESIGN.md → Layout, The margin column): 24 px, ruled on its right, the same on every row, heading,
 * caption and open detail — and on every list that is not a `ListRow` (a setting's row, the environment's tree, the
 * overview's column words). It holds the row's dot, or a part of the row's own (a chevron). */
export function MarginCell({ tone, ruled = true, className, children, ...rest }: MarginCellProps) {
  return (
    <span data-slot="list-margin" {...rest} className={cn("flex w-margin shrink-0 justify-center self-stretch", ruled && "border-r border-rule", className)}>
      {tone ? (
        <span className="flex h-5 items-center">
          <Dot tone={tone} />
        </span>
      ) : (
        children
      )}
    </span>
  );
}

/** Running text on one line, its code marks kept: its breaks and list marks become spaces. */
const oneLine = (text: string): string =>
  text
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();

/** Text written as running text — a convention's solution, a journal's decision — on one line of a row: its breaks
 * and list marks become spaces, its code marks go, the words stay as written (rules/ui → Copy 1); the open row shows
 * it in its form (cand-20). A line's title, and its text where the row draws no code. */
export const rowLine = (text: string): string => oneLine(text.replace(/`/g, ""));

/** One line of text as a row draws it: each `code` span in mono at its 12/16 step — in a 13 px line too, where mono at
 * the line's own size reads bolder than the sentence (findings craft-3) —, and the words between as written, all
 * through the caller's `paint` (a search's hits); a stray mark is no code (journal craft-2, craft-4). */
export function lineNodes(text: string, paint: (text: string) => ReactNode = (t) => t): ReactNode[] {
  return text.split(/(`[^`]+`)/).map((part, k) =>
    k % 2 ? (
      <code key={k} className="font-mono text-xs">
        {paint(part.slice(1, -1))}
      </code>
    ) : (
      <span key={k}>{paint(part.replace(/`/g, ""))}</span>
    ),
  );
}

/** Running text as a row's line (the design check of pass 3: inline code in a one-line row): on one line, its code in
 * mono through the caller's `paint`, the plain text whole in its title — «Журнал»'s question. */
export const codeLine = (text: string, paint?: (text: string) => ReactNode): { text: ReactNode; title: string } => ({ text: lineNodes(oneLine(text), paint), title: rowLine(text) });

export { LIST_MARK };
/** The colon of a list an older run's record joined on one line: «…, card):; the edge mark…». */
const JOINED_LIST = /:;(?=\s)/g;

/** The first sentence of running text on one line, its code marks kept, by the one rule a finding's summary is cut by
 * (`shared/first-sentence.ts`). */
export const firstSentence = (text: string): string => sentenceOf(text.replace(JOINED_LIST, ":"));

/** The width a text draws at on the line, in px: its plain words, or its code in mono. */
export type MeasureText = (text: string, mono: boolean) => number;

/** A clause shorter than this says too little to name what the line is about: the cut looks past it. */
const CLAUSE_FLOOR = 40;
/** The words a cut never ends on: a preposition — the head of a compound one too («рядом», «вместе») —, a conjunction or
 * an article leaves the line hanging («…рядом со…»). */
const HANGING = new Set(
  (
    "в во на с со к ко по о об обо от ото до из изо у за над под при про для без через между перед после около среди вокруг вдоль внутри вне кроме ради вроде " +
    "рядом вместе наряду вплоть вслед согласно благодаря вопреки из-за из-под и а но или либо что чтобы как если когда не ни же ли " +
    "of to in on at by for with from into onto over under about via per like the a an and or but nor as than that if so not no"
  ).split(" "),
);

/** The width the line's text draws at, its code spans in mono. */
const drawnWidth = (text: string, measure: MeasureText): number => text.split(/(`[^`]+`)/).reduce((w, part, k) => w + measure(k % 2 ? part.slice(1, -1) : part.replace(/`/g, ""), k % 2 === 1), 0);

/** The sentence cut before `at`, its trailing punctuation dropped, saying it goes on. */
const cutAt = (sentence: string, at: number): string => `${sentence.slice(0, at).replace(/[\s,;:—–]+$/, "")}…`;

/** The cut leaves a word that hangs: a preposition, a conjunction, an article, or a sign that is no word («—», «→»). */
const hangs = (sentence: string, at: number): boolean => {
  const word = (/(\S+)\s*$/.exec(sentence.slice(0, at))?.[1] ?? "").replace(/^[«"(]+|[,;:»")]+$/g, "").toLowerCase();
  return !/[\p{L}\d]/u.test(word) || HANGING.has(word);
};

/** Where a sentence may be cut: each clause's end past the floor — a comma, a semicolon, a colon, before a parenthesis
 * or a dash —, outside code, a quote and a parenthesis; and each word's end outside code. */
function cutPoints(sentence: string): { clauses: number[]; words: number[] } {
  const clauses: number[] = [];
  const words: number[] = [];
  let code = false;
  let depth = 0;
  for (let i = 0; i < sentence.length; i++) {
    const ch = sentence[i];
    if (ch === "`") code = !code;
    if (code || ch === "`") continue;
    if (ch === " ") words.push(i);
    if (ch === "«" || ch === "(") depth++;
    else if ((ch === "»" || ch === ")") && depth > 0) depth--;
    if (depth > 0 || i < CLAUSE_FLOOR) continue;
    if (/[,;:]/.test(ch) || (ch === " " && /^(?:\(|[—–] )/.test(sentence.slice(i + 1, i + 3)))) clauses.push(i);
  }
  return { clauses, words };
}

/** A row's line of running text cut to its room, `room` px (the design check of pass 3: one cut for a one-line row's
 * running text): its first sentence whole when it fits; else up to its last clause that fits, so long as it fills half
 * the room — a shorter clause would leave the row empty (`ux goal` → Compact) —, else its last whole word that fits
 * and leaves nothing hanging; then «…» — never mid-word, never inside code. No room — unmeasured — the sentence, which
 * the box cuts. Code marks kept. */
export function cutLine(text: string, room: number, measure: MeasureText): string {
  const sentence = firstSentence(text);
  if (room <= 0 || drawnWidth(sentence, measure) <= room) return sentence;
  const width = (at: number) => drawnWidth(cutAt(sentence, at), measure);
  const fits = (at: number) => !hangs(sentence, at) && width(at) <= room;
  const { clauses, words } = cutPoints(sentence);
  const clause = clauses.findLast(fits);
  const at = clause !== undefined && width(clause) * 2 >= room ? clause : (words.findLast(fits) ?? clause);
  return at === undefined ? sentence : cutAt(sentence, at);
}

/** Running text on a row's second or third line, cut to the room the line has (`cutLine`, measured in the browser and
 * again on every resize): «Соглашения»' solution, «Журнал»'s decision. Open (`whole`), the row shows it whole. */
export interface RunLine {
  /** The text as written, its code marks kept. */
  run: string;
  /** Its first sentence whole, plain: the line's title. */
  title: string;
  /** A search's hits, through the caller's highlight. */
  paint?: (text: string) => ReactNode;
  /** Words before the text, muted and hidden from a screen reader: the design check's own «—». */
  lead?: string;
  /** The language the text is written in where it is not the page's (`writtenLang`). */
  lang?: string;
}

/** A row's line of running text, cut to its room (`RunLine`). */
export const runLine = (text: string, options: Pick<RunLine, "paint" | "lead" | "lang"> = {}): RunLine => ({ run: text, title: rowLine(firstSentence(text)), ...options });

/** A line a row draws: plain, a node with its title, or running text cut to its room. */
export type RowLine = ListLine | RunLine;

const isRun = (line: RowLine): line is RunLine => typeof line === "object" && "run" in line;

/** One canvas measures every line's text: no box is laid out for it. */
let measuring: HTMLCanvasElement | null = null;
/** A pixel of slack for the canvas's rounding against the line's own layout. */
const SLACK = 1;

/** The line's text cut to the line's box, its fonts read off the box: the plain face and the mono face of its code. */
function fitLine(box: HTMLElement, text: string, lead: string | undefined): string {
  const room = box.clientWidth;
  const context = room > 0 ? (measuring ??= document.createElement("canvas")).getContext("2d") : null;
  if (!context) return firstSentence(text);
  const s = getComputedStyle(box);
  const face = `${s.fontStyle} ${s.fontWeight} ${s.fontSize}`;
  const fonts = [`${face} ${s.fontFamily}`, `${face} ${s.getPropertyValue("--font-mono").trim() || "monospace"}`];
  const measure: MeasureText = (t, mono) => {
    context.font = fonts[mono ? 1 : 0];
    return context.measureText(t).width;
  };
  return cutLine(text, room - (lead === undefined ? 0 : measure(`${lead} `, false)) - SLACK, measure);
}

/** A `RunLine`'s cut to its line's box: made before the first paint, and again when the box or its fonts change; null —
 * not yet made, or no running text. */
function useCut(box: RefObject<HTMLSpanElement | null>, line: RowLine, whole: boolean): string | null {
  const [cut, setCut] = useState<string | null>(null);
  const run = isRun(line) ? line.run : undefined;
  const lead = isRun(line) ? line.lead : undefined;
  useLayoutEffect(() => {
    const el = box.current;
    if (run === undefined || whole || !el) return;
    let live = true;
    const fit = () => {
      if (live) setCut(fitLine(el, run, lead));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    void document.fonts?.ready.then(fit);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [box, run, lead, whole]);
  return cut;
}

/** A `RunLine` as its line draws it: the cut, or before it the first sentence, which the box cuts; open, whole. */
function RunText({ line, whole, cut }: { line: RunLine; whole: boolean; cut: string | null }) {
  const { run, paint, lead, lang } = line;
  const nodes = lineNodes(whole ? oneLine(run) : (cut ?? firstSentence(run)), paint);
  return (
    <>
      {lead !== undefined && (
        <span data-slot="line-lead" aria-hidden="true" className="text-muted-foreground">
          {`${lead} `}
        </span>
      )}
      {lang ? <span lang={lang}>{nodes}</span> : nodes}
    </>
  );
}

/** 4 + 20 + 16 + 16 + 4: one line 32, two 44, three 60. */
const HEIGHT = ["h-8", "h-11", "h-15"] as const;
const MIN_HEIGHT = ["min-h-8", "min-h-11", "min-h-15"] as const;

export interface ListRowProps extends Omit<ComponentPropsWithRef<"div">, "title" | "children"> {
  /** L1, sm 13/20: the row's name — a project, a pattern, a question — at 600. */
  name: ListLine;
  /** A short fact at L1's right («молчит · 32 д», «2 д»): it keeps its width, only the name truncates. */
  fact?: ReactNode;
  /** L2, xs 12/16 in ink-2. */
  second?: RowLine;
  /** The id L2 takes, so a row named by a label of its own is described by its second line (`aria-describedby`). */
  secondId?: string;
  /** L3, xs 12/16 in ink-3. */
  third?: RowLine;
  /** The row's state: its lead dot in the margin, centred on L1. None — a convention, a decision — leaves the margin
   * empty. */
  tone?: Tone;
  /** A part of the row's own in its margin where it has no state: the chevron of a row that opens in place. */
  mark?: ReactNode;
  /** Told what L2 draws of its running text, as its room cuts it; null — not cut yet, its first sentence whole. */
  onSecondCut?: (cut: string | null) => void;
  /** The open row of an `ExpandRow`: its lines wrap whole, with no title repeating them, and its frame takes the rule. */
  whole?: boolean;
  /** What the row is: a link (`<a href>`, the router's link), a collapsible's trigger; a `div` by default. */
  render?: RenderProp;
}

function Line({ line, ink, whole, id, onSecondCut }: { line: RowLine; ink: string; whole: boolean; id?: string; onSecondCut?: (cut: string | null) => void }) {
  // the line's own box, measured once it is laid out: its ref is set before this part's layout effects run
  const box = useRef<HTMLSpanElement>(null);
  const cut = useCut(box, line, whole);
  useLayoutEffect(() => onSecondCut?.(cut), [cut, onSecondCut]);
  return (
    <span ref={box} id={id} data-slot="list-line" className={cn("flex min-w-0 text-xs", ink, whole ? "min-h-4" : "h-4")}>
      <span title={whole ? undefined : isRun(line) ? line.title : titleOf(line)} className={cn("min-w-0", whole ? "break-words" : ["truncate", LINK_CLIP])}>
        {isRun(line) ? <RunText line={line} whole={whole} cut={cut} /> : textOf(line)}
      </span>
    </span>
  );
}

export function ListRow({ name, fact, second, secondId, third, tone, mark, onSecondCut, whole = false, render, className, ...rest }: ListRowProps) {
  const count = 1 + (second !== undefined ? 1 : 0) + (third !== undefined ? 1 : 0);
  const pad = count === 1 ? "py-1.5" : "py-1";
  const children = (
    <>
      <MarginCell tone={tone} className={pad}>
        {mark}
      </MarginCell>
      <span className={cn("flex min-w-0 flex-1 flex-col pr-3 pl-2", pad)}>
        <span data-slot="list-line" className={cn("flex min-w-0 items-baseline gap-2 text-sm", whole ? "min-h-5" : "h-5")}>
          <span title={whole ? undefined : titleOf(name)} className={cn("min-w-0 font-semibold text-foreground", whole ? "break-words" : "truncate")}>
            {textOf(name)}
          </span>
          {fact != null && <span className="ml-auto shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">{fact}</span>}
        </span>
        {second !== undefined && <Line line={second} ink="text-ink-2" whole={whole} id={secondId} onSecondCut={onSecondCut} />}
        {third !== undefined && <Line line={third} ink="text-muted-foreground" whole={whole} />}
      </span>
    </>
  );
  return renderElement(
    "div",
    { ...rest, "data-slot": "list-row", className: cn("flex w-full min-w-0 text-left hover:bg-muted", FOCUS_ROW, whole ? MIN_HEIGHT[count - 1] : HEIGHT[count - 1], className, !whole && ROW_RULE), children },
    render,
  );
}

/** The line that holds an ask (p3 design check — «What the operator must do is never what gets cut»; the ListRow
 * name/fact idiom): the container of `AskAfter`, one line. */
export const ASK_LINE = "flex min-w-0";

/** The variable part — a cause, a launch name — in a span that truncates, then the ask or the fix as fixed words that
 * keep their width; the caller's `ASK_LINE` box carries the whole in its title. The run lead's waits and the settings
 * dialogs' lines use it. */
export function AskAfter({ cause, ask }: { cause: ReactNode; ask: string }) {
  return (
    <>
      <span data-slot="ask-cause" className={cn("min-w-0 truncate", LINK_CLIP)}>
        {cause}
      </span>
      {/* the separator keeps to the ask, so a line never ends on it: no break inside it, its width kept */}
      <span data-slot="wait-ask" className="shrink-0 whitespace-pre text-foreground">{` · ${ask}`}</span>
    </>
  );
}

/** The one mark of a row that opens in place, in its margin on its first line, turning as the row opens: a row of
 * lines draws it as a glyph (the row is the control), a row of cells inside its chevron button — so every expandable
 * row says it opens the same way (ux 0; craft-3, craft-2). */
export function ExpandChevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-slot="expand-chevron"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center text-muted-foreground transition-transform duration-(--duration-fast) ease-(--ease) motion-reduce:transition-none [&_svg]:size-3.5",
        open && "rotate-90",
      )}
    >
      <ChevronRightIcon />
    </span>
  );
}

/** What a row says when the search keeps it for a hit only in its closed detail (craft-10): the search is named, and
 * where its hit lies — under the row, where opening it shows the hit marked (cold-read: «найдено внутри» left «чем?»
 * and «внутри чего?»). */
export const FOUND_INSIDE = "найдено поиском под строкой";

/** The search over a list of `ExpandRow`s: its tokens, and the plain texts the closed row shows — its name, its number,
 * its group's heading. A second line of running text (`runLine`) is the row's own to add: it alone knows where its room
 * cuts it. */
export interface RowSearch {
  tokens: readonly string[];
  shown: readonly string[];
}

/** The search keeps the row, and none of what the closed row shows holds a hit — its running text as far as the line
 * draws it (`cut`), so a hit past «…» is not shown (craft-verdict-1): the hit lies under the row. */
function foundInside(search: RowSearch | undefined, second: RowLine | undefined, cut: string | null): boolean {
  if (!search || search.tokens.length === 0) return false;
  const drawn = second !== undefined && isRun(second) ? [rowLine(cut ?? firstSentence(second.run))] : [];
  return ![...search.shown, ...drawn].some((text) => hitRanges(text, search.tokens).length > 0);
}

/** The chevron's hover and open grounds on the muted ground of an open detail: the ghost button's own are that same
 * muted and would show nothing there, so ink over it takes their place — a step off muted in both themes (craft-6). */
const ON_MUTED = "hover:bg-foreground/8 dark:hover:bg-foreground/8 aria-expanded:bg-foreground/8";

/** A click on a line's own text toggles it; a link or a button inside the line keeps its own action. */
const ownClick = (e: MouseEvent<HTMLElement>) => !(e.target as HTMLElement).closest("a, button");

interface ExpandRowBase {
  /** What opens under the row: running text (a string), or the caller's blocks built from `RunningText`. */
  detail: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The current row or a link's target, the edge mark: closed, the row wears the mark; open, the frame takes the
   * target's pencil. */
  marks?: MarkState;
  /** The row's address menu around the row (`AddressMenu`, `Menu kind="context"`): ui-sdk's context trigger opens it
   * by a right click, the ContextMenu key and Shift+F10; Enter does not — it toggles the row. */
  menu?: (row: ReactElement) => ReactElement;
}

/** A row of lines (`ListRow`): the row itself is the trigger, its margin holds the chevron. */
export interface ExpandRowOfLines extends ExpandRowBase, Omit<ListRowProps, "render" | "whole" | "onClick" | "secondId" | "tone" | "mark" | "onSecondCut"> {
  /** The list's search: a row kept only for a hit in its closed detail says so at its fact. */
  search?: RowSearch;
  /** The search hides the row and a link keeps it: it says «вне фильтра» at its fact, and that alone. */
  outside?: boolean;
}

/** A row of its own cells (a finding's severity, id, sentence and state): the chevron in its margin is the trigger. */
export interface ExpandRowOfCells extends ExpandRowBase, Omit<ComponentPropsWithRef<"button">, "children" | "onClick"> {
  /** The row's cells after the margin; their own links are the mouse's and leave the Tab order. */
  line: ReactNode;
  /** The chevron's name, closed or open: «Развернуть находку craft-3». */
  toggle: (open: boolean) => string;
  /** The ground the list stands on: the sheet, or the muted ground of an open detail, where hover steps by ink and
   * the rows take no rule. */
  ground?: "sheet" | "muted";
  /** The detail's own name for its readers (`data-slot`): «finding-detail». */
  detailSlot?: string;
}

export type ExpandRowProps = ExpandRowOfLines | ExpandRowOfCells;

/** A flat-list row that expands in place (rules/ui → Tables 3, Layout 5): the `ListRow` — or, for a row of its own
 * cells, the chevron in its margin — is the collapsible's trigger, so a click, Enter and Space toggle it; the detail
 * opens under it, inside the same margin, as running text within the measure, and `OPEN_FRAME` runs round the row and
 * the detail — the frame alone says «open», the row stays on the sheet. Several rows may be open; opening moves nothing
 * above the clicked row (Strict 1), and the open row shows its lines whole. */
export function ExpandRow(props: ExpandRowProps) {
  const { detail, open, defaultOpen = false, onOpenChange, marks = {}, menu } = props;
  const [own, setOwn] = useState(defaultOpen);
  const isOpen = open ?? own;
  const change = (next: boolean) => {
    if (open === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  const ink = marks.target ? OPEN_FRAME.target : OPEN_FRAME.muted;
  const marked = markProps(marks);
  const secondId = useId();
  const trigger =
    "toggle" in props ? (
      <CellsTrigger row={props} isOpen={isOpen} ink={ink} marked={marked} onToggle={() => change(!isOpen)} />
    ) : (
      <LinesTrigger row={props} isOpen={isOpen} ink={ink} marked={marked} secondId={secondId} />
    );
  return (
    <Collapsible open={isOpen} onOpenChange={change} className="flex min-w-0 flex-col">
      {/* the row itself is the menu's area: the Tab stop the ContextMenu key and Shift+F10 land on */}
      {menu ? menu(trigger) : trigger}
      <CollapsiblePanel
        // ui-sdk writes the panel's own slot; a detail named for its readers takes its name on the element it renders
        render={"detailSlot" in props && props.detailSlot ? (panel) => <div {...panel} data-slot={props.detailSlot} /> : undefined}
        className={cn("flex min-w-0", ink, OPEN_FRAME.detail)}
      >
        <MarginCell />
        <div className="min-w-0 flex-1 pt-1 pr-3 pb-4 pl-2">{typeof detail === "string" ? <RunningText text={detail} /> : detail}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

type Marked = ReturnType<typeof markProps>;

/** What the caller's menu puts on the row it wraps (ui-sdk's context trigger: its handlers, ref and state). */
type Area = Record<string, unknown>;

/** ExpandRow's own props: what is left goes to the element that triggers it. */
const EXPAND_KEYS = ["detail", "open", "defaultOpen", "onOpenChange", "marks", "menu", "line", "search", "outside", "toggle", "ground", "detailSlot"] as const;

function triggerProps<P extends object>(props: P): Omit<P, (typeof EXPAND_KEYS)[number]> {
  const rest = { ...props } as Record<string, unknown>;
  for (const key of EXPAND_KEYS) delete rest[key];
  return rest as Omit<P, (typeof EXPAND_KEYS)[number]>;
}

function LinesTrigger({ row: props, isOpen, ink, marked, secondId, ...area }: { row: ExpandRowOfLines; isOpen: boolean; ink: string; marked: Marked; secondId: string } & Area) {
  const { fact, className, ...row } = triggerProps(props);
  const [cut, setCut] = useState<string | null>(null);
  // what the row says of the search, before its fact: one note, and in the row's description too — its label replaces
  // its content for a screen reader (craft-12); the fact itself is the label's to say
  const note = props.outside ? <OutOfFilter /> : !isOpen && foundInside(props.search, props.second, cut) ? <span data-slot="found-inside">{FOUND_INSIDE}</span> : null;
  const noteId = `${secondId}-note`;
  return (
    <CollapsibleTrigger
      render={(trigger) => (
        <ListRow
          {...(mergeProps(row, area, trigger) as typeof row)}
          fact={
            note ? (
              <span className="inline-flex gap-2">
                <span id={noteId}>{note}</span>
                {fact}
              </span>
            ) : (
              fact
            )
          }
          secondId={secondId}
          aria-describedby={[row.second !== undefined && secondId, note && noteId].filter(Boolean).join(" ") || undefined}
          mark={<ExpandChevron open={isOpen} />}
          onSecondCut={props.search?.tokens.length ? setCut : undefined}
          whole={isOpen}
          data-edge={marked["data-edge"]}
          data-target={marked["data-target"]}
          className={cn(isOpen ? [ink, OPEN_FRAME.row] : marked.className, className)}
          render={<button type="button" />}
        />
      )}
    />
  );
}

function CellsTrigger({ row: props, isOpen, ink, marked, onToggle, ...area }: { row: ExpandRowOfCells; isOpen: boolean; ink: string; marked: Marked; onToggle: () => void } & Area) {
  const { line, toggle, ground = "sheet" } = props;
  const { className, ...chevron } = triggerProps(props);
  const name = toggle(isOpen);
  return (
    <div
      data-slot="expand-line"
      data-state={isOpen ? "open" : "closed"}
      onClick={(e) => ownClick(e) && onToggle()}
      className={cn("flex min-w-0 cursor-default", ground === "muted" ? "hover:bg-foreground/4" : ["hover:bg-muted", !isOpen && ROW_RULE], isOpen ? [ink, OPEN_FRAME.row] : marked.className)}
    >
      <MarginCell className="items-center">
        <CollapsibleTrigger
          render={(trigger) => (
            <Hint label={name}>
              <Button size="icon-xs" {...mergeProps(chevron, area, trigger)} aria-label={name} className={cn("size-5", ground === "muted" && ON_MUTED, className)}>
                <ExpandChevron open={isOpen} />
              </Button>
            </Hint>
          )}
        />
      </MarginCell>
      {/* the cells' own links and buttons are the mouse's: the flat list keeps one Tab stop, the chevron */}
      <div {...FLAT_ASIDE} className="min-w-0 flex-1 pr-2 pl-2">
        {line}
      </div>
    </div>
  );
}

/** The rows a list has open (code-9): as the operator leaves them, and the row a link names opened once per address —
 * the operator closes it as any other, and the same address keeps it closed (rules/ui → Conventions 12). `openOnly`
 * sets them all at once: every row, or none (`ExpandAll`). */
export function useOpenRows(target: string | null): { opened: ReadonlySet<string>; toggle: (key: string, open: boolean) => void; openOnly: (keys: ReadonlySet<string>) => void } {
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(target === null ? [] : [target]));
  const [revealed, setRevealed] = useState(target);
  if (target !== revealed) {
    setRevealed(target);
    if (target !== null && !opened.has(target)) setOpened(new Set([...opened, target]));
  }
  const toggle = useCallback(
    (key: string, open: boolean) =>
      setOpened((prev) => {
        const next = new Set(prev);
        if (open) next.add(key);
        else next.delete(key);
        return next;
      }),
    [],
  );
  return { opened, toggle, openOnly: setOpened };
}

/** The heading's heights: a scroller passes the one it holds as `revealIn`'s (or `useReveal`'s) `head` and takes the
 * matching `scrollPad` class, so a reveal or a keyboard step lands a row at the heading's foot, never under it. */
export const GROUP_HEADING = {
  height: 28,
  withFact: 48,
  scrollPad: { plain: "scroll-pt-7", withFact: "scroll-pt-12" },
} as const;

export interface GroupHeadingProps {
  /** xs 600 in ink-2: the group's name, or a node that carries a glossary or a link. */
  label: ReactNode;
  /** The rows the group holds; none — unknown (a report that cannot be read): the count's box stays, empty, never a
   * false «0» (rules/ui → Conventions 4). */
  count?: number;
  /** The rows a search or filter keeps: the count reads «shown из count». */
  shown?: number;
  /** The rows' noun, for the count's title («64 прогона», «1 из 64 прогонов»). */
  noun?: Forms;
  /** The noun stands in the count's face («12 решений»): only over rows whose right column prints numbers of their own,
   * where a bare «12» reads as one of them — «Журнал»'s «#12» (journal craft-3). */
  countNoun?: boolean;
  /** The group's shared fact, on a fixed 20 px second line inside the sticky box (the rail's result line). */
  fact?: string;
  /** The region's ground under the sticky box: the sheet, the sidebar's shell, or an overlay's raised ground — where
   * the rows above end on no rule of their own, so the heading draws one above it too (craft-15). */
  ground?: "sheet" | "shell" | "raised";
  /** The heading's level; `text` — no heading element, for a list that stands before the page's own first heading (the
   * sidebar; design-16). */
  level?: 2 | 3 | 4 | "text";
  /** Off over a list of settings, whose rows draw their margin with no rule (`MarginCell`'s `ruled`). */
  ruled?: boolean;
  /** The count becomes a control that brings the group's rows into view, named by its full form («12 решений»). */
  onCount?: () => void;
  className?: string;
}

/** On the raised ground a heading draws the rule above it, so it opens its group — except under a row, whose own
 * rule already stands there (a row is never ruled twice, craft-6). */
const RAISED = "border-t bg-popover [[data-slot=list-row]+&]:border-t-0";

/** A count that is a control: its target 24 × 24 px at least, its number where the bare one stands (shell craft-7). */
const COUNT_TARGET = "inline-flex h-6 min-w-6 items-center justify-end text-muted-foreground tabular-nums";

export function GroupHeading({ label, count: passed, shown: kept = passed, noun: forms, countNoun = false, fact, ground = "sheet", level = 3, ruled = true, onCount, className }: GroupHeadingProps) {
  // the one group of a list whose tab and status bar say its count never counts (f24 open-1): one rule, here
  const alone = useContext(OneGroup);
  const [count, shown, noun] = alone ? [undefined, undefined, undefined] : [passed, kept, forms];
  const Heading = level === "text" ? "div" : (`h${level}` as const);
  const known = count !== undefined && shown !== undefined;
  const narrowed = known && shown !== count;
  const full = known && noun ? (narrowed ? `${num(shown)} ${ofCount(count, noun)}` : countText(count, noun)) : undefined;
  const face = !known ? null : countNoun && full !== undefined ? full : narrowed ? `${num(shown)} из ${num(count)}` : num(count);
  // the bare face is the eye's; a screen reader hears its full form, «1 решение», never a bare «1» (journal craft-4) —
  // named in place, so the heading's own text stays the face; a face that is the full form needs neither (ux 2)
  const title = face === full ? undefined : full;
  const named = title === undefined || onCount ? {} : { role: "img", "aria-label": title };
  return (
    <div
      data-slot="group-heading"
      className={cn("sticky top-0 z-10 flex shrink-0 border-b border-rule", { sheet: "bg-background", shell: "bg-shell", raised: RAISED }[ground], fact === undefined ? "h-7" : "h-12", className)}
    >
      <MarginCell ruled={ruled} />
      <div className="flex min-w-0 flex-1 flex-col pr-3 pl-2">
        <Heading className="m-0 flex min-h-0 flex-1 items-center gap-2 text-xs font-normal">
          <span className={cn("min-w-0 truncate text-xs font-semibold text-ink-2", LINK_CLIP)}>{label}</span>
          {/* a heading that never counts (no count, no noun) keeps no room for one (cand-2) */}
          <span data-slot="group-count" title={title} {...named} className={cn("ml-auto shrink-0 text-right text-muted-foreground tabular-nums", (count !== undefined || noun !== undefined) && "min-w-count")}>
            {onCount && face !== null && full !== undefined ? (
              <LinkButton aria-label={title} onClick={onCount} className={COUNT_TARGET}>
                {face}
              </LinkButton>
            ) : (
              face
            )}
          </span>
        </Heading>
        {fact !== undefined && (
          <p title={fact} className="m-0 h-5 shrink-0 truncate text-xs text-muted-foreground">
            {fact}
          </p>
        )}
      </div>
    </div>
  );
}

/** A view's caption: one line of xs ink-3, first in the list's own scroller, on the content edge after the margin;
 * there from first paint and never wrapping — the caller's string is written to fit a 900 px viewport. A caption of
 * rich text (a term with its glossary) gives its whole text as `title`. */
export function ListCaption({ children, title, className }: { children: ReactNode; title?: string; className?: string }) {
  return (
    <p data-slot="list-caption" className={cn("m-0 flex h-7 shrink-0 items-center", className)}>
      <MarginCell />
      <span title={title ?? (typeof children === "string" ? children : undefined)} className={cn("min-w-0 flex-1 truncate pr-3 pl-2 text-xs text-muted-foreground", LINK_CLIP)}>
        {children}
      </span>
    </p>
  );
}
