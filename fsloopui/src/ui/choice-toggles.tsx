// The choice toggles (ui → Tooltip; rules/ui → Conventions 11): one small set of words to pick one of — the user's
// verdict, a report's severity filter — on ui-sdk's toggle group: one Tab stop, ←/→ move between the choices without
// pressing, Enter or Space presses. The pressed one is the operator's own, so it is pencil — the pencil fill with
// on-pencil text (common.md → Design conventions «The operator's own, in pencil»). A choice with a key shows its cap
// in that toggle's own tooltip, opened by its own hover and focus — the tooltip's words the group's `keyHint`, a verb
// and its object («Оценить клавишей»). The tooltip opens below the toggles: what stands above them — a heading and
// the line the choice answers («Ваша оценка», «Оценки ещё нет — …») — stays in view while the hint is read (craft-5).
import { Toggle, ToggleGroup } from "@ui-sdk/react/toggle";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS } from "./button.tsx";
import { Hint } from "./tooltip.tsx";

export interface Choice<V extends string> {
  value: V;
  label: ReactNode;
  /** The physical key that makes this choice (`event.code`), shown as its cap in the toggle's tooltip. */
  keyCode?: string;
}

export interface ChoiceTogglesProps<V extends string> {
  /** The group's name for a screen reader: what is chosen. */
  label: string;
  /** The pressed choice; null when none is. */
  value: V | null;
  choices: readonly Choice<V>[];
  /** Every press, the pressed choice's own included: choosing it again is a choice too (a verdict saves its note). */
  onChoose: (value: V) => void;
  /** The tooltip's words before a choice's key cap; the choices with a key take it. */
  keyHint?: string;
  className?: string;
}

/** A 28 px outline toggle; pressed, the pencil fill and its on-pencil text, its hover included. */
const TOGGLE = cn(
  "inline-flex h-7 cursor-pointer items-center rounded-md border border-border px-2.5 text-sm font-normal text-ink-2 transition-colors duration-(--duration-fast) ease-(--ease) hover:bg-muted hover:text-foreground motion-reduce:transition-none",
  "data-[pressed]:border-pencil data-[pressed]:bg-pencil data-[pressed]:text-primary-foreground data-[pressed]:hover:bg-pencil data-[pressed]:hover:text-primary-foreground",
  CONTROL_FOCUS,
);

export function ChoiceToggles<V extends string>({ label, value, choices, onChoose, keyHint, className }: ChoiceTogglesProps<V>) {
  return (
    <ToggleGroup
      aria-label={label}
      value={value === null ? [] : [value]}
      // one value at a time: pressing the pressed one again clears the group's value — that press is a choice of it
      onValueChange={(next) => {
        const chosen = (next[0] ?? value) as V | null;
        if (chosen) onChoose(chosen);
      }}
      className={cn("flex flex-wrap gap-1", className)}
    >
      {choices.map((c) => {
        const item = (
          <Toggle key={c.value} value={c.value} className={TOGGLE}>
            {c.label}
          </Toggle>
        );
        return c.keyCode && keyHint ? (
          <Hint key={c.value} label={keyHint} keys={[c.keyCode]} side="bottom">
            {item}
          </Hint>
        ) : (
          item
        );
      })}
    </ToggleGroup>
  );
}
