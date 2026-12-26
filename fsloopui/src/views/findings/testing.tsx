// The findings view's tests stand on u1's real handler over the fixture root (u3's `fixtureApp`): the live store
// reads runs through it, and the verdict goes to `POST /api/verdict` of a second handler over the same root whose
// clock is the tests' NOW, so the saved time is «19:41 МСК». No network, no browser.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter, useLocation, type Location } from "react-router-dom";
import { createApp } from "../../../server/http.ts";
import type { Transport, VerdictBody } from "@/api";
import { Loading, readPref, UiProvider, writePref } from "@/ui";
import { runKey as runViewKey } from "@/table/view-state.ts";
import { FINDINGS_TABLE } from "@/finding/facets.ts";
import { ClockProvider } from "../../app/clock.tsx";
import { createLiveStore, LiveProvider, useRun } from "../../app/live.tsx";
import { fixtureApp, NOW, type FixtureApp } from "../../app/testing.tsx";
import type { LoadedRun } from "../index.ts";
import { FindingsView } from "./index.tsx";

export { keyOf, MIN, NOW } from "../../app/testing.tsx";

/** u1's app over fixture folders `only`, and a writer whose clock is NOW; `fail` makes the next writes fail. */
export function findingsApp(only: number[]) {
  const fx: FixtureApp = fixtureApp({ only });
  const dist = mkdtempSync(join(tmpdir(), "fsloopui-findings-"));
  const writer = createApp({ roots: [fx.root], distDir: dist, poll: false, now: () => NOW, git: () => null });
  const sent: VerdictBody[] = [];
  let failing: string | null = null;
  const post = async (body: VerdictBody): Promise<Response> => {
    sent.push(body);
    if (failing !== null) return new Response(JSON.stringify({ error: failing }), { status: 500, headers: { "content-type": "application/json" } });
    // the writer knows the findings a test added to the folder since it started: two ticks, the second reads them settled
    writer.pulse();
    writer.pulse();
    const res = await writer.handle(new Request("http://127.0.0.1:4747/api/verdict", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
    // the view's server reads what the writer appended, settled, and tells the stream
    fx.app.pulse();
    fx.app.pulse();
    return res;
  };
  /** The view's transport: the fixture app's, with the verdict write going to the writer. */
  const transport: Transport = { ...fx.transport, post: (path, body) => (path === "/api/verdict" ? post(body as VerdictBody) : fx.transport.post(path, body)) };
  return {
    fx,
    transport,
    sent,
    /** The next writes answer 500 with this cause; null — they reach the server again. */
    fail(cause: string | null) {
      failing = cause;
    },
    /** human.jsonl of run folder n, line by line. */
    human(n: number): { finding: string; verdict: string; note: string | null; at: string }[] {
      try {
        return readFileSync(join(fx.dirOf(n), "human.jsonl"), "utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l));
      } catch {
        return [];
      }
    },
    close() {
      writer.close();
      fx.close();
      rmSync(dist, { recursive: true, force: true });
    },
  };
}

export type FindingsApp = ReturnType<typeof findingsApp>;

function Host({ runKey }: { runKey: string }) {
  const state = useRun(runKey);
  return (
    <section data-slot="view-body" className="relative h-[40rem]">
      {state.status === "ready" ? <FindingsView run={state.run} /> : <Loading framed />}
    </section>
  );
}

/** The findings view over a run object as given, at `path`, the clock at NOW. */
export function renderFindingsRun(app: FindingsApp, run: LoadedRun, path: string) {
  const store = createLiveStore(app.transport, { now: () => NOW });
  return render(
    <UiProvider>
      <ClockProvider now={NOW}>
        <LiveProvider store={store}>
          <MemoryRouter initialEntries={[path]}>
            <section data-slot="view-body" className="relative h-[40rem]">
              <FindingsView run={run} />
            </section>
          </MemoryRouter>
        </LiveProvider>
      </ClockProvider>
    </UiProvider>,
  );
}

/** The findings view of one run, as the run page mounts it, on a memory router at `path`, the clock at NOW. A case
 * that set no view of the run opens on «Все», the slice the walks read (`slice: "all"`); `slice: "default"` leaves the
 * view its own first slice — «Без оценки» on a run with unrated findings (map cand-2). */
export function renderFindings(app: FindingsApp, runKey: string, path: string, { slice = "all" }: { slice?: "all" | "default" } = {}) {
  if (slice === "all" && readPref(runViewKey(FINDINGS_TABLE, runKey), null) === null) writePref(runViewKey(FINDINGS_TABLE, runKey), { filters: {}, search: "" });
  const store = createLiveStore(app.transport, { now: () => NOW });
  const probe = { location: null as Location | null };
  function Probe() {
    const location = useLocation();
    useEffect(() => {
      probe.location = location;
    });
    return null;
  }
  const view = render(
    <UiProvider>
      <ClockProvider now={NOW}>
        <LiveProvider store={store}>
          <MemoryRouter initialEntries={[path]}>
            <Host runKey={runKey} />
            <Probe />
          </MemoryRouter>
        </LiveProvider>
      </ClockProvider>
    </UiProvider>,
  );
  return { ...view, store, probe };
}
