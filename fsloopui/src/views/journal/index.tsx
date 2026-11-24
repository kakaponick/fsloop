// «Журнал» (surfaces/shell.md → VIEWS «Журнал»): what the run decided without the operator, why, and on what basis —
// an index, not a wall. The decisions are grouped by pass · stage under the shared sticky headings, in `#` order;
// each is one 44 px row of the list idiom: its question leads, its decision under it, its number at the right. The row
// opens in place into why, as running text, and the basis it names — each ref with the fact it resolves to; a
// decision that names none draws no such block. Search and «Этап» narrow it, the hits marked; new entries wait in the
// strip at its end (Live data); the status bar names the entries in view. A journal that cannot be read fails in the
// list's place (rules/ui → Conventions 14).
//
// From 52 rem a rail beside the list is the groups' index: each pass said once as a heading, each stage its word and
// its count, the one in view marked, each opening its first entry. The field that opens an entry by its number, G its
// in-field cap, and «Последнее решение #143» close the toolbar's line at every width.
//
// An entry's address is `?view=journal&entry=<n>` (DESIGN.md → Object Address): the view opens the entry, brings it
// under its group's heading in the list's own scroller — nothing above the list moves —, marks it and moves focus to
// it; hidden by the filters it shows anyway, «вне фильтра»; still held in the strip, it is placed at once; an address
// the journal lacks reads the shared «не найдено» line. The row's menu copies the address.
import { memo, useContext, useId, useMemo, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode, type RefObject } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Input, InputGroup } from "@ui-sdk/react/input";
import { ToolbarInput, ToolbarLink } from "@ui-sdk/react/toolbar";
import type { JournalEntry } from "../../../shared/model.ts";
import { stageOf, STEPS, type Step } from "../../../shared/states.ts";
import { count, NOUNS, num } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import {
  AddressMenu,
  Button,
  EmptyState,
  emptyWhen,
  ExpandRow,
  FIELD,
  FieldCap,
  fileFailure,
  flatItem,
  FlatList,
  folderFailure,
  GROUP_HEADING,
  GroupHeading,
  HeldStrip,
  InToolbar,
  InView,
  itemName,
  ListCaption,
  ListRow,
  MissingLine,
  numberRange,
  numberText,
  OutOfFilter,
  PartFailed,
  REVEAL_GAP,
  RunningText,
  SCROLLER,
  TARGET_MARK,
  useInView,
  useOpenRows,
  useReveal,
  type HeldNoun,
  type InViewRange,
  type ListLine,
} from "@/ui";
import { AdaptiveToolbar, filterSummary, FilterControl, Highlight, pushHistory, runQuery, SearchBox, StatusBar, tokens, useRunView, useTableView, type FilterDef, type SearchDef, type ToolbarItem } from "@/table";
import { useNow } from "../../app/clock.tsx";
import { resolverFor, routerLink } from "../../app/links.tsx";
import { useUpdatedAt } from "../../app/live.tsx";
import { runPath } from "../../app/routes.ts";
import type { LoadedRun, ViewProps } from "../index.ts";
import { isRef, RefLink } from "./ref-link.tsx";
import { CAPTION, GOTO_LABEL, GOTO_TEXT, gotoMissText, JOURNAL_PART, LABELS, LATEST, passHeading, RAIL_LABEL, SEARCH_PLACEHOLDER, STAGE_FILTER, TOOLBAR_LABEL, writtenLang } from "./words.ts";

/** The journal's noun: an entry is one decision of the run (PRODUCT.md → Glossary: журнал решений). */
const DECISION_NOUN = NOUNS.decision;
const NOUN: HeldNoun = { forms: DECISION_NOUN, gender: "n" };
export const JOURNAL_VIEW = "journal";
/** The key that focuses the jump field, by its physical code (rules/ui → Conventions 11). */
export const GOTO_KEY = "KeyG";

export function stageFilter(entries: readonly JournalEntry[]): FilterDef<JournalEntry> {
  const stages = [...new Set(entries.map((e) => e.stage))];
  return { id: "stage", ...STAGE_FILTER, values: (e) => [e.stage], options: stages.map((s) => ({ value: s, label: stageOf(s).full })) };
}

