// What the browser lays out, asked of jsdom: the product's own stylesheet — src/styles/index.css through Tailwind,
// built for the classes in the page — goes into the document, so `getComputedStyle` answers with the cascade the
// browser runs (layers, media queries, `calc(var(--spacing) * 32)` resolved); then the flex algorithm of CSS
// Flexbox §9 sizes what jsdom does not lay out. A test proves a box by its computed flex and size, never by the name
// of a class (craft-1).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { afterEach, vi } from "vitest";

// The stylesheet lives for one test: the next starts on jsdom's bare page, as every other test of its file expects.
afterEach(() => document.head.querySelector("style[data-product-stylesheet]")?.remove());

const at = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

/** The stylesheets index.css imports, as the build resolves them. */
const IMPORTS: Record<string, string> = {
  tailwindcss: "../../node_modules/tailwindcss/index.css",
};

let compiler: ReturnType<typeof compile> | null = null;

function product() {
  compiler ??= compile(readFileSync(at("../styles/index.css"), "utf8"), {
    base: at("../styles/"),
    loadStylesheet: async (id: string) => {
      const file = IMPORTS[id];
      if (!file) throw new Error(`layout-testing: no stylesheet for @import "${id}"`);
      return { path: at(file), base: at("../styles/"), content: readFileSync(at(file), "utf8") };
    },
  });
  return compiler;
}

/** Puts the product's stylesheet, built for every class now in the page, into the document; call it again after the
 * page gains classes. */
export async function applyStylesheet(): Promise<void> {
  const classes = new Set<string>();
  for (const el of document.querySelectorAll("[class]")) for (const c of el.classList) classes.add(c);
  const css = (await product()).build([...classes]);
  let style = document.head.querySelector<HTMLStyleElement>("style[data-product-stylesheet]");
  if (!style) {
    style = document.createElement("style");
    style.dataset.productStylesheet = "";
    document.head.append(style);
  }
  style.textContent = css;
}

const px = (value: string): number | null => (/^-?[\d.]+px$/.test(value) ? Number.parseFloat(value) : null);

/** The block size the browser gives a box: a flex item of a column by its flex base size (Flexbox §9.2 step 3) —
 * `auto` takes its height, a percentage of a container whose height is not definite falls back to its content — and,
 * in a container whose height is not definite, no free space to grow or shrink into, so it stays at that size within
 * its min and max. «content» when nothing but its content sizes it. */
export function usedBlockSize(el: Element): number | "content" {
  const s = getComputedStyle(el);
  const clamp = (n: number) => Math.min(Math.max(n, px(s.minHeight) ?? 0), px(s.maxHeight) ?? Infinity);
  const parent = el.parentElement ? getComputedStyle(el.parentElement) : null;
  const column = parent !== null && /flex/.test(parent.display) && parent.flexDirection.startsWith("column");
  if (!column) return px(s.height) === null ? "content" : clamp(px(s.height) as number);
  const definite = px(parent.height) !== null;
  if (definite) throw new Error("usedBlockSize: a column of definite height grows and shrinks its items — not measured here");
  const basis = s.flexBasis === "auto" ? px(s.height) : s.flexBasis.endsWith("%") ? null : px(s.flexBasis);
  return basis === null ? "content" : clamp(basis);
}

/** A length the stylesheet gives: px, or lines of the box's own line height (`2lh`, a clamp's cut). */
const length = (value: string, line: number): number | null => {
  const p = px(value);
  if (p !== null) return p;
  const lh = /^(-?[\d.]+)lh$/.exec(value);
  return lh ? Number(lh[1]) * line : null;
};

/** An element's children as boxes: `display: contents` read through, nothing that is out of flow (absolute, none). */
function boxes(el: Element): Element[] {
  return [...el.children].flatMap((k) => {
    const s = getComputedStyle(k);
    if (s.display === "none" || s.position === "absolute" || s.position === "fixed") return [];
    return s.display === "contents" ? boxes(k) : [k];
  });
}

/** How many tracks a grid template sets: its top-level parts («auto minmax(0,1fr)» is two). */
function tracks(template: string): number {
  let depth = 0;
  let n = 0;
  let inPart = false;
  for (const ch of template.trim()) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === " " && depth === 0) inPart = false;
    else if (!inPart) {
      inPart = true;
      n++;
    }
  }
  return Math.max(1, n);
}

