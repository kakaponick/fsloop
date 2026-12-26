// @vitest-environment jsdom
import "./test-setup.ts";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { THRESHOLDS } from "../../shared/liveness.ts";
import { applyStylesheet } from "../app/layout-testing.ts";
import { EDGE_MS, FOCUS_ROW, FOCUS_TREE_ROW, markProps, OPEN_FRAME, OwnMark, useEdgeMarks } from "./marks.tsx";
import { forceColours } from "./forced-colours-testing.ts";
import { drawnShadows, LIGHT } from "./test-marks.ts";

interface Row {
  key: string;
  state: string;
  note: string;
}

const id = (r: Row) => r.key;
/** The view's own sign: what a change of the run moves. Here the note is the user's, not the run's. */
const sign = (r: Row) => r.state;

/** Every product source but the tests and their helpers, by its path under src/. */
const src = join(__dirname, "..");
const sources = (readdirSync(src, { recursive: true }) as string[])
  .map((f) => f.replace(/\\/g, "/"))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/(?:^|\/)test-[^/]*$/.test(f))
  .map((file) => ({ file, text: readFileSync(join(src, file), "utf8").replace(/\r\n/g, "\n") }));
const others = sources.filter(({ file }) => file !== "ui/marks.tsx");

describe("the edge mark (rules/ui → Conventions 9): one hook for every live list", () => {
  test("the first read marks nothing; a change the view's sign sees marks its row until «the last minutes» pass", () => {
    const rows: Row[] = [
      { key: "a", state: "ready", note: "" },
      { key: "b", state: "ready", note: "" },
    ];
    const t0 = Date.parse("2026-11-16T04:00:00Z");
    const { result, rerender } = renderHook((p: { version: number; rows: readonly Row[]; now: number }) => useEdgeMarks(p.version, p.rows, id, sign, p.now), { initialProps: { version: 1, rows, now: t0 } });
    expect(result.current("a")).toBe(false);
    expect(result.current("b")).toBe(false);
    // b moves its state, a only its note: the sign sees b alone
    const next = [{ ...rows[0], note: "моя оценка" }, { ...rows[1], state: "implement" }, { key: "c", state: "ready", note: "" }];
    rerender({ version: 2, rows: next, now: t0 + 1000 });
    expect(result.current("a")).toBe(false);
    expect(result.current("b")).toBe(true);
    // a row the run adds is new, not changed: the held strip names it, the edge mark does not
    expect(result.current("c")).toBe(false);
    rerender({ version: 2, rows: next, now: t0 + 1000 + EDGE_MS - 1 });
    expect(result.current("b")).toBe(true);
    rerender({ version: 2, rows: next, now: t0 + 1000 + EDGE_MS });
    expect(result.current("b")).toBe(false);
  });

  test("«the last minutes» are the fresh write's span, owned once beside the mark", () => {
    expect(EDGE_MS).toBe(THRESHOLDS.quiet);
  });
});