/** The placeholder names every field searched — the question, the decision, the why, the stage — and «id» for its
 * number («#12», «j12») and its refs' ids, the product's word for an identifier (cand-20). */
export const SEARCH: SearchDef<JournalEntry> = {
  identifiers: (e) => [`#${e.n}`, `j${e.n}`, ...e.refs.map((r) => r.id)],
  text: (e) => [e.question, e.decision, e.why, stageOf(e.stage).full],
  placeholder: SEARCH_PLACEHOLDER,
};

/** The stage the first decision comes at: the map writes the route. */
const FIRST: Step = "map";

/** The stage an empty journal's decisions come at: the run's own stage once it is past the map — never a stage it
 * has already passed (craft-8). */
const emptyStep = (run: Pick<LoadedRun, "now">): Step => {
  const at = stageOf(run.now?.stage).step;
  return at !== null && STEPS.indexOf(at) > STEPS.indexOf(FIRST) ? at : FIRST;
};

/** The first and the last number of the entries; null — there are none. */
const rangeOf = (entries: readonly Pick<JournalEntry, "n">[]): [string, string] | null => (entries.length ? [entries[0].n, entries[entries.length - 1].n] : null);

/** A stage of the rail: its word within its pass, its full name, the first and the last entry it holds, how many. */
export interface RailStage {
  stage: string;
  label: string;
  full: string;
  first: string;
  last: string;
  count: number;
}

/** A pass of the rail — null, the stages outside the passes — with its stages and the decisions they hold. */
export interface RailGroup {
  pass: number | null;
  count: number;
  stages: RailStage[];
}

/** The rows' stages in their order of first appearance, gathered by pass as they follow one another (cand-18). */
export function railGroups(rows: readonly Pick<JournalEntry, "n" | "stage">[]): RailGroup[] {
  const by = new Map<string, RailStage>();
  for (const e of rows) {
    const key = e.stage ?? "";
    const known = by.get(key);
    if (known) {
      known.last = e.n;
      known.count += 1;
    } else by.set(key, { stage: key, label: stageOf(e.stage).compact, full: stageOf(e.stage).full, first: e.n, last: e.n, count: 1 });
  }
  const groups: RailGroup[] = [];
  for (const s of by.values()) {
    const pass = stageOf(s.stage).pass;
    const last = groups[groups.length - 1];
    if (last && last.pass === pass) {
      last.stages.push(s);
      last.count += s.count;
    } else groups.push({ pass, count: s.count, stages: [s] });
  }
  return groups;
}

/** The stage of the first entry in view; null — none is. */
export const stageAt = (range: InViewRange | null, rows: readonly Pick<JournalEntry, "n" | "stage">[]): string | null => {
  if (!range) return null;
  const e = rows.find((r) => r.n === range[0]);
  return e ? (e.stage ?? "") : null;
};

/** The entries by number: journal.md may write one out of order (tga/a098a7d4 writes #7 at line 40, after #12). */
export const byNumber = <T extends Pick<JournalEntry, "n">>(entries: readonly T[]): T[] => [...entries].sort((a, b) => a.n.localeCompare(b.n, "en", { numeric: true }));

/** The list's groups: the entries of one stage as they follow one another by number, each with the rows a search or a
 * filter keeps and the total it holds — so a heading reads «из» only while something is hidden (craft-2). */
function listGroups(all: readonly JournalEntry[], kept: readonly JournalEntry[]): { stage: string; rows: JournalEntry[]; total: number }[] {
  const keep = new Set(kept.map((e) => e.n));
  const groups: { stage: string; all: JournalEntry[] }[] = [];
  for (const e of all) {
    const last = groups[groups.length - 1];
    if (last && last.stage === e.stage) last.all.push(e);
    else groups.push({ stage: e.stage, all: [e] });
  }
  return groups.map((g) => ({ stage: g.stage, rows: g.all.filter((e) => keep.has(e.n)), total: g.all.length })).filter((g) => g.rows.length > 0);
}

