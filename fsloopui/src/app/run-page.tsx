// The run page's frame (rules/ui → Layout 3, Conventions 13): one frame for every view — the identity, the goal
// and the fact list in `ux 9` order, the tab strip with counts (sticky where the page scrolls as one), then the view.
// The lost connection is the shell's, in the sidebar's head, so it stands in this frame's every state. The header
// draws from the card the list already holds, so it stands before the run is read; the view's region is at its final
// size from the first paint and holds «Загрузка…» until then. Not found and a read error are the frame's own states.
// The frame draws no status bar: each view renders the table kit's, from `useDataAge`.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { RunCard } from "../../shared/model.ts";
import { cn } from "@/lib/utils";
import { Clamp, CONTROL_FOCUS, CountTabs, CountTabsContent, FactList, GUTTER, LinkButton, Loading, Message, NotRecorded, PartFailed, RunningText, useFold } from "../ui/index.ts";
import { VIEWS, type LoadedRun, type ViewId } from "../views/index.ts";
import { CriticsDialog } from "./critics-dialog.tsx";
import { runFacts } from "./facts.tsx";
import { ModelsDialog } from "./models-dialog.tsx";
import { resolverFor, routerLink } from "./links.tsx";
import { useLiveStore, useRun, useRuns } from "./live.tsx";
import { useShellClock } from "./lost-connection.tsx";
import { runPath, splitKey, viewOf } from "./routes.ts";
import { useRunTitle } from "./title.ts";
import { CRITICS_TITLE, GOAL_WHAT, goalLines, MODELS_LABEL, OTHER_VIEWS, RUN_FACTS, RUN_VIEW, RUN_VIEW_FORMS, RUN_VIEWS, runNotFound, runPart, stageWord, type SettingsKind } from "./words.ts";

/** The run page's «Подробнее»: open or closed as the operator left it on this run (FactList keeps it by `useFold`), so
 * opening it on one run leaves every other run's header as it was (review craft-2 cand-2). */
const factsFold = (runKey: string) => `run:${runKey}`;

export function RunPage({ runKey }: { runKey: string }) {
  const list = useRuns();
  const state = useRun(runKey);
  const store = useLiveStore();
  const { now, lost } = useShellClock();
  const location = useLocation();
  const navigate = useNavigate();
  const card = list.status === "ready" ? (list.cards.find((c) => c.key === runKey) ?? null) : null;
  const run = state.status === "ready" ? state.run : null;
  const { project, id } = card ?? run ?? splitKey(runKey);
  const view = viewOf(location.search);

  useRunTitle(card ? { project, id, stage: stageWord(card) } : null, run?.version ?? null);

  if (state.status === "not-found") {
    const missing = runNotFound(id, list.status === "ready" ? list.roots : []);
    return (
      <>
        <Identity project={project} id={id} />
        <Message title={missing.title} className={GUTTER}>
          {missing.text}
        </Message>
      </>
    );
  }

  // Before the list holds the run's card there is nothing to draw the frame from: the page's whole region loads.
  // A list that failed leaves the identity alone above the run.
  if (!card && list.status !== "error" && state.status !== "error") return <Loading className="flex-1" />;

  const openView = (next: string) => navigate(runPath(runKey, { view: next === "findings" ? undefined : next }));
  // a run that is not read has no settings to open: their dialogs would load without end (craft-16)
  const settings = Boolean(card?.recorded) && state.status !== "error";

  return (
    <>
      {card ? <RunHeader card={card} run={run} now={now} lost={lost} settings={settings} /> : <Identity project={project} id={id} />}
      <ViewTabs run={run} view={view} onView={openView} settings={settings ? <RunSettings run={run} now={now} /> : null}>
        {/* The chosen tab's panel (p3-assess craft-6): one node for every view, so a screen reader is told which region
            the tabs change. The view takes what the header leaves (`1 1 0%`), or — where the shell scrolls the page as
            one — the page's height under the tab strip (`--view-flex`, set by the shell on a short page). */}
        <CountTabsContent
          value={view}
          ref={keepViewEdge}
          aria-label={RUN_VIEW}
          // ui-sdk writes the panel's own slot and names it by its tab; the region keeps its own of both
          render={(panel) => <div {...panel} data-slot="view-body" aria-labelledby={undefined} />}
          className="@container/view relative min-h-0 overflow-y-auto [flex:var(--view-flex,1_1_0%)] [scrollbar-gutter:var(--view-gutter,stable)]"
        >
          {/* improve-5 (3) · the outline: h1 the run, this h2 the view — read by a screen reader, drawn by the tab strip
              above — then the view's own headings, so no level is skipped on any view. */}
          <h2 className="sr-only">{viewLabel(view)}</h2>
          {state.status === "error" ? (
            <div className={GUTTER}>
              <PartFailed what={runPart(id)} cause={state.cause} onRetry={() => store.retryRun(runKey)} />
            </div>
          ) : run ? (
            <View view={view} run={run} />
          ) : (
            <div className={cn("size-full", GUTTER)}>
              <Loading framed />
            </div>
          )}
        </CountTabsContent>
      </ViewTabs>
    </>
  );
}

