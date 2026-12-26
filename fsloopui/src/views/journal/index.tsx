// «Журнал» (surfaces/shell.md → VIEWS «Журнал»): what the run decided without the operator, why, and on what basis —
// an index, not a wall. The decisions are grouped by pass · stage under the shared sticky headings, in `#` order;
// each is one 44 px row of the list idiom: its question leads, its decision under it, its number at the right. The row
// opens in place into the decision whole, as running text, why, and the basis it names — each ref with the fact it
// resolves to; a decision that names none draws no such block. The search narrows it, the hits marked — it finds a
// decision by its number too («#12», «j12»), and by its stage —; new entries wait in the strip at its end while the run
// is open (Live data), and «показать» brings the first it places into view; the first decisions of a run are placed as
// they come. One control beside the search opens every row it keeps, or closes them all (`ExpandAll`). The order is the
// server's (code-1). A journal that cannot be read fails in the list's place (rules/ui → Conventions 14).
//
// The list is the view's one column (f25, j49 «интерфейс перегружен»): the stage rail, the jump field, «Последнее
// решение», «на экране #…» and the «Этап» filter (improve-9) each said again what the headings, the search, the last
// row or the rows' own numbers say.
//
// An entry's address is `?view=journal&entry=<n>` (DESIGN.md → Object Address): the view opens the entry, brings it
// under its group's heading in the list's own scroller — nothing above the list moves —, marks it and moves focus to
// it; hidden by the search it shows anyway, «вне фильтра»; still held in the strip, it is placed at once; an address
// the journal lacks reads the shared «не найдено» line. A row the operator opens writes it too, so Back returns to the
// row (`useAddressedRows`). The row's menu copies the address.
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JournalEntry } from "../../../shared/model.ts";
import { stageOf, STEPS, type Step } from "../../../shared/states.ts";
import { NOUNS } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import {
  AddressMenu,
  codeLine,
  EDGE_MS,
  EmptyState,
  emptyWhen,
  ExpandRow,
  fileFailure,
  flatItem,
  FlatList,
  focusListStop,
  focusSearch,
  folderFailure,
  GlossaryTooltip,
  GROUP_HEADING,
  GroupHeading,
  HeldStrip,
  itemName,
  ListCaption,
  listStop,
  MissingLine,
  numberText,
  PartFailed,
  revealIn,
  runLine,
  RunningText,
  ScrollBox,
  SCROLLER,
  VIEW_FRAME,
  type HeldNoun,
} from "@/ui";
import { AdaptiveToolbar, filterSummary, Highlight, pushHistory, runQuery, SearchBox, tokens, useRunView, useTableView, type SearchDef, type ToolbarItem } from "@/table";
import { ExpandAll } from "@/table/expand-all.tsx";
import { useAddressedRows } from "../../app/addressed-rows.ts";
import { useClock, useNow } from "../../app/clock.tsx";
import { resolverFor, routerLink } from "../../app/links.tsx";
import { ListStatus } from "../../app/list-status.tsx";
import { runPath } from "../../app/routes.ts";
import type { LoadedRun, ViewProps } from "../index.ts";
import { isRef, RefLink } from "./ref-link.tsx";
import { ALL_ROWS, CAPTION, CAPTION_TEXT, JOURNAL_PART, LABELS, SEARCH_PLACEHOLDER, STAGE_GLOSSARY, TOOLBAR_LABEL, writtenLang } from "./words.ts";

/** The journal's noun: an entry is one decision of the run (PRODUCT.md → Glossary: журнал решений). */
const DECISION_NOUN = NOUNS.decision;
const NOUN: HeldNoun = { forms: DECISION_NOUN, gender: "n" };
export const JOURNAL_VIEW = "journal";

/** The search looks in the question, the decision, the why and the stage; a decision's number («#12», «j12», «12») is
 * matched exactly, so it lands on that decision alone (p3-assess craft-1); its refs' ids match as identifiers. */
