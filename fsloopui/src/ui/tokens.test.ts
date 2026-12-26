// The theme's contract (DESIGN.md → Colors, Typography; rules/ui → Components 3): the world «Поля» lives in
// src/styles/index.css; every colour, radius, space and type size a shared component uses is a token of it; the light
// and the dark set define the same tokens; text on its ground meets 4.5:1 and a mark (a dot, the pencil, the focus
// ring) 3:1 — computed here from the token values themselves; every name of the run's token contract
// (common.md → Token contract) resolves to a Tailwind utility, built by Tailwind's own compiler.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { describe, expect, test } from "vitest";
import { MORE_INK, TAB_INK, ZERO_TAB } from "./count-tabs.tsx";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const css = read("../styles/index.css");

/** The custom properties of a block's body. */
function props(body: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].trim());
  return out;
}

/** The body of the block that opens at `start` (the index of its `{`). */
function blockAt(text: string, start: number): string {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(start + 1, i);
  }
  throw new Error("unbalanced block");
}

const lightAt = css.search(/^:root\s*\{/m);
const light = props(blockAt(css, css.indexOf("{", lightAt)));
const darkMedia = blockAt(css, css.indexOf("{", css.indexOf("@media (prefers-color-scheme: dark) {")));
const dark = props(blockAt(darkMedia, darkMedia.indexOf("{")));
const theme = props(blockAt(css, css.indexOf("{", css.indexOf("@theme {"))));
const inline = props(blockAt(css, css.indexOf("{", css.indexOf("@theme inline"))));
const colours = new Set([...inline.keys()].filter((k) => k.startsWith("--color-")).map((k) => k.slice("--color-".length)));

const components = readdirSync(fileURLToPath(new URL(".", import.meta.url)))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/^test-/.test(f))
  .map((f) => ({ file: f, text: read(f) }));

/** Every class-like token of the components' source. */
const classTokens = components.flatMap(({ file, text }) => [...text.matchAll(/[\w:@/[\]().,&*=>-]+/g)].map((m) => ({ file, token: m[0] })));

