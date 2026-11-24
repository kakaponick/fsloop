// The sheet's frame (DESIGN.md → Layout, The grid): its gutter is 16 px, 24 px from a 60 rem container (`sheet`, the
// theme's `--container-sheet`). `GUTTER` is the page's — the run header, the tab strip, a page-level message, the
// environment —, read in the page's container; `VIEW_FRAME` is every view's own region, filling the view's box on the
// same gutter read in the view's container.

export const GUTTER = "px-4 @min-sheet/page:px-6";

export const VIEW_FRAME = "absolute inset-0 flex flex-col gap-2 px-4 pt-3 pb-1 @min-sheet/view:px-6";
