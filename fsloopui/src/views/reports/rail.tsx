// The report rail (rules/ui → Conventions 8; the world «Поля», common.md → Design conventions): one flat list with one
// Tab stop — ↑/↓ move, Enter opens — of the overview, then every launch in run order and the run's own final report,
// under the shared sticky stage headings with their counts. Each item is a `ListRow` and one link as a whole: the
// description (truncated, whole in its title) with its kind word where it differs from its group's most common kind and from the stage's own word, then
// its state on the second line — what still stands, what is fixed and each other decision by name (craft-8),
// «работает · 4 мин», an implementer's result. Its
// margin holds the dot of the worst severity its findings still have standing after the run's decisions (critical red,
// major amber, minor neutral), or the amber of a missing report; a report with nothing standing keeps its margin empty,
// so scanning the margin finds the reports to read first (craft-2, design-10). A group of implementers names the result
// they share once, on the heading's second line. The overview's row stands above the scroller, always in reach
// (craft-41); the reports scroll inside, height-bounded; the scroll rests only
// on a report's top at its head's foot, so no stop slices a report under a head (p3-verdict craft-2). The held-order
// strip under it keeps its line whether anything waits or not (Strict 1).
import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Finding } from "../../../shared/model.ts";
import { SEVERITY, type Tone } from "../../../shared/states.ts";
import { NOUNS } from "../../../shared/text.ts";
import { cn } from "@/lib/utils";
import { copyItem, flatItem, FlatList, GROUP_HEADING, GroupHeading, ListRow, markProps, Menu, OutOfFilter, ScrollBox, SCROLLER } from "@/ui";
import { commonKind, groupResult, groupsOf, groupTitle, itemState, sharedResultText, worstStanding, type HeldItem, type RailItem } from "./model.ts";
import { reportFindings } from "./sections.ts";

export interface RailProps {
  /** The reports the search and the filter keep. */
  items: readonly HeldItem[];
  /** Every report placed: what a stage's heading counts and names is the whole stage's (craft-30). */
  all: readonly HeldItem[];
  /** A closed run of one pass: no heading names it. */
  onePass: boolean;
  findings: readonly Finding[];
  /** The open report's id. */
  current: string | null;
  /** Items the filters hide but the URL opened: shown anyway, «вне фильтра». */
  outside: ReadonlySet<string>;
  /** Placed by the strip: the edge mark. */
  arrived: ReadonlySet<string>;
  hrefOf: (id: string) => string;
  /** The overview's address: the rail's first item, the way back from any report. */
  overviewHref: string;
  /** The report file's full path, for «Скопировать путь к отчёту»; null while it runs. */
  pathOf: (id: string) => string | null;
  /** In the reports' place when the filters leave none: the overview item stays above it. */
  empty?: ReactNode;
  now: number;
}

export const RAIL_LABEL = "Отчёты прогона";
export const COPY_PATH = "путь к отчёту";
/** The rail's first item: the overview holds the surfaces' scores and the run's tokens (u6-shape cand-1); the narrow
 * view's «Отчёт» picker names the same place in lower case. */
export const OVERVIEW_ITEM = "Обзор: баллы и токены";

/** The margin's dot of a report: the amber of a missing file, else the worst severity still standing; none. */
export function railTone(item: Pick<RailItem, "launch">, findings: readonly Finding[]): Tone | undefined {
  const l = item.launch;
  if (!l) return undefined;
  if (l.reportMissing) return "warning";
  const worst = worstStanding(reportFindings(findings, l.id));
  return worst ? SEVERITY[worst].tone : undefined;
}

/** The height of the sticky head over a report: its section's, 28 or 48. */
const headOf = (item: HTMLElement): number => Number(item.closest<HTMLElement>("[data-head]")?.dataset.head ?? GROUP_HEADING.height);

