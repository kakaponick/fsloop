// The agent's environment as the shell holds it (surfaces/env.md → ENTRY): read once per load for the sidebar's foot
// row, read again by the page's «Перечитать». A re-read keeps what was shown until the new answer arrives, so values
// change in place; a failed one keeps it too and says so. `version` moves with every answer, so the open folders and
// the reader read again.
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EnvSnapshot } from "../../shared/env.ts";
import { useApi } from "@/api";

export type EnvView =
  | { status: "loading" }
  | { status: "error"; cause: string }
  | { status: "ready"; snap: EnvSnapshot; version: number; refreshing: boolean; failed: string | null };

export interface EnvStore {
  view: EnvView;
  /** Reads the environment again; the first load's retry too. */
  reload: () => Promise<void>;
}

const EnvContext = createContext<EnvStore | null>(null);

const causeOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function EnvProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [view, setView] = useState<EnvView>({ status: "loading" });
  const current = useRef(view);
  current.current = view;
  const reload = useCallback(async () => {
    const before = current.current;
    setView(before.status === "ready" ? { ...before, refreshing: true, failed: null } : { status: "loading" });
    try {
      const snap = await api.env();
      setView((v) => ({ status: "ready", snap, version: v.status === "ready" ? v.version + 1 : 1, refreshing: false, failed: null }));
    } catch (e) {
      setView((v) => (v.status === "ready" ? { ...v, refreshing: false, failed: causeOf(e) } : { status: "error", cause: causeOf(e) }));
    }
  }, [api]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const store = useMemo(() => ({ view, reload }), [view, reload]);
  return createElement(EnvContext.Provider, { value: store }, children);
}

/** The environment under the shell; null where no provider stands (a part rendered alone). */
export function useEnv(): EnvStore | null {
  return useContext(EnvContext);
}
