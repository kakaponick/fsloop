// «Окружение агента» (surfaces/env.md, CHOSEN E1): the answer to «всё ли, что нужно агенту fsloop, есть на этой машине,
// откуда каждая часть берётся и какой она версии — и что лежит в папках skills, agents и hooks?». The identity line,
// the status rows in a fixed order — each value a link to its copy, the rows in place folded into one line while
// something waits — then the «Отчёты» idiom: the sources as a tree at the left, the open address in the reader, the
// status bar under both. Below a 52 rem container the tree folds into a popover over the reader. The address is the
// URL's `at`; `/env` with none opens the first row that waits on the operator, else fsloop's own copy. Entering the
// page reads the environment again, as the tab's return does (`EnvProvider`), so no button asks the operator to
// (p2-assess-critic-improve#improve-13). The page writes nothing.
import { ChevronDownIcon } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { DEPS, depLine, ENV_STATE, envHome, statusFold, worstState, type DepId, type EnvSnapshot, type EnvSource } from "../../shared/env.ts";
import { cn } from "@/lib/utils";
import { StatusBar } from "@/table";
import { Button, CONTROL_FOCUS, FactList, GUTTER, ListPopover, Loading, NotRecorded, PartFailed, ScrollBox, SCROLLER, useAnnounce, type Fact } from "@/ui";
import { useNow } from "../app/clock.tsx";
import { envPath } from "../app/routes.ts";
import { usePageTitle } from "../app/title.ts";
import { DepValue, EnvReader, FoldedDeps } from "./reader.tsx";
import { useEnv, type EnvFolders, type EnvStore } from "./state.tsx";
import { EnvTree } from "./tree.tsx";
import { ENV_TITLE, ENV_WHAT, HOOKS_TITLE, INSTALLED_ROW, NOUN_ROOT, opened, openName, openPath, PICK_NODE, splitAt, STATUS_LABEL, TREE_LABEL, TREE_SCROLL } from "./words.ts";

export { EnvProvider, useEnv } from "./state.tsx";

/** The tree beside the reader from this container width; under it the tree lives in a popover. Each class whole, so
 * Tailwind finds it. */
const WIDE = { rail: "@min-[52rem]/env:flex", narrow: "@min-[52rem]/env:hidden" } as const;

/** What the page was entered with. */
interface Entry {
  folded: readonly DepId[];
  sources: readonly EnvSource[];
}

/** The tree's roots as the page was entered, each saying what it is now; one the machine lost keeps its place. */
const rootsOf = (entered: readonly EnvSource[], now: readonly EnvSource[]): EnvSource[] =>
  entered.map((s) => {
    const live = now.find((n) => n.id === s.id);
    return live ? { ...live, folders: s.folders } : s;
  });

export function EnvPage() {
  const store = useEnv();
  const [params] = useSearchParams();
  usePageTitle(ENV_TITLE);
  const view = store?.view ?? { status: "loading" as const };
  const at = params.get("at");
  // entered with the environment already read (the sidebar's foot row): it is read again; a first load is its own read
  // — and pressed again on the page, which enters it anew: `/env` with no address
  const [known, setKnown] = useState(view.status === "ready");
  const entered = useRef(false);
  const enter = store?.enter;
  const bare = at === null;
  // before the paint: the folders the tree holds open take their last listings as the page is drawn, never after
  useLayoutEffect(() => {
    if ((bare || !entered.current) && known) enter?.();
    entered.current = true;
  }, [bare, known, enter]);
  // What the page draws of the machine is decided once as it is entered, from the read it is entered with: the rows
  // folded into «Установлены» and the tree's roots with their folders. So the answer to the entry's own read, a change
  // on the machine or a press in the tree gives the block above the tree no row and the tree no root, and takes none
  // (Strict 1; p3-assess-craft-env#craft-1, p4-review-critic-craft-2#craft-5). Their values are live.
  const [entry, setEntry] = useState<Entry | null>(null);
  if (view.status === "ready" && at === null) {
    const home = envHome(view.snap.deps);
    if (home) {
      if (entry) setEntry(null);
      return <Navigate replace to={envPath(home)} />;
    }
  }
  if (view.status === "ready" && !entry) {
    setEntry({ folded: statusFold(view.snap.deps), sources: view.snap.sources });
    setKnown(true);
  }
  const folded = entry?.folded ?? [];
  return (
    <div data-slot="env-page" className="@container/env flex h-full min-h-0 flex-col">
      <header className={cn("flex shrink-0 flex-col pt-3", GUTTER)}>
        <Identity store={store} />
        {view.status === "ready" && <Status snap={view.snap} folded={folded} />}
      </header>
      {view.status === "ready" && store ? (
        <Browser snap={view.snap} folded={folded} roots={rootsOf(entry?.sources ?? [], view.snap.sources)} version={view.version} folders={store.folders} at={at} />
      ) : view.status === "error" ? (
        <div className={cn("flex-1 py-4", GUTTER)}>
          <PartFailed what={ENV_WHAT} gender="n" cause={view.cause} onRetry={() => void store?.reload(true)} />
        </div>
      ) : (
        <Loading className="flex-1" />
      )}
    </div>
  );
}

