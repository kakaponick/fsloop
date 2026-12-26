// Frames (rules/ui → Layout 7; ui → Wheel): a thumbnail reserves its box before the image loads, so the list never
// shifts; a frame opens in a viewer over the page — ui-sdk's dialog — named by its file, and steps through the set on
// ui-sdk's carousel by ‹ ›, ←/→ on the stage and the wheel — one step per gesture, stopping at the ends; Escape closes
// it and focus returns to the thumbnail.
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, CarouselViewport, createCarouselController } from "@ui-sdk/react/carousel";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { useRef, useState, type WheelEvent } from "react";
import { count, NOUNS, num, ofCount } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { Button, FOCUS_OUTLINE } from "./button.tsx";
import { CLOSE } from "./absent.tsx";
import { BACKDROP, DIALOG_BOX } from "./dialog.tsx";
import { Hint } from "./tooltip.tsx";

export interface Frame {
  /** The image's address. */
  src: string;
  /** The file's name: «p1-final-shell.png». */
  name: string;
}

/** A wheel gesture ends after this pause; the next event starts a new step. */
export const WHEEL_GESTURE_GAP = 200;

/** The thumbnail's box is fixed by the theme's tokens before the image loads: 118 × 74 px. */
export const THUMB = { width: 118, height: 74 } as const;

/** The viewer's stage, for assistive technology: the set it steps through, what it is, and what each slide is. */
const FRAMES = "Кадры";
const CAROUSEL_ROLE = "карусель";
const SLIDE_ROLE = "кадр";

/** The viewer's place in the set — its counter and each slide's name: «1 из 2 кадров», «3 из 21 кадра» — the noun
 * genitive after «из». */
export const frameCounter = (at: number, total: number): string => `${num(at + 1)} ${ofCount(total, NOUNS.frame)}`;

export interface FrameThumbProps {
  frame: Frame;
  onOpen: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}

export function FrameThumb({ frame, onOpen, ref }: FrameThumbProps) {
  return (
    <Button
      ref={ref}
      variant="outline"
      size="none"
      data-slot="frame-thumb"
      aria-label={`Открыть кадр ${frame.name}`}
      className="h-thumb-h w-thumb-w cursor-zoom-in overflow-hidden rounded-sm bg-muted p-0"
      onClick={onOpen}
    >
      <img src={frame.src} alt="" width={THUMB.width} height={THUMB.height} loading="lazy" decoding="async" className="size-full object-cover object-top" />
    </Button>
  );
}

export interface FrameViewerProps {
  frames: readonly Frame[];
  /** The open frame, or null when the viewer is closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /** Where focus lands on close: the thumbnail that opened the frame. */
  returnFocus?: () => HTMLElement | null | undefined;
  /** The clock of the wheel's gesture; a test passes its own. */
  now?: () => number;
}

