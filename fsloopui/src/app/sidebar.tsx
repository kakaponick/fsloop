// The sidebar (surfaces/shell.md → BLOCKS): one head line — the product's name, the lost connection in its place while
// lost, and the search over the runs — then the runs as one ruled list in four groups under sticky headings — «Ждут вас», «Открытые», «Закрытые», «Без
// записи прогона» — with no fold, so the open run is never hidden; its row is brought into view in the list's own
// scroller. The held-order strip stands at the list's foot. Below 980 px the sidebar is a 40 px band: the product, a
// button that says what waits, and the same list in a popover. The list holds its order under live updates, and while
// the connection is lost the rows stay as last read (the shell's clock stops at the data's time). At its foot, always,
// the one row to the agent's environment.
import { ChevronDownIcon } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { RunCard } from "../../shared/model.ts";
import { NOUNS } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { pushHistory, SearchBox } from "@/table";
import { Link } from "react-router-dom";
import { Button, Dot, EmptyState, FlatList, GlossaryTooltip, GROUP_HEADING, GroupHeading, HeldStrip, ListPopover, ListRow, Loading, markProps, PartFailed, readPref, revealIn, SCROLLER, usePref, writePref } from "../ui/index.ts";
import { GROUPS, groupOf, heldView, place, type Group, type PlacedCard, type Placement } from "./held.ts";
import { useConnection, useLiveStore, useRuns } from "./live.tsx";
import { LostConnection, useShellClock } from "./lost-connection.tsx";
import { RunRow } from "./run-card.tsx";
import { bandCount, GROUP_LABEL, NO_RUNS, OPEN_GLOSSARY, PRODUCT, RUN_LIST, runMatches, RUNS, SEARCH_PLACEHOLDER, WAITS_GLOSSARY } from "./words.ts";
import { attention } from "../../shared/env.ts";
import { useEnv } from "../env/state.tsx";
import { ENV_TITLE } from "../env/words.ts";
import { envPath } from "./routes.ts";

const RUN_NOUN = { forms: NOUNS.run, gender: "m" } as const;
/** The updatedAt of each run when the operator last had it open: a later one wears the edge mark. */
const SEEN = "runs:seen";
/** The sidebar search's committed terms. */
const HISTORY = "runs:search-history";
/** The sidebar search as last left, kept like a view's (code-2 cand-16). */
const SEARCH = "runs:search";

/** The list's own scroller: it takes what the column leaves; a keyboard step and a reveal land a row at the sticky
 * heading's foot. */
const LIST = cn(SCROLLER, "flex-1", GROUP_HEADING.scrollPad.plain);

/** craft-1 · While runs wait, «Ждут вас» stays at the list's top at every scroll and the later headings stick under
 * it: what waits on the operator is never scrolled out of view by a reveal. Two headings stand at the top, so a step
 * and a reveal land a row under both. */
const PINNED = { heading: "top-7", scrollPad: "scroll-pt-14", head: 2 * GROUP_HEADING.height } as const;

/** A heading's label: «Ждут вас» explains each wait, «Открытые» the liveness words and the edge mark. */
const LABEL: Record<Group, ReactNode> = {
  waiting: <GlossaryTooltip term={GROUP_LABEL.waiting} entries={WAITS_GLOSSARY} />,
  open: <GlossaryTooltip term={GROUP_LABEL.open} entries={OPEN_GLOSSARY} />,
  closed: GROUP_LABEL.closed,
  unrecorded: GROUP_LABEL.unrecorded,
};

/** The page's h1, where focus lands once a run — or the environment — is chosen in the band's popover. */
const pageTitle = () => document.querySelector<HTMLElement>("[data-slot=run-title], [data-slot=env-title]");

/** The sidebar's foot row (surfaces/env.md → ENTRY): one fixed 32 px row under the held strip, a rule above it, there
 * in every state. Its dot is the worst state's tone, drawn only while a row of the environment waits on the operator;
 * its fact says how many do; it wears the current mark while the page is open. */