// The world «Поля» (surfaces/shell.md → WORLD table idiom): the operator's own place is one pencil mark on the margin.
// Each look is read as the browser paints it, from the product's stylesheet (light: pencil #3552d4, ink-3 #625f78,
// muted #ecebf2, rule #c6c3d4).
describe("p1-decompose-design-check#design-1, p1-review-critic-code-2#code-30: the current-row pencil bar — one mark for the current row and a link's target", () => {
  test("the current row and a link's target: the muted ground and a 2 px pencil bar on the margin's left edge, inside the box; the edge mark a 2 px ink-3 bar in the same place, and the current mark wins over it", async () => {
    const { container } = render(
      <>
        <div data-row="target" {...markProps({ target: true })} />
        <div data-row="edge" {...markProps({ edge: true })} />
        <div data-row="both" {...markProps({ edge: true, target: true })} />
        <div data-row="none" {...markProps({})} />
      </>,
    );
    await applyStylesheet();
    const row = (name: string) => container.querySelector(`[data-row=${name}]`) as HTMLElement;
    expect(drawnShadows(row("target"))).toEqual([`${LIGHT.pencil} 2px 0px inset`]);
    expect(getComputedStyle(row("target")).backgroundColor).toBe(LIGHT.muted);
    expect(drawnShadows(row("edge"))).toEqual([`${LIGHT.ink3} 2px 0px inset`]);
    expect(getComputedStyle(row("edge")).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(drawnShadows(row("both"))).toEqual([`${LIGHT.pencil} 2px 0px inset`]);
    expect(row("both")).toHaveAttribute("data-target", "");
    expect(row("both")).toHaveAttribute("data-edge", "");
    expect(drawnShadows(row("none"))).toEqual([]);
    for (const name of ["target", "edge", "both"]) expect(getComputedStyle(row(name)).borderLeftWidth).toMatch(/^(?:0px)?$/);
  });

  test("p1-review-critic-code-2#code-22: no row picks between the current and the edge mark by hand — markProps decides, the current mark winning", () => {
    expect(others.filter(({ text }) => /\bEDGE_MARK\b|\?\s*TARGET_MARK\s*:/.test(text)).map(({ file }) => file)).toEqual([]);
    for (const file of ["app/run-card.tsx", "views/reports/rail.tsx"]) expect(sources.find((s) => s.file === file)?.text, file).toMatch(/\.\.\.markProps\(\{\s*edge\b[^}]*\btarget\b/);
  });
});

describe("p1-review-critic-code-2#code-24: a focused row — one constant, one behaviour", () => {
  test("a row the keys brought focus to draws the 2 px pencil frame inside its box, no outline; a mouse click's focus draws none", async () => {
    const { container } = render(<div tabIndex={0} className={FOCUS_ROW} />);
    const row = container.firstElementChild as HTMLElement;
    act(() => row.focus());
    // jsdom matches :focus-visible on every focus, as a browser does on the keys' focus
    await applyStylesheet();
    expect(drawnShadows(row)).toEqual([`${LIGHT.pencil} 0px 0px 0px 2px inset`]);
    expect(getComputedStyle(row).outlineStyle).toMatch(/^(?:none)?$/);
    // a browser never matches it on a focus the mouse gave: the stylesheet read as the mouse user's browser applies it
    const style = document.head.querySelector("style[data-product-stylesheet]") as HTMLStyleElement;
    style.textContent = (style.textContent ?? "").replaceAll(":focus-visible", ":not(*)");
    expect(drawnShadows(row)).toEqual([]);
  });

  test("p4-review-critic-craft#craft-30: in forced colours, where no shadow is painted, a focused row and a focused tree item keep an outline the system colours; a row not in focus draws none", async () => {
    const { container } = render(
      <>
        <div tabIndex={0} className={FOCUS_ROW} />
        <div tabIndex={0} className={FOCUS_TREE_ROW} />
      </>,
    );
    const [row, item] = [...container.children] as HTMLElement[];
    await applyStylesheet();
    forceColours();
    for (const [on, off] of [
      [row, item],
      [item, row],
    ]) {
      act(() => on.focus());
      expect(getComputedStyle(on).outlineStyle).toBe("solid");
      expect(getComputedStyle(off).outlineStyle).not.toBe("solid");
    }
  });

  test("no source but marks.tsx writes a row's focus frame: every table and list row reads FOCUS_ROW", () => {
    expect(others.filter(({ text }) => /(?:^|[\s"'`])(?:[\w-]+:)*focus(?:-visible)?:shadow-focus-row\b/m.test(text)).map(({ file }) => file)).toEqual([]);
    // p1-verdict-critic-code-verdict#cand-2: nor in an arbitrary variant — the tree's item reads FOCUS_TREE_ROW
    expect(others.filter(({ text }) => /\]:shadow-focus-row\b/.test(text)).map(({ file }) => file)).toEqual([]);
  });

  test("p1-verdict-critic-code-verdict#cand-2: a focused tree item frames its own label row, never the open group under it", async () => {
    const { container } = render(
      <div role="treeitem" data-part="item" tabIndex={0} className={FOCUS_TREE_ROW}>
        <div data-slot="tree-label" data-part="label" />
        <div role="group">
          <div role="treeitem" tabIndex={-1} className={FOCUS_TREE_ROW}>
            <div data-slot="tree-label" data-part="child" />
          </div>
        </div>
      </div>,
    );
    const part = (name: string) => container.querySelector(`[data-part=${name}]`) as HTMLElement;
    act(() => part("item").focus());
    await applyStylesheet();
    expect(drawnShadows(part("label"))).toEqual([`${LIGHT.pencil} 0px 0px 0px 2px inset`]);
    expect([drawnShadows(part("item")), drawnShadows(part("child"))]).toEqual([[], []]);
    expect(getComputedStyle(part("item")).outlineStyle).toMatch(/^(?:none)?$/);
  });
});

describe("p3-decompose-design-check#design-4, p1-review-critic-code-2#code-30: the open row's frame — one export for the table and ExpandingFindings", () => {
  test("design-1: a 1 px inset frame in the rule's ink, pencil on a link's target — the row draws its top and sides, the detail its sides and bottom", async () => {
    const { container } = render(
      <>
        <div data-part="row" className={`${OPEN_FRAME.muted} ${OPEN_FRAME.row}`} />
        <div data-part="detail" className={`${OPEN_FRAME.muted} ${OPEN_FRAME.detail}`} />
        <div data-part="target-row" className={`${OPEN_FRAME.target} ${OPEN_FRAME.row}`} />
        <div data-part="target-detail" className={`${OPEN_FRAME.target} ${OPEN_FRAME.detail}`} />
      </>,
    );
    await applyStylesheet();
    const part = (name: string) => container.querySelector(`[data-part=${name}]`) as HTMLElement;
    expect(drawnShadows(part("row"))).toEqual([`${LIGHT.rule} 0px 1px inset`, `${LIGHT.rule} 1px 0px inset`, `${LIGHT.rule} -1px 0px inset`]);
    expect(drawnShadows(part("detail"))).toEqual([`${LIGHT.rule} 0px -1px inset`, `${LIGHT.rule} 1px 0px inset`, `${LIGHT.rule} -1px 0px inset`]);
    expect(drawnShadows(part("target-row"))).toEqual([`${LIGHT.pencil} 0px 1px inset`, `${LIGHT.pencil} 1px 0px inset`, `${LIGHT.pencil} -1px 0px inset`]);
    expect(drawnShadows(part("target-detail"))).toEqual([`${LIGHT.pencil} 0px -1px inset`, `${LIGHT.pencil} 1px 0px inset`, `${LIGHT.pencil} -1px 0px inset`]);
    // drawn inside the box, so opening a row moves nothing
    for (const name of ["row", "detail"]) {
      const s = getComputedStyle(part(name));
      for (const side of ["Top", "Right", "Bottom", "Left"] as const) expect(s[`border${side}Width`]).toMatch(/^(?:0px)?$/);
    }
  });
});

describe("p1-review-critic-code-2#code-2: the operator's own square — one OwnMark", () => {
  test("a 6 px square of pencil with no radius, unread by a screen reader", async () => {
    const { container } = render(<OwnMark />);
    await applyStylesheet();
    const mark = container.querySelector("[data-slot=own-mark]") as HTMLElement;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    const s = getComputedStyle(mark);
    expect([s.width, s.height, s.backgroundColor]).toEqual(["6px", "6px", LIGHT.pencil]);
    expect([s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]).toEqual(["0px", "0px", "0px", "0px"]);
  });

  test("the verdict's cell and the settings dialogs draw that one mark; no other source draws a pencil square of its own", () => {
    for (const file of ["finding/cells.tsx", "app/agent-settings.tsx"]) expect(sources.find((s) => s.file === file)?.text, file).toMatch(/<OwnMark\s*\/>/);
    const square = /["'`][^"'`\n]*(?:\bsize-1\.5\b[^"'`\n]*\bbg-pencil\b|\bbg-pencil\b[^"'`\n]*\bsize-1\.5\b)/;
    expect(others.filter(({ text }) => square.test(text) || /\bconst OwnMark\b|function OwnMark\b/.test(text)).map(({ file }) => file)).toEqual([]);
  });
});
