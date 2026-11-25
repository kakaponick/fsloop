// The room a row's line has, for a test in jsdom, which lays nothing out (tests: the browser's measures are a seam):
// every row's line box (`data-slot=list-line`) is `width` px wide in the xs face, and the canvas a line measures its
// text by draws it at `textWidth`'s estimate — the one estimate a test then sums the drawn line by. jsdom computes no
// font of its own (every box reads 16 px «monospace»), so the line's face is given here: the plain face and the mono
// face of its code by two names. Returns the restore.
import { vi } from "vitest";
import { textWidth } from "../app/layout-testing.ts";

const PLAIN = "Plain-Test";
const MONO = "Mono-Test";

export function lineRoom(width: number): () => void {
  const isLine = (el: Element) => el instanceof HTMLElement && el.dataset.slot === "list-line";
  const box = vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
    return isLine(this) ? width : 0;
  });
  const own = window.getComputedStyle.bind(window);
  const face = { fontStyle: "normal", fontWeight: "400", fontSize: "12px", fontFamily: PLAIN, getPropertyValue: (name: string) => (name === "--font-mono" ? MONO : "") } as unknown as CSSStyleDeclaration;
  const style = vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => (isLine(el) ? face : own(el, pseudo)));
  const context = {
    font: "",
    measureText(text: string) {
      const size = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 12);
      return { width: textWidth(text, { size, mono: this.font.includes(MONO) }) };
    },
  };
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => context) as unknown as HTMLCanvasElement["getContext"]);
  return () => {
    box.mockRestore();
    style.mockRestore();
    canvas.mockRestore();
  };
}

/** The width a row's line draws at that estimate: each run of its text in xs, the code in mono. */
export function drawnWidth(line: Element): number {
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  let width = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) width += textWidth(node.textContent ?? "", { size: 12, mono: !!node.parentElement?.closest("code") });
  return width;
}
