// «Свернуть все <noun>» (the design check's convention; ui → Blocked action, Widths; rules/ui → Strict 1): one kit part
// for every table whose rows expand, drawn by the table in its toolbar's right cluster — an icon-only 28 px button,
// always in its box, one of the toolbar's own controls. With no row open it cannot run, so it is the blocked action:
// shown, focusable, inert, its reason in its tooltip — never hidden, never moved.
import { ListChevronsDownUpIcon } from "lucide-react";
import { Hint } from "@/ui";
import { KitButton } from "./controls.tsx";

/** «Свернуть все находки»: the verb and its object, the rows' noun as the table names them (ui → Tooltip). */
export const collapseAllLabel = (what: string): string => `Свернуть все ${what}`;

/** Why it cannot run while no row is open, then what would let it (ux 1). «строк», not the rows' noun: «открыта» is
 * also a finding's state (cold-read; ux 1, one word one concept). */
export const COLLAPSE_BLOCKED = "Нет открытых строк — откройте строку";

export interface CollapseAllProps {
  /** The rows' noun after «все», as the table names them: «находки», «юниты». */
  what: string;
  /** Whether any row is open: the action runs only then. */
  open: boolean;
  onCollapse: () => void;
}

export function CollapseAll({ what, open, onCollapse }: CollapseAllProps) {
  const label = collapseAllLabel(what);
  return (
    <span data-slot="collapse-all" className="inline-flex shrink-0">
      <Hint label={open ? label : COLLAPSE_BLOCKED}>
        <KitButton size="icon-sm" aria-label={label} disabled={!open} onClick={onCollapse}>
          {/* a list's glyph, `ExpandAll`'s too: the bare chevrons read as «✕» at 16 px (p4 craft-5) */}
          <ListChevronsDownUpIcon aria-hidden="true" />
        </KitButton>
      </Hint>
    </span>
  );
}
