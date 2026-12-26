// @vitest-environment jsdom
// The compact finding row's columns at their real widest values (table #10: truncation is the outlier net, not the
// plan): p1-assess-craft-units#craft-2, p1-verdict-critic-craft-verdict-3#craft-1, p1-review-critic-craft-3#craft-10.
import "../ui/test-setup.ts";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import type { Finding } from "../../shared/model.ts";
import { applyStylesheet, textWidth } from "../app/layout-testing.ts";
import { stateTextIn } from "./cells.tsx";
import { FindingRow } from "./row.tsx";

const finding = (id: string, over: Partial<Finding> = {}): Finding =>
  ({ id, local: id.slice(id.lastIndexOf("#") + 1), severity: "critical", summary: "The brief solves pattern 5 its own way while another brief solves it differently", effectiveStatus: "fixed", unit: "f2", units: ["f2"], ...over }) as Finding;

/** The status dot (8 px) and the 6 px before its word. */
const DOT = 8 + 6;
const mono = (text: string) => textWidth(text, { size: 12, mono: true });

async function columns(f: Finding, host?: string): Promise<{ severity: number; id: number; sentence: string; state: number; gap: number }> {
  const run = { key: "admin/a5b5ec85", findings: [f], units: [], launches: [], journal: [] };
  const { container } = render(
    <MemoryRouter>
      <FindingRow run={run} finding={f} host={host} />
    </MemoryRouter>,
  );
  await applyStylesheet();
  const row = container.querySelector("[data-slot=finding-row]") as HTMLElement;
  const style = getComputedStyle(row);
  const [severity, id, sentence, state] = style.gridTemplateColumns.split(/\s+(?![^(]*\))/);
  const px = (c: string) => (c.endsWith("rem") ? Number.parseFloat(c) * 16 : Number.parseFloat(c));
  return { severity: px(severity), id: px(id), sentence, state: px(state), gap: Number.parseFloat(style.columnGap) };
}

describe("the finding row's sentence (p2-assess-craft-findings#craft-4)", () => {
  test("the critic's inline code in mono, the marks gone; the plain text whole in the title", () => {
    const f = finding("p2-assess-craft-findings#craft-4", { summary: "Two constants read the same: `READ_LABEL = TITLE` beside `AppSidebar`" });
    const run = { key: "admin/a5b5ec85", findings: [f], units: [], launches: [], journal: [] };
    const { container } = render(
      <MemoryRouter>
        <FindingRow run={run} finding={f} />
      </MemoryRouter>,
    );
    const sentence = container.querySelector("[data-slot=finding-row] > :nth-child(3)") as HTMLElement;
    expect([...sentence.querySelectorAll("code")].map((c) => [c.textContent, c.className])).toEqual([
      ["READ_LABEL = TITLE", "font-mono text-xs"],
      ["AppSidebar", "font-mono text-xs"],
    ]);
    expect(sentence).toHaveTextContent(/^Two constants read the same: READ_LABEL = TITLE beside AppSidebar$/);
    expect(sentence).toHaveAttribute("title", "Two constants read the same: READ_LABEL = TITLE beside AppSidebar");
  });
});

describe("the finding row holds its id and state whole at their real widest values", () => {
  test("p1-verdict-critic-craft-verdict-3#craft-1, p1-review-critic-craft-3#craft-10: in a report's list — «improve-14» and «исправлена · f2» (and a three-character unit, «исправлена · u12») whole; severity at «critical»; the sentence takes the slack", async () => {
    const f = finding("p1-assess-critic-improve#improve-14");
    expect(stateTextIn(f, undefined)).toBe("исправлена · f2");
    const c = await columns(f);
    expect(mono("improve-14")).toBeLessThanOrEqual(c.id);
    expect(mono("runtime-10")).toBeLessThanOrEqual(c.id);
    expect(DOT + textWidth("исправлена · f2")).toBeLessThanOrEqual(c.state);
    expect(DOT + textWidth("исправлена · u12")).toBeLessThanOrEqual(c.state);
    expect(DOT + textWidth("critical")).toBeLessThanOrEqual(c.severity);
    expect(c.sentence).toMatch(/^minmax\(0(px)?, ?1fr\)$/);
  });

  test("p1-assess-craft-units#craft-2: in a unit's «Закрывает» the run's id `p2-decompose-design-check#design-5` is whole; at the 900 frame the sentence still keeps 50 characters", async () => {
    const f = finding("p2-decompose-design-check#design-5");
    const c = await columns(f, "u22");
    expect(mono("p2-decompose-design-check#design-5")).toBeLessThanOrEqual(c.id);
    expect(DOT + textWidth("исправлена · f2")).toBeLessThanOrEqual(c.state);
    // the row in an opened unit at 900 (views/units/view.test.tsx → BOX: 900 less the page's scrollbar and its 16 px
    // gutters is 853), less the table's two borders and its scrollbar gutter, the detail's 16 px sides and the list's
    // 24 px margin with the 8 px after it: 6 px a character (p1-final-reports-fixture.png)
    const line = 853 - 2 - 15 - 2 * 16 - 24 - 8;
    const sentence = line - c.severity - c.id - c.state - 3 * c.gap;
    expect(Math.floor(sentence / 6)).toBeGreaterThanOrEqual(50);
  });
});
