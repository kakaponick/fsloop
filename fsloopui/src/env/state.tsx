// The agent's environment as the shell holds it (surfaces/env.md → ENTRY): read once per load for the sidebar's foot
// row, read again by the page's «Перечитать». A re-read keeps what was shown until the new answer arrives, so values
// change in place; a failed one keeps it too and says so. `version` moves with every answer, so the reader reads
// again. The folders the tree has opened are held here too, once for every tree on the page — the rail's and the
// narrow popover's — and every folder read so far is read again, in place, with each new answer.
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
  load: (at: string) => Promise<void>;
}

export interface EnvStore {
  view: EnvView;
  /** Reads the environment again; the first load's retry too. */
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
  const pending = useRef(new Map<string, Promise<void>>());
  const readDir = useCallback(
    async (at: string): Promise<void> => {
      if (at.startsWith("source:")) return;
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
          return;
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
    (at: string): Promise<void> => {
      const shared = pending.current.get(at);
      if (shared) return shared;
      const once = readDir(at).finally(() => pending.current.delete(at));
      pending.current.set(at, once);
      return once;
    },
    [readDir],
  );

  const reload = useCallback(async () => {
    const before = current.current;
    // a re-read's pending is its button's own, from this Promise (code-10); the store says only what was read
    setView(before.status === "ready" ? { ...before, failed: null } : { status: "loading" });
    try {
      const snap = await api.env();
      setView((v) => ({ status: "ready", snap, version: v.status === "ready" ? v.version + 1 : 1, failed: null }));
      for (const at of read.current) void load(at).catch(() => {});
    } catch (e) {
      setView((v) => (v.status === "ready" ? { ...v, failed: causeOf(e) } : { status: "error", cause: causeOf(e) }));
    }
  }, [api, load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const folders = useMemo(() => ({ dirs, failed, load }), [dirs, failed, load]);
  const store = useMemo(() => ({ view, reload, folders }), [view, reload, folders]);
  return createElement(EnvContext.Provider, { value: store }, children);
}

/** The environment under the shell; null where no provider stands (a part rendered alone). */
export function useEnv(): EnvStore | null {
  return useContext(EnvContext);
}