export const SEARCH: SearchDef<JournalEntry> = {
  number: (e) => e.n,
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

export function JournalView({ run }: ViewProps) {
  return <Journal key={run.key} run={run} />;
}

function Journal({ run }: { run: LoadedRun }) {
  const root = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState(() => new Set(run.journal.map((e) => e.n)));
  /** The decisions «показать» placed, each with the moment it did: their edge marks age from it (craft-32). */
  const [arrived, setArrived] = useState<ReadonlyMap<string, number>>(new Map());
  const { scroller: list, target, missing, opened, toggle, openOnly, dismiss } = useAddressedRows({ param: "entry", holds: (n) => run.journal.some((e) => e.n === n), find: findEntry });
  // An entry a link names that still waits in the strip is placed at once (Conventions 12: a link shows its object); so
  // are the first decisions of a journal that had none: there is no row for them to move (craft-6).
  if (placed.size === 0 && run.journal.length > 0) setPlaced(new Set(run.journal.map((e) => e.n)));
  else if (target !== null && !placed.has(target)) setPlaced(new Set([...placed, target]));
  // the server's `#` order, the one rule of it (code-1): the view sorts nothing of its own
  const shown = run.journal.filter((e) => placed.has(e.n));
  const fresh = run.journal.length - shown.length;

  const [prefs, setPrefs] = useRunView(JOURNAL_VIEW, run.key);
  const [table, setTable] = useTableView(JOURNAL_VIEW);
  // the search is the view's one narrowing (improve-9): a stage a browser kept from the old «Этап» narrows nothing
  const q = runQuery({ rows: shown, rowId: (e) => e.n, columns: [], filters: [], search: SEARCH, state: { sort: null, filters: {}, search: prefs.search }, include: target ? new Set([target]) : undefined });
  const resolve = useMemo(() => resolverFor(run), [run]);
  const toks = useMemo(() => tokens(prefs.search), [prefs.search]);
  const failure = fileFailure(run, "journal.md") ?? (run.journal.length === 0 ? folderFailure(run) : null);

  // «показать» brings its result into view (craft-3): the first row it placed that the search keeps, under its group's
  // heading, focused — the motion the operator's own click causes (Strict 1). The search keeps none of them: the button
  // went with the strip, so focus lands on the list's stop, or on the search that emptied the list (craft-15)
  const placing = useRef<readonly string[]>([]);
  useLayoutEffect(() => {
    const box = list.current;
    const came = placing.current;
    placing.current = [];
    if (!box || came.length === 0) return;
    for (const n of came) {
      const el = findEntry(box, n);
      if (el) return revealIn(box, el, { head: GROUP_HEADING.height });
    }
    if (listStop(box)) focusListStop(box);
    else focusSearch(root.current);
  }, [placed, list]);

  const groups = listGroups(shown, q.rows);
  // a journal of one stage says its count once (ux 2, p1-fix-f2-implement#open-3): the tab the total, the status bar
  // what a search keeps, or, over a closed run, whose bar draws nothing, the heading while a search runs (craft-8); read
  // off every entry shown, not the ones a search keeps
  const oneStage = listGroups(shown, shown).length === 1 && !(run.closed === true && toks.length > 0);

  // The search finds a decision by its number too («#12», «j12»), and by its stage, so it is the one way to look one up;
  // the answer to a number the journal lacks is the list's own filtered-to-none, and the line never moves (p1-assess
  // craft-2, j49). An empty or unreadable journal has nothing to search (craft-8).
  const toolbar: ToolbarItem[] =
    failure || shown.length === 0
      ? []
      : [
          { id: "search", kind: "pinned", flex: true, node: <SearchBox value={prefs.search} onChange={(v) => setPrefs({ search: v })} placeholder={SEARCH.placeholder} history={table.history} onCommit={(term) => setTable({ history: pushHistory(table.history, term) })} /> },
          { id: "expand-all", kind: "pinned", end: true, node: <ExpandAll what={ALL_ROWS} rows={q.rows.map((e) => e.n)} opened={opened} onChange={openOnly} list={list} /> },
        ];

  const empty = emptyWhen(run, emptyStep(run));

  return (
    <div ref={root} data-slot="journal-view" className={VIEW_FRAME}>
      {/* an open run keeps the line for the controls its first decisions bring (Strict 1); a closed one has none to bring.
          It keeps the list's scrollbar gutter, so its control ends where the rows do (craft-17) */}
      {(toolbar.length > 0 || run.closed !== true) && <AdaptiveToolbar items={toolbar} label={TOOLBAR_LABEL} className="[scrollbar-gutter:stable]" />}
      {/* the one column: the group headings say the stages, so no rail says them again (p1-assess craft-1, j49) */}
      <ScrollBox ref={list} slot="journal-scroll" cue={["bottom"]} frameClassName="flex min-h-0 flex-1 flex-col" className={cn(SCROLLER, "flex-1", GROUP_HEADING.scrollPad.plain)}>
        {failure ? (
          <PartFailed what={JOURNAL_PART} cause={failure.cause} className="mt-4" />
        ) : (
          <>
            {/* the one stage glossary, on the caption's word for the set — never on a heading (craft-1, design-3) */}
            {run.journal.length > 0 && (
              <ListCaption title={CAPTION_TEXT}>
                {CAPTION.lead}
                <GlossaryTooltip term={CAPTION.term} entries={STAGE_GLOSSARY} />
                {CAPTION.end}
              </ListCaption>
            )}
            {missing && (
              <MissingLine
                kind="entry"
                id={missing}
                range={rangeOf(shown)}
                slot="entry-missing"
                margin
                onClose={() => {
                  dismiss();
                  // the button goes with the line: focus lands on the list's Tab stop
                  focusListStop(list.current);
                }}
              />
            )}
            {run.journal.length === 0 ? (
              empty.form === "never" ? <EmptyState form="never" noun={DECISION_NOUN} /> : <EmptyState form="not-yet" noun={DECISION_NOUN} step={empty.step} />
            ) : q.rows.length === 0 ? (
              <EmptyState
                form="filtered"
                noun={DECISION_NOUN}
                filters={filterSummary([], {}, prefs.search)}
                onlySearch
                onReset={() => {
                  setPrefs({ filters: {}, search: "" });
                  // the button goes with the empty state: focus lands on the field it cleared (craft-31)
                  focusSearch(root.current);
                }}
              />
            ) : (
              <FlatList label={JOURNAL_PART} oneGroup={oneStage}>
                {groups.map((g) => (
                  <div key={`${g.stage}:${g.rows[0].n}`} data-slot="journal-group" className="flex flex-col">
                    {/* the count says its noun: over the rows' own «#1»…«#12» a bare «12» reads as one of them */}
                    <GroupHeading label={<Highlight text={stageOf(g.stage).full} tokens={toks} />} count={g.total} shown={g.rows.length} noun={DECISION_NOUN} countNoun />
                    <ol role="list" className="m-0 flex list-none flex-col p-0">
                      {g.rows.map((e) => {
                        const row = { entry: e, run, resolve, toks, open: opened.has(e.n), target: e.n === target, outside: q.outside.has(e.n), onOpenChange: toggle };
                        const at = arrived.get(e.n);
                        return <li key={e.n}>{at === undefined ? <Entry {...row} /> : <ArrivedEntry {...row} at={at} />}</li>;
                      })}
                    </ol>
                  </div>
                ))}
              </FlatList>
            )}
          </>
        )}
      </ScrollBox>
      {/* a closed run's journal changes no more: no line waits for decisions that cannot come (ux goal → Compact) */}
      {run.closed !== true && (
        <Arriving
          fresh={fresh}
          onApply={(at) => {
            const arriving = run.journal.filter((e) => !placed.has(e.n)).map((e) => e.n);
            placing.current = arriving;
            setArrived(new Map([...arrived, ...arriving.map((n) => [n, at] as const)]));
            setPlaced(new Set(run.journal.map((e) => e.n)));
          }}
        />
      )}
      {/* each row prints its own number at its right, so the bar names no numbers in view (p1-assess craft-6, ux 2) */}
      <ListStatus shown={q.matched} total={q.total} noun={DECISION_NOUN} closed={run.closed === true} />
    </div>
  );
}

/** The strip of the decisions that wait, its press stamped with the clock's moment: the list itself reads no clock
 * (craft-30). */
function Arriving({ fresh, onApply }: { fresh: number; onApply: (at: number) => void }) {
  const clock = useClock();
  return <HeldStrip counts={{ fresh, moved: 0, left: 0 }} noun={NOUN} onApply={() => onApply(clock())} />;
}

/** A decision «показать» placed: its edge mark lasts «the last minutes», as every edge mark does. It reads the shared
 * clock itself, so a tick renders these rows alone. */
function ArrivedEntry({ at, ...entry }: Omit<EntryProps, "edge"> & { at: number }) {
  return <Entry {...entry} edge={useNow() - at < EDGE_MS} />;
}

interface EntryProps {
  entry: JournalEntry;
  run: LoadedRun;
  resolve: ReturnType<typeof resolverFor>;
  toks: readonly string[];
  open: boolean;
  target: boolean;
  edge?: boolean;
  outside: boolean;
  onOpenChange: (n: string, open: boolean) => void;
}

/** One decision: its question, its decision and its number on the row; open, the decision gives way to the detail, which
 * leads with it whole (craft-4), then why and its basis. The search's hits wear the table's one mark (`Highlight`) in
 * all the text the search looks in, never in a label (table #12). Text the run wrote in English is marked so (craft-9);
 * its code is mono on the row as in the open row (craft-2). */
const Entry = memo(function Entry({ entry: e, run, resolve, toks, open, target, edge = false, outside, onOpenChange }: EntryProps) {
  const refs = e.refs.filter(isRef);
  const hl = (text: string) => <Highlight text={text} tokens={toks} />;
  const written = (text: string) => {
    const line = codeLine(text, hl);
    return { text: <span lang={writtenLang(text)}>{line.text}</span>, title: line.title };
  };
  const question = written(e.question);
  // the decision's first sentence, cut to the row's own room as «Соглашения» cuts its solution (craft-2)
  const lang = writtenLang(e.decision);
  const decision = runLine(e.decision, lang ? { paint: hl, lang } : { paint: hl });
  const own = numberText("entry", e.n);
  const href = runPath(run.key, { view: JOURNAL_VIEW, entry: e.n });
  const running = (text: string) => <RunningText text={text} resolve={resolve} renderLink={routerLink} highlight={hl} />;
  return (
    <ExpandRow
      {...flatItem(e.n)}
      data-entry={e.n}
      aria-label={itemName("entry", e.n, question.title)}
      name={question}
      second={open ? undefined : decision}
      fact={hl(own)}
      outside={outside}
      // a decision kept only for a hit in its why, its basis or past its line's cut says so on its row (craft-10); the
      // stage is its heading's
      search={{ tokens: toks, shown: [question.title, own, `j${e.n}`, stageOf(e.stage).full] }}
      open={open}
      onOpenChange={(next) => onOpenChange(e.n, next)}
      marks={{ target, edge }}
      menu={(row) => (
        <AddressMenu kind="entry" href={href} header={{ text: `${own} · ${e.question}`, title: e.question }}>
          {row}
        </AddressMenu>
      )}
      detail={
        <div className="flex flex-col gap-3">
          <div data-slot="entry-decision" lang={lang}>
            {running(e.decision)}
          </div>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{LABELS.why}</dt>
              <dd className="m-0" lang={writtenLang(e.why)}>
                {running(e.why)}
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
        </div>
      }
    />
  );
});
