import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { GUTTER, VIEW_FRAME } from "./frame.ts";

const source = (rel: string) => readFileSync(join(import.meta.dirname, "..", rel), "utf8").replace(/\r\n/g, "\n");

const VIEWS = ["views/findings/index.tsx", "views/units/index.tsx", "views/reports/index.tsx", "views/conventions/index.tsx", "views/journal/index.tsx"];

describe("p1-review-critic-code-2#cand-18, #cand-21: one view frame and one gutter, in src/ui", () => {
  test("the sheet's gutter is 16 px, 24 px from a 60 rem container (DESIGN.md → The grid); a view's frame fills its region on that gutter", () => {
    expect(GUTTER).toBe("px-4 @min-sheet/page:px-6");
    expect(VIEW_FRAME).toBe("absolute inset-0 flex flex-col gap-2 px-4 pt-3 pb-1 @min-sheet/view:px-6");
    expect(source("styles/index.css")).toMatch(/--container-sheet: 60rem;/);
  });

  test("every view takes the frame, none spells it, and «Отчёты» keeps no gutter of its own", () => {
    for (const rel of VIEWS) {
      const text = source(rel);
      expect(text, rel).toMatch(/\bVIEW_FRAME\b/);
      expect(text, rel).not.toMatch(/absolute inset-0|\bpx-5\b/);
    }
  });

  test("the gutter is read from src/ui, never from the run page", () => {
    for (const rel of ["app/shell.tsx", "env/index.tsx"]) expect(source(rel), rel).not.toMatch(/import \{[^}]*\bGUTTER\b[^}]*\} from "\.\.?\/(app\/)?run-page/);
    expect(source("app/run-page.tsx")).not.toMatch(/export const GUTTER/);
  });

  test("p1-review-critic-code-2#cand-21: the views pass the run's update time through one helper", () => {
    for (const rel of VIEWS) expect(source(rel), rel).not.toMatch(/new Date\(updated\)/);
  });
});
