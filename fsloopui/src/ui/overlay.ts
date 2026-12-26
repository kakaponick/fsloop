// The one look of every overlay — popover, menu, select, dialog, toast, tooltip (surfaces/shell.md → WORLD surfaces
// and motion): the raised ground, a 1 px --rule border, the overlay shadow, radius 8. It enters in 180 ms from .98
// of its size at the trigger's side and leaves in 120 ms; under reduced motion it neither enters nor leaves.
export const OVERLAY = "rounded-lg border border-rule bg-popover text-foreground shadow-overlay";

export const OVERLAY_MOTION =
  "origin-(--transform-origin) transition-[opacity,scale] duration-(--duration-base) ease-(--ease) data-[starting-style]:scale-98 data-[starting-style]:opacity-0 data-[ending-style]:scale-98 data-[ending-style]:opacity-0 data-[ending-style]:duration-(--duration-fast) motion-reduce:transition-none";

/** The row the keys stand on in an overlay's list, though focus may stay in its search field: the muted ground; in
 * forced colours, which paint no ground of the product's, an outline inside its box (craft-30). */
export const ROW_HIGHLIGHT = "focus-visible:outline-hidden data-[highlighted]:bg-muted data-[highlighted]:outline-hidden data-[highlighted]:-outline-offset-2";

/** A list inside an overlay — a menu, the search's history: 28 px rows. */
export const LIST_ROW = `relative flex h-7 cursor-default items-center gap-2 rounded-sm px-2 text-sm select-none ${ROW_HIGHLIGHT} data-[disabled]:cursor-not-allowed data-[disabled]:text-muted-foreground`;