const isInline = (el: Element) => getComputedStyle(el).display.startsWith("inline");

/** The lines a wrapping flex row lays its items on in `width` px of content box (Flexbox §9.3): each item at its
 * hypothetical size — its flex basis (a percentage of the row; `auto` its width), within its min-width — a new line
 * where the next would overflow; then each line's free space shared by flex-grow (§9.7). With no width known
 * (`Infinity`), only an item as wide as the row is sure to take a line of its own; any other percentage counts 0. */
export function flexLines(row: Element, width: number): Map<Element, { line: number; width: number }> {
  const percent = (value: string) => {
    const p = Number.parseFloat(value);
    return Number.isFinite(width) ? (width * p) / 100 : p >= 100 ? Infinity : 0;
  };
  const sized = boxes(row).map((el) => {
    const s = getComputedStyle(el);
    const basis = s.flexBasis.endsWith("%") ? percent(s.flexBasis) : (px(s.flexBasis) ?? (s.width.endsWith("%") ? percent(s.width) : (px(s.width) ?? 0)));
    return { el, size: Math.max(basis, px(s.minWidth) ?? 0), grow: Number(s.flexGrow) || 0 };
  });
  const lines: (typeof sized)[] = [];
  for (const item of sized) {
    const line = lines.at(-1);
    const used = (line ?? []).reduce((n, i) => n + i.size, 0) + item.size;
    if (line && Number.isFinite(used) && used <= width + 0.01) line.push(item);
    else lines.push([item]);
  }
  const out = new Map<Element, { line: number; width: number }>();
  lines.forEach((line, n) => {
    const free = width - line.reduce((s, i) => s + i.size, 0);
    const grow = line.reduce((s, i) => s + i.grow, 0);
    for (const i of line) out.set(i.el, { line: n, width: i.size + (free > 0 && grow > 0 ? (free * i.grow) / grow : 0) });
  });
  return out;
}

/** A tab's box as measured on p1-verdict-reports-reader.png: «Находки 30» takes 102 px with its 4 px gap — 47 px of
 * padding, gap and the count's box at three digits, 7.5 px more at its four, and about 7.3 px a letter. */
export const tabWidth = (label: string) => 54.5 + 7.3 * label.length;

/** A folding `CountTabs` strip as the browser would measure it, which jsdom does not: the strip's room is the list and
 * its «Ещё N» box together — the list, flexible, takes what the 64 px box leaves — and each tab is `width(label)` px,
 * its label read without the count it ends in. The caller restores the returned spy. */