/** The h1 at base 600; a re-read that failed stands at its right with «Повторить», over what was read before. The
 * line keeps its 44 px whatever it holds (Strict 1). */
function Identity({ store }: { store: EnvStore | null }) {
  const view = store?.view;
  const failed = view?.status === "ready" ? view.failed : null;
  return (
    <div className="flex h-11 min-w-0 shrink-0 items-center gap-3">
      <h1 data-slot="env-title" tabIndex={-1} className={cn("m-0 shrink-0 rounded-sm text-base font-semibold", CONTROL_FOCUS)}>
        {ENV_TITLE}
      </h1>
      {failed && <PartFailed what={ENV_WHAT} gender="n" cause={failed} onRetry={() => void store?.reload(true)} className="ml-auto min-w-0 [&>span]:min-w-0 [&>span]:truncate" />}
    </div>
  );
}

/** The rows in their fixed order; where something waited as the page was entered, the rows «установлен» stand folded into
 * one «Установлены» line after it, each name a link to its copy (p1-assess-craft-env#cand-5), so what waits leads
 * alone. The rows hold, their values and dots live: a folded part that breaks says its state beside its name, and the
 * line's dot takes the worst tone (p4 design-2). Each row opens with the margin cell and its dot, as the tree's rows
 * below do (DESIGN.md → The margin column): FactList's own margin. */
function Status({ snap, folded }: { snap: EnvSnapshot; folded: readonly DepId[] }) {
  const facts: Fact[] = DEPS.filter(({ id }) => !folded.includes(id)).map(({ id, label }) => {
    const dep = snap.deps.find((d) => d.id === id) ?? null;
    return { key: id, label, tone: dep ? ENV_STATE[dep.state].tone : undefined, value: dep ? <DepValue dep={dep} line={depLine(dep)} /> : <NotRecorded /> };
  });
  if (folded.length) {
    const deps = folded.map((id) => snap.deps.find((d) => d.id === id)).filter((d) => d !== undefined);
    facts.push({ key: "installed", label: INSTALLED_ROW, tone: ENV_STATE[worstState(deps.map((d) => d.state))].tone, value: <FoldedDeps deps={deps} /> });
  }
  return (
    <div data-slot="env-status" className="pb-2">
      <FactList facts={facts} label={STATUS_LABEL} margin className="min-w-0" />
    </div>
  );
}

