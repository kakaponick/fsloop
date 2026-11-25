// «Окружение агента» (surfaces/env.md, CHOSEN E1): the answer to «всё ли, что нужно агенту fsloop, есть на этой машине,
// откуда каждая часть берётся и какой она версии — и что лежит в папках skills, agents и hooks?». The identity line
// with «Перечитать», the status rows in a fixed order — each value a link to its copy, the rows in place folded into
// one line while something waits — then the «Отчёты» idiom:
// the sources as a tree at the left, the open address in the reader, the status bar under both. Below a 52 rem
// container the tree folds into a popover over the reader. The address is the URL's `at`; `/env` with none opens the
// first row that waits on the operator, else fsloop's own copy. The page writes nothing.
import { ChevronDownIcon, LoaderCircleIcon, RotateCwIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { DEPS, depLine, ENV_STATE, envHome, statusFold, type EnvSnapshot } from "../../shared/env.ts";
import { cn } from "@/lib/utils";
import { StatusBar } from "@/table";
import { Button, FactList, GUTTER, ListPopover, Loading, NotRecorded, PartFailed, SCROLLER, useAnnounce, type Fact } from "@/ui";
import { useNow } from "../app/clock.tsx";
import { envPath } from "../app/routes.ts";
import { usePageTitle } from "../app/title.ts";
import { DepValue, EnvReader, FoldedDeps } from "./reader.tsx";
import { useEnv, type EnvFolders, type EnvStore } from "./state.tsx";
import { EnvTree } from "./tree.tsx";
import { ENV_TITLE, ENV_WHAT, HOOKS_TITLE, INSTALLED_ROW, NOUN_ROOT, opened, openPath, PICK_NODE, REREAD, REREADING, splitAt, STATUS_LABEL, TREE_LABEL } from "./words.ts";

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

/** The h1 at base 600 and its one action: «Перечитать», pending on its own read's Promise — it keeps focus and ignores
 * a second press (code-10); a failed re-read stands in its place with «Повторить». The line keeps its 44 px whatever
 * it holds (Strict 1). */
function Identity({ store }: { store: EnvStore | null }) {
  const view = store?.view;
  const failed = view?.status === "ready" ? view.failed : null;
  return (
    <div className="flex h-11 min-w-0 shrink-0 items-center gap-3">
      <h1 data-slot="env-title" tabIndex={-1} className="m-0 shrink-0 text-base font-semibold outline-none">
        {ENV_TITLE}
      </h1>
      <div className="ml-auto flex min-w-0 shrink-0 items-center">
        {failed ? (
          <PartFailed what={ENV_WHAT} gender="n" cause={failed} onRetry={() => void store?.reload()} className="min-w-0 [&>span]:min-w-0 [&>span]:truncate" />
        ) : (
          view?.status === "ready" && (
            <Button variant="ghost" size="sm" pendingAnnouncement={REREADING} onClick={() => store?.reload()}>
              {({ pending }) => (
                <>
                  {pending ? <LoaderCircleIcon aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <RotateCwIcon aria-hidden="true" />}
                  <span className="grid">
                    <span className="col-start-1 row-start-1">{pending ? REREADING : REREAD}</span>
                    <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                      {REREADING}
                    </span>
                  </span>
                </>
              )}
            </Button>
          )
        )}
      </div>
    </div>
  );
}

/** The rows in their fixed order; while something waits, the rows «установлен» fold into one «Установлены» line
 * after it, each name a link to its copy (p1-assess-craft-env#cand-5), so what waits leads alone. Each row opens with
 * the margin cell and its dot, as the tree's rows below do (DESIGN.md → The margin column): FactList's own margin. */
function Status({ snap }: { snap: EnvSnapshot }) {
  const folded = statusFold(snap.deps);
  const facts: Fact[] = DEPS.filter(({ id }) => !folded.includes(id)).map(({ id, label }) => {
    const dep = snap.deps.find((d) => d.id === id) ?? null;
    return { key: id, label, tone: dep ? ENV_STATE[dep.state].tone : undefined, value: dep ? <DepValue dep={dep} line={depLine(dep)} /> : <NotRecorded /> };
  });
  if (folded.length) {
    const deps = folded.map((id) => snap.deps.find((d) => d.id === id)).filter((d) => d !== undefined);
    facts.push({ key: "installed", label: INSTALLED_ROW, tone: ENV_STATE.installed.tone, value: <FoldedDeps deps={deps} /> });
  }
  return (
    <div data-slot="env-status" className="pb-2">
      <FactList facts={facts} label={STATUS_LABEL} margin className="min-w-0" />
    </div>
  );
}

function Browser({ snap, version, folders, at }: { snap: EnvSnapshot; version: number; folders: EnvFolders; at: string | null }) {
  const navigate = useNavigate();
  const now = useNow();
  const title = useRef<HTMLHeadingElement>(null);
  const open = (next: string) => navigate(envPath(next));
  // p1-assess-craft-env#craft-11: an address opened after the first says so — the wide tree keeps its focus while the
  // reader beside it changes —, through ui-sdk's announcer (code-11). The narrow popover's choice puts focus on the
  // reader's title, which is spoken, so it is not announced again (p2-verdict-critic-craft-verdict#craft-2).
  const [first] = useState(at);
  const [moved, setMoved] = useState(false);
  if (!moved && at !== first) setMoved(true);
  // the popover's choice, from where it was made: kept while the address is either, so a render between the two keeps it
  const [titled, setTitled] = useState<{ from: string | null; to: string } | null>(null);
  if (titled && at !== titled.to && at !== titled.from) setTitled(null);
  useAnnounce(moved && at && at !== titled?.to ? opened(at === "hooks" ? HOOKS_TITLE : (splitAt(at)?.rel.at(-1) ?? at)) : null);
  return (
    <>
      <div className={cn("flex min-h-0 flex-1 border-t border-rule", GUTTER)}>
        <nav aria-label={TREE_LABEL} data-slot="env-rail" className={cn("mr-6 hidden w-66 shrink-0 flex-col border-r border-border", WIDE.rail)}>
          <div data-slot="env-tree-scroll" className={cn(SCROLLER, "flex-1 py-1")}>
            <EnvTree sources={snap.sources} folders={folders} current={at} onOpen={open} />
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <NarrowTree
            snap={snap}
            folders={folders}
            at={at}
            onOpen={(next) => {
              setTitled({ from: at, to: next });
              open(next);
            }}
            title={title}
            className={WIDE.narrow}
          />
          <div data-slot="env-reader-scroll" className={cn(SCROLLER, "flex-1 pb-4")}>
            {at ? <EnvReader at={at} snap={snap} version={version} now={now} titleRef={title} /> : <p className="m-0 pt-4 text-sm text-ink-2">{PICK_NODE}</p>}
          </div>
        </div>
      </div>
      <div className={GUTTER}>
        <StatusBar shown={snap.sources.length} total={snap.sources.length} noun={NOUN_ROOT} updatedAt={snap.readAt} now={now} />
      </div>
    </>
  );
}

/** Below 52 rem: a 28 px line at the browser's top that reads the open path and opens the same tree in a popover;
 * choosing a node closes it and puts focus on the reader's title. An overlay moves nothing (Strict 1). */
function NarrowTree({ snap, folders, at, onOpen, title, className }: { snap: EnvSnapshot; folders: EnvFolders; at: string | null; onOpen: (at: string) => void; title: React.RefObject<HTMLHeadingElement | null>; className?: string }) {
  return (
    <div data-slot="env-narrow" className={cn("flex h-9 shrink-0 items-center border-b border-border", className)}>
      <ListPopover
        label={TREE_LABEL}
        trigger={
          <Button variant="ghost" size="sm" className="max-w-full min-w-0 font-mono text-xs">
            <span className="min-w-0 truncate">{openPath(at, snap.sources)}</span>
            <ChevronDownIcon aria-hidden="true" />
          </Button>
        }
        focusOnPick={() => title.current}
        className="w-[min(24rem,90vw)] py-1"
      >
        {(pick) => (
          <div className={cn(SCROLLER, "flex-1")}>
            <EnvTree
              sources={snap.sources}
              folders={folders}
              current={at}
              onOpen={(next) => {
                pick();
                onOpen(next);
              }}
            />
          </div>
        )}
      </ListPopover>
    </div>
  );
}
