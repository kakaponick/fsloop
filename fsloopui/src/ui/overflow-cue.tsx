// A box that scrolls inside (code-14), on ui-sdk's scroll area: the browser still scrolls it, with its own scrollbars,
// and the library keeps the box's state — whether content runs past an edge, whether the view is at its end — and its
// tab stop: the viewport takes Tab only while it scrolls and nothing inside it can take focus (a link, a button), so
// a box of plain text is reachable by keyboard and one of links is not a stop of its own.
//
// The cue of content past a box (the design check of pass 3; j68): a hairline of muted ink at the edge the content runs
// past — the theme's `shadow-overflow` at a box's bottom, `shadow-overflow-end` at its right — drawn as an inset shadow
// over the box, never a border or padding, so it takes no room (rules/ui → Strict 1). It shows while the content runs
// past that edge and hides once the box is scrolled to its end, read from the scroll area's `data-at-y-end` /
// `data-at-x-end`. The data table's box, a dialog's body and a wide table in running text take it.
import { ScrollArea, ScrollAreaContent, ScrollAreaViewport } from "@ui-sdk/react/scroll-area";
import type { ComponentPropsWithRef, ReactElement, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

/** The edge a box's content runs past: its bottom (a list that scrolls down), its end (a table that scrolls sideways). */
export type CueEdge = "bottom" | "end";

/** The cue shows while its scroll box is not at that edge's end. */
const AWAY: Record<CueEdge, string> = {
  bottom: "group-[:not([data-at-y-end])]/scroll:visible",
  end: "group-[:not([data-at-x-end])]/scroll:visible",
};

/** The cue itself, over its scroll box and the sticky headings in it (`z-10`), shown while the box's content runs past
 * `edge`. Unread, inert. */
function OverflowCue({ edge, className }: { edge: CueEdge; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="overflow-cue"
      data-cue-edge={edge}
      className={cn("pointer-events-none invisible absolute inset-0 z-20", edge === "bottom" ? "shadow-overflow" : "shadow-overflow-end", AWAY[edge], className)}
    />
  );
}

export interface ScrollBoxProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  children?: ReactNode;
  /** The box as a landmark: `role="region"` with this name. */
  label?: string;
  /** The edges whose cue marks content past them. */
  cue?: readonly CueEdge[];
  /** The cue's own class: the box's rounding. */
  cueClassName?: string;
  /** The scroller's element (a `pre` for code) and its `data-slot`. */
  tag?: "div" | "pre";
  slot?: string;
  /** The element the content is measured on, as the scroll area's content part: a `table`, a `code`; a `div` else. */
  inner?: ReactElement;
  /** The frame round the scroller: its class (its size), its ref and its `data-slot`. */
  frameClassName?: string;
  frameRef?: Ref<HTMLDivElement>;
  frameSlot?: string;
}

/** A box that scrolls inside, with its cues. The scroller keeps the browser's scrollbar: the library otherwise writes
 * `scrollbar-width: none` on it, and a box that scrolls must show that it does (rules/ui → Strict 1). */
export function ScrollBox({ children, label, cue = [], cueClassName, tag = "div", slot = "scroll-box", inner = <div />, frameClassName, frameRef, frameSlot = "scroll-frame", className, ...viewport }: ScrollBoxProps) {
  return (
    <ScrollArea ref={frameRef} className={cn("group/scroll relative", frameClassName)} render={(root) => <div {...root} data-slot={frameSlot} />}>
      <ScrollAreaViewport
        {...viewport}
        role={label === undefined ? undefined : "region"}
        aria-label={label}
        className={cn("[scrollbar-width:auto]!", className)}
        render={(part) => (tag === "pre" ? <pre {...(part as ComponentPropsWithRef<"pre">)} data-slot={slot} /> : <div {...(part as ComponentPropsWithRef<"div">)} data-slot={slot} />)}
      >
        <ScrollAreaContent render={inner}>{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      {cue.map((edge) => (
        <OverflowCue key={edge} edge={edge} className={cueClassName} />
      ))}
    </ScrollArea>
  );
}