function Browser({ snap, folded, roots, version, folders, at }: { snap: EnvSnapshot; folded: readonly DepId[]; roots: readonly EnvSource[]; version: number; folders: EnvFolders; at: string | null }) {
  const navigate = useNavigate();
  const title = useRef<HTMLHeadingElement>(null);
  const open = (next: string) => navigate(envPath(next));
  // p1-assess-craft-env#craft-11: an address opened after the first says so — the wide tree keeps its focus while the
  // reader beside it changes —, through ui-sdk's announcer (code-11). The narrow popover's choice puts focus on the
  // reader's title, which is spoken, so it is not announced again (p2-verdict-critic-craft-verdict#craft-2).
  const [first] = useState(at);
  const [moved, setMoved] = useState(false);
  if (!moved && at !== first) setMoved(true);
  // the popover's choice, from where it was made: kept while the address is still the one it left, so a render between
  // the two keeps it, and until the address it chose changes — then Back and Forward to it are spoken again
  // (p2-verdict-critic-craft-verdict-4#craft-verdict-4)
  const [titled, setTitled] = useState<{ from: string | null; to: string; reached: boolean } | null>(null);
  if (titled) {
    if (at === titled.to) {
      if (!titled.reached) setTitled({ ...titled, reached: true });
    } else if (titled.reached || at !== titled.from) setTitled(null);
  }
  const picked = titled !== null && at === titled.to;
  // a link in the reader, or its «Повторить», goes with what it opened: focus then lands on the title that comes, spoken
  // as the popover's choice is, unless the operator has put it elsewhere since (p4-review-critic-craft-2#craft-19)
  const left = useRef(false);
  const titleRef = useCallback((el: HTMLHeadingElement | null) => {
    title.current = el;
    if (!el || !left.current) return;
    left.current = false;
    if (document.activeElement === document.body) el.focus({ preventScroll: true });
  }, []);
  const leave = (to: string | null) => {
    left.current = true;
    if (to) setTitled({ from: at, to, reached: false });
  };
  useAnnounce(moved && at && !picked ? opened(at === "hooks" ? HOOKS_TITLE : (splitAt(at)?.rel.at(-1) ?? at)) : null);
  return (
    <>
      <div className={cn("flex min-h-0 flex-1 border-t border-rule", GUTTER)}>
        <nav aria-label={TREE_LABEL} data-slot="env-rail" className={cn("mr-6 hidden w-66 shrink-0 flex-col border-r border-border", WIDE.rail)}>
          <TreeBox className="py-1">
            <EnvTree sources={roots} folders={folders} current={at} onOpen={open} />
          </TreeBox>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <NarrowTree
            roots={roots}
            folders={folders}
            at={at}
            onOpen={(next) => {
              setTitled({ from: at, to: next, reached: false });
              open(next);
            }}
            title={title}
            className={WIDE.narrow}
          />
          {/* 6 px past the text on the left, so the focus ring of the title and of «Подробнее» is drawn whole */}
          <div data-slot="env-reader-scroll" className={cn(SCROLLER, "-ml-1.5 flex-1 pb-4 pl-1.5")}>
            {at ? <EnvReader at={at} snap={snap} folded={folded} version={version} folders={folders} titleRef={titleRef} onLeave={leave} /> : <p className="m-0 pt-4 text-sm text-ink-2">{PICK_NODE}</p>}
          </div>
        </div>
      </div>
      <div className={GUTTER}>
        <Age readAt={snap.readAt} />
      </div>
    </>
  );
}

/** The status bar: how old the read is. On the clock by itself, so its tick draws neither the tree nor the document. */
function Age({ readAt }: { readAt: string }) {
  return <StatusBar noun={NOUN_ROOT} updatedAt={readAt} now={useNow()} />;
}

/** The tree's scroller, in the rail and in the popover, marking its bottom edge while rows run past it. */
function TreeBox({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <ScrollBox slot={TREE_SCROLL} cue={["bottom"]} frameClassName="flex min-h-0 flex-1 flex-col" className={cn(SCROLLER, "flex-1", className)}>
      {children}
    </ScrollBox>
  );
}

/** Below 52 rem: a 32 px line at the browser's top that reads the open path and opens the same tree in a popover;
 * choosing a node closes it and puts focus on the reader's title. An overlay moves nothing (Strict 1). */
function NarrowTree({ roots, folders, at, onOpen, title, className }: { roots: readonly EnvSource[]; folders: EnvFolders; at: string | null; onOpen: (at: string) => void; title: React.RefObject<HTMLHeadingElement | null>; className?: string }) {
  return (
    <div data-slot="env-narrow" className={cn("flex h-8 shrink-0 items-center border-b border-border", className)}>
      <ListPopover
        label={TREE_LABEL}
        trigger={
          <Button variant="ghost" size="sm" aria-label={openName(at, roots)} className="max-w-full min-w-0 font-mono text-xs">
            <span className="min-w-0 truncate">{openPath(at, roots)}</span>
            <ChevronDownIcon aria-hidden="true" />
          </Button>
        }
        focusOnPick={() => title.current}
        className="w-[min(24rem,90vw)] py-1"
      >
        {(pick) => (
          <TreeBox>
            <EnvTree
              sources={roots}
              folders={folders}
              current={at}
              onOpen={(next) => {
                pick();
                onOpen(next);
              }}
            />
          </TreeBox>
        )}
      </ListPopover>
    </div>
  );
}
