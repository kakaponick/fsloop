// Tooltips (ui → Tooltip, Glossary) on ui-sdk's tooltip: plain text only, one of three — an icon-only control's name
// (at most three words, its shortcut as `Kbd`), a blocked action's reason, or a glossary on a term's dotted label. A
// glossary is bounded: at most 8 entries, each «value — meaning» at most 80 characters. The tooltip is raised like
// every overlay, never an ink ground; tooltips group without a provider, so a second one opens at once.
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip";
import type { ReactElement } from "react";
import type { StateEntry } from "../../shared/states.ts";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS } from "./button.tsx";
import { Kbd, keyLabel, shortcutKey } from "./kbd.tsx";
import { OVERLAY, OVERLAY_MOTION } from "./overlay.ts";

/** How long the pointer rests on a trigger before its tooltip opens; focus opens it at once. */
export const HINT_DELAY = 300;

const TIP = cn(OVERLAY, OVERLAY_MOTION, "z-50 max-w-xs px-2 py-1 text-xs data-[instant]:transition-none");

// A tooltip stays in the page while closed, to name its trigger: kept in place, its text would join the text of the
// label or cell it sits in (a fact's label, a column header). Inside a dialog or a menu it stays with its parent.
const tipHost = () => (typeof document === "undefined" ? undefined : document.body);

export interface HintProps {
  /** The control's name: a verb and its object, or the noun of what it opens. */
  label: string;
  /** Its shortcut, as physical key codes. */
  keys?: readonly string[];
  /** Where it opens: above the control unless said — below where what stands above the control is what the control
   * answers (the verdict toggles under «Ваша оценка»; craft-5). */
  side?: "top" | "bottom";
  /** A control with a text label that runs now: no reason to give, the tooltip stays shut, and the control keeps its
   * element (and its focus) as its state turns. */
  disabled?: boolean;
  /** The control itself: it takes the tooltip's trigger props and forwards them to its element. */
  children: ReactElement;
}

/** The name of an icon-only control, or a blocked action's reason. Its keys go through the tooltip's `shortcut`: the
 * trigger names them in `aria-keyshortcuts` — several keys as alternatives — and their caps are hidden from screen
 * readers; the caps are the product's own (`keyLabel`), since ui-sdk formats ← as «Left». */
export function Hint({ label, keys = [], side = "top", disabled = false, children }: HintProps) {
  return (
    <Tooltip delay={HINT_DELAY} container={tipHost()} disabled={disabled} shortcut={keys.length > 0 ? keys.map(shortcutKey).join(" ") : undefined}>
      <TooltipTrigger render={children} />
      <TooltipContent side={side} sideOffset={6} className={cn(TIP, "flex items-center gap-1.5")}>
        {label}
        {keys.length > 0 && (
          <TooltipShortcut
            render={(props) => (
              <span {...props} className="inline-flex items-center gap-0.5">
                {keys.map((code) => (
                  <Kbd key={code}>{keyLabel(code)}</Kbd>
                ))}
              </span>
            )}
          />
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export const GLOSSARY_MAX_ENTRIES = 8;
export const GLOSSARY_MAX_LINE = 80;

export interface GlossaryEntry {
  value: string;
  meaning: string;
}

/** The glossary's lines, «value — meaning»; throws when a bound is broken, so a test over a glossary pins both. */
export function glossaryLines(entries: readonly GlossaryEntry[]): string[] {
  if (entries.length > GLOSSARY_MAX_ENTRIES) throw new Error(`glossary: ${entries.length} entries, at most ${GLOSSARY_MAX_ENTRIES}`);
  return entries.map(({ value, meaning }) => {
    const line = `${value} — ${meaning}`;
    if (line.length > GLOSSARY_MAX_LINE) throw new Error(`glossary: «${line}» is ${line.length} characters, at most ${GLOSSARY_MAX_LINE}`);
    return line;
  });
}

/** A glossary from a shared state map: the listed values, in the given order, with the map's words and meanings. */
export function glossaryFrom<K extends string>(map: Record<K, Pick<StateEntry, "compact" | "meaning">>, keys: readonly K[]): GlossaryEntry[] {
  return keys.map((key) => ({ value: map[key].compact, meaning: map[key].meaning }));
}

export interface GlossaryTooltipProps {
  /** The term as the header shows it, with a dotted underline. */
  term: string;
  entries: readonly GlossaryEntry[];
  /** The trigger's name for a screen reader where pressing it acts — a glossary header's sort, «Сортировать: <term>»
   * (improve-18); none — the term names it. */
  label?: string;
  className?: string;
}

export function GlossaryTooltip({ term, entries, label, className }: GlossaryTooltipProps) {
  const lines = glossaryLines(entries);
  return (
    // a press on a term asks for its meaning: it keeps the glossary open (design-8)
    <Tooltip delay={HINT_DELAY} container={tipHost()} closeOnPress={false}>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            data-slot="glossary-term"
            className={cn("cursor-help rounded-sm underline decoration-muted-foreground decoration-dotted underline-offset-4", CONTROL_FOCUS, className)}
          />
        }
      >
        {term}
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className={cn(TIP, "flex flex-col items-start gap-1")}>
        {lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}
