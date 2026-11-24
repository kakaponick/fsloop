// The kit's own controls, built on `@/ui`'s parts (rules/ui → Components 1–3; surfaces/shell.md → WORLD controls):
// inside the adaptive toolbar a kit button joins the toolbar's one Tab stop (`ToolbarButton`, its arrow keys);
// anywhere else it is `@/ui`'s `Button`. `trigger` makes it a popover's or a menu's trigger, the toolbar's member all
// the same. The checkbox is ui-sdk's, pencil when checked, because a selection is the operator's own.
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { ToolbarButton } from "@ui-sdk/react/toolbar";
import { CheckIcon, MinusIcon } from "lucide-react";
import { createContext, useContext, type ComponentProps, type MouseEvent, type ReactElement } from "react";
import { cn } from "@/lib/utils";
import { Button, CONTROL_FOCUS, type ButtonSize, type ButtonVariant } from "@/ui";

/** True inside the adaptive toolbar's line, where the kit's controls join its one Tab stop; false in its «…» popover. */
export const InToolbar = createContext(false);

export type KitButtonProps = Omit<ComponentProps<"button">, "className" | "onClick"> & {
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  /** A popover's or a menu's trigger part the button is drawn as. */
  trigger?: ReactElement<Record<string, unknown>>;
};

export function KitButton({ trigger, ...props }: KitButtonProps) {
  const join = useContext(InToolbar);
  const part = join ? <ToolbarButton render={trigger} /> : trigger;
  return <Button {...(props as ComponentProps<typeof Button>)} render={part} />;
}

/** The checkbox's look: a box in ink-3 at 3:1, filled with the pencil when checked or mixed. */
const CHECKBOX =
  "flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-muted-foreground bg-transparent text-primary-foreground data-[checked]:border-pencil data-[checked]:bg-pencil data-[indeterminate]:border-pencil data-[indeterminate]:bg-pencil [&_svg]:size-3.5";

export type KitCheckboxProps = Omit<ComponentProps<typeof Checkbox>, "className" | "render" | "children"> & {
  className?: string;
  /** False: no Tab stop of its own (a table row's box — the row is the stop, Space selects). */
  tabStop?: boolean;
};

export function KitCheckbox({ tabStop = true, className, ...props }: KitCheckboxProps) {
  return (
    <Checkbox {...props} render={tabStop ? undefined : <button type="button" tabIndex={-1} />} className={cn(CHECKBOX, CONTROL_FOCUS, className)}>
      <CheckboxIndicator className="flex items-center justify-center">{(state) => (state.indeterminate ? <MinusIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />)}</CheckboxIndicator>
    </Checkbox>
  );
}
