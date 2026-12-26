// A detail says again only what its row cuts (ux 2; ui → Truncation; table #10): whether a row's cell cuts its text —
// a unit's title, a finding's sentence — measured on the cell itself as the row opens, never guessed from the string,
// and held while the row stays open, so no resize or live change moves an open detail (Strict 1).
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from "react";

export interface CellCuts {
  put: (id: string, cell: HTMLElement | null) => void;
  /** Whether the row's cell cuts its text now; a row with no such cell shows none of it: cut. */
  cut: (id: string) => boolean;
}

export function createCellCuts(): CellCuts {
  const cells = new Map<string, HTMLElement>();
  return {
    put: (id, cell) => {
      if (cell) cells.set(id, cell);
      else cells.delete(id);
    },
    cut: (id) => {
      const cell = cells.get(id);
      return !cell || cell.scrollWidth - cell.clientWidth > 1;
    },
  };
}

const CellCutsContext = createContext<CellCuts | null>(null);
export const CellCutsProvider = CellCutsContext.Provider;

/** A cell's text on one line, cut at the cell's edge; `id` — the row it belongs to. */
export function CutCell({ id, children }: { id: string; children: ReactNode }) {
  const cuts = useContext(CellCutsContext);
  const ref = useCallback((el: HTMLElement | null) => cuts?.put(id, el), [cuts, id]);
  return (
    <span ref={ref} data-slot="cut-cell" className="block min-w-0 truncate">
      {children}
    </span>
  );
}

/** Whether the row's cell cut its text when the detail opened, known before the detail's first paint; true where no
 * list measures its rows. */
export function useCellCut(id: string): boolean {
  const cuts = useContext(CellCutsContext);
  const [cut, setCut] = useState(true);
  useLayoutEffect(() => {
    const measure = () => setCut(cuts?.cut(id) ?? true);
    measure();
  }, [cuts, id]);
  return cut;
}
