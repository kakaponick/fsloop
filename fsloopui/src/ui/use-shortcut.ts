// The shortcut hook (rules/ui → Conventions 11; ui → Keyboard) on ui-sdk's shortcuts: the library pauses a page
// shortcut while a modal is open, keeps plain keys out of text fields and runs once per press. A shortcut is named by
// its physical key, `event.code`, so it works in the Russian layout: ui-sdk matches a letter or a digit by its physical
// key itself, but not «/» (key «.», code Slash in the Russian layout) — any other key takes the code path below.
import { registerShortcut } from "@ui-sdk/react/shortcuts";
import { useEffect, useRef } from "react";
import { shortcutKey } from "./kbd.tsx";

const TEXT_INPUTS = new Set(["text", "search", "email", "url", "tel", "password", "number", "date", "datetime-local", "month", "time", "week"]);

/** True when the key goes to a field the user types in. */
export function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return TEXT_INPUTS.has(target.type);
  const role = target.getAttribute("role");
  return role === "textbox" || role === "combobox" || role === "searchbox";
}

/** The press being dispatched, seen in the capture phase, before ui-sdk's listener reads a shortcut's keys. */
let pressed: KeyboardEvent | null = null;
if (typeof window !== "undefined") window.addEventListener("keydown", (event) => (pressed = event), { capture: true });

/** ui-sdk's keys for a physical code: a letter or a digit as the library matches it, by physical key; any other key as
 * the character the current press of that code types, read on every press, so it matches in every layout. */
function shortcutKeys(code: string): string | (() => string | null) {
  if (/^(?:Key[A-Z]|Digit[0-9])$/.test(code)) return shortcutKey(code);
  return () => (pressed?.code === code && pressed.key.length === 1 ? pressed.key : null);
}

export interface ShortcutOptions {
  /** Off: the shortcut is not bound. */
  enabled?: boolean;
}

/** Calls `handler` when the key with `code` is pressed: outside a text field, under no modal, once per press, with no
 * Ctrl, Alt or ⌘ held. ui-sdk marks the press handled. */
export function useShortcut(code: string, handler: (event: KeyboardEvent) => void, { enabled = true }: ShortcutOptions = {}): void {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    return registerShortcut(shortcutKeys(code), (event) => latest.current(event));
  }, [code, enabled]);
}
