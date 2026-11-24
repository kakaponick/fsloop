// What a mark draws, read from the cascade: a test builds the product's stylesheet (applyStylesheet), then reads the
// box shadows `getComputedStyle` resolves, split into their layers, without the transparent layers Tailwind keeps for
// its ring and inset slots. jsdom matches no colour scheme, so the light set is the one it paints.

/** The light set's inks as the browser paints them (surfaces/shell.md → WORLD colour, light). */
export const LIGHT = {
  pencil: "rgb(53, 82, 212)",
  rule: "rgb(198, 195, 212)",
  ink3: "rgb(98, 95, 120)",
  muted: "rgb(236, 235, 242)",
} as const;

/** The shadow layers a box draws, in their order: «rgb(53, 82, 212) 2px 0px inset». */
export function drawnShadows(el: Element): string[] {
  return getComputedStyle(el)
    .boxShadow.split(/,\s*(?![^(]*\))/)
    .map((layer) => layer.trim())
    .filter((layer) => layer !== "" && !/\bnone$/.test(layer) && !layer.startsWith("rgba(0, 0, 0, 0)"));
}
