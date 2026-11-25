// A change a screen reader hears without focus moving (code-11, code-12): the words go to ui-sdk's shared live region
// through `announce` (docs/core.md → Announcements), and the text on screen stays plain. `announce` ships from
// `@ui-sdk/core`'s root alone, as `prepareAnnouncements` does (rules/ui → Components 1).
import { announce } from "@ui-sdk/core";
import { useEffect, useRef } from "react";

/** Announces `text` each time it changes to words; what it reads on first render is already on screen, unannounced,
 * as a live region's first content is. */
export function useAnnounce(text: string | null | undefined): void {
  const last = useRef(text);
  useEffect(() => {
    if (text === last.current) return;
    last.current = text;
    if (text) announce(text);
  }, [text]);
}
