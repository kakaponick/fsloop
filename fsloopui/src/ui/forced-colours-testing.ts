// Windows' high contrast asked of jsdom: it matches no `forced-colors` query, so the product's stylesheet, already in
// the document (`applyStylesheet`), is read as the browser applies it there — every rule of that query in force.

/** The page as a browser with forced colours styles it. */
export function forceColours(): void {
  const style = document.head.querySelector("style[data-product-stylesheet]");
  if (!style) throw new Error("forceColours: applyStylesheet first");
  style.textContent = (style.textContent ?? "").replaceAll("@media (forced-colors: active)", "@media all");
}