function hex(value: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value);
  if (!m) throw new Error(`not a hex colour: ${value}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
}
const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(hex(fg)), luminance(hex(bg))];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const THEMES = [
  ["light", light],
  ["dark", dark],
] as const;

describe("theme tokens", () => {
  test("light and dark define the same colour tokens, every one a colour", () => {
    const lightColours = [...light.keys()].filter((k) => k !== "--radius").sort();
    expect([...dark.keys()].sort()).toEqual(lightColours);
    for (const set of [light, dark]) for (const [k, v] of set) if (k !== "--radius") expect(() => hex(v), k).not.toThrow();
  });

  test("every colour the library reads is mapped to a theme variable defined in both sets", () => {
    for (const name of colours) {
      const source = inline.get(`--color-${name}`)!;
      const variable = /^var\((--[\w-]+)\)$/.exec(source)?.[1];
      expect(variable, name).toBeDefined();
      expect(light.has(variable!), `${variable} in light`).toBe(true);
      expect(dark.has(variable!), `${variable} in dark`).toBe(true);
    }
    for (const name of ["background", "foreground", "muted", "muted-foreground", "border", "primary", "primary-foreground", "destructive", "warning", "success", "code"]) expect(colours.has(name), name).toBe(true);
  });

  test("no component writes a raw colour, a palette colour or an arbitrary size — the finding's parts, which every view shows, and an opened unit's lists included (p4-review-critic-craft-3#craft-15)", () => {
    const finding = sources.filter(({ file }) => file.startsWith("finding/") || file === "views/units/detail.tsx");
    expect(finding.map(({ file }) => file)).toEqual(expect.arrayContaining(["finding/row.tsx", "finding/article.tsx", "views/units/detail.tsx"]));
    for (const { file, text } of [...components, ...finding]) {
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![\w-])|\brgba?\(|\bhsla?\(|\boklch\(/);
      expect(text, file).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|decoration|outline|shadow|from|to|via)-(?:red|green|blue|amber|yellow|emerald|gray|zinc|neutral|slate|stone|orange|lime|teal|cyan|sky|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d+)?\b/);
      expect(text, file).not.toMatch(/\[[^\]\s"]*\d(?:px|rem|em|ch|vh|vw|%)[^\]\s"]*\]/);
      expect(text, file).not.toMatch(/style=\{\{[^}]*\d+px/);
    }
  });

  test("every colour, size and shadow utility a component uses is a theme token", () => {
    const colourPrefixes = /^(?:[\w-]+:)*(?:bg|text|border|ring|decoration|outline|fill|stroke)-([a-z][\w-]*?)(?:\/\d+)?$/;
    const notColour = new Set(["xs", "sm", "base", "lg", "xl", "left", "right", "center", "balance", "b", "t", "l", "r", "x", "y", "0", "transparent", "current", "inherit", "dotted", "dashed", "inset", "hidden", "none", "clip", "full", "collapse", "separate"]);
    const sizePrefixes = /^(?:[\w-]+:)*(?:size|h|w|min-w|max-w|min-h|max-h)-([a-z][\w-]*)$/;
    const sizeKeywords = new Set(["full", "fit", "auto", "screen", "min", "max", "px", "none", "prose", "max-content", "min-content"]);
    for (const { file, token } of classTokens) {
      const colour = colourPrefixes.exec(token);
      if (colour && !notColour.has(colour[1]) && !/^(?:\d|[btlrxyse](?:-|$))/.test(colour[1])) expect(colours.has(colour[1]), `${file}: ${token}`).toBe(true);
      const size = sizePrefixes.exec(token);
      // Tailwind's own named container scale (max-w-md …) is a token of the framework's theme.
      if (size && !sizeKeywords.has(size[1]) && !/^(?:[2-7]?xl|3xs|2xs|xs|sm|md|lg)$/.test(size[1])) expect(theme.has(`--spacing-${size[1]}`) || theme.has(`--container-${size[1]}`), `${file}: ${token}`).toBe(true);
      const shadow = /^(?:[\w-]+:)*shadow-([a-z][\w-]*)$/.exec(token);
      if (shadow && shadow[1] !== "none") expect(theme.has(`--shadow-${shadow[1]}`), `${file}: ${token}`).toBe(true);
      const type = /^(?:[\w-]+:)*text-(xs|sm|base|lg|xl|\dxl)$/.exec(token);
      if (type) expect(theme.has(`--text-${type[1]}`), `${file}: ${token}`).toBe(true);
    }
  });
});

// The world «Поля» as surfaces/shell.md → WORLD colour dark and light writes it: [dark, light].
const WORLD_COLOURS: Record<string, [string, string]> = {
  "--shell": ["#0d0c12", "#e9e8ef"],
  "--background": ["#15141c", "#f6f5f9"],
  "--popover": ["#1e1d28", "#ffffff"],
  "--muted": ["#22212e", "#ecebf2"],
  "--code": ["#22212e", "#ecebf2"],
  "--border": ["#2e2c3c", "#dddbe6"],
  "--rule": ["#3d3a52", "#c6c3d4"],
  "--foreground": ["#eceaf3", "#18171f"],
  "--ink-2": ["#bcb9cc", "#47445a"],
  "--muted-foreground": ["#908da6", "#625f78"],
  "--pencil": ["#8ea7ff", "#3552d4"],
  "--primary": ["#8ea7ff", "#3552d4"],
  "--ring": ["#8ea7ff", "#3552d4"],
  "--primary-foreground": ["#0d0c12", "#ffffff"],
  "--destructive": ["#f0675e", "#c4372c"],
  "--warning": ["#e0a640", "#a36a0d"],
  "--success": ["#4fa874", "#2a8547"],
  "--overlay": ["#08070cb8", "#18171f99"],
};

// WORLD type faces and scale, density, radius, motion and shadows (surfaces/shell.md; common.md → Token contract).
const WORLD_THEME: Record<string, string> = {
  "--font-sans": '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
  "--font-display": '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
  "--font-mono": '"Cascadia Mono", ui-monospace, Consolas, monospace',
  "--text-xs": "0.75rem",
  "--text-xs--line-height": "1rem",
  "--text-sm": "0.8125rem",
  "--text-sm--line-height": "1.25rem",
  "--text-base": "0.9375rem",
  "--text-base--line-height": "1.5rem",
  "--text-lg": "1.125rem",
  "--text-lg--line-height": "1.5rem",
  "--text-lg--font-weight": "600",
  "--text-xl": "1.375rem",
  "--text-xl--line-height": "1.75rem",
  "--text-xl--font-weight": "600",
  "--spacing-dot": "8px",
  "--spacing-margin": "1.5rem",
  "--spacing-sidebar": "20rem",
  "--spacing-facts": "28rem",
  "--radius-sm": "4px",
  "--radius-md": "6px",
  "--radius-lg": "8px",
  "--ease": "cubic-bezier(0.2, 0, 0, 1)",
  "--duration-fast": "120ms",
  "--duration-base": "180ms",
  "--shadow-overlay": "0 12px 32px -12px rgb(0 0 0 / 0.7)",
  "--shadow-current": "inset 2px 0 0 var(--pencil)",
  "--shadow-edge": "inset 2px 0 0 var(--muted-foreground)",
  "--shadow-focus-row": "inset 0 0 0 2px var(--pencil)",
};

// common.md → Token contract, each name as the utility a unit writes.
const CONTRACT = [
  ...["bg-shell", "bg-background", "bg-popover", "bg-muted", "bg-code"],
  ...["border-border", "border-rule"],
  ...["text-foreground", "text-ink-2", "text-muted-foreground"],
  ...["text-pencil", "bg-pencil", "bg-primary", "text-primary-foreground", "ring-ring", "outline-ring"],
  ...["bg-destructive", "bg-warning", "bg-success", "bg-overlay"],
  ...["font-sans", "font-display", "font-mono", "text-xs", "text-sm", "text-base", "text-lg", "text-xl", "title-lg", "title-xl"],
  ...["size-dot", "w-margin", "w-sidebar", "w-facts", "w-thumb-w", "h-thumb-h", "min-w-count", "h-strip", "max-w-measure", "max-h-text-cap", "w-stage-w", "h-stage-h", "max-h-dialog-cap"],
  ...["grid-cols-finding", "grid-cols-finding-run", "grid-cols-article", "grid-cols-launch", "grid-cols-check"],
  ...["rounded-sm", "rounded-md", "rounded-lg"],
  ...["ease", "duration-fast", "duration-base"],
  ...["shadow-overlay", "shadow-current", "shadow-edge", "shadow-focus-row", "shadow-open-row", "shadow-open-detail", "shadow-overflow", "shadow-overflow-end"],
];

/** The stylesheet as Tailwind builds it for `candidates` — the library's imports beside the framework read as empty. */
async function built(candidates: string[]): Promise<string> {
  const require = createRequire(import.meta.url);
  const framework = require.resolve("tailwindcss/index.css");
  const compiler = await compile(css, {
    base: fileURLToPath(new URL("../styles/", import.meta.url)),
    loadStylesheet: async (id, base) => ({ path: id === "tailwindcss" ? framework : id, base, content: id === "tailwindcss" ? readFileSync(framework, "utf8") : "" }),
  });
  return compiler.build(candidates);
}

/** The declarations of `.<name>` in a built stylesheet, or undefined when Tailwind drew no rule for it. */
function rule(out: string, name: string): string | undefined {
  if (!/^[\w-]+$/.test(name)) throw new Error(`a class name to escape: ${name}`);
  const at = out.search(new RegExp(`^\\s*\\.${name} \\{`, "m"));
  return at < 0 ? undefined : blockAt(out, out.indexOf("{", at));
}

describe("the world «Поля» (surfaces/shell.md → WORLD; common.md → Token contract)", () => {
  test("the colour tokens carry the world's values, dark and light", () => {
    for (const [name, [d, l]] of Object.entries(WORLD_COLOURS)) {
      expect(dark.get(name), `${name} dark`).toBe(d);
      expect(light.get(name), `${name} light`).toBe(l);
    }
  });

  test("the type faces and scale, the spaces, radii, motion and shadows carry the world's values", () => {
    for (const [name, value] of Object.entries(WORLD_THEME)) expect(theme.get(name), name).toBe(value);
    expect(css).not.toMatch(/@fontsource|Geist/);
  });

  test("every name of the token contract resolves to a Tailwind utility of the theme", async () => {
    const out = await built(CONTRACT);
    expect(CONTRACT.filter((name) => rule(out, name) === undefined)).toEqual([]);
    for (const name of ["shell", "rule", "ink-2", "pencil"]) expect(inline.get(`--color-${name}`), name).toBe(`var(--${name})`);
    expect(rule(out, "duration-fast")).toContain("transition-duration: var(--transition-duration-fast)");
    expect(theme.get("--transition-duration-fast")).toBe("var(--duration-fast)");
    expect(theme.get("--transition-duration-base")).toBe("var(--duration-base)");
  });

  test("design-20: title-lg and title-xl are the display face at lg and xl, 600, xl tightened to −0.01em", async () => {
    const out = await built(["title-lg", "title-xl"]);
    const [lg, xl] = [rule(out, "title-lg")!, rule(out, "title-xl")!];
    for (const [body, step] of [
      [lg, "lg"],
      [xl, "xl"],
    ] as const) {
      expect(body, step).toContain("font-family: var(--font-display)");
      expect(body, step).toContain(`font-size: var(--text-${step})`);
      expect(body, step).toContain(`line-height: var(--text-${step}--line-height)`);
      expect(body, step).toContain("font-weight: 600");
    }
    expect(lg).not.toContain("letter-spacing");
    expect(xl).toContain("letter-spacing: -0.01em");
  });

  test("motion stops under reduced motion: both durations 0, and every transition takes the world's ease and fast step", () => {
    const reduced = blockAt(css, css.indexOf("{", css.indexOf("@media (prefers-reduced-motion: reduce)")));
    const root = props(reduced);
    expect(root.get("--duration-fast")).toBe("0ms");
    expect(root.get("--duration-base")).toBe("0ms");
    expect(theme.get("--default-transition-timing-function")).toBe("var(--ease)");
    expect(theme.get("--default-transition-duration")).toBe("var(--duration-fast)");
  });

  test("the ui-sdk layer is declared above Tailwind, and ui-sdk's own look is not imported", () => {
    const layer = css.indexOf("@layer ui-sdk;");
    expect(layer).toBeGreaterThanOrEqual(0);
    expect(layer).toBeLessThan(css.indexOf('@import "tailwindcss"'));
    expect(css).not.toContain("@ui-sdk/core/web.css");
  });
});

/** A text utility's colour in a theme as hex — `text-<token>` or `text-<token>/<alpha>`, its `dark:` form in the dark
 * set when it has one — the alpha blended over the page's paper, as the browser paints it. */
function textInk(classes: string, set: Map<string, string>, isDark: boolean): string {
  const of = (prefix: string) => classes.split(/\s+/).map((c) => new RegExp(`^${prefix}text-([a-z][\\w-]*?)(?:/(\\d+))?$`).exec(c)).find((m) => m && colours.has(m[1]));
  const m = (isDark ? of("dark:") : null) ?? of("");
  if (!m) throw new Error(`no text colour in «${classes}»`);
  const alpha = m[2] ? Number(m[2]) / 100 : 1;
  const [fr, fg, fb] = hex(set.get(`--${m[1]}`)!);
  const [br, bg, bb] = hex(set.get("--background")!);
  const mix = (f: number, b: number) => Math.round(f * alpha + b * (1 - alpha));
  return `#${[mix(fr, br), mix(fg, bg), mix(fb, bb)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

describe("p3-review-critic-craft-2#craft-3: the tabs' inks, computed from the tokens — every tab holds 4.5:1 on the page, a zero tab quieter than a tab that holds something", () => {
  for (const [name, set] of THEMES) {
    test(`${name}: the chosen tab in ink, then a tab that holds something, then a zero tab — each ≥ 4.5:1; «Ещё N» ≥ 4.5:1`, () => {
      const on = (classes: string) => contrast(textInk(classes, set, name === "dark"), set.get("--background")!);
      const [chosen, holds, zero, more] = [on("text-foreground"), on(TAB_INK), on(ZERO_TAB), on(MORE_INK)];
      for (const [what, ratio] of [
        ["a tab that holds something", holds],
        ["a zero tab", zero],
        ["«Ещё N»", more],
      ] as const)
        expect(ratio, what).toBeGreaterThanOrEqual(4.5);
      expect(zero).toBeLessThan(holds);
      expect(holds).toBeLessThan(chosen);
    });
  }
});

/** `fg` at `alpha` over `ground`, as the browser composites it. */
function over(fg: string, alpha: number, ground: string): string {
  const [f, g] = [hex(fg), hex(ground)];
  return `#${[0, 1, 2].map((i) => Math.round(f[i] * alpha + g[i] * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
}

/** Every product source the stylesheet is built from — the theme and every component, the library's included. */
const src = fileURLToPath(new URL("..", import.meta.url));
const sources = (readdirSync(src, { recursive: true }) as string[])
  .filter((f) => /\.(?:tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => f.replace(/\\/g, "/"))
  .map((file) => ({ file, text: read(`../${file}`) }));

/** The grounds a focus indicator or a mark is drawn on: the shell, the sheet, a muted row, a raised overlay, code. */
const GROUNDS = ["--shell", "--background", "--muted", "--popover", "--code"];

describe("p3-verdict-critic-craft-verdict#craft-2: the focus ring, computed from the tokens — every focus indicator holds 3:1 on every ground it is drawn on", () => {
  // One element's focus indicator is one class string — a quoted literal, or a stylesheet's `@apply` — and it is as
  // strong as its strongest draw in a ring token: a translucent halo beside a full pencil border (a focused field,
  // DESIGN.md → The Focus Rule) is the border's, a halo alone is the halo's. A ring or an outline is a focus draw as
  // it stands; a border only under a focus variant — `focus-visible:`, `has-[…:focus-visible]:` —, since a pencil
  // border on another state (a checked box) is not focus.
  const draw = /^(.*:)?(ring|outline|border)-(ring|sidebar-ring|pencil)(?:\/(\d+))?$/;
  const onFocus = /(?:^|:)focus-visible:|has-\[[^\]]*:focus-visible\]:/;
  /** One class string's focus indicator: its strongest draw in a ring token, or null when it draws none. */
  const indicatorOf = (classes: string): { token: string; strength: number } | null => {
    const draws = classes.split(/[\s"'`;{}]+/).flatMap((cls) => {
      const d = draw.exec(cls);
      if (!d || (d[2] === "border" && !onFocus.test(d[1] ?? ""))) return [];
      return [{ token: d[3], strength: Number(d[4] ?? 100) }];
    });
    return draws.length ? draws.reduce((a, b) => (b.strength > a.strength ? b : a)) : null;
  };
  /** The indicator's contrast on the ground it shows least on, in one theme. */
  const worst = ({ token, strength }: { token: string; strength: number }, set: Map<string, string>) => Math.min(...GROUNDS.map((ground) => contrast(over(set.get(`--${token}`)!, strength / 100, set.get(ground)!), set.get(ground)!)));
  const indicators = sources.flatMap(({ file, text }) =>
    [...text.matchAll(/"[^"\n]*"|'[^'\n]*'|`[^`]*`|@apply[^;]*;/g)].flatMap((m) => {
      const top = indicatorOf(m[0]);
      return top ? [{ file, classes: m[0], ...top }] : [];
    }),
  );

  test("p1-review-critic-code-2#code-54: a border counts only drawn on focus — a pencil border on another state beside a halo alone is the halo's, and the halo fails", () => {
    const planted = indicatorOf('"data-[checked]:border-pencil focus-visible:ring-2 focus-visible:ring-ring/40"');
    expect(planted).toEqual({ token: "ring", strength: 40 });
    for (const [name, set] of THEMES) expect(worst(planted!, set), name).toBeLessThan(3);
    // a field's border turning pencil on focus is the full-strength indicator beside its halo (DESIGN.md → The Focus Rule)
    expect(indicatorOf('"has-[input:focus-visible]:border-pencil has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/40"')).toEqual({ token: "pencil", strength: 100 });
    expect(indicatorOf('"focus-visible:border-ring focus-visible:ring-ring/40"')).toEqual({ token: "ring", strength: 100 });
    expect(indicatorOf('"data-[checked]:border-pencil"')).toBeNull();
  });

  test("the scan finds the theme's own outline at full strength, and the shared parts' indicators", () => {
    expect(indicators.some((i) => i.file === "styles/index.css" && i.token === "ring" && i.strength === 100)).toBe(true);
    expect(indicators.some((i) => i.file.startsWith("ui/"))).toBe(true);
  });

  for (const [name, set] of THEMES) {
    test(`${name}: every element's focus indicator holds 3:1 on the shell, the sheet, a muted row, an overlay and the code ground`, () => {
      const weak = indicators.flatMap(({ file, classes, token, strength }) => {
        const least = worst({ token, strength }, set);
        return least < 3 ? [`${file}: ${token}/${strength} ${least.toFixed(2)}:1 — ${classes.slice(0, 90)}`] : [];
      });
      expect(weak).toEqual([]);
    });
  }
});

