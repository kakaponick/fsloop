// The dialog (ui → Dialogs return focus, A dialog fits its viewport; ux 7) on ui-sdk's dialog: one layer, a title
// always, the body scrolling inside a height cap, the footer's actions at content width on the right. Escape, ✕ and
// the backdrop close it, and focus returns to its opener — the trigger, or the element `returnFocus` names. It is
// raised like every overlay over the dimmed page, and enters and leaves as every overlay does. While its rows run past
// the body's bottom, the cue of content past a box marks that edge. The toasts stay usable over it (ui-sdk's toast
// region is a persistent layer: a click, or F6 then Tab, reaches a failure's «Повторить»).
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { XIcon } from "lucide-react";
import { useRef, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CLOSE } from "./absent.tsx";
import { Button } from "./button.tsx";
import { ScrollBox } from "./overflow-cue.tsx";
import { OVERLAY, OVERLAY_MOTION } from "./overlay.ts";
import { Hint } from "./tooltip.tsx";

/** The page dimmed behind a modal: the overlay token, fading with the dialog. */
export const BACKDROP = "fixed inset-0 z-50 bg-overlay transition-opacity duration-(--duration-base) ease-(--ease) data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-(--duration-fast) motion-reduce:transition-none";

/** A dialog's box: raised, centred in the viewport at content height, never taller than its cap. */
export const DIALOG_BOX = cn(OVERLAY, OVERLAY_MOTION, "fixed inset-0 z-50 m-auto h-fit max-h-dialog-cap outline-none");

export interface AppDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The element that opens it; focus returns to it on close. */
  trigger?: ReactElement;
  /** The title asks or names the task: «Оценка для 12 находок». */
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** The actions, at content width, the main one last. */
  footer?: ReactNode;
  /** Where focus lands on close when no trigger opened it. */
  returnFocus?: () => HTMLElement | null | undefined;
  /** The body's `scroll-padding-top` where its rows stick a heading: the heading's exported pad
   * (`GROUP_HEADING.scrollPad`), so a row focused under it lands at its foot. */
  scrollPad?: string;
  className?: string;
}

export function AppDialog({ open, onOpenChange, trigger, title, description, children, footer, returnFocus, scrollPad, className }: AppDialogProps) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogBackdrop className={BACKDROP} />
      <DialogContent
        ref={box}
        // a field that took focus as it mounted (React's `autoFocus` writes no attribute ui-sdk could find) keeps it
        initialFocus={() => {
          const active = document.activeElement;
          return active instanceof HTMLElement && active !== box.current && box.current?.contains(active) ? active : null;
        }}
        finalFocus={returnFocus ? () => returnFocus() ?? undefined : undefined}
        className={cn(DIALOG_BOX, "flex w-full max-w-lg flex-col gap-3 p-4", className)}
      >
        <div className="flex flex-col gap-1 pr-8">
          <DialogTitle className="m-0 text-base font-semibold text-foreground">{title}</DialogTitle>
          {description && <DialogDescription className="m-0 text-sm text-ink-2">{description}</DialogDescription>}
        </div>
        {children && (
          // the stable gutter stands in the dialog's right padding, so the rows end where the footer and ✕ end
          // named as the dialog is: a body of plain rows is a tab stop of its own while it scrolls (critics craft-5)
          // `isolate`: a sticky heading's layer stays inside the scroller, so one at its foot never covers the cue (craft-2)
          <ScrollBox slot="dialog-body" label={title} cue={["bottom"]} frameClassName="-mx-4 flex min-h-0 flex-1 flex-col" className={cn("isolate min-h-0 flex-1 overflow-y-auto pr-px pl-4 [scrollbar-gutter:stable]", scrollPad)}>
            {children}
          </ScrollBox>
        )}
        {footer && <div className="flex justify-end gap-2">{footer}</div>}
        {/* Last in the focus order: the first focus lands on the dialog's own content, not on ✕ and its tooltip. */}
        <Hint label={CLOSE} keys={["Escape"]}>
          <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label={CLOSE} className="absolute top-3.5 right-2" />}>
            <XIcon aria-hidden="true" />
          </DialogClose>
        </Hint>
      </DialogContent>
    </Dialog>
  );
}
