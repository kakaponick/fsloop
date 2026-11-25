// «Соглашения» (surfaces/shell.md → VIEWS «Соглашения»): which shared design solutions this run agreed for its
// interface — an index, not a wall. The conventions are grouped by design check under the shared sticky headings, each
// heading the link to the check's report, counting only what neither the tab nor its own line says; each convention is
// one 44 px row of the list idiom: its pattern leads, the solution's first sentence under it after the check's own
// dash. The row opens in place into the solution whole, then «Место в коде» — running text as written, each place a copy
// button in place — and «Правило», each law code named beside it, «не записано» where the check wrote none; a line the
// parser could not split leads with its first clause and reads on from after it. The search narrows the list, the hits
// marked. A report or a run folder that cannot be read fails in its own place (rules/ui → Conventions 14). Read-only.
//
// A convention's address is `?view=conventions&convention=<n>` (DESIGN.md → Object Address): its number is the row's
// name for a screen reader, its menu's header and its URL, never a bare figure on the row (f24 craft-7). The view opens
// it, brings it under its group's heading in the list's own scroller — nothing above the list moves —, marks it and
// moves focus to it; hidden by the search it shows anyway, «вне фильтра»; an address the run lacks reads the shared
// «не найдено» line. Enter and a click open a row; its menu — a right click, the ContextMenu key, Shift+F10 — copies
// the address.
import { CopyIcon } from "lucide-react";
import { memo, useMemo, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Convention, Launch } from "../../../shared/model.ts";
import { stageOf } from "../../../shared/states.ts";
import { NOUNS } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import {
  AddressMenu,
  baseName,
  Button,
  copyLabel,
  copyText,
  EmptyState,
  emptyWhen,
  ExpandRow,
  fileFailure,
  flatItem,
  FlatList,
  focusListStop,
  folderFailure,
  GROUP_HEADING,
  GroupHeading,
  Hint,
  itemName,
  lineNodes,
  ListCaption,
  MissingLine,
  NotRecorded,
  OutOfFilter,
  PartFailed,
  PLACE_WHAT,
  REVEAL_GAP,
  RunningText,
  SCROLLER,
  TOAST_MAX_TITLE,
  useOpenRows,
  rowLine,
  useReveal,
  VIEW_FRAME,
  type Resolve,
} from "@/ui";
import { AdaptiveToolbar, filterSummary, Highlight, pushHistory, runQuery, SearchBox, StatusBar, tokens, useRunView, useTableView, type SearchDef, type ToolbarItem } from "@/table";
import { useNow } from "../../app/clock.tsx";
import { LINK_CLASS, resolverFor, routerLink } from "../../app/links.tsx";
import { useUpdatedAt } from "../../app/live.tsx";
import { isoOf } from "../../app/time.ts";
import { runPath } from "../../app/routes.ts";
import type { LoadedRun, ViewProps } from "../index.ts";
import { CONVENTIONS_PART, COPIED_LEAD, DESIGN_CHECK_NOUN, groupTitle, LABELS, lawName, NEVER_DESCRIPTION, NONE_WRITTEN, reportPart, SEARCH_PLACEHOLDER, TOOLBAR_LABEL } from "./words.ts";

/** The view's id for its persisted search (view state, never the URL: rules/ui → Conventions 12). */
export const CONVENTIONS_VIEW = "conventions";

/** The search looks in every part of a convention; the places and the launch match as identifiers (table #12). The
 * placeholder names what it looks in by the words the view shows: the row's text, «Место в коде» and «Правило». */
export const SEARCH: SearchDef<Convention> = {
  identifiers: (c) => [...placesOf(c.example), c.launch],
  text: (c) => (c.pattern ? [c.pattern, c.solution, c.example, c.rule] : [c.text]),
  placeholder: SEARCH_PLACEHOLDER,
};
/** A bare example that is one token is one place; anything with a space is prose. */
const BARE_PLACE = /^\S+$/;

