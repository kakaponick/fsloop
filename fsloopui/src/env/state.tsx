// The agent's environment as the shell holds it (surfaces/env.md → ENTRY): read on load for the sidebar's foot row,
// and read again by itself — when the page is entered and when the tab comes back into view (an update in a terminal
// is then already seen; p2-assess-critic-improve#improve-13). A re-read keeps what was shown until the new answer
// arrives, so values change in place; a failed one keeps it too and says so; a read asked for while one runs is that
// read. `version` moves with every answer, so the reader reads again. The folders the tree has opened are held here
// too, once for every tree on the page — the rail's and the narrow popover's — and every folder read so far is read
// again with each new answer. The tree's rows change only by the operator's own act (rules/ui → Strict 1): a read the
// page starts by itself — the one it is entered with too — keeps each folder's rows as they stand and its new listing
// beside them (`latest`), and the folder takes it when it is opened again; the page as it is entered draws every last
// listing, and «Повторить» places every new one.
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GONE, type EnvDir, type EnvSnapshot } from "../../shared/env.ts";
import { useApi } from "@/api";

export type EnvView =
  | { status: "loading" }
  | { status: "error"; cause: string }
  | { status: "ready"; snap: EnvSnapshot; version: number; failed: string | null };

/** The folders read so far, by address, and why a folder did not load. */
export interface EnvFolders {
  /** The listings the tree draws. */
  dirs: Readonly<Record<string, EnvDir>>;
  /** Each folder's last listing read, which its rows may not show yet. */
  latest: Readonly<Record<string, EnvDir>>;
  failed: Readonly<Record<string, string>>;
  /** One folder read and drawn: its entries, or why not — then a rejection, so ui-sdk's tree marks the branch failed. */
  load: (at: string) => Promise<EnvDir>;
  /** The operator opened a branch again: it and the folders under it draw their last listing; one whose last read
   * failed is read again. */
  reopen: (at: string) => void;
}

export interface EnvStore {
  view: EnvView;
  /** Reads the environment again — the first load's retry too —; while a read runs, that read. `own` — the operator's
   * act: the tree's rows take the new listings. */
  reload: (own?: boolean) => Promise<void>;
  /** The page is entered over what was read before: every folder draws its last listing now, and the environment is read
   * again, its answer changing values where they stand and no row. */
  enter: () => void;
  folders: EnvFolders;
}

const EnvContext = createContext<EnvStore | null>(null);

const causeOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function EnvProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [view, setView] = useState<EnvView>({ status: "loading" });
  const current = useRef(view);
  current.current = view;

  const [dirs, setDirs] = useState<Record<string, EnvDir>>({});
  const [latest, setLatest] = useState<Record<string, EnvDir>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  /** The folders read so far: what a new read of the environment reads again. */
  const read = useRef(new Set<string>());
  /** A folder's read in flight, which every tree that asks for it shares. */
  const pending = useRef(new Map<string, Promise<EnvDir>>());
  const readDir = useCallback(
    async (at: string): Promise<EnvDir> => {
      let cause: string;
      try {
        const res = await api.envDir(at);
        if (res.ok) {
          read.current.add(at);
          setLatest((d) => ({ ...d, [at]: res.value }));
          setFailed((f) => {
            if (!(at in f)) return f;
            const rest = { ...f };
            delete rest[at];
            return rest;
          });
          return res.value;
        }
        cause = res.cause ?? (res.status === 404 ? GONE.dir : res.error);
      } catch (e) {
        cause = causeOf(e);
      }
      setFailed((f) => ({ ...f, [at]: cause }));
      throw new Error(cause);
    },
    [api],
  );
  const readOnce = useCallback(
    (at: string): Promise<EnvDir> => {
      const shared = pending.current.get(at);
      if (shared) return shared;
      const once = readDir(at).finally(() => pending.current.delete(at));
      pending.current.set(at, once);
      return once;
    },
    [readDir],
  );
  const load = useCallback(
    async (at: string): Promise<EnvDir> => {
      const dir = await readOnce(at);
      setDirs((d) => ({ ...d, [at]: dir }));
      return dir;
    },
    [readOnce],
  );
  const reopen = useCallback(
    (at: string) => {
      const under = at.startsWith("source:") ? `${at.slice("source:".length)}:` : `${at}/`;
      const inside = Object.keys(dirs).filter((k) => k === at || k.startsWith(under));
      for (const k of inside) if (k in failed) void load(k).catch(() => {});
      if (inside.some((k) => dirs[k] !== latest[k])) setDirs((d) => ({ ...d, ...Object.fromEntries(inside.map((k) => [k, latest[k]])) }));
    },
    [dirs, latest, failed, load],
  );

  /** The environment's read in flight, and whether the operator asked for it. */
  const reading = useRef<Promise<void> | null>(null);
  const asked = useRef(false);
  const reload = useCallback((own = false): Promise<void> => {
    if (own) asked.current = true;
    if (reading.current) return reading.current;
    const before = current.current;
    setView(before.status === "ready" ? { ...before, failed: null } : { status: "loading" });
    const once = (async () => {
      try {
        const snap = await api.env();
        setView((v) => ({ status: "ready", snap, version: v.status === "ready" ? v.version + 1 : 1, failed: null }));
        for (const at of read.current) void (asked.current ? load : readOnce)(at).catch(() => {});
      } catch (e) {
        setView((v) => (v.status === "ready" ? { ...v, failed: causeOf(e) } : { status: "error", cause: causeOf(e) }));
      }
    })().finally(() => {
      reading.current = null;
      asked.current = false;
    });
    reading.current = once;
    return once;
  }, [api, load, readOnce]);
  const listings = useRef(latest);
  listings.current = latest;
  const enter = useCallback(() => {
    setDirs((d) => ({ ...d, ...listings.current }));
    void reload();
  }, [reload]);
  useEffect(() => {
    void reload();
  }, [reload]);
  // the tab back in view, or the window back in focus: what a terminal changed meanwhile is read
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "hidden") void reload();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [reload]);
  const folders = useMemo(() => ({ dirs, latest, failed, load, reopen }), [dirs, latest, failed, load, reopen]);
  const store = useMemo(() => ({ view, reload, enter, folders }), [view, reload, enter, folders]);
  return createElement(EnvContext.Provider, { value: store }, children);
}

/** The environment under the shell; null where no provider stands (a part rendered alone). */
export function useEnv(): EnvStore | null {
  return useContext(EnvContext);
}
