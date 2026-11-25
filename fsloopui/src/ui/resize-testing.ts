// A browser's resize observer, asked of jsdom: it reports each box once on observe and on every resize after it, so a
// scroll box (ui-sdk's scroll area, `ScrollBox`) measures what it holds. jsdom lays nothing out, so a test sets the
// sizes and calls `report()` where a browser would report: after a render that changed a box.
import { act } from "@testing-library/react";
import { vi } from "vitest";

interface Watch {
  callback: ResizeObserverCallback;
  boxes: Set<Element>;
}

/** Stubs `ResizeObserver` for the rest of the test (undone by `vi.unstubAllGlobals()`); `report()` tells every
 * observer still observing of each of its boxes. */
export function observeResizes(): { report: () => void } {
  const live = new Set<Watch>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private watch: Watch;
      constructor(callback: ResizeObserverCallback) {
        this.watch = { callback, boxes: new Set() };
      }
      observe(el: Element) {
        this.watch.boxes.add(el);
        live.add(this.watch);
      }
      unobserve(el: Element) {
        this.watch.boxes.delete(el);
      }
      disconnect() {
        this.watch.boxes.clear();
        live.delete(this.watch);
      }
    },
  );
  const report = () =>
    act(() => {
      for (const watch of [...live]) {
        const entries = [...watch.boxes].map((target) => ({ target, contentRect: target.getBoundingClientRect() }) as unknown as ResizeObserverEntry);
        if (entries.length > 0) watch.callback(entries, {} as ResizeObserver);
      }
    });
  return { report };
}
