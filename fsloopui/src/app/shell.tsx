// The shell (rules/ui → Layout 1; surfaces/shell.md → CHOSEN S2): two regions on two grounds — the sidebar of runs at
// a fixed 20 rem on the darker shell, and the opened run's page — or the agent's environment, `/env` — on the sheet in
// the rest. The shell's grid owns the
// only viewport breakpoint, 980 px. Above it each region scrolls on its own and the run page's view takes what its
// header leaves. Below it the sidebar is a 40 px band above the page, its list in a popover, and the run page scrolls
// as one: its header scrolls away, its tab strip sticks, and its view keeps the page's whole height under the strip.
import { useSyncExternalStore } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { RunCard } from "../../shared/model.ts";
import { Loading, Message, PartFailed } from "../ui/index.ts";
import { useLiveStore, useRuns } from "./live.tsx";
import { ENV_PATH, runKeyOf, runPath } from "./routes.ts";
import { EnvPage, EnvProvider } from "../env/index.tsx";
import { cn } from "@/lib/utils";
import { GUTTER, RunPage } from "./run-page.tsx";
import { Sidebar } from "./sidebar.tsx";
import { useRunTitle } from "./title.ts";
import { emptyRootText, NO_RUNS, RUN_LIST } from "./words.ts";

/** The shell's one breakpoint (rules/ui → Layout 1): the classes below repeat it as `min-[980px]` / `max-[979px]`. */
export const SHELL_WIDE = "(min-width: 980px)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(SHELL_WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the shell is above its breakpoint, read synchronously so the first paint is already the right form. */
export function useShellWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(SHELL_WIDE).matches,
    () => true,
  );
}

export function Shell() {
  const { pathname } = useLocation();
  const openKey = runKeyOf(pathname);
  const wide = useShellWide();
  return (
    // the agent's environment is read once per load, for the sidebar's foot row and the page it opens
    <EnvProvider>
      <div data-slot="shell" className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] min-[980px]:grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)] min-[980px]:grid-rows-1">
        <Sidebar openKey={openKey} band={!wide} envOpen={pathname === ENV_PATH} />
        {/* Below the breakpoint the page is one scroller and its view's flex basis is the page's height less the tab
            strip (`--view-flex`, read by the run page's view region); above it the view takes the rest. The page's
            gutter is then the one reserved: the view drops its own (`--view-gutter`, craft-17). */}
        <main
          data-slot="page"
          className="@container/page flex min-h-0 min-w-0 flex-col overflow-y-auto bg-background max-[979px]:[--view-flex:0_0_calc(100%_-_var(--spacing)*10)] max-[979px]:[--view-gutter:auto] max-[979px]:[scrollbar-gutter:stable]"
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/r/*" element={openKey ? <RunPage key={openKey} runKey={openKey} /> : <Navigate replace to="/" />} />
            <Route path={ENV_PATH} element={<EnvPage />} />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
        </main>
      </div>
    </EnvProvider>
  );
}

const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0);

/** Where `/` leads: the open run written to last, else the run updated last; null when the root holds none. */
export function defaultRun(cards: readonly RunCard[]): RunCard | null {
  const open = cards.filter((c) => c.recorded && c.closed === false);
  const pool = open.length ? open : cards;
  const at = (c: RunCard) => (open.length ? time(c.lastWriteAt) : Math.max(time(c.updatedAt), time(c.lastWriteAt)));
  return [...pool].sort((a, b) => at(b) - at(a) || time(b.startedAt) - time(a.startedAt) || a.key.localeCompare(b.key))[0] ?? null;
}

/** `/`: replaced by the most recently active run (shell → WALK 1), or the empty root's text. */
function Home() {
  const list = useRuns();
  const store = useLiveStore();
  useRunTitle(null, null);
  if (list.status === "loading") return <Loading className="flex-1" />;
  if (list.status === "error")
    return (
      <div className={cn("py-4", GUTTER)}>
        <PartFailed what={RUN_LIST} cause={list.cause} onRetry={store.retryList} />
      </div>
    );
  const target = defaultRun(list.cards);
  if (target) return <Navigate replace to={runPath(target.key)} />;
  return (
    <Message title={NO_RUNS} level={1} className={GUTTER}>
      {emptyRootText(list.roots)}
    </Message>
  );
}