const viewOfId = (view: ViewId) => VIEWS.find((v) => v.id === view) ?? VIEWS[0];
const viewLabel = (view: ViewId) => viewOfId(view).label;

function View({ view, run }: { view: ViewId; run: LoadedRun }) {
  const Component = viewOfId(view).component;
  return <Component run={run} />;
}

/** The view's right edge (craft-8): the view keeps a scrollbar gutter (Strict 1), so the header and the tab strip
 * keep the same room after their gutter — the view's scrollbar width, `--view-scrollbar` —, and the facts, the strip's
 * controls and the view end on one edge. Neither becomes a box of its own: the header still scrolls away with the page
 * where the page scrolls as one. */
const VIEW_SCROLLBAR = "--view-scrollbar";
const VIEW_EDGE = "pr-[calc(var(--spacing)*4+var(--view-scrollbar,0px))] @min-sheet/page:pr-[calc(var(--spacing)*6+var(--view-scrollbar,0px))]";

/** Reads the view's scrollbar width — the platform's, 0 where scrollbars overlay — once laid out and on every resize,
 * onto the page that holds the header and the strip; a ref callback, so it follows the view region in and out. */
function keepViewEdge(view: HTMLElement | null) {
  const page = view?.closest<HTMLElement>("[data-slot=page]");
  if (!view || !page) return;
  const read = () => page.style.setProperty(VIEW_SCROLLBAR, `${view.offsetWidth - view.clientWidth}px`);
  read();
  const observer = new ResizeObserver(read);
  observer.observe(view);
  return () => {
    observer.disconnect();
    page.style.removeProperty(VIEW_SCROLLBAR);
  };
}

/** The header's frame: the gutter, 12 px above and 8 px below. No rule of its own: the tab strip's, right under it,
 * closes the header and its tabs as one group (shell cand-3). */
const HEADER = cn("shrink-0 pt-3 pb-2", GUTTER, VIEW_EDGE);

/** The page header's role when no card is read: identity only — «project · id» (shell → BLOCKS). */
function Identity({ project, id }: { project: string; id: string }) {
  return (
    <div data-slot="run-header" className={HEADER}>
      <Title project={project} id={id} />
    </div>
  );
}

/** The h1 «tga · a098a7d4»: the project at base 600, the id in mono ink-3. Focus lands here when a run is chosen in
 * the band's popover. */
function Title({ project, id }: { project: string; id: string }) {
  return (
    <h1 data-slot="run-title" tabIndex={-1} className={cn("m-0 flex min-w-0 items-baseline gap-2 rounded-sm text-base font-semibold", CONTROL_FOCUS)}>
      <span className="min-w-0 truncate">{project}</span>
      <span aria-hidden="true" className="font-normal text-muted-foreground">
        ·
      </span>
      <span className="shrink-0 font-mono text-sm font-normal text-muted-foreground">{id}</span>
    </h1>
  );
}

/** The page header (surfaces/shell.md → BLOCKS): the identity and the goal, the fact list beside them from a 52 rem
 * header — which the 900 px page holds (shell cand-1) — in its fixed `w-facts` column, stacked below that; side by
 * side the two first lines share a baseline (craft-7). The facts column keeps its fixed width, never its content's:
 * its values change live, and a column that followed them would move the goal (rules/ui → Strict 1; map cand-1). The
 * fact list opens on its lead row at the display step, so the state and what to do lead the first viewport; what is
 * decided by least folds behind «Подробнее», so the view keeps the page — the header with its tabs about 230 px at
 * 1440 and 270 px under the band at 900 (`ux 9`; findings#craft-3). */
function RunHeader({ card, run, now, lost, settings }: { card: RunCard; run: LoadedRun | null; now: number; lost: boolean; settings: boolean }) {
  const { lead, facts, more } = runFacts(card, now, { run, lost, onSettings: settings ? openSettings : undefined });
  const fold = factsFold(card.key);
  const ref = useHeldOnClose(card.closed === true, fold);
  // decided as the page opens: a run that closes under it keeps the lines the operator reads (rules/ui → Strict 1)
  const [goalRoom] = useState<keyof typeof GOAL_ROOM>(() => (card.recorded && !card.closed ? (lead.detail ? 4 : 3) : 2));
  return (
    <header ref={ref} data-slot="run-header" className={cn("@container/header", HEADER)}>
      <div className="grid items-start gap-3 @min-[52rem]/header:grid-cols-[minmax(0,1fr)_var(--spacing-facts)] @min-[52rem]/header:items-baseline @min-[52rem]/header:gap-x-8">
        <div data-slot="run-identity" className="min-w-0">
          <Title project={card.project} id={card.id} />
          <Goal goal={run ? run.goal : card.goal} run={run} room={goalRoom} />
        </div>
        <FactList lead={lead} facts={facts} more={more} foldKey={fold} label={RUN_FACTS} />
      </div>
    </header>
  );
}

