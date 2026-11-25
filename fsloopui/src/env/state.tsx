// The agent's environment as the shell holds it (surfaces/env.md → ENTRY): read on load for the sidebar's foot row,
// and read again by itself — when the page is entered and when the tab comes back into view (an update in a terminal
// is then already seen; p2-assess-critic-improve#improve-13). A re-read keeps what was shown until the new answer
// arrives, so values change in place; a failed one keeps it too and says so; a read asked for while one runs is that
// read. `version` moves with every answer, so the reader reads again. The folders the tree has opened are held here
// too, once for every tree on the page — the rail's and the narrow popover's — and every folder read so far is read
// again, in place, with each new answer.
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EnvDir, EnvSnapshot } from "../../shared/env.ts";
import { useApi } from "@/api";

export type EnvView =
  | { status: "loading" }
  | { status: "error"; cause: string }
  | { status: "ready"; snap: EnvSnapshot; version: number; failed: string | null };

/** The folders read so far, by address, and why a folder did not load. */
export interface EnvFolders {
  dirs: Readonly<Record<string, EnvDir>>;
  failed: Readonly<Record<string, string>>;
  /** One folder read: its entries, or why not — then a rejection, so ui-sdk's tree marks the branch failed. */
  load: (at: string) => Promise<EnvDir>;
}

export interface EnvStore {
  view: EnvView;
  /** Reads the environment again — the first load's retry too —; while a read runs, that read. */
  reload: () => Promise<void>;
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
          setDirs((d) => ({ ...d, [at]: res.value }));
          setFailed((f) => {
            if (!(at in f)) return f;
            const rest = { ...f };
            delete rest[at];
            return rest;
          });
          return res.value;
        }
        cause = res.cause ?? res.error;
      } catch (e) {
        cause = causeOf(e);
      }
      setFailed((f) => ({ ...f, [at]: cause }));
      throw new Error(cause);
    },
    [api],
  );
  const load = useCallback(
    (at: string): Promise<EnvDir> => {
      const shared = pending.current.get(at);
      if (shared) return shared;
      const once = readDir(at).finally(() => pending.current.delete(at));
      pending.current.set(at, once);
      return once;
    },
    [readDir],
  );

  /** The environment's read in flight. */
  const reading = useRef<Promise<void> | null>(null);
  const reload = useCallback((): Promise<void> => {
    if (reading.current) return reading.current;
    const before = current.current;
    setView(before.status === "ready" ? { ...before, failed: null } : { status: "loading" });
    const once = (async () => {
      try {
        const snap = await api.env();
        setView((v) => ({ status: "ready", snap, version: v.status === "ready" ? v.version + 1 : 1, failed: null }));
        for (const at of read.current) void load(at).catch(() => {});
      } catch (e) {
        setView((v) => (v.status === "ready" ? { ...v, failed: causeOf(e) } : { status: "error", cause: causeOf(e) }));
      }
    })().finally(() => {
      reading.current = null;
    });
    reading.current = once;
    return once;
  }, [api, load]);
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
  const folders = useMemo(() => ({ dirs, failed, load }), [dirs, failed, load]);
  const store = useMemo(() => ({ view, reload, folders }), [view, reload, folders]);
  return createElement(EnvContext.Provider, { value: store }, children);
}

/** The environment under the shell; null where no provider stands (a part rendered alone). */
export function useEnv(): EnvStore | null {
  return useContext(EnvContext);
}
