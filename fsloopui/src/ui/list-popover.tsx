// A list that folds into a popover on a narrow host (cand-6): the sidebar's runs in the 40 px band below 980 px, and
// the environment's tree below a 52 rem container. One ui-sdk popover anchored to its trigger, raised like every
// overlay, capped at `max-h-popover` and scrolling inside — an overlay moves nothing (Strict 1). Choosing an item
// closes it and puts focus where the choice lands (the page's or the reader's title); closed any other way, focus
// returns to the trigger.
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { useState, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { OVERLAY, OVERLAY_MOTION } from "./overlay.ts";

export interface ListPopoverProps {
  /** The list's name: the popover's title for a screen reader. */
  label: string;
  /** The control that opens it; it takes the trigger's props. */
  trigger: ReactElement;
  /** Where focus lands once an item is chosen. */
  focusOnPick: () => HTMLElement | null;
  /** The box's width and its inner padding. */
  className?: string;
  /** The list, given `pick` — what an item calls once chosen. */
  children: (pick: () => void) => ReactNode;
}

export function ListPopover({ label, trigger, focusOnPick, className, children }: ListPopoverProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(false);
  const pick = () => {
    setPicked(true);
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setPicked(false);
        setOpen(next);
      }}
    >
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" sideOffset={4} finalFocus={picked ? focusOnPick : "trigger"} className={cn(OVERLAY, OVERLAY_MOTION, "flex max-h-popover flex-col overflow-hidden", className)}>
        <PopoverTitle className="sr-only">{label}</PopoverTitle>
        {children(pick)}
      </PopoverContent>
    </Popover>
  );
}
