// «Окружение агента» (surfaces/env.md, CHOSEN E1): the answer to «всё ли, что нужно агенту fsloop, есть на этой машине,
// откуда каждая часть берётся и какой она версии — и что лежит в папках skills, agents и hooks?». The identity line
// with «Перечитать», the six status rows in a fixed order — each value a link to its copy — then the «Отчёты» idiom:
// the sources as a tree at the left, the open address in the reader, the status bar under both. Below a 52 rem
// container the tree folds into a popover over the reader. The address is the URL's `at`; `/env` with none opens the
// first row that waits on the operator, else fsloop's own copy. The page writes nothing.
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { ChevronDownIcon, LoaderCircleIcon, RotateCwIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { DEPS, depLine, ENV_STATE, envHome, type EnvSnapshot } from "../../shared/env.ts";
import { cn } from "@/lib/utils";
import { StatusBar } from "@/table";
import { Button, FactList, Loading, MarginCell, NotRecorded, OVERLAY, OVERLAY_MOTION, PartFailed, SCROLLER, type Fact } from "@/ui";
import { useNow } from "../app/clock.tsx";
import { envPath } from "../app/routes.ts";
import { GUTTER } from "../app/run-page.tsx";
import { usePageTitle } from "../app/title.ts";
import { DepValue, EnvReader } from "./reader.tsx";
import { useEnv, type EnvFolders, type EnvStore } from "./state.tsx";
import { EnvTree } from "./tree.tsx";
import { ENV_CAPTION, ENV_TITLE, ENV_WHAT, NOUN_SOURCE, openPath, PICK_NODE, REREAD, REREADING, STATUS_LABEL, TREE_LABEL } from "./words.ts";

export { EnvProvider, useEnv } from "./state.tsx";

/** The tree beside the reader from this container width; under it the tree lives in a popover. Each class whole, so
 * Tailwind finds it. */
const WIDE = { rail: "@min-[52rem]/env:flex", narrow: "@min-[52rem]/env:hidden" } as const;

export function EnvPage() {
  const store = useEnv();
  const [params] = useSearchParams();
  usePageTitle(ENV_TITLE);
  const view = store?.view ?? { status: "loading" as const };
  const at = params.get("at");
  if (view.status === "ready" && at === null) {
    const home = envHome(view.snap.deps);
    if (home) return <Navigate replace to={envPath(home)} />;
  }
  return (
    <div data-slot="env-page" className="@container/env flex h-full min-h-0 flex-col">
      <header className={cn("flex shrink-0 flex-col pt-3", GUTTER)}>
        <Identity store={store} />
        {view.status === "ready" && <Status snap={view.snap} />}
      </header>
      {view.status === "ready" && store ? (
        <Browser snap={view.snap} version={view.version} folders={store.folders} at={at} />
      ) : view.status === "error" ? (
        <div className={cn("flex-1 py-4", GUTTER)}>
          <PartFailed what={ENV_WHAT} gender="n" cause={view.cause} onRetry={() => void store?.reload()} />
        </div>
      ) : (
        <Loading className="flex-1" />
      )}
    </div>
  );
}

/** The h1 at base 600, what the page is in ink-3, and its one action: «Перечитать», busy while it reads; a failed
 * re-read stands in its place with «Повторить». The line keeps its 44 px whatever it holds (Strict 1). */
function Identity({ store }: { store: EnvStore | null }) {
  const view = store?.view;
  const refreshing = view?.status === "ready" && view.refreshing;
  const failed = view?.status === "ready" ? view.failed : null;
  return (
    <div className="flex h-11 min-w-0 shrink-0 items-center gap-3">
      <h1 data-slot="env-title" tabIndex={-1} className="m-0 shrink-0 text-base font-semibold outline-none">
        {ENV_TITLE}
      </h1>
      <span className="min-w-0 truncate text-xs text-muted-foreground">{ENV_CAPTION}</span>
      <div className="ml-auto flex min-w-0 shrink-0 items-center">
        {failed ? (
          <PartFailed what={ENV_WHAT} gender="n" cause={failed} onRetry={() => void store?.reload()} className="min-w-0 [&>span]:min-w-0 [&>span]:truncate" />
        ) : (
          view?.status === "ready" && (
            <Button variant="ghost" size="sm" disabled={refreshing} aria-busy={refreshing || undefined} onClick={() => void store?.reload()}>
              {refreshing ? <LoaderCircleIcon aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <RotateCwIcon aria-hidden="true" />}
              <span className="grid">
                <span className="col-start-1 row-start-1">{refreshing ? REREADING : REREAD}</span>
                <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                  {REREADING}
                </span>
              </span>
            </Button>
          )
        )}
      </div>
    </div>
  );
}

/** The six rows in their fixed order — a re-read changes values in place and never moves a row. Each opens with the
 * margin cell and its dot, as the tree's rows below do (DESIGN.md → The margin column): one 28 px cell per fact row. */
function Status({ snap }: { snap: EnvSnapshot }) {
  const rows = DEPS.map(({ id, label }) => ({ id, label, dep: snap.deps.find((d) => d.id === id) ?? null }));
  const facts: Fact[] = rows.map(({ id, label, dep }) => ({ key: id, label, value: dep ? <DepValue dep={dep} line={depLine(dep)} /> : <NotRecorded /> }));
  return (
    <div data-slot="env-status" className="flex pb-2">
      <div aria-hidden="true" className="flex flex-col">
        {rows.map(({ id, dep }) => (
          <MarginCell key={id} tone={dep ? ENV_STATE[dep.state].tone : undefined} className="h-7 py-1" />
        ))}
      </div>
      <FactList facts={facts} label={STATUS_LABEL} className="min-w-0 flex-1 pl-2" />
    </div>
  );
}

function Browser({ snap, version, folders, at }: { snap: EnvSnapshot; version: number; folders: EnvFolders; at: string | null }) {
  const navigate = useNavigate();
  const now = useNow();
  const title = useRef<HTMLHeadingElement>(null);
  const open = (next: string) => navigate(envPath(next));
  return (
    <>
      <div className={cn("flex min-h-0 flex-1 border-t border-rule", GUTTER)}>
        <nav aria-label={TREE_LABEL} data-slot="env-rail" className={cn("mr-6 hidden w-66 shrink-0 flex-col border-r border-border", WIDE.rail)}>
          <div data-slot="env-tree-scroll" className={cn(SCROLLER, "flex-1 py-1")}>
            <EnvTree sources={snap.sources} folders={folders} current={at} onOpen={open} />
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <NarrowTree snap={snap} folders={folders} at={at} onOpen={open} title={title} className={WIDE.narrow} />
          <div data-slot="env-reader-scroll" className={cn(SCROLLER, "flex-1 pb-4")}>
            {at ? <EnvReader at={at} snap={snap} version={version} now={now} titleRef={title} /> : <p className="m-0 pt-4 text-sm text-ink-2">{PICK_NODE}</p>}
          </div>
        </div>
      </div>
      <div className={GUTTER}>
        <StatusBar shown={snap.sources.length} total={snap.sources.length} noun={NOUN_SOURCE} updatedAt={snap.readAt} now={now} />
      </div>
    </>
  );
}

/** Below 52 rem: a 28 px line at the browser's top that reads the open path and opens the same tree in a popover;
 * choosing a node closes it and puts focus on the reader's title. An overlay moves nothing (Strict 1). */
function NarrowTree({ snap, folders, at, onOpen, title, className }: { snap: EnvSnapshot; folders: EnvFolders; at: string | null; onOpen: (at: string) => void; title: React.RefObject<HTMLHeadingElement | null>; className?: string }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(false);
  return (
    <div data-slot="env-narrow" className={cn("flex h-9 shrink-0 items-center border-b border-border", className)}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setPicked(false);
          setOpen(next);
        }}
      >
        <PopoverTrigger render={<Button variant="ghost" size="sm" className="max-w-full min-w-0 font-mono text-xs" />}>
          <span className="min-w-0 truncate">{openPath(at, snap.sources)}</span>
          <ChevronDownIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={4} finalFocus={picked ? () => title.current : "trigger"} className={cn(OVERLAY, OVERLAY_MOTION, "flex max-h-[70vh] w-[min(24rem,90vw)] flex-col overflow-hidden py-1")}>
          <PopoverTitle className="sr-only">{TREE_LABEL}</PopoverTitle>
          <div className={cn(SCROLLER, "flex-1")}>
            <EnvTree
              sources={snap.sources}
              folders={folders}
              current={at}
              onOpen={(next) => {
                setPicked(true);
                setOpen(false);
                onOpen(next);
              }}
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