/** The places an example names: each `quoted` span, or the example whole when it is one bare token. */
export function placesOf(example: string | null): string[] {
  const text = example?.trim();
  if (!text) return [];
  const quoted = [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
  if (quoted.length) return quoted;
  return BARE_PLACE.test(text) ? [text] : [];
}

/** The room a place has in the toast's title after «Скопировано: » (13 characters; ui/toast.tsx → copyText). */
const COPIED_ROOM = TOAST_MAX_TITLE - COPIED_LEAD.length;

/** The place as the copy's toast names it: whole when it fits the title, else its end — the file name with as many
 * folders before it as fit, «…/reader-panel.tsx:120-145» — so the toast never cuts the file name off. */
export function copiedWhat(place: string): string {
  if (place.length <= COPIED_ROOM) return place;
  const folders = place.split("/");
  let tail = folders.pop() ?? place;
  if (tail.length + 2 > COPIED_ROOM) return `…${place.slice(-(COPIED_ROOM - 1))}`;
  while (folders.length && folders[folders.length - 1].length + tail.length + 3 <= COPIED_ROOM) tail = `${folders.pop()}/${tail}`;
  return `…/${tail}`;
}

/** Where a line with no split ends its first clause: « — », a colon before its list or its first break. */
const LEAD_END = /\s(?:—|--)\s|:?[ \t]*\r?\n|:;\s*/;
/** A colon that ends the text introduces a list the record does not hold. */
const DANGLING = /\s*:\s*$/;

/** A line with no split: its first clause leads the row, no «:» after it; the text after it, its list kept, is the
 * row's second line and the open row's detail, so no clause reads twice (ux 2); null — nothing follows the lead. */
function unsplitOf(text: string): { lead: string; rest: string | null } {
  const end = LEAD_END.exec(text);
  const lead = rowLine(end ? text.slice(0, end.index) : text).replace(DANGLING, "");
  const rest = end
    ? text
        .slice(end.index + end[0].length)
        .split("\n")
        .map((line) => line.trimStart())
        .join("\n")
        .replace(DANGLING, "")
        .trim()
    : "";
  return { lead, rest: rest || null };
}

/** Where a row's second line ends (cand-1): the first sentence — a stop before a capital, a quote or code —, a line
 * break (a list follows) or the colon of a joined list; never the container's edge mid-word. */
const CLAUSE_END = /[.!?…](?=\s+[«"(`\p{Lu}\d]|\s*$)|:?[ \t]*\r?\n|:;\s/u;
const LIST_MARK = /^\s*(?:[-*•]|\d+[.)])\s+/;

/** The first sentence of running text, its code marks kept. */
export function firstSentence(text: string): string {
  const body = text.replace(LIST_MARK, "");
  const end = CLAUSE_END.exec(body);
  const clause = end ? body.slice(0, end.index + (/^[.!?…]/.test(end[0]) ? 1 : 0)) : body;
  return clause.replace(DANGLING, "").replace(/\s+/g, " ").trim();
}

/** The characters a row's second line holds whole at a 900 px viewport — 809 px of xs after the margin — with room
 * for its code in mono and its capitals (craft-1: the line is planned to fit, never cut by the box). */
const LINE_ROOM = 112;
/** A shorter clause says too little to name the solution: the cut looks past it. */
const LINE_FLOOR = 40;

/** Where a sentence past the line's room ends: its first clause boundary past the floor that fits — a comma, a semicolon,
 * a colon, before a parenthesis or a dash —, never inside code, a quote or a parenthesis; else its last word that fits. */
function clauseEnd(sentence: string): number {
  let code = false;
  let depth = 0;
  let word = -1;
  for (let i = 0; i < Math.min(sentence.length, LINE_ROOM + 1); i++) {
    const ch = sentence[i];
    if (ch === "`") code = !code;
    if (code || ch === "`") continue;
    if (ch === " ") word = i;
    if (ch === "«" || ch === "(") depth++;
    else if ((ch === "»" || ch === ")") && depth > 0) depth--;
    if (depth > 0 || i < LINE_FLOOR) continue;
    if (/[,;:]/.test(ch) || (ch === " " && /^(?:\(|[—–] )/.test(sentence.slice(i + 1, i + 3)))) return i;
  }
  return word > 0 ? word : LINE_ROOM;
}

/** A row's second line from running text: its first sentence, its code marks kept; a sentence past the line's room
 * ends on its first clause that fits, at a word, and says it goes on («…»). The open row shows it whole (ux 2). */
export function firstClause(text: string): string {
  const sentence = firstSentence(text);
  if (sentence.length <= LINE_ROOM) return sentence;
  return `${sentence.slice(0, clauseEnd(sentence)).replace(/[\s,;:]+$/, "")}…`;
}

/** The separator the design check wrote between a pattern and its solution: the row and the open row keep it, so the
 * solution reads on from the pattern instead of starting a broken sentence (map craft-3, Copy 1). */
const CONNECTOR = "—";

/** A law code a rule names bare — «ux 2», «table #10» — as the code it is, so «Правило» names every one (map craft-2). */
const BARE_LAW = /(?<![`\w#])(ux goal|ux \d|table #\d+)(?![\w`])/g;
const lawCoded = (rule: string): string =>
  rule
    .split(/(`[^`]*`)/)
    .map((part, k) => (k % 2 ? part : part.replace(BARE_LAW, "`$1`")))
    .join("");

/** A law's code in «Правило» with its rule's name beside it, muted; any other code span is the renderer's. */
const namedLaw = (body: string, code: ReactNode): ReactNode | null => {
  const name = lawName(body);
  return name === null ? null : (
    <>
      {code} <span className="text-muted-foreground">{name}</span>
    </>
  );
};

/** The rows' content edge after the margin, for a line that stands among them (the missing line, a failed part). */
const CONTENT_EDGE = "pr-3 pl-8";

/** The address of a convention: `?view=conventions&convention=<n>`, a query key as every object's. */
export const conventionPath = (key: string, n: number): string => runPath(key, { view: CONVENTIONS_VIEW, convention: String(n) });

export interface ConventionParts {
  pattern: string;
  solution: string;
  /** The example as the design check wrote it; null — it wrote none. */
  example: string | null;
  rule: string | null;
}

/** The parts the design check's line splits into; null — the line had no split, its text is shown whole. */
export function partsOf(c: Pick<Convention, "pattern" | "solution" | "example" | "rule">): ConventionParts | null {
  const pattern = c.pattern?.trim();
  const solution = c.solution?.trim();
  if (!pattern || !solution) return null;
  return { pattern, solution, example: c.example?.trim() || null, rule: c.rule?.trim() || null };
}

/** A design-check launch: its description or its lens says so. */
export const isDesignCheck = (l: Pick<Launch, "description" | "sections">): boolean => l.description === "design check" || /^design\b/.test(l.sections.LENS?.value?.trim() ?? "");

/** Empty: before decompose the conventions are still to come; past it, or closed, the run had no design check. */
export function emptyFor(run: Pick<LoadedRun, "closed" | "mode" | "now">): "not-yet" | "never" {
  return emptyWhen(run, "decompose", { once: true }).form;
}

export interface ConventionGroup {
  launch: string;
  stage: string;
  conventions: Convention[];
}

/** Every design-check launch in run order with its conventions; one a launch named but the run lacks, last. */
export function groupsOf(run: Pick<LoadedRun, "launches" | "conventions">): ConventionGroup[] {
  const out: ConventionGroup[] = run.launches.filter(isDesignCheck).map((l) => ({ launch: l.id, stage: l.stage, conventions: run.conventions.filter((c) => c.launch === l.id) }));
  for (const c of run.conventions) {
    if (out.some((g) => g.launch === c.launch)) continue;
    out.push({ launch: c.launch, stage: c.stage, conventions: run.conventions.filter((x) => x.launch === c.launch) });
  }
  return out;
}

/** The design check's report that could not be read: its file and why. */
function reportFailure(run: LoadedRun, launch: string): { file: string; cause: string } | null {
  const l = run.launches.find((x) => x.id === launch);
  if (!l?.reportMissing) return null;
  const file = l.report ?? l.id;
  const error = fileFailure(run, file) ?? fileFailure(run, l.id);
  return error ? { file: baseName(file), cause: error.cause } : null;
}

/** A convention's row in the list's scroller, by its number. */
const findConvention = (list: HTMLElement, n: string) => list.querySelector<HTMLElement>(`[data-convention="${n}"]`);

/** A reveal lands a convention under its group's sticky heading, the usual gap below it. */
const REVEAL = { gap: GROUP_HEADING.height + REVEAL_GAP };

export function ConventionsView({ run }: ViewProps) {
  return <Conventions key={run.key} run={run} />;
}

/** The status bar, the one part the shared clock ticks: the age alone re-renders, never the list (map craft-9). */
function Status({ shown, total, closed }: { shown: number; total: number; closed: boolean }) {
  const now = useNow();
  const updated = useUpdatedAt();
  return <StatusBar counted shown={shown} total={total} noun={NOUNS.convention} updatedAt={isoOf(updated)} now={now} closed={closed} />;
}

function Conventions({ run }: { run: LoadedRun }) {
  const [params, setParams] = useSearchParams();
  const groups = useMemo(() => groupsOf(run), [run]);
  const resolve = useMemo(() => resolverFor(run), [run]);
  const total = run.conventions.length;
  const failed = groups.length === 0 ? folderFailure(run) : null;

  const [prefs, setPrefs] = useRunView(CONVENTIONS_VIEW, run.key);
  const [table, setTable] = useTableView(CONVENTIONS_VIEW);
  const wanted = params.get("convention");
  const target = wanted !== null && run.conventions.some((c) => String(c.n) === wanted) ? wanted : null;
  // A link opens the convention it names, once per address (Conventions 12); the operator closes it as any other.
  const { opened, toggle } = useOpenRows(target);
  const q = useMemo(
    () => runQuery({ rows: run.conventions, rowId: (c) => String(c.n), columns: [], filters: [], search: SEARCH, state: { sort: null, filters: prefs.filters, search: prefs.search }, include: target ? new Set([target]) : undefined }),
    [run.conventions, prefs.filters, prefs.search, target],
  );
  const kept = useMemo(() => new Set(q.rows.map((c) => c.n)), [q]);
  const toks = useMemo(() => tokens(prefs.search), [prefs.search]);
  const searching = toks.length > 0;
  const shownGroups = searching ? groups.filter((g) => g.conventions.some((c) => kept.has(c.n))) : groups;

  const { scroller } = useReveal(target, findConvention, REVEAL);
  const range: [string, string] | null = total ? [String(run.conventions[0].n), String(run.conventions[total - 1].n)] : null;
  const dropAddress = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("convention");
        return next;
      },
      { replace: true },
    );

  const toolbar: ToolbarItem[] = [
    { id: "search", kind: "pinned", flex: true, node: <SearchBox value={prefs.search} onChange={(v) => setPrefs({ search: v })} placeholder={SEARCH.placeholder} history={table.history} onCommit={(term) => setTable({ history: pushHistory(table.history, term) })} /> },
  ];

  return (
    <div data-slot="conventions-view" className={VIEW_FRAME}>
      {total > 0 && !failed && <AdaptiveToolbar items={toolbar} label={TOOLBAR_LABEL} />}
      <div ref={scroller} data-slot="conventions-scroll" className={cn(SCROLLER, "flex-1", GROUP_HEADING.scrollPad.plain)}>
        {failed ? (
          <PartFailed what={CONVENTIONS_PART} cause={failed.cause} className="mt-4" />
        ) : groups.length === 0 ? (
          emptyFor(run) === "not-yet" ? (
            <EmptyState form="not-yet" noun={NOUNS.convention} step="decompose" />
          ) : (
            <EmptyState form="never" noun={DESIGN_CHECK_NOUN} description={NEVER_DESCRIPTION} />
          )
        ) : (
          <>
            {wanted !== null && !target && (
              <MissingLine
                kind="convention"
                id={wanted}
                range={range}
                slot="convention-missing"
                className={cn("pt-1", CONTENT_EDGE)}
                onClose={() => {
                  dropAddress();
                  // the button goes with the line: focus lands on the list's Tab stop
                  focusListStop(scroller.current);
                }}
              />
            )}
            {searching && q.rows.length === 0 ? (
              <EmptyState form="filtered" noun={NOUNS.convention} filters={filterSummary([], prefs.filters, prefs.search)} onlySearch onReset={() => setPrefs({ filters: {}, search: "" })} />
            ) : (
              <FlatList label={CONVENTIONS_PART}>
                {shownGroups.map((g) => {
                  const href = run.launches.some((l) => l.id === g.launch) ? runPath(run.key, { view: "reports", report: g.launch }) : null;
                  const title = groupTitle(stageOf(g.stage).pass);
                  const failure = reportFailure(run, g.launch);
                  const rows = g.conventions.filter((c) => kept.has(c.n));
                  // a group counts only what nothing else says (ux 2): one holding the run's every convention repeats
                  // the tab, or the status bar under a search (f24 craft-5); one holding none, its own line
                  const counts = !failure && g.conventions.length > 0 && g.conventions.length < total;
                  return (
                    <div key={g.launch} data-slot="convention-group" data-launch={g.launch} className="flex flex-col">
                      <GroupHeading
                        label={
                          href ? (
                            <Link to={href} className={LINK_CLASS}>
                              {title}
                            </Link>
                          ) : (
                            title
                          )
                        }
                        count={counts ? g.conventions.length : undefined}
                        shown={counts ? rows.length : undefined}
                        // a report that cannot be read keeps the heading's unknown form, its box empty — no false «0»
                        // (Conventions 4); a heading that never counts keeps no box (cand-2)
                        noun={failure || counts ? NOUNS.convention : undefined}
                      />
                      {failure ? (
                        <PartFailed what={reportPart(failure.file)} cause={failure.cause} className={CONTENT_EDGE} />
                      ) : rows.length ? (
                        <ol data-slot="convention-list" role="list" className="m-0 flex list-none flex-col p-0">
                          {rows.map((c) => (
                            <li key={c.n}>
                              <Row convention={c} runKey={run.key} resolve={resolve} toks={toks} open={opened.has(String(c.n))} target={String(c.n) === target} outside={q.outside.has(String(c.n))} onOpenChange={toggle} />
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <ListCaption>{NONE_WRITTEN}</ListCaption>
                      )}
                    </div>
                  );
                })}
              </FlatList>
            )}
          </>
        )}
      </div>
      <Status shown={q.matched} total={total} closed={run.closed === true} />
    </div>
  );
}

interface RowProps {
  convention: Convention;
  runKey: string;
  resolve: Resolve;
  toks: readonly string[];
  open: boolean;
  target: boolean;
  outside: boolean;
  onOpenChange: (n: string, open: boolean) => void;
}

/** One convention: its pattern, then the solution's first sentence; open, the solution gives way to the detail, which
 * shows it whole (ux 2). The search's hits wear the table's one mark (`Highlight`) in all the text the search looks in,
 * never in a label (table #12). */
const Row = memo(function Row({ convention: c, runKey, resolve, toks, open, target, outside, onOpenChange }: RowProps) {
  const parts = partsOf(c);
  const hl = (text: string) => <Highlight text={text} tokens={toks} />;
  const id = String(c.n);
  const whole = parts ? null : unsplitOf(c.text);
  const lead = parts ? rowLine(parts.pattern) : (whole?.lead ?? "");
  const after = parts ? parts.solution : (whole?.rest ?? null);
  const clause = after !== null && !open ? firstClause(after) : null;
  const second = clause === null ? null : rowLine(clause);
  // the line's title is its sentence whole, the part a clause cut off included
  const sentence = clause === null || after === null ? "" : rowLine(firstSentence(after));
  const href = conventionPath(runKey, c.n);
  return (
    <ExpandRow
      {...flatItem(id)}
      data-convention={id}
      aria-label={itemName("convention", id, lead)}
      name={{ text: hl(lead), title: lead }}
      second={
        clause === null || second === null
          ? undefined
          : {
              text: (
                <>
                  {parts && (
                    <span data-slot="convention-dash" aria-hidden="true" className="text-muted-foreground">
                      {`${CONNECTOR} `}
                    </span>
                  )}
                  {lineNodes(clause, hl)}
                </>
              ),
              title: sentence,
            }
      }
      fact={outside ? <OutOfFilter /> : undefined}
      // a convention kept only for a hit in its place or its rule says so on its row (craft-10)
      search={outside ? undefined : { tokens: toks, shown: [lead, ...(second === null ? [] : [second])] }}
      open={open}
      onOpenChange={(next) => onOpenChange(id, next)}
      marks={{ target }}
      menu={(row) => (
        <AddressMenu kind="convention" href={href} header={{ text: `${id} · ${lead}`, title: lead }}>
          {row}
        </AddressMenu>
      )}
      detail={<Detail parts={parts} rest={whole?.rest ?? null} resolve={resolve} highlight={hl} />}
    />
  );
});

/** The open row: the solution whole, then «Место в коде» and «Правило» — every block running text; a line with no split,
 * its text after the lead, «не записано» when none follows it. */
function Detail({ parts, rest, resolve, highlight }: { parts: ConventionParts | null; rest: string | null; resolve: Resolve; highlight: (text: string) => ReactNode }) {
  const running = (text: string) => <RunningText text={text} resolve={resolve} renderLink={routerLink} highlight={highlight} />;
  if (!parts) return <div data-slot="convention-text">{rest ? running(rest) : <NotRecorded />}</div>;
  // a solution that opens on its list reads as the list; else it reads on from the pattern after the check's dash
  const solution = LIST_MARK.test(parts.solution) ? parts.solution : `${CONNECTOR} ${parts.solution}`;
  return (
    <div className="flex flex-col gap-3">
      <div data-slot="convention-solution">{running(solution)}</div>
      <dl className="m-0 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">{LABELS.example}</dt>
          <dd className="m-0">{parts.example ? <Example text={parts.example} resolve={resolve} highlight={highlight} /> : <NotRecorded />}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">{LABELS.rule}</dt>
          <dd className="m-0">{parts.rule ? <RunningText text={lawCoded(parts.rule)} resolve={resolve} renderLink={routerLink} renderCode={namedLaw} highlight={highlight} /> : <NotRecorded />}</dd>
        </div>
      </dl>
    </div>
  );
}

/** The example as the design check wrote it — running text, the words between its places kept — each place a copy
 * button where it stands, through the renderer's own seam for code (`renderCode`); a bare one-token example is that
 * one place. A place wraps inside its button, so its file name is always on screen (craft-4). */
function Example({ text, resolve, highlight }: { text: string; resolve: Resolve; highlight: (text: string) => ReactNode }) {
  const places = new Set(placesOf(text));
  const source = /`/.test(text) || places.size === 0 ? text : `\`${text}\``;
  const renderCode = (body: string, code: ReactNode) => (places.has(body.trim()) ? <PlaceButton place={body.trim()}>{code}</PlaceButton> : null);
  return <RunningText text={source} resolve={resolve} renderLink={routerLink} renderCode={renderCode} highlight={highlight} />;
}

/** One place of an example: the inline code itself is the button; a click copies it, «Скопировано: <место>». The
 * conventions' own part, the kit's too. */
export function PlaceButton({ place, children }: { place: string; children: ReactNode }) {
  return (
    <Hint label={copyLabel(PLACE_WHAT)}>
      {/* sized by its text, never a control's box: the place wraps inside it, its icon after its last character */}
      <Button
        variant="ghost"
        size="none"
        aria-label={`${copyLabel(PLACE_WHAT)} ${place}`}
        // no padding of its own: the punctuation the check wrote after the place, or a bracket before it, stands as
        // close as it does to plain code; the copy glyph is the smallest icon, so a column of places reads as places
        // (map craft-6)
        className="inline max-w-full rounded-sm px-0 text-left align-baseline whitespace-normal [overflow-wrap:anywhere] [&_svg]:ml-0.5 [&_svg]:inline [&_svg]:size-3 [&_svg]:align-[-0.0625em]"
        onClick={() => void copyText(place, copiedWhat(place))}
      >
        {children}
        <CopyIcon aria-hidden="true" className="text-muted-foreground" />
      </Button>
    </Hint>
  );
}