export function EnvLink({ current, onPick }: { current: boolean; onPick?: () => void }) {
  const env = useEnv();
  const snap = env?.view.status === "ready" ? env.view.snap : null;
  const { tone, text } = snap ? attention(snap.deps) : { tone: null, text: "" };
  return (
    <div data-slot="env-link" className="shrink-0 border-t border-rule">
      <ListRow
        name={ENV_TITLE}
        fact={text || undefined}
        tone={tone ?? undefined}
        aria-current={current ? "page" : undefined}
        {...markProps({ target: current })}
        render={<Link to={envPath()} onClick={onPick} />}
      />
    </div>
  );
}

/** `band`: below the shell's breakpoint the sidebar is a 40 px band above the page, its list in a popover. */
export function Sidebar({ openKey, band = false, envOpen = false }: { openKey: string | null; band?: boolean; envOpen?: boolean }) {
  const list = useRuns();
  const store = useLiveStore();
  // The search is the operator's own narrowing, kept as last left like a view's; its terms in the history.
  const [query, setQuery] = usePref<string>(SEARCH, "");
  const [history, setHistory] = usePref<string[]>(HISTORY, []);
  const searchBox = <SearchBox value={query} onChange={setQuery} placeholder={SEARCH_PLACEHOLDER} history={history} onCommit={(term) => setHistory(pushHistory(history, term))} shortcut={false} className="flex-1" />;
  // In the band's popover the search has a line of its own; in the sidebar it rides the head's line (craft-6).
  const search = band ? <div className="shrink-0 px-3 pb-2">{searchBox}</div> : null;
  const listState = (
    <>
      <div data-slot="sidebar-list" className={LIST}>
        {list.status === "loading" ? <Loading /> : list.status === "error" ? <PartFailed className="mx-3" what={RUN_LIST} cause={list.cause} onRetry={store.retryList} /> : null}
      </div>
      <HeldStrip counts={{ fresh: 0, moved: 0, left: 0 }} noun={RUN_NOUN} leftKind="gone" onApply={() => {}} />
    </>
  );
  return (
    <aside aria-label={RUNS} data-slot="sidebar" className="@container/sidebar flex min-h-0 min-w-0 flex-col bg-shell">
      {list.status === "ready" ? (
        <Runs cards={list.cards} openKey={openKey} band={band} envOpen={envOpen} head={<Head search={searchBox} />} search={search} query={query} onReset={() => setQuery("")} />
      ) : band ? (
        <Band>
          {(pick) => (
            <>
              {search}
              {listState}
              <EnvLink current={envOpen} onPick={pick} />
            </>
          )}
        </Band>
      ) : (
        <>
          <Head search={searchBox} />
          {listState}
          <EnvLink current={envOpen} />
        </>
      )}
    </aside>
  );
}

/** The sidebar's head, 44 px, always there: an 80 px slot — the product's name while connected, the lost connection
 * in its place while not (rules/ui → Live data 5), so its arrival moves nothing — then the search over the runs, which
 * gives the line its job (craft-6; `ux goal` → Compact). It keeps the list's scrollbar gutter — a scroll box that
 * never scrolls —, so the search ends where the rows do (craft-8). */
function Head({ search }: { search: ReactNode }) {
  const lost = useConnection() === "lost";
  return (
    <div data-slot="sidebar-head" className="flex h-11 shrink-0 items-center gap-2 overflow-hidden px-3 [scrollbar-gutter:stable]">
      <div data-slot="head-slot" className="flex w-20 shrink-0 items-center">
        {lost ? <LostConnection /> : <p className="m-0 text-sm font-semibold">{PRODUCT}</p>}
      </div>
      {search}
    </div>
  );
}

