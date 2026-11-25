// A shortcut shown as `Kbd` (rules/ui → Conventions 11): shortcuts bind to the physical key, `event.code`, so the
// key is named from its code — the same cap in the Russian and the English layout. A product part: ui-sdk ships a
// shortcut only inside a tooltip or a menu item, and these caps name physical keys, not `mod+k` chords.
import type { ReactNode } from "react";

const LABELS: Record<string, string> = {
  Slash: "/",
  Escape: "Esc",
  Enter: "Enter",
  Space: "Пробел",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Backspace: "Backspace",
  Tab: "Tab",
  Home: "Home",
  End: "End",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

/** The cap of a physical key: «Slash» → «/», «KeyK» → «K», «Digit1» → «1». */
export const keyLabel = (code: string): string => LABELS[code] ?? code.replace(/^(Key|Digit|Numpad)/, "");

/** ui-sdk's name of a physical key, for its shortcuts and `aria-keyshortcuts`: «KeyJ» → «j», «Digit1» → «1»,
 * «Slash» → «/», a named key as it is («Escape», «ArrowLeft»). */
export function shortcutKey(code: string): string {
  const own = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(code);
  if (own) return (own[1] ?? own[2]).toLowerCase();
  return code === "Slash" ? "/" : code;
}

/** One key's cap: 16 px, radius 4, on the muted ground with a --rule edge, its label tabular in ink-2. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd data-slot="kbd" className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-rule bg-muted px-1 font-sans text-xs leading-none text-ink-2 tabular-nums">
      {children}
    </kbd>
  );
}

export function Keys({ codes }: { codes: readonly string[] }) {
  if (codes.length === 1) return <Kbd>{keyLabel(codes[0])}</Kbd>;
  return (
    <span data-slot="kbd-group" className="inline-flex items-center gap-0.5">
      {codes.map((code) => (
        <Kbd key={code}>{keyLabel(code)}</Kbd>
      ))}
    </span>
  );
}
