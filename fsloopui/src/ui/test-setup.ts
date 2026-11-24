// The jsdom side of a component test: jest-dom matchers, cleanup between cases, and the browser APIs jsdom lacks
// that the library's primitives call (pointer capture, scrollIntoView, ResizeObserver, matchMedia, the popover API).
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
// core's behaviors ship only from its root (no entry exports them; docs/core.md imports them so): the one exception to
// Components 1's per-entry imports, beside flat-list.tsx's `definePrimitive` (cand-1)
import { prepareAnnouncements } from "@ui-sdk/core";
import { afterEach } from "vitest";
import { resetPrefsMemory } from "./storage.ts";

// A `waitFor` / `findBy` bound catches a hang, not a stopwatch (`tests 4`): the walks over the 723-finding run render
// in well under a second alone, but the suite runs 34 files at once and a re-render can pass 1 s, the library's
// default. The files' own explicit waits use 4 s too; every one sits within half the test's 10 s limit
// (vite.config.ts), so a wait that fails reports its own assertion before the test times out (src/app/waits.test.ts).
// The 5 s a whole test may take is checked apart, around every test of every file (src/ui/test-budget.ts).
configure({ asyncUtilTimeout: 4000 });

afterEach(() => {
  cleanup();
  resetPrefsMemory();
  try {
    window.localStorage.clear();
  } catch {
    // storage may be blocked in a case on purpose
  }
});

const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
proto.hasPointerCapture ??= () => false;
proto.setPointerCapture ??= () => {};
proto.releasePointerCapture ??= () => {};
proto.scrollIntoView ??= () => {};

// ui-sdk's popups (popover, menu, tooltip, dialog) sit in the top layer, which jsdom lacks: these let them open and
// close, nothing more — placement and the top layer are a real browser's to check (ui-sdk references/testing.md →
// jsdom). Assigned, not `??=`: jsdom has some of them without the parts that matter.
proto.showPopover = () => {};
proto.hidePopover = () => {};
(window.Element.prototype as unknown as Record<string, unknown>).getAnimations = () => [];
document.head.append(Object.assign(document.createElement("style"), { textContent: "[popover] { display: block !important }" }));

// ui-sdk speaks through two live regions of its own at the end of the body (a tooltip or the toaster creates them):
// a `status` and an `alert`. They are made here, once per file, and kept out of the accessibility tree a test queries,
// so «the» status or alert of a view is the view's own; a test of an announcement reads `[data-ui-sdk-announcer]`.
prepareAnnouncements(document);
for (const region of document.querySelectorAll("[data-ui-sdk-announcer]")) region.setAttribute("aria-hidden", "true");

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const w = window as unknown as Record<string, unknown>;
w.ResizeObserver ??= NoopResizeObserver;
w.matchMedia ??= (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});