/** The band below 980 px: the product, the list's button — what waits after its amber dot, as every «ждут вас»
 * (craft-9), else how many runs — and the lost connection. The list opens in a popover anchored to the band, capped
 * at 70 vh and scrolling inside; an overlay moves nothing (Strict 1). Choosing a run closes it and puts focus on the
 * page's h1. `count` is absent before the list is read. */
function Band({ count, children }: { count?: { text: string; waits: boolean }; children: (pick: () => void) => ReactNode }) {
  return (
    <div data-slot="band" className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
      <p className="m-0 shrink-0 text-sm font-semibold">{PRODUCT}</p>
      <ListPopover
        label={RUNS}
        trigger={
          <Button variant="ghost" size="sm" className="tabular-nums">
            {RUNS}
            {count && " · "}
            {count?.waits && <Dot tone="warning" />}
            {count?.text}
            <ChevronDownIcon aria-hidden="true" />
          </Button>
        }
        focusOnPick={pageTitle}
        className="w-sidebar pt-2"
      >
        {children}
      </ListPopover>
      <LostConnection className="ml-auto" />
    </div>
  );
}

interface RunsProps {
  cards: RunCard[];
  openKey: string | null;
  band: boolean;
  envOpen: boolean;
  /** The sidebar's head with the search in it. */
  head: ReactNode;
  /** The search on a line of its own: the band's popover. */
  search: ReactNode;
  query: string;
  onReset: () => void;
}

/** The runs once read: their held placement lives here, above the band's popover, so closing it loses no order. */
function Runs({ cards, openKey, band, envOpen, head, search, query, onReset }: RunsProps) {
  const { now, lost } = useShellClock();
  const [placement, setPlacement] = useState<Placement>(() => place(cards));
  const { groups, counts } = heldView(placement, cards);
  const openUpdated = openKey ? (cards.find((c) => c.key === openKey)?.updatedAt ?? null) : null;

  // The open run is seen as it is now.
  useEffect(() => {
    if (!openKey || !openUpdated) return;
    const all = readPref<Record<string, string>>(SEEN, {});
    if (all[openKey] !== openUpdated) writePref(SEEN, { ...all, [openKey]: openUpdated });
  }, [openKey, openUpdated]);

  const panel = (pick?: () => void) => (
    <>
      {search}
      <RunList groups={groups} arrived={placement.arrived} now={now} lost={lost} openKey={openKey} query={query} onReset={onReset} onPick={pick} ground={band ? "raised" : "shell"} />
      {/* The sidebar has no filter: a run whose folder is gone reads «пропал» (craft-23). */}
      <HeldStrip counts={counts} noun={RUN_NOUN} leftKind="gone" onApply={() => setPlacement(place(cards, placement))} />
      <EnvLink current={envOpen} onPick={pick} />
    </>
  );
  if (band) {
    const waiting = cards.filter((c) => groupOf(c) === "waiting").length;
    return <Band count={{ text: bandCount(cards.length, waiting), waits: waiting > 0 }}>{panel}</Band>;
  }
  return (
    <>
      {head}
      {panel()}
    </>
  );
}

/** craft-5 · after a reveal, the row the headings standing at the list's top would cut is scrolled past, so the list
 * starts on a row boundary under them. Where they stand is read from the rows, which never stick: «Ждут вас» at the top
 * while it pins, then the heading of any group whose first row has gone under it. */
function snapToRow(box: HTMLElement, pinned: boolean) {
  const top = box.getBoundingClientRect().top;
  const h = GROUP_HEADING.height;
  const base = top + (pinned ? h : 0);
  const headings = [...box.querySelectorAll<HTMLElement>("[data-slot=group-heading]")].slice(pinned ? 1 : 0);
  const stuck = headings.some((heading) => {
    const first = heading.nextElementSibling;
    return first instanceof HTMLElement && first.getBoundingClientRect().top - h < base;
  });
  const foot = base + (stuck ? h : 0);
  const cut = [...box.querySelectorAll<HTMLElement>("[data-flat-item]")].map((el) => el.getBoundingClientRect()).find((r) => r.top < foot && r.bottom > foot);
  if (cut) box.scrollTop += cut.bottom - foot;
}