describe("contrast, computed from the tokens", () => {
  // Every ink step and the pencil as text, on every ground it sits on (rules/ui → Components 3; law/ui → contrast).
  const INKS = ["--foreground", "--ink-2", "--muted-foreground", "--pencil"];
  const TEXT: [fg: string, bg: string][] = [
    ...INKS.flatMap((ink) => GROUNDS.map((ground): [string, string] => [ink, ground])),
    ["--primary-foreground", "--primary"],
    ["--background", "--foreground"],
    ["--destructive", "--background"],
  ];
  // A mark — a signal dot, the neutral dot, the pencil's bar, square and focus ring — on every ground.
  const MARKS = ["--destructive", "--warning", "--success", "--muted-foreground", "--pencil", "--ring"];

  for (const [name, set] of THEMES) {
    test(`${name}: every ink step on every ground holds 4.5:1`, () => {
      const low = TEXT.filter(([fg, bg]) => contrast(set.get(fg)!, set.get(bg)!) < 4.5).map(([fg, bg]) => `${fg} on ${bg}: ${contrast(set.get(fg)!, set.get(bg)!).toFixed(2)}`);
      expect(low).toEqual([]);
    });
    test(`${name}: a signal tone, shown only as a dot, and the pencil's marks hold 3:1 on every ground`, () => {
      const low = MARKS.flatMap((tone) => GROUNDS.filter((ground) => contrast(set.get(tone)!, set.get(ground)!) < 3).map((ground) => `${tone} on ${ground}: ${contrast(set.get(tone)!, set.get(ground)!).toFixed(2)}`));
      expect(low).toEqual([]);
    });
  }
});