/** The open report brought into the rail's view (craft-2), in one assignment to a stop: the scroller snaps, so a script's
 * scroll to anywhere else comes to rest on the nearest stop, up to half a row short, and reads that back — a reveal in
 * two steps left the report cut at the foot by as much (p3-assess craft-3). A report above the view or under its head
 * comes to the head's foot, its own stop; one past the view's end goes to the first stop that shows it whole. One
 * already in view moves nothing. */
function revealReport(scroller: HTMLElement, el: HTMLElement): void {
  const box = scroller.getBoundingClientRect();
  const row = el.getBoundingClientRect();
  // a pixel's slack: the browser's rects are fractional, its scroll offsets whole
  const above = row.top < box.top + headOf(el) - 1;
  if (!above && row.bottom <= box.bottom + 1) return;
  const origin = box.top - scroller.scrollTop;
  const stopOf = (item: HTMLElement) => item.getBoundingClientRect().top - origin - headOf(item);
  const own = stopOf(el);
  const whole = row.bottom - origin - box.height;
  const stops = above ? [] : [...scroller.querySelectorAll<HTMLElement>("[data-head] [data-flat-item]")].map(stopOf).filter((s) => s >= whole);
  scroller.scrollTop = Math.min(own, ...stops);
}

/** A stage heading's words: the stage gives way in a narrow rail, whole in the title; the pass keeps its width — two
 * passes' headings differ by it alone (craft-26). */
function StageLabel({ word, pass }: { word: string; pass: string | null }) {
  return (
    <span data-slot="stage-label" title={[word, pass].filter(Boolean).join(" · ")} className="flex min-w-0">
      <span className="min-w-0 truncate">{word}</span>
      {pass && <span className="shrink-0 font-normal whitespace-pre text-muted-foreground">{` · ${pass}`}</span>}
    </span>
  );
}