interface RunListProps {
  groups: Record<Group, PlacedCard[]>;
  arrived: readonly string[];
  now: number;
  lost: boolean;
  openKey: string | null;
  query: string;
  onReset: () => void;
  onPick?: () => void;
  /** The ground under the sticky headings: the sidebar's shell, or the band popover's raised overlay. */
  ground: "shell" | "raised";
}

function RunList({ groups, arrived, now, lost, openKey, query, onReset, onPick, ground }: RunListProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [seen] = usePref<Record<string, string>>(SEEN, {});
  const searching = query.trim() !== "";
  const shown = Object.fromEntries(GROUPS.map((g) => [g, groups[g].filter((p) => runMatches(p.card, query))])) as Record<Group, PlacedCard[]>;
  const total = GROUPS.reduce((n, g) => n + groups[g].length, 0);
  const none = searching && GROUPS.every((g) => shown[g].length === 0);
  const fresh = new Set(arrived);
  const pinned = shown.waiting.length > 0;
  const head = pinned && !shown.waiting.some((p) => p.key === openKey) ? PINNED.head : GROUP_HEADING.height;

  // craft-1 · the open run's row comes into view in this scroller alone, at the foot of the headings that stand at
  // its top when it is above the view — never `scrollIntoView`, which would scroll the page too; focus stays where it is.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box || !openKey) return;
    const row = [...box.querySelectorAll<HTMLElement>("[data-flat-item]")].find((el) => el.getAttribute("data-flat-item") === openKey);
    // the headings' height is read off the list as drawn: the reveal follows the open run alone, never a live change
    if (!row) return;
    revealIn(box, row, { head: Number(box.dataset.head), focus: false });
    snapToRow(box, box.dataset.pinned === "true");
  }, [openKey]);

  // craft-6 · the pinned «Ждут вас» heading's count is the button to its runs (ui → Page chrome: a count is the button
  // to its list): its first run comes under the heading, focused — the motion the operator's own press causes (Strict 1)
  const revealWaiting = () => {
    const box = scroller.current;
    const first = box?.querySelector<HTMLElement>("[data-flat-item]");
    if (box && first) revealIn(box, first, { head: GROUP_HEADING.height });
  };

  return (
    <div ref={scroller} data-slot="sidebar-list" data-head={head} data-pinned={pinned} className={cn(LIST, pinned && PINNED.scrollPad)}>
      {none ? (
        <EmptyState form="filtered" noun={NOUNS.run} filters={[`поиск «${query.trim()}»`]} onReset={onReset} onlySearch />
      ) : total === 0 ? (
        <p className="m-0 px-3 py-2 text-xs text-muted-foreground">{NO_RUNS}</p>
      ) : (
        <FlatList label={RUNS}>
          {GROUPS.map((g) =>
            shown[g].length ? (
              <Fragment key={g}>
                <GroupHeading ground={ground} level={2} label={LABEL[g]} count={groups[g].length} shown={shown[g].length} noun={NOUNS.run} onCount={g === "waiting" ? revealWaiting : undefined} className={cn(pinned && g !== "waiting" && PINNED.heading)} />
                {shown[g].map(({ key, card, gone }) => (
                  <RunRow
                    key={key}
                    card={card}
                    group={g}
                    now={now}
                    lost={lost}
                    gone={gone}
                    current={key === openKey}
                    fresh={key !== openKey && (fresh.has(key) || (seen[key] !== undefined && card.updatedAt !== null && card.updatedAt > seen[key]))}
                    onPick={onPick}
                  />
                ))}
              </Fragment>
            ) : null,
          )}
        </FlatList>
      )}
    </div>
  );
}