export function stripLayout(room: number, width: (label: string) => number = tabWidth) {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const more = this.parentElement?.querySelector("[data-slot=tabs-more]") ? 64 : 0;
    const w = this.getAttribute("role") === "tablist" ? room - more : this.dataset.slot === "tabs-more" ? 64 : this.getAttribute("role") === "tab" ? width((this.textContent ?? "").replace(/\d+$/, "")) : 0;
    return { width: w, height: 0, top: 0, left: 0, right: w, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

/** The block size a box takes in normal flow, as the product's stylesheet sizes it: a fixed `height`; else its padding
 * and border round its content, within its min- and max-height. Its content: a line at its line height for its text
 * and inline boxes, then its block children stacked with their margins; a flex row's tallest item, line by line when
 * it wraps, as `flexLines` lays them in `width` px; a grid's cells row by row, its template's tracks to a row and a
 * `span` cell taking as many; a flex column or a grid adds its row gap. jsdom lays nothing out and evaluates no
 * container query, so a caller composes what a container decides — two columns or one — from its parts. */
export function flowHeight(el: Element, width = Infinity): number {
  const s = getComputedStyle(el);
  if (s.display === "none") return 0;
  const line = px(s.lineHeight) ?? (px(s.fontSize) ?? 16) * 1.5;
  const fixed = length(s.height, line);
  if (fixed !== null) return fixed;
  const edge = (["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"] as const).reduce((n, k) => n + (px(s[k]) ?? 0), 0);
  const kids = boxes(el);
  const outer = (k: Element) => flowHeight(k) + (px(getComputedStyle(k).marginTop) ?? 0) + (px(getComputedStyle(k).marginBottom) ?? 0);
  const rowGap = px(s.rowGap) ?? 0;
  let content: number;
  if (s.display.endsWith("grid")) {
    const n = tracks(s.gridTemplateColumns === "none" ? "x" : s.gridTemplateColumns);
    const rows: number[] = [];
    let col = 0;
    for (const k of kids) {
      const span = Math.min(n, Number(/span (\d+)/.exec(getComputedStyle(k).gridColumnStart || getComputedStyle(k).gridColumn)?.[1] ?? 1));
      if (col + span > n || !rows.length) {
        rows.push(0);
        col = 0;
      }
      rows[rows.length - 1] = Math.max(rows[rows.length - 1], outer(k));
      col += span;
    }
    content = rows.reduce((a, b) => a + b, 0) + rowGap * Math.max(0, rows.length - 1);
  } else if (s.display.endsWith("flex") && !s.flexDirection.startsWith("column")) {
    if (s.flexWrap === "wrap") {
      const laid = flexLines(el, width);
      const lines: number[] = [];
      for (const k of kids) {
        const n = laid.get(k)?.line ?? 0;
        lines[n] = Math.max(lines[n] ?? 0, outer(k));
      }
      content = lines.reduce((a, h) => a + h, 0) + rowGap * Math.max(0, lines.length - 1);
    } else content = Math.max(0, ...kids.map(outer));
  } else if (s.display.endsWith("flex")) {
    content = kids.reduce((a, k) => a + outer(k), 0) + rowGap * Math.max(0, kids.length - 1);
  } else {
    const text = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
    const blocks = kids.filter((k) => !isInline(k));
    content = (text || kids.some(isInline) ? line : 0) + blocks.reduce((a, k) => a + outer(k), 0);
  }
  const min = length(s.minHeight, line) ?? 0;
  const max = length(s.maxHeight, line) ?? Infinity;
  return Math.min(Math.max(content + edge, min), max);
}

/** The 15 px a classic Windows scrollbar takes — what `scrollbar-gutter: stable` reserves beside a list. */
export const SCROLLBAR = 15;

/** A text's width at the product's body face (Segoe UI), by glyph class and rounded up — the measure
 * p1-verdict-findings.png calibrates at 13 px (views/findings/view.test.tsx), scaled to the size; semibold a tenth
 * wider; mono at 0.6 em a glyph. It errs wide, never narrow. */
export function textWidth(text: string, { size = 13, weight = 400, mono = false }: { size?: number; weight?: number; mono?: boolean } = {}): number {
  if (mono) return Math.ceil([...text].length * 0.6 * size);
  let w = 0;
  for (const ch of text) w += /[мшщжюыМШЩЖЮЫmwMW…]/.test(ch) ? 11 : /[ijlrtfI.,:;!| ·]/.test(ch) ? 4.3 : /[0-9]/.test(ch) ? 7.5 : /[A-ZА-ЯЁ]/.test(ch) ? 9 : 7.4;
  return Math.ceil(w * (size / 13) * (weight >= 600 ? 1.1 : 1));
}

/** A box's own content width, as its computed font, gap and padding draw it: a text at its face, an element by its
 * computed width when it has one (a dot), a row of children side by side with its gap between them. */
export function contentWidth(el: Element): number {
  const s = getComputedStyle(el);
  if (s.display === "none") return 0;
  const fixed = px(s.width);
  if (fixed !== null) return fixed;
  const pad = (px(s.paddingLeft) ?? 0) + (px(s.paddingRight) ?? 0);
  const font = { size: px(s.fontSize) ?? 13, weight: Number(s.fontWeight) || 400, mono: /mono|Consolas/i.test(s.fontFamily) };
  const kids = [...el.childNodes].filter((n) => n.nodeType === Node.ELEMENT_NODE || (n.nodeType === Node.TEXT_NODE && n.textContent));
  const widths = kids.map((k) => (k.nodeType === Node.TEXT_NODE ? textWidth(k.textContent ?? "", font) : contentWidth(k as Element)));
  const flexRowBox = /flex/.test(s.display) && !s.flexDirection.startsWith("column");
  // A flex row and inline content lie side by side, a flex row with its gap; anything else stacks.
  if (flexRowBox) return pad + (px(s.columnGap) ?? 0) * Math.max(0, kids.length - 1) + widths.reduce((a, b) => a + b, 0);
  if (s.display.startsWith("inline")) return pad + widths.reduce((a, b) => a + b, 0);
  return pad + Math.max(0, ...widths);
}

/** The width an item standing alone on its line of a wrapping row takes in `width` px (Flexbox §9.7): its basis, never
 * under its min-width — and an automatic one is its text whole, on one line (§4.5), a cut inside it included. */
export function ownLineWidth(el: Element, width: number): number {
  const s = getComputedStyle(el);
  const basis = s.flexBasis.endsWith("%") ? (width * Number.parseFloat(s.flexBasis)) / 100 : (px(s.flexBasis) ?? 0);
  return Math.max(basis, px(s.minWidth) ?? textWidth(el.textContent ?? "", { size: px(s.fontSize) ?? 13 }));
}

/** The room a box's clip leaves round its content for a focus ring — padding, taken back by the same margin so the
 * layout keeps its places: `[top, right, bottom, left]` of each. */
export function ringRoom(box: Element): { overflow: string; padding: string[]; margin: string[] } {
  const s = getComputedStyle(box);
  return { overflow: s.overflow, padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft], margin: [s.marginTop, s.marginRight, s.marginBottom, s.marginLeft] };
}

/** The widths a flex row gives its items in `width` px of content box (Flexbox §9.7): each from its content, within
 * its min and max; the shortfall shared by flex-shrink × size among those that may shrink, each stopping at its min. */
export function flexRow(row: Element, width: number): Map<Element, number> {
  const s = getComputedStyle(row);
  const items = [...row.children];
  const free = width - (px(s.columnGap) ?? 0) * Math.max(0, items.length - 1);
  const facts = items.map((el) => {
    const c = getComputedStyle(el);
    const base = contentWidth(el);
    const max = c.maxWidth.endsWith("%") ? (width * Number.parseFloat(c.maxWidth)) / 100 : (px(c.maxWidth) ?? Infinity);
    // `min-width: auto` on a box that clips its overflow is 0; otherwise its content.
    const min = px(c.minWidth) ?? (c.overflowX === "visible" ? base : 0);
    return { el, base, shrink: Number(c.flexShrink), min, max, size: Math.min(Math.max(base, min), max), frozen: false };
  });
  for (let round = 0; round < facts.length + 1; round++) {
    const used = facts.reduce((n, f) => n + f.size, 0);
    const short = used - free;
    const open = facts.filter((f) => !f.frozen && f.shrink > 0 && f.size > f.min);
    if (short <= 0.01 || !open.length) break;
    const weight = open.reduce((n, f) => n + f.shrink * f.base, 0);
    for (const f of open) {
      const next = f.size - (short * f.shrink * f.base) / weight;
      if (next <= f.min) {
        f.size = f.min;
        f.frozen = true;
      } else f.size = next;
    }
  }
  return new Map(facts.map((f) => [f.el, f.size]));
}

/** Where `el`'s border box starts inside `ancestor`'s border box, from the left: the ancestor's border and padding,
 * then each box's margin on the way down and the border and padding of each box it sits in — boxes laid from the
 * start, each first in its row (a column, a block). */
export function leftEdge(el: Element, ancestor: Element): number {
  const chain: Element[] = [];
  for (let n: Element | null = el; n && n !== ancestor; n = n.parentElement) chain.unshift(n);
  const own = (n: Element, keys: ("borderLeftWidth" | "paddingLeft" | "marginLeft")[]) => keys.reduce((sum, k) => sum + (px(getComputedStyle(n)[k]) ?? 0), 0);
  let x = own(ancestor, ["borderLeftWidth", "paddingLeft"]);
  for (const n of chain) x += own(n, n === el ? ["marginLeft"] : ["marginLeft", "borderLeftWidth", "paddingLeft"]);
  return x;
}

/** The content box width of `el` inside an ancestor of known width: the ancestor's width less every border and
 * padding on the way down, and the scrollbar gutter of each box that keeps one. */
export function innerWidth(el: Element, ancestor: Element, ancestorWidth: number): number {
  let width = ancestorWidth;
  const chain: Element[] = [];
  for (let n: Element | null = el; n && n !== ancestor.parentElement; n = n.parentElement) chain.unshift(n);
  for (const n of chain) {
    const c = getComputedStyle(n);
    width -= ["borderLeftWidth", "borderRightWidth", "paddingLeft", "paddingRight"].reduce((sum, k) => sum + (px(c[k as "paddingLeft"]) ?? 0), 0);
    if (c.scrollbarGutter === "stable" || /stable/.test(c.getPropertyValue("scrollbar-gutter"))) width -= SCROLLBAR;
  }
  return width;
}
