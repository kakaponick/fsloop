// The one browser-storage module (ui → Persisted preferences; rules/ui → Tables 4): folds, «Подробнее», the pin
// and every table's view state, kept in ui-sdk's local storage (`createLocalStorage`), which guards every read and
// write and follows a change made by another storage of the key or in another tab. It is the single source of truth —
// read synchronously, so a persisted value is on the first paint, never a default that snaps; blocked storage only
// forgets: a write it refuses lives on for the session.
// core's storage ships only from its root (no entry exports it), as test-setup.ts's announcements
import { createLocalStorage } from "@ui-sdk/core";
import { useCallback, useSyncExternalStore } from "react";

const PREFIX = "fsloopui:";
const stores = new Map<string, ReturnType<typeof createLocalStorage>>();
/** The value of a write storage refused, per key: the session keeps working without persistence. */
const memory = new Map<string, string | null>();
/** Readers of a key, told of a write storage refused — ui-sdk tells them of every other. */
const refused = new Map<string, Set<() => void>>();

function storeOf(key: string) {
  let store = stores.get(key);
  if (!store) stores.set(key, (store = createLocalStorage(PREFIX + key)));
  return store;
}

function rawRead(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  return storeOf(key).get();
}

/** The stored value of `key`, or `fallback` when none is stored, storage is blocked or the value is not JSON. */
export function readPref<T>(key: string, fallback: T): T {
  const raw = rawRead(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Stores `value` under `key` (undefined removes it) and tells every reader of the key. */
export function writePref<T>(key: string, value: T | undefined): void {
  const raw = value === undefined ? null : JSON.stringify(value);
  const store = storeOf(key);
  memory.delete(key);
  if (raw === null ? store.remove() : store.set(raw)) return;
  memory.set(key, raw);
  for (const listener of refused.get(key) ?? []) listener();
}

/** Forgets the session's copies; a test calls it between cases. */
export function resetPrefsMemory(): void {
  memory.clear();
}

function subscribe(key: string, listener: () => void) {
  let set = refused.get(key);
  if (!set) refused.set(key, (set = new Set()));
  set.add(listener);
  const stop = storeOf(key).subscribe(() => {
    memory.delete(key);
    listener();
  });
  return () => {
    set.delete(listener);
    stop();
  };
}

/** A persisted preference as React state: the stored value on the first render, every writer and tab in sync. */
export function usePref<T>(key: string, fallback: T): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    useCallback((listener: () => void) => subscribe(key, listener), [key]),
    () => rawRead(key),
    () => null,
  );
  let value = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  const set = useCallback((next: T) => writePref(key, next), [key]);
  return [value, set];
}