/** A run that closes while its page is open trades «Активность» and «Ждёт вас» for «Итог»: the header keeps the
 * height it had while running, so the tab strip and the view stay where the operator reads (rules/ui → Strict 1;
 * cand-3). The operator's own «Подробнее» or a new width lets it go; a run opened closed holds nothing. The height comes
 * from an observer, which reports it after the browser's own layout, so a tick of the clock forces none (p3-assess
 * craft-8). */
function useHeldOnClose(closed: boolean, foldKey: string) {
  const ref = useRef<HTMLElement>(null);
  const running = useRef<number | null>(null);
  const [fold] = useFold(foldKey);
  const foldSeen = useRef(fold);

  useLayoutEffect(() => {
    if (fold === foldSeen.current) return;
    foldSeen.current = fold;
    running.current = null;
    if (ref.current) ref.current.style.minHeight = "";
  }, [fold]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.minHeight = closed && running.current !== null ? `${running.current}px` : "";
    let width: number | null = null;
    const observer = new ResizeObserver((entries) => {
      const box = entries.at(-1)?.borderBoxSize[0];
      if (!box) return;
      if (!closed) running.current = box.blockSize;
      else if (width !== null && width !== box.inlineSize) {
        running.current = null;
        el.style.minHeight = "";
      }
      width = box.inlineSize;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [closed]);

  return ref;
}

/** The goal's lines beside the facts, as many as their column is tall, so the header grows by none (craft-10): an open
 * run's facts leave room for four — three while its lead has no second line —, a closed run's for two. */
const GOAL_ROOM = {
  2: "@min-[52rem]/header:[--clamp-lines:2]",
  3: "@min-[52rem]/header:[--clamp-lines:3]",
  4: "@min-[52rem]/header:[--clamp-lines:4]",
} as const;

/** The goal clamped to its lines — one where the facts stand under it, `room` beside them —, each of its own lines kept
 * — from the card's first lines before the run is read, the same lines after; «развернуть» once the whole goal is here and the clamp hides some of it; expanded, the goal
 * is running text with its line breaks and lists, in a capped region that scrolls inside. The cut lines stay ragged:
 * Clamp's floated end holds «… развернуть» at the last one's end (craft-verdict-4). */
function Goal({ goal, run, room }: { goal: string | null; run: LoadedRun | null; room: keyof typeof GOAL_ROOM }) {
  if (!goal)
    return (
      <p className="m-0 mt-1 text-sm">
        <NotRecorded cause="цели нет в common.md" />
      </p>
    );
  return (
    <Clamp what={GOAL_WHAT} expandable={run !== null} className={cn("mt-1 max-w-measure text-base text-ink-2 [--clamp-lines:1]", GOAL_ROOM[room])}>
      {/* The clamp shows the lines, its open region the running text: one class each, read off the clamp's state —
          ui-sdk's `data-open` on its root. */}
      <span data-slot="goal-line" className="whitespace-pre-line in-[[data-slot=clamp][data-open]]:hidden">
        {goalLines(goal)}
      </span>
      {run && (
        <div data-slot="goal-text" className="hidden text-foreground in-[[data-slot=clamp][data-open]]:block">
          <RunningText text={goal} measure={false} resolve={resolverFor(run)} renderLink={routerLink} />
        </div>
      )}
    </Clamp>
  );
}

function ViewTabs({ run, view, onView, settings, children }: { run: LoadedRun | null; view: ViewId; onView: (view: string) => void; settings: ReactNode; children: ReactNode }) {
  const tabs = VIEWS.map((v) => ({ value: v.id, label: v.label, count: run ? v.count(run) : null }));
  // Sticky: where the shell scrolls the page as one, the strip stays at the top once the header has scrolled away —
  // the tabs' own sticky form, 40 px high (the shell's page height under it counts on it).
  return (
    <CountTabs sticky value={view} onValueChange={onView} tabs={tabs} label={RUN_VIEWS} className={cn(GUTTER, VIEW_EDGE)} end={settings} overflow={{ label: OTHER_VIEWS, noun: RUN_VIEW_FORMS }}>
      {children}
    </CountTabs>
  );
}

/** The run's own settings, the page's main actions (craft-3; `ui` → Page chrome; design-5): «Модели агентов» and
 * «Критики прогона» at the tab strip's free right end, each named by the dialog it opens, in the first viewport whenever
 * the run has a record — on a closed run the dialog reads only. What each is set to, and a file that cannot be read,
 * is the dialog's to say; a setting a launch contradicted is the lead's. */
function RunSettings({ run, now }: { run: LoadedRun | null; now: number }) {
  const trigger = (kind: SettingsKind, name: string) => (
    <LinkButton data-settings={kind} className="text-sm whitespace-nowrap">
      {name}
    </LinkButton>
  );
  return (
    <>
      <ModelsDialog run={run} now={now} trigger={trigger("models", MODELS_LABEL)} />
      <CriticsDialog run={run} now={now} trigger={trigger("critics", CRITICS_TITLE)} />
    </>
  );
}

/** The lead's «2 настройки не сработали» presses the dialog's own control (craft-21): the dialog keeps one opener, and
 * gives the focus back to the button that was pressed. */
const openSettings = (kind: SettingsKind) => document.querySelector<HTMLElement>(`[data-slot=tabs-end] [data-settings=${kind}]`)?.click();
