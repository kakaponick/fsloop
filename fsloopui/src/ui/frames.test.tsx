// @vitest-environment jsdom
import "./test-setup.ts";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { frameCounter, FrameStrip, THUMB, WHEEL_GESTURE_GAP, type Frame } from "./frames.tsx";
import { observeResizes } from "./resize-testing.ts";
import { renderUi } from "./test-utils.tsx";

// The production shape: 8 frames of a run, each about 104 kB on disk (common.md → Map).
const frames: Frame[] = Array.from({ length: 8 }, (_, i) => ({ src: `/api/frame/p1-final-${i}.png`, name: `p1-final-${i}.png` }));

const title = () => screen.getByRole("dialog").querySelector('[data-slot="dialog-title"]')?.textContent;

/** The stage as a browser lays it out: 900 px wide, each frame a slide of its width in a row; the scroll area measures
 * on observe. jsdom lays nothing out, and ui-sdk's carousel pages by the slides' places. */
function stageLayout() {
  const W = 900;
  const stage = () => document.querySelector<HTMLElement>("[data-slot=frame-stage]");
  const at = (el: HTMLElement) => [...(el.parentElement?.children ?? [])].indexOf(el);
  const sized = (el: HTMLElement) => el.dataset.slot === "frame-stage" || el.dataset.slot === "carousel-item";
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return sized(this) ? W : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return sized(this) ? W : 0;
  });
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.slot === "frame-stage" ? W * frames.length : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.slot === "carousel-item" ? at(this) * W : 0;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const x = this.dataset.slot === "carousel-item" ? at(this) * W - (stage()?.scrollLeft ?? 0) : 0;
    const width = sized(this) ? W : 0;
    return { x, left: x, right: x + width, width, y: 0, top: 0, bottom: 600, height: 600, toJSON: () => ({}) } as DOMRect;
  });
  return observeResizes();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("frames", () => {
  test("p2-assess-critic-improve#improve-17: ←/→ are named only where they act — the stage and the viewer's description —, never on ‹ ›, which a key does not step while focus is on them", async () => {
    stageLayout();
    const user = userEvent.setup({ delay: null });
    renderUi(<FrameStrip frames={frames} />);
    await user.click(screen.getByRole("button", { name: "Открыть кадр p1-final-2.png" }));
    const dialog = screen.getByRole("dialog");
    for (const name of ["Предыдущий кадр", "Следующий кадр"]) expect(within(dialog).getByRole("button", { name })).not.toHaveAttribute("aria-keyshortcuts");
    expect(dialog.querySelector("[data-slot=frame-stage]")).toHaveAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
    expect(dialog).toHaveAccessibleDescription("← и → или колесо листают кадры, Esc закрывает просмотр");
  });

  test("p2-fix-critic-ui-sdk#code-8: the viewer's stage is ui-sdk's carousel — each frame a slide named by its place, only the open one in view; ←/→ on the stage step it; Next at the end stays focusable, disabled", async () => {
    const { report } = stageLayout();
    const user = userEvent.setup({ delay: null });
    renderUi(<FrameStrip frames={frames} />);
    await user.click(screen.getByRole("button", { name: "Открыть кадр p1-final-6.png" }));
    report();
    const dialog = screen.getByRole("dialog");
    const carousel = within(dialog).getByRole("region", { name: "Кадры" });
    // described in the interface's language, not the library's English «carousel» and «slide»
    expect(carousel).toHaveAttribute("aria-roledescription", "карусель");
    const slides = within(carousel).getAllByRole("group", { hidden: true });
    for (const slide of slides) expect(slide).toHaveAttribute("aria-roledescription", "кадр");
    expect(slides.map((s) => s.getAttribute("aria-label"))).toEqual(frames.map((_, i) => frameCounter(i, frames.length)));
    await waitFor(() => expect(slides.filter((s) => s.hasAttribute("data-in-view")).map((s) => s.getAttribute("aria-label"))).toEqual(["7 из 8 кадров"]));
    expect(within(slides[6]).getByRole("img", { name: "Кадр p1-final-6.png" })).toBeInTheDocument();

    expect(dialog.querySelector("[data-slot=frame-stage]")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(title()).toBe("p1-final-7.png"));
    const next = screen.getByRole("button", { name: "Следующий кадр" });
    await waitFor(() => expect(next).toHaveAttribute("data-disabled"));
    expect(next).toHaveAttribute("aria-disabled", "true");
    next.focus();
    await user.click(next);
    expect(next).toHaveFocus();
    expect(title()).toBe("p1-final-7.png");
    await user.click(screen.getByRole("button", { name: "Предыдущий кадр" }));
    await waitFor(() => expect(title()).toBe("p1-final-6.png"));
  });

  test("a thumbnail reserves its box before the image loads", () => {
    renderUi(<FrameStrip frames={frames} />);
    const thumbs = screen.getAllByRole("button", { name: /^Открыть кадр / });
    expect(thumbs).toHaveLength(8);
    for (const thumb of thumbs) {
      expect(thumb).toHaveClass("h-thumb-h", "w-thumb-w", "shrink-0");
      const img = thumb.querySelector("img")!;
      expect(img).toHaveAttribute("width", String(THUMB.width));
      expect(img).toHaveAttribute("height", String(THUMB.height));
      expect(img).toHaveAttribute("loading", "lazy");
    }
  });

  test("the viewer opens over the page named by its file and steps by ‹ ›, ←/→ and the wheel, stopping at the ends", async () => {
    let t = 1000;
    const { report } = stageLayout();
    const user = userEvent.setup();
    renderUi(<FrameStrip frames={frames} now={() => t} />);
    await user.click(screen.getByRole("button", { name: "Открыть кадр p1-final-0.png" }));
    report();
    expect(title()).toBe("p1-final-0.png");
    expect(screen.getByRole("dialog")).toHaveTextContent("1 из 8 кадров");
    expect([frameCounter(0, 2), frameCounter(2, 21), frameCounter(0, 1)]).toEqual(["1 из 2 кадров", "3 из 21 кадра", "1 из 1 кадра"]);
    expect(screen.getByRole("dialog").querySelector('[data-slot="frame-stage"]')).toHaveFocus();
    expect(screen.getByRole("dialog").querySelector('[data-slot="frame-stage"]')).toHaveClass("h-stage-h", "w-stage-w");

    await user.keyboard("{ArrowRight}");
    expect(title()).toBe("p1-final-1.png");

    const stage = screen.getByRole("dialog").querySelector('[data-slot="frame-stage"]')!;
    fireEvent.wheel(stage, { deltaY: 120 });
    fireEvent.wheel(stage, { deltaY: 120 });
    expect(title()).toBe("p1-final-2.png");
    t += WHEEL_GESTURE_GAP + 1;
    fireEvent.wheel(stage, { deltaY: 120 });
    expect(title()).toBe("p1-final-3.png");
    t += WHEEL_GESTURE_GAP + 1;
    fireEvent.wheel(stage, { deltaY: -80 });
    expect(title()).toBe("p1-final-2.png");

    await user.click(screen.getByRole("button", { name: "Предыдущий кадр" }));
    await user.click(screen.getByRole("button", { name: "Предыдущий кадр" }));
    await user.click(screen.getByRole("button", { name: "Предыдущий кадр" }));
    expect(title()).toBe("p1-final-0.png");
    expect(screen.getByRole("button", { name: "Предыдущий кадр" })).toHaveAttribute("aria-disabled", "true");

    for (let i = 0; i < 9; i++) await user.click(screen.getByRole("button", { name: "Следующий кадр" }));
    expect(title()).toBe("p1-final-7.png");
    expect(screen.getByRole("dialog")).toHaveTextContent("8 из 8 кадров");
  });

  test("Escape closes the viewer and focus returns to the thumbnail that opened it", async () => {
    const user = userEvent.setup();
    renderUi(<FrameStrip frames={frames} />);
    const thumb = screen.getByRole("button", { name: "Открыть кадр p1-final-3.png" });
    await user.click(thumb);
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(thumb).toHaveFocus();
  });

  test("past the limit, «ещё N кадров» opens the viewer on the first frame it hides", async () => {
    const user = userEvent.setup();
    renderUi(<FrameStrip frames={frames} limit={5} />);
    expect(screen.getAllByRole("button", { name: /^Открыть кадр / })).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "ещё 3 кадра" }));
    expect(title()).toBe("p1-final-5.png");
  });
});