export function FrameViewer({ frames, index, onIndexChange, returnFocus, now = () => performance.now() }: FrameViewerProps) {
  const lastWheel = useRef(Number.NEGATIVE_INFINITY);
  const stage = useRef<HTMLDivElement>(null);
  const [carousel] = useState(createCarouselController);
  const open = index !== null && frames.length > 0;
  const at = Math.min(Math.max(index ?? 0, 0), Math.max(frames.length - 1, 0));
  const frame = frames[at];
  // one gesture, one step (ui → Wheel): the carousel's own wheel scrolling is off (`drag={false}`), the wheel pages it
  const onWheel = (event: WheelEvent) => {
    const t = now();
    const fresh = t - lastWheel.current > WHEEL_GESTURE_GAP;
    lastWheel.current = t;
    const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    if (fresh && delta !== 0) void (delta > 0 ? carousel.next() : carousel.previous());
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onIndexChange(null)}>
      <DialogBackdrop className={BACKDROP} />
      {frame && (
        <DialogContent
          data-slot="frame-viewer"
          initialFocus={() => stage.current ?? undefined}
          finalFocus={returnFocus ? () => returnFocus() ?? undefined : undefined}
          className={cn(DIALOG_BOX, "flex w-fit max-w-none flex-col gap-2 p-3")}
        >
          <div className="flex items-center gap-3">
            <DialogTitle className="m-0 min-w-0 truncate font-mono text-xs font-normal text-foreground">{frame.name}</DialogTitle>
            <span className="text-xs text-muted-foreground tabular-nums">{frameCounter(at, frames.length)}</span>
            <DialogDescription className="sr-only">← и → или колесо листают кадры, Esc закрывает просмотр</DialogDescription>
            <Hint label={CLOSE} keys={["Escape"]}>
              <DialogClose render={<Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={CLOSE} />}>
                <XIcon aria-hidden="true" />
              </DialogClose>
            </Hint>
          </div>
          <Carousel
            aria-label={FRAMES}
            controller={carousel}
            drag={false}
            page={at + 1}
            onPageChange={(page) => onIndexChange(page - 1)}
            className="flex items-center gap-2"
            // ui-sdk describes its parts in English («carousel», «slide»); the interface is Russian (rules/ui → Copy 1)
            render={(root) => <div {...root} aria-roledescription={CAROUSEL_ROLE} />}
          >
            {/* ‹ › name no key: ←/→ act on the stage, which says so (improve-17) */}
            <Hint label="Предыдущий кадр">
              <CarouselPrevious render={<Button variant="outline" size="icon" aria-label="Предыдущий кадр" />}>
                <ChevronLeftIcon aria-hidden="true" />
              </CarouselPrevious>
            </Hint>
            <CarouselViewport
              ref={stage}
              aria-keyshortcuts="ArrowLeft ArrowRight"
              onWheel={onWheel}
              className={cn("h-stage-h w-stage-w rounded-md bg-muted [scrollbar-width:none]", FOCUS_OUTLINE)}
              render={(part) => <div {...part} data-slot="frame-stage" />}
            >
              <CarouselContent className="size-full">
                {frames.map((f, i) => (
                  <CarouselItem
                    key={f.src}
                    aria-label={frameCounter(i, frames.length)}
                    className="flex size-full basis-full items-center justify-center"
                    render={(slide) => <div {...slide} aria-roledescription={SLIDE_ROLE} />}
                  >
                    {/* the open frame and its neighbours: a step slides from one drawn frame to the next */}
                    {Math.abs(i - at) <= 1 && <img src={f.src} alt={`Кадр ${f.name}`} className="max-h-full max-w-full object-contain" />}
                  </CarouselItem>
                ))}
              </CarouselContent>
            </CarouselViewport>
            <Hint label="Следующий кадр">
              <CarouselNext render={<Button variant="outline" size="icon" aria-label="Следующий кадр" />}>
                <ChevronRightIcon aria-hidden="true" />
              </CarouselNext>
            </Hint>
          </Carousel>
        </DialogContent>
      )}
    </Dialog>
  );
}

export interface FrameStripProps {
  frames: readonly Frame[];
  /** Thumbnails shown before «ещё N»; the viewer steps through every frame. */
  limit?: number;
  now?: () => number;
  className?: string;
}

/** A finding's or a report's frames: thumbnails in reserved boxes, «ещё N кадров» past the limit, one viewer. */
export function FrameStrip({ frames, limit = 16, now, className }: FrameStripProps) {
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const thumbs = useRef(new Map<number, HTMLButtonElement>());
  const more = useRef<HTMLButtonElement>(null);
  const shown = frames.slice(0, limit);
  const rest = frames.length - shown.length;
  const openAt = (i: number, from: HTMLElement | null) => {
    opener.current = from;
    setOpen(i);
  };
  return (
    <div data-slot="frame-strip" className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {shown.map((frame, i) => (
        <FrameThumb
          key={frame.src}
          frame={frame}
          ref={(el) => {
            if (el) thumbs.current.set(i, el);
            else thumbs.current.delete(i);
          }}
          onOpen={() => openAt(i, thumbs.current.get(i) ?? null)}
        />
      ))}
      {rest > 0 && (
        <Button ref={more} variant="outline" size="none" className="h-thumb-h px-3 text-sm" onClick={() => openAt(limit, more.current)}>
          ещё {count(rest, NOUNS.frame)}
        </Button>
      )}
      <FrameViewer frames={frames} index={open} onIndexChange={setOpen} now={now} returnFocus={() => opener.current} />
    </div>
  );
}
