// A clamped text (rules/ui → Layout 6): cut to a few lines, with «развернуть» only when the clamp actually hides
// something — otherwise it is plain text. The trigger is a float that takes its own width at the end of the last
// visible line: the text wraps around it, so the line ends on a whole word and nothing is drawn over a glyph; it takes
// the text's own size and line height, so it sits on that line (shell#craft-7). The box is cut at its lines' height
// before the trigger arrives, so its arrival never changes the box (Strict 1). Its lines are one custom property,
// `--clamp-lines`, so a caller may set them by its container — the run's goal: one line, two from a 60 rem header.
// It is ui-sdk's collapsible: «развернуть» and «свернуть» are its triggers, the open region its panel, a scroll box
// with a height cap. Its one-line form with the caller's trigger words holds «Ждёт вас»'s causes: the first on the
// line, then «ещё N · показать» — or «показать» alone where the one cause is cut at its end (craft-1). That form floats
// nothing: the text comes before its trigger in the page as on the line, so Tab meets the line's own controls first.
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, createCollapsibleController } from "@ui-sdk/react/collapsible";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LinkButton } from "./link-button.tsx";
import { ScrollBox } from "./overflow-cue.tsx";

/** A clamp's lines, as the custom property its box and its spacer read. */
const LINES = { 1: "[--clamp-lines:1]", 2: "[--clamp-lines:2]", 3: "[--clamp-lines:3]", 4: "[--clamp-lines:4]" } as const;
/** A card's clamp: the library's ellipsis, there is no trigger to make room for. */
const CLAMPS = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" } as const;
/** An expandable clamp: cut at its lines' height (in the text's own line height), the trigger floated into the last
 * line by a spacer one line shorter than the box. */
const BOX = "max-h-[calc(var(--clamp-lines)*1lh)]";
const SPACER = "h-[calc((var(--clamp-lines)-1)*1lh)]";
/** The one-line form's box: its clip stands 2 px past the line on every side, the width of the focus ring of a control
 * inside it, and takes none of the layout's room. */
const ONE_LINE = "-m-0.5 max-h-[calc(1lh+--spacing(1))] min-w-0 flex-1 overflow-hidden p-0.5";

export interface ClampProps {
  /** The text, or — when its open form differs (links once the run is read) — a function of the clamp's state. */
  children: ReactNode | ((open: boolean) => ReactNode);
  lines?: keyof typeof LINES;
  /** Off for a card: the clamp stays and the full text is on the page the card opens. */
  expandable?: boolean;
  /** What the text is, for the trigger's name: «цель прогона». */
  what: string;
  /** The trigger's own words in place of «… развернуть» («ещё 2 · показать»): they name the button. */
  trigger?: string;
  /** The caller knows the box holds more than its lines (more items than lines): the trigger stands unmeasured.
   * Otherwise it stands while the box cuts its lines or a part of a line (`cuts`). */
  hides?: boolean;
  className?: string;
}

export const EXPAND = "развернуть";
export const COLLAPSE = "свернуть";

/** The trigger in the text's own type: its size and its line height. */
const IN_TEXT = "text-[length:inherit] leading-[inherit] text-muted-foreground";

/** The box hides text: lines past its height, or a part of its line cut at its end (a truncated cause, craft-1). */
const cuts = (box: HTMLElement): boolean => box.scrollHeight > box.clientHeight + 1 || [...box.querySelectorAll<HTMLElement>("*")].some((part) => part.scrollWidth > part.clientWidth + 1);

export function Clamp({ children: content, lines = 2, expandable = true, what, trigger, hides: known = false, className }: ClampProps) {
  const box = useRef<HTMLDivElement>(null);
  const [measured, setHides] = useState(false);
  const [open, setOpen] = useState(false);
  const [controller] = useState(createCollapsibleController);
  const hides = known || measured;
  const children = typeof content === "function" ? content(open) : content;
  /** A trigger was pressed: the one that stands in its place takes the focus it had. */
  const pressed = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el || open || !expandable) return;
    // A ResizeObserver reports the box once on observe, before the first paint, and on every resize after it.
    const observer = new ResizeObserver(() => setHides(cuts(el)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, expandable, content]);

  // the clamp's two triggers stand in different places, «развернуть» on the cut line and «свернуть» under the open
  // region, so the one pressed leaves the page: the collapsible's own focus goes to the one that replaced it
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    controller.focus();
  }, [open, controller]);

  if (!expandable)
    return (
      <div data-slot="clamp" className={cn(LINES[lines], className)}>
        <div className={CLAMPS[lines]}>{children}</div>
      </div>
    );

  /** What ends the cut line: «… развернуть», or « · » and the caller's trigger, set apart from the line (craft-5). */
  const end = (place: string) => (
    <span data-slot="clamp-end" className={cn("flex h-[1lh] items-baseline pl-1", place)}>
      <span aria-hidden="true">{trigger === undefined ? "…" : "·"}&nbsp;</span>
      <CollapsibleTrigger render={<LinkButton className={IN_TEXT} aria-label={trigger === undefined ? `Развернуть ${what}` : undefined} />}>{trigger ?? EXPAND}</CollapsibleTrigger>
    </span>
  );

  // The float technique: while the clamp hides text the box is exactly its lines tall, so a zero-width float one line
  // shorter pushes the trigger, cleared below it, onto the last visible line.
  return (
    <Collapsible
      open={open}
      controller={controller}
      onOpenChange={(next, details) => {
        pressed.current = details.reason === "trigger-press";
        setOpen(next);
      }}
      // its state is ui-sdk's `data-open` / `data-closed` on the root, which a caller's text reads (app/run-page.tsx)
      render={(root) => <div {...root} data-slot="clamp" className={cn(open && "flex flex-col items-start gap-1", LINES[lines], className)} />}
    >
      {!open &&
        (lines === 1 ? (
          // one line: the text, then its trigger, in the order the eye and Tab read them
          <div className="flex">
            <div ref={box} className={ONE_LINE}>
              {children}
            </div>
            {hides && end("shrink-0")}
          </div>
        ) : (
          <div ref={box} className={cn("overflow-hidden", BOX)}>
            {hides && (
              <>
                <span aria-hidden="true" data-slot="clamp-spacer" className={cn("float-right", SPACER)} />
                {end("float-right clear-both")}
              </>
            )}
            {children}
          </div>
        ))}
      <CollapsiblePanel className="contents">
        <ScrollBox label={what} frameClassName="w-full" className="max-h-text-cap w-full overflow-y-auto rounded-sm outline-none [scrollbar-gutter:stable] focus-visible:ring-2 focus-visible:ring-ring">
          {children}
        </ScrollBox>
        <CollapsibleTrigger render={<LinkButton className={IN_TEXT} aria-label={`Свернуть ${what}`} />}>{COLLAPSE}</CollapsibleTrigger>
      </CollapsiblePanel>
    </Collapsible>
  );
}
