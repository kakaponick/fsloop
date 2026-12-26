// The product's button (rules/ui → Components 1–3; surfaces/shell.md → WORLD controls) on ui-sdk's button, styled
// from the theme: ghost by default — ink-2, muted on hover —, outline as the secondary, primary — the pencil fill —
// only for the operator's own commit. Controls are 28 px inline and in toolbars, 32 px in a dialog's footer; `none`
// leaves the box to a caller that sizes it by a token (a frame's thumbnail). A `disabled` button is the blocked action
// (ui → Blocked action): ui-sdk keeps it focusable (`focusableWhenDisabled`), marks it `data-disabled` and ignores its
// presses, so no call site guards its own click (code-15). An `onClick` that returns a Promise keeps it pending.
import { Button as Base } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A focused part's outline, hidden and never removed: forced colours paint no shadow and no ground, and there it is the
 * focus — on focus alone, or every control would wear one (craft-30). By itself for a part that shows its focus its own
 * way: a field's border, a handle's hairline, the frame viewer's stage. */
export const FOCUS_OUTLINE = "focus-visible:outline-hidden";
/** Focus on every control: the ring in --ring, drawn only for the keyboard, over that outline. */
export const CONTROL_FOCUS = `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`;
/** The same ring inside the control's own box, where what holds it cuts at its edge: a tab, the held strip. */
export const CONTROL_FOCUS_INSET = `${CONTROL_FOCUS} focus-visible:ring-inset focus-visible:-outline-offset-2`;

const VARIANT = {
  ghost: "text-ink-2 hover:bg-muted hover:text-foreground",
  outline: "border border-border text-foreground hover:bg-muted",
  primary: "bg-pencil text-primary-foreground hover:bg-pencil/90",
  /** A table header's sort control: the header's own ink-3, ink-1 on hover, no ground (code-46). */
  header: "rounded-sm text-muted-foreground hover:text-foreground [&_svg]:size-3.5",
} as const;

const SIZE = {
  xs: "h-6 gap-1 px-1.5 text-xs [&_svg]:size-3.5",
  sm: "h-7 gap-1.5 px-2.5 text-sm [&_svg]:size-4",
  md: "h-8 gap-1.5 px-3 text-sm [&_svg]:size-4",
  "icon-xs": "size-6 [&_svg]:size-3.5",
  "icon-sm": "size-7 [&_svg]:size-4",
  icon: "size-8 [&_svg]:size-4",
  none: "",
} as const;

export type ButtonVariant = keyof typeof VARIANT;
export type ButtonSize = keyof typeof SIZE;

export type ButtonProps = ComponentProps<typeof Base> & { variant?: ButtonVariant; size?: ButtonSize; className?: string };

export function Button({ variant = "ghost", size = "sm", className, focusableWhenDisabled = true, ...props }: ButtonProps) {
  return (
    <Base
      data-variant={variant}
      focusableWhenDisabled={focusableWhenDisabled}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md font-normal whitespace-nowrap transition-colors duration-(--duration-fast) ease-(--ease) select-none motion-reduce:transition-none [&_svg]:shrink-0",
        "aria-disabled:cursor-default aria-disabled:opacity-50 data-[disabled]:cursor-default data-[disabled]:opacity-50",
        CONTROL_FOCUS,
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...props}
    />
  );
}
