// The open row's address on a flat list whose rows open in place — «Журнал»'s `entry=`, «Соглашения»' `convention=`
// (DESIGN.md → Object Address; rules/ui → Conventions 12). A row the operator opens writes its address in place of the
// last, so a link followed from it and then Back give the list open on that row; the row's own close drops the key, and
// «Развернуть все …» writes none. An address that comes from elsewhere — a link, Back, a pasted URL — names its row: the
// list opens it, brings it under its group's heading, marks it and moves focus to it, each time it comes. An address the
// view wrote itself does none of that: a click never moves what was clicked (Strict 1).
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GROUP_HEADING, REVEAL_GAP, useOpenRows, useReveal } from "@/ui";
import type { RunParams } from "./routes.ts";

/** A reveal lands a row under its group's sticky heading, the usual gap below it. */
const REVEAL = { gap: GROUP_HEADING.height + REVEAL_GAP };

export interface AddressedRowsOptions {
  /** The query key that names a row. */
  param: Extract<keyof RunParams, "entry" | "convention">;
  /** Whether the run holds a row of this id. */
  holds: (id: string) => boolean;
  /** The row of this id in the list's scroller; one function for the view's life. */
  find: (list: HTMLElement, id: string) => HTMLElement | null;
}

export function useAddressedRows({ param, holds, find }: AddressedRowsOptions) {
  const [params, setParams] = useSearchParams();
  const address = params.get(param);
  // `named` — the row the last address from elsewhere named; `visit` moves with each such address, the same one again too
  const [link, setLink] = useState({ address, named: address, visit: 0 });
  /** The address this view wrote and the router has not brought back yet; undefined — none. */
  const [own, setOwn] = useState<string | null | undefined>(undefined);
  const moved = address !== link.address;
  const from = moved && address !== own ? { address, named: address, visit: link.visit + 1 } : { ...link, address };
  const target = from.named !== null && holds(from.named) ? from.named : null;

  const { opened, toggle: openRow, openOnly: openRows } = useOpenRows(target);
  const { scroller, reveal } = useReveal(target, find, REVEAL);
  if (moved) {
    setLink(from);
    setOwn(undefined);
    if (from.visit !== link.visit && target !== null) openRow(target, true);
  }
  // the row a link named before and names again is no new target to `useReveal`
  useLayoutEffect(() => {
    if (link.visit > 0 && target !== null) reveal(target);
  }, [link.visit, target, reveal]);

  /** The address as this view last wrote or read it: ahead of the router's own render. */
  const at = useRef(address);
  useLayoutEffect(() => {
    at.current = address;
  }, [address]);
  const write = (id: string | null) => {
    if (id === at.current) return;
    at.current = id;
    setOwn(id);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === null) next.delete(param);
        else next.set(param, id);
        return next;
      },
      { replace: true },
    );
  };
  // the router hands a new setter with every address: read late, so a memoised row keeps its `toggle`
  const latest = useRef(write);
  useLayoutEffect(() => {
    latest.current = write;
  });
  const toggle = useCallback(
    (id: string, open: boolean) => {
      openRow(id, open);
      if (open) latest.current(id);
      else if (at.current === id) latest.current(null);
    },
    [openRow],
  );
  const openOnly = (ids: ReadonlySet<string>) => {
    openRows(ids);
    if (at.current !== null && opened.has(at.current) && !ids.has(at.current)) write(null);
  };

  return {
    /** The list's scroller. */
    scroller,
    /** The row an address from elsewhere named; null — none, or one the run lacks. */
    target,
    /** An address that names a row the run lacks. */
    missing: address !== null && !holds(address) ? address : null,
    opened,
    toggle,
    openOnly,
    /** Drops the address: «Закрыть» on the «не найдено» line. */
    dismiss: () => write(null),
  };
}