export function Rail({ items, all, onePass, findings, current, outside, arrived, hrefOf, overviewHref, pathOf, empty, now }: RailProps) {
  const root = useRef<HTMLDivElement>(null);
  // The open report is in view when the rail opens on it, or a link elsewhere changes it — the rail's own scroller
  // moves, and nothing above it (Strict 1, craft-1).
  useLayoutEffect(() => {
    const list = root.current;
    if (!current || !list) return;
    const find = () => [...list.querySelectorAll<HTMLElement>("[data-flat-item]")].find((e) => e.dataset.flatItem === current);
    const scroller = list.querySelector<HTMLElement>("[data-slot=rail-scroll]");
    const rows = scroller?.firstElementChild;
    const el = find();
    if (!el || !scroller || !rows) return;
    revealReport(scroller, el);
    // the rail's box and its rows settle after the first layout — the page's head above, the run's rows: the reveal
    // holds until then, so the open report is never left cut at the foot (craft-4); the operator's own move of the
    // rail ends it, and his scroll stays where he put it (Strict 1)
    const observer = new ResizeObserver(() => {
      const now = find();
      if (now) revealReport(scroller, now);
    });
    const leave = () => observer.disconnect();
    const moves = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const m of moves) scroller.addEventListener(m, leave, { passive: true });
    observer.observe(scroller);
    observer.observe(rows);
    return () => {
      observer.disconnect();
      for (const m of moves) scroller.removeEventListener(m, leave);
    };
  }, [current]);
  const groups = groupsOf(items.map((h) => h.item));
  const stages = new Map(groupsOf(all.map((h) => h.item)).map((g) => [g.stage, g.items]));
  const ended = new Set(items.filter((h) => h.ended).map((h) => h.item.id));
  return (
    <div ref={root} className="flex min-h-0 flex-1 flex-col">
      <FlatList label={RAIL_LABEL} className="min-h-0 flex-1">
        {/* above the scroller, so the way back to the overview is in reach at any depth (craft-41); the gutter ends the
            row where the scroller's rows end */}
        <div className="shrink-0 overflow-hidden [scrollbar-gutter:stable]">
          <ListRow
            {...flatItem("")}
            data-rail="overview"
            aria-current={current === null ? "page" : undefined}
            name={OVERVIEW_ITEM}
            {...markProps({ target: current === null })}
            render={<Link to={overviewHref} />}
          />
        </div>
        {/* `SCROLLER`: the containing block of everything in it — a row's sr-only never hangs below the view to give the
            page's body an overflow (craft-1). Scroll padding: the sticky stage heading's 28 px, so a focus ↑/↓ moves to
            is never under it; no top padding, which would hold the sticky heading that far down with a row showing over
            it (craft-9). The scroll snaps to a report's top, at its head's foot — 28 px, 48 under a result line, the
            report's own 20 px margin added — so no resting stop slices a report under a head (p3-verdict craft-2). The
            cue marks reports past its foot (the design check of pass 4) */}
        <ScrollBox slot="rail-scroll" cue={["bottom"]} frameClassName="flex min-h-0 flex-1 flex-col" className={cn(SCROLLER, "flex-1 snap-y snap-mandatory pb-1", GROUP_HEADING.scrollPad.plain)}>
        {empty}
        {!empty &&
          groups.map((group, g) => {
            const title = groupTitle(group.stage, onePass);
            const whole = stages.get(group.stage) ?? group.items;
            // the kind word only on a row whose kind is neither its group's usual one nor the stage's own word («карта»
            // under «карта · проход 1», craft-9); every row keeps it in its title
            const usual = commonKind(whole);
            // likewise an implementer's result: «итог» only where it differs from the one its group shares, which the
            // heading's second line names once (craft-10)
            const { of, shared } = groupResult(whole);
            const result = shared?.result ?? null;
            // counted against the heading's own number, so «у 15 из 16» reads beside «16»
            const resultLine = sharedResultText(shared, whole.length);
            const withResult = of >= 2;
            return (
              <section key={`${group.stage}-${g}`} aria-label={[title.word, title.pass].filter(Boolean).join(", ")} data-head={withResult ? GROUP_HEADING.withFact : GROUP_HEADING.height} className="flex flex-col">
                {/* a group of two implementers or more: the line stands whatever their results, so a result recorded late
                    rewrites it in place and moves no row (Strict 1) */}
                <GroupHeading
                  label={<StageLabel {...title} />}
                  count={whole.length}
                  // a report the filters hide and the address holds open is not one they keep, as the status bar counts
                  shown={group.items.filter((i) => !outside.has(i.id)).length}
                  noun={NOUNS.report}
                  fact={withResult ? resultLine : undefined}
                />
                {group.items.map((item) => {
                  const state = itemState(item, findings, now, { ended: ended.has(item.id), usual: result });
                  const path = pathOf(item.id);
                  const open = item.id === current;
                  const kind = item.kind && item.kind !== usual && item.kind !== title.word ? item.kind : null;
                  const row = (
                    <ListRow
                      {...flatItem(item.id)}
                      aria-current={open ? "page" : undefined}
                      name={item.description}
                      fact={outside.has(item.id) ? <OutOfFilter /> : kind && <span data-slot="rail-kind">{kind}</span>}
                      second={state.title ? { text: state.text, title: state.title } : state.text}
                      tone={railTone(item, findings)}
                      /* under a result line the stop is the 48 px head's foot: the scroller's 28 px padding and this 20 px margin */
                      {...markProps({ edge: arrived.has(item.id), target: open }, cn("snap-start", withResult && "scroll-mt-5"))}
                      render={<Link to={hrefOf(item.id)} title={item.kind ? `${item.description} — ${item.kind}` : item.description} />}
                    />
                  );
                  // a running launch has no report yet: its copy item could never run, so it has no menu (craft-29)
                  return path ? (
                    <Menu key={item.id} kind="context" groups={[[copyItem(COPY_PATH, path)]]} label={item.description}>
                      {row}
                    </Menu>
                  ) : (
                    <Fragment key={item.id}>{row}</Fragment>
                  );
                })}
              </section>
            );
          })}
        </ScrollBox>
      </FlatList>
    </div>
  );
}