/** An entry's row in the list's scroller, by its number. */
const findEntry = (list: HTMLElement, n: string) => list.querySelector<HTMLElement>(`[data-entry="${n}"]`);

/** A reveal lands an entry under its group's sticky heading, the usual gap below it. */
const REVEAL = { gap: GROUP_HEADING.height + REVEAL_GAP };

export function JournalView({ run }: ViewProps) {
  return <Journal key={run.key} run={run} />;
}

function Journal({ run }: { run: LoadedRun }) {
  const now = useNow();
  const updated = useUpdatedAt();
  const [params, setParams] = useSearchParams();
  const [placed, setPlaced] = useState(() => new Set(run.journal.map((e) => e.n)));
  const [arrived, setArrived] = useState<ReadonlySet<string>>(new Set());
  const [goto, setGoto] = useState("");
  // the number the jump field could not open, until the field changes (craft-6)
  const [miss, setMiss] = useState<string | null>(null);
  const gotoStatus = useId();
  const gotoField = useRef<HTMLInputElement>(null);
  const entry = params.get("entry");
  // An entry a link names that still waits in the strip is placed at once (Conventions 12: a link shows its object).
  if (entry !== null && !placed.has(entry) && run.journal.some((e) => e.n === entry)) setPlaced(new Set([...placed, entry]));
  const journal = useMemo(() => byNumber(run.journal), [run.journal]);
  const shown = journal.filter((e) => placed.has(e.n));
  const fresh = run.journal.length - shown.length;

  const filter = useMemo(() => stageFilter(journal), [journal]);
  const [prefs, setPrefs] = useRunView(JOURNAL_VIEW, run.key);
  const [table, setTable] = useTableView(JOURNAL_VIEW);
  const target = entry !== null && shown.some((e) => e.n === entry) ? entry : null;
  // A link opens the entry it names, once per address (Conventions 12); the operator closes it as any other.
  const { opened, toggle } = useOpenRows(target);
  const q = runQuery({ rows: shown, rowId: (e) => e.n, columns: [], filters: [filter], search: SEARCH, state: { sort: null, filters: prefs.filters, search: prefs.search }, include: target ? new Set([target]) : undefined });
  const resolve = useMemo(() => resolverFor(run), [run]);
  const toks = useMemo(() => tokens(prefs.search), [prefs.search]);
  const failure = fileFailure(run, "journal.md") ?? (run.journal.length === 0 ? folderFailure(run) : null);

  const { scroller: list, reveal } = useReveal(target, findEntry, REVEAL);

  const go = (n: string, how: { replace: boolean }) => {
    const next = new URLSearchParams(params);
    if (n) next.set("entry", n);
    else next.delete("entry");
    setParams(next, how);
  };
  // A rail link or the field naming the entry already opened scrolls to it again: the address does not change.
  const open = (n: string) => {
    if (n === target) reveal(n);
    else go(n, { replace: true });
  };
  // The jump field: a number the journal holds opens it and clears the field; any other keeps the field, marks it
  // invalid and answers on the line under it, the address left as it is (craft-6).
  const jump = () => {
    const n = goto.trim().replace(/^[#j]/i, "");
    if (!n) return;
    if (!run.journal.some((e) => e.n === n)) {
      setMiss(n);
      return;
    }
    setGoto("");
    setMiss(null);
    open(n);
  };
  const shownRange = rangeOf(shown);

  const rowsKey = q.rows.map((e) => e.n).join(",");
  const range = useInView(list, "entry", `${run.version}:${rowsKey}`, { top: GROUP_HEADING.height });
  const rail = railGroups(q.rows);
  const current = stageAt(range, q.rows);
  const latest = q.rows.length ? q.rows[q.rows.length - 1].n : null;
  // the in-view box's widest form is the journal's, never the rows a filter keeps (code-15)
  const highest = journal.length ? journal[journal.length - 1].n : null;
  const groups = listGroups(shown, q.rows);
  const hrefOf = (n: string) => runPath(run.key, { view: JOURNAL_VIEW, entry: n });
  const missText = miss && shownRange ? gotoMissText(miss, shownRange) : undefined;

  // The jump field and the newest decision sit in the toolbar's line at every width, so they stay when the rail
  // folds away under 52 rem (craft-14). The field is pinned — G always reaches it; the answer to a number the journal
  // lacks takes the line's free room before it, the field kept where it stands (craft-6).
  const toolbar: ToolbarItem[] = [
    { id: "search", kind: "pinned", flex: true, node: <SearchBox value={prefs.search} onChange={(v) => setPrefs({ search: v })} placeholder={SEARCH.placeholder} history={table.history} onCommit={(term) => setTable({ history: pushHistory(table.history, term) })} /> },
    {
      id: "filter-stage",
      kind: "ordinary",
      active: Boolean(prefs.filters.stage?.length),
      node: <FilterControl def={filter} value={prefs.filters.stage ?? []} counts={q.counts.stage} onChange={(v) => setPrefs({ filters: { ...prefs.filters, stage: v } })} />,
    },
    // a journal that holds no entry, or cannot be read, has nothing to jump to: no field asks for a number (ux 0)
    ...(failure || !shownRange ? [] : [{
      id: "goto",
      kind: "pinned" as const,
      end: true,
      node: (
        <div className="flex items-center gap-2">
          <p id={gotoStatus} data-slot="goto-status" aria-live="polite" title={missText} className="m-0 max-w-64 truncate text-xs whitespace-nowrap">
            {missText ?? ""}
          </p>
          <JumpField
            field={gotoField}
            value={goto}
            onValueChange={(value) => {
              setGoto(value);
              setMiss(null);
            }}
            onJump={jump}
            range={shownRange}
            invalid={miss !== null}
            describedBy={gotoStatus}
          />
        </div>
      ),
    }]),
    ...(failure || !latest ? [] : [{ id: "latest", kind: "ordinary" as const, node: <LatestLink href={hrefOf(latest)} n={latest} onOpen={() => open(latest)} /> }]),
  ];

  const missing = entry !== null && !target ? entry : null;
  const empty = emptyWhen(run, emptyStep(run));

  return (
    <div data-slot="journal-view" className="absolute inset-0 flex flex-col gap-2 px-4 pt-3 pb-1 @min-[60rem]/view:px-6">
      <AdaptiveToolbar items={toolbar} label={TOOLBAR_LABEL} />
      <div data-slot="journal-body" className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-x-6 @min-[52rem]/view:grid-cols-[minmax(0,1fr)_auto]">
        <div ref={list} data-slot="journal-scroll" className={cn(SCROLLER, GROUP_HEADING.scrollPad.plain)}>
          {failure ? (
            <PartFailed what={JOURNAL_PART} cause={failure.cause} className="mt-4" />
          ) : (
            <>
              {run.journal.length > 0 && <ListCaption>{CAPTION}</ListCaption>}
              {missing && (
                <MissingLine
                  kind="entry"
                  id={missing}
                  range={shownRange}
                  slot="entry-missing"
                  // on the rows' content edge, after the margin
                  className="pt-1 pr-3 pl-8"
                  onClose={() => {
                    go("", { replace: true });
                    // the button goes with the line: focus lands on the list's Tab stop
                    list.current?.querySelector<HTMLElement>('[data-entry][tabindex="0"]')?.focus({ preventScroll: true });
                  }}
                />
              )}
              {run.journal.length === 0 ? (
                empty.form === "never" ? <EmptyState form="never" noun={DECISION_NOUN} /> : <EmptyState form="not-yet" noun={DECISION_NOUN} step={empty.step} />
              ) : q.rows.length === 0 ? (
                <EmptyState form="filtered" noun={DECISION_NOUN} filters={filterSummary([filter], prefs.filters, prefs.search)} onReset={() => setPrefs({ filters: {}, search: "" })} />
              ) : (
                <FlatList label={JOURNAL_PART}>
                  {groups.map((g) => (
                    <div key={`${g.stage}:${g.rows[0].n}`} data-slot="journal-group" className="flex flex-col">
                      <GroupHeading label={<Highlight text={stageOf(g.stage).full} tokens={toks} />} count={g.total} shown={g.rows.length} noun={DECISION_NOUN} />
                      <ol role="list" className="m-0 flex list-none flex-col p-0">
                        {g.rows.map((e) => (
                          <li key={e.n}>
                            <Entry entry={e} run={run} resolve={resolve} toks={toks} open={opened.has(e.n)} target={e.n === target} edge={arrived.has(e.n)} outside={q.outside.has(e.n)} onOpenChange={toggle} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </FlatList>
              )}
            </>
          )}
        </div>
        <nav aria-label={RAIL_LABEL} data-slot="journal-rail" className={cn(SCROLLER, "hidden w-64 flex-col pb-2 @min-[52rem]/view:flex")}>
          {!failure && rail.length > 0 && (
            <FlatList label={RAIL_LABEL}>
              {rail.map((g) => (
                <div key={g.stages[0].stage} className="flex flex-col">
                  {/* a pass is said once, without a count: its stages' counts are beside it, and a pass of one stage
                      would say its count twice (ux 2, j49) */}
                  <GroupHeading label={passHeading(g.pass)} />
                  {g.stages.map((s) => (
                    <RailRow
                      key={s.stage}
                      href={hrefOf(s.first)}
                      item={s.stage}
                      current={s.stage === current}
                      title={`${s.full}: ${numberRange("entry", s.first, s.last)}, ${count(s.count, DECISION_NOUN)}`}
                      name={s.label}
                      fact={<span className="inline-block min-w-count text-right">{num(s.count)}</span>}
                      onOpen={() => open(s.first)}
                    />
                  ))}
                </div>
              ))}
            </FlatList>
          )}
        </nav>
      </div>
      <HeldStrip
        counts={{ fresh, moved: 0, left: 0 }}
        noun={NOUN}
        onApply={() => {
          setArrived(new Set(run.journal.filter((e) => !placed.has(e.n)).map((e) => e.n)));
          setPlaced(new Set(run.journal.map((e) => e.n)));
        }}
      />
      <StatusBar counted counts={<InView kind="entry" range={range} last={highest} />} shown={q.matched} total={q.total} noun={DECISION_NOUN} updatedAt={updated === null ? null : new Date(updated).toISOString()} now={now} />
    </div>
  );
}

export interface JumpFieldProps {
  field: RefObject<HTMLInputElement | null>;
  value: string;
  onValueChange: (value: string) => void;
  /** Enter: go to the number typed. */
  onJump: () => void;
  /** The numbers the journal holds, the placeholder that completes «К решению»; null — none yet. */
  range: readonly [string, string] | null;
  /** The number typed is not in the journal. */
  invalid?: boolean;
  /** The id of the line that answers it. */
  describedBy?: string;
}

/** The jump field, «К решению #1–#143»: the product's one field look, G's cap inside it (rules/ui → Conventions 11) —
 * the journal's own part, the kit's too. */
export function JumpField({ field, value, onValueChange, onJump, range, invalid = false, describedBy }: JumpFieldProps) {
  const join = useContext(InToolbar);
  const placeholder = range ? numberRange("entry", range[0], range[1]) : undefined;
  const own: ComponentProps<typeof Input> = {
    "aria-label": GOTO_LABEL,
    "aria-invalid": invalid || undefined,
    "aria-describedby": describedBy,
    inputMode: "numeric",
    autoComplete: "off",
    placeholder,
    value,
    onValueChange,
    onKeyDown: (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      onJump();
    },
    // as wide as the numbers the journal holds, so the field hugs its content in the toolbar's line (ui → Widths)
    style: { width: `${(placeholder?.length ?? 4) + 1}ch` },
    className: "h-full min-w-0 bg-transparent tabular-nums outline-none placeholder:text-muted-foreground",
  };
  return (
    <InputGroup className={cn(FIELD.input, "gap-2 px-2")}>
      <span className="shrink-0 text-muted-foreground">{GOTO_TEXT}</span>
      {/* in the toolbar's line the field joins its one Tab stop and its arrow keys */}
      {join ? <ToolbarInput ref={field} render={<Input {...own} />} /> : <Input ref={field} {...own} />}
      {/* G's cap inside the field, at its end: hidden while the field is focused or filled, its box kept */}
      <FieldCap field={field} code={GOTO_KEY} filled={Boolean(value)} />
    </InputGroup>
  );
}

/** A plain click opens the entry in place; a click with a modifier keeps the browser's own meaning (a new tab). */
const inPlace = (onOpen: () => void) => (event: MouseEvent<HTMLAnchorElement>) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onOpen();
};

/** The newest decision, its number beside its words: a link of the toolbar's line (craft-14). */
function LatestLink({ href, n, onOpen }: { href: string; n: string; onOpen: () => void }) {
  const join = useContext(InToolbar);
  const link = <Link to={href} replace onClick={inPlace(onOpen)} />;
  return (
    <Button render={join ? <ToolbarLink render={link} /> : link}>
      {LATEST} <span className="text-muted-foreground tabular-nums">{numberText("entry", n)}</span>
    </Button>
  );
}

/** A rail row: one link of the list idiom, a line of 32 px; the stage in view wears the current mark. */
function RailRow({ href, item, current = false, title, name, fact, onOpen }: { href: string; item: string; current?: boolean; title?: string; name: ListLine; fact?: ReactNode; onOpen: () => void }) {
  return <ListRow {...flatItem(item)} name={name} fact={fact} aria-current={current ? "location" : undefined} className={cn(current && TARGET_MARK)} render={<Link to={href} replace title={title} onClick={inPlace(onOpen)} />} />;
}

interface EntryProps {
  entry: JournalEntry;
  run: LoadedRun;
  resolve: ReturnType<typeof resolverFor>;
  toks: readonly string[];
  open: boolean;
  target: boolean;
  edge: boolean;
  outside: boolean;
  onOpenChange: (n: string, open: boolean) => void;
}

/** A decision's text on one line of its row: the run writes it in a table cell, so a break is a space. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** One decision: its question, its decision and its number on the row; why and its basis open under it. The search's
 * hits wear the table's one mark (`Highlight`) in all the text the search looks in, never in a label (table #12). Text
 * the run wrote in English is marked so (craft-9). */
const Entry = memo(function Entry({ entry: e, run, resolve, toks, open, target, edge, outside, onOpenChange }: EntryProps) {
  const refs = e.refs.filter(isRef);
  const hl = (text: string) => <Highlight text={text} tokens={toks} />;
  const written = (text: string) => <span lang={writtenLang(text)}>{hl(text)}</span>;
  const decision = oneLine(e.decision);
  const own = numberText("entry", e.n);
  const href = runPath(run.key, { view: JOURNAL_VIEW, entry: e.n });
  return (
    <ExpandRow
      {...flatItem(e.n)}
      data-entry={e.n}
      aria-label={itemName("entry", e.n, e.question)}
      name={{ text: written(e.question), title: e.question }}
      second={{ text: written(decision), title: decision }}
      fact={
        outside ? (
          <span className="inline-flex gap-2">
            <OutOfFilter />
            {hl(own)}
          </span>
        ) : (
          hl(own)
        )
      }
      // a decision kept only for a hit in its why or its basis says so on its row (craft-10); the stage is its heading's
      search={outside ? undefined : { tokens: toks, shown: [e.question, decision, own, `j${e.n}`, stageOf(e.stage).full] }}
      open={open}
      onOpenChange={(next) => onOpenChange(e.n, next)}
      marks={{ target, edge }}
      menu={(row) => (
        <AddressMenu kind="entry" href={href} header={{ text: `${own} · ${e.question}`, title: e.question }}>
          {row}
        </AddressMenu>
      )}
      detail={
        <dl className="m-0 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{LABELS.why}</dt>
            <dd className="m-0" lang={writtenLang(e.why)}>
              <RunningText text={e.why} resolve={resolve} renderLink={routerLink} highlight={hl} />
            </dd>
          </div>
          {refs.length > 0 && (
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{LABELS.refs}</dt>
              <dd className="m-0">
                <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                  {refs.map((r, i) => (
                    <li key={`${r.id}-${i}`} className="min-w-0">
                      <RefLink run={run} refItem={r} highlight={hl} />
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      }
    />
  );
});