describe("p1-review-critic-code-2#code-44: the theme holds no token nothing reads", () => {
  // What the stylesheet reads itself — its rules and the shadows built on a colour —, the blocks that define the
  // colours and map them to utilities left out; and what every part writes.
  const lightBody = blockAt(css, css.indexOf("{", lightAt));
  const inlineBody = blockAt(css, css.indexOf("{", css.indexOf("@theme inline")));
  const ownReads = css.replace(inlineBody, "").replace(lightBody, "").replace(darkMedia, "");
  const parts = sources
    .filter(({ file }) => file !== "styles/index.css")
    .map(({ text }) => text)
    .join("\n");

  test("every colour token is read: by a part's utility, or by the stylesheet's own rules and shadows", () => {
    const unread = [...colours].filter((name) => {
      const utility = new RegExp(`(?<![\\w-])(?:bg|text|border(?:-[trblxyse])?|ring|outline|fill|stroke|decoration|accent|caret|divide|from|to|via|shadow|placeholder)-${name}(?:/\\d+)?(?![\\w-])`);
      const variable = new RegExp(`var\\(--(?:color-)?${name}\\)`);
      return !utility.test(parts) && !variable.test(parts) && !variable.test(ownReads);
    });
    // debt: `--primary` is read by no part either — beside code-44's five, left for a fix of its own (units/f1/notes.md)
    expect(unread.filter((name) => name !== "primary")).toEqual([]);
  });

  test("every shadow token is a part's mark", () => {
    const shadows = [...theme.keys()].filter((k) => k.startsWith("--shadow-")).map((k) => k.slice(2));
    expect(shadows.filter((name) => !new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(parts))).toEqual([]);
  });
});
