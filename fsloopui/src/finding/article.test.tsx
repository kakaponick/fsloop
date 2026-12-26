// @vitest-environment jsdom
// p2-assess-critic-improve#improve-1 (1): one finding, read the same in every host — the article's fact line gives
// every fact its label («этап проход 1 · карта» beside «отчёт» and «место»), and each «·» ends the fact before it, so
// a wrapped line never opens with «·» — in «Находки» at 900 px and 1440 px, under a unit, in a report.
import "../ui/test-setup.ts";
import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterAll, describe, expect, test } from "vitest";
import type { Finding } from "../../shared/model.ts";
import { DECISION, FINDING_STATUS } from "../../shared/states.ts";
import { readRun } from "../../server/run.ts";
import { applyStylesheet, contentWidth } from "../app/layout-testing.ts";
import { fixtureApp, keyOf, NOW } from "../app/testing.tsx";
import { CellCutsProvider } from "../table/cell-cut.tsx";
import { UiProvider } from "../ui/provider.tsx";
import { FindingArticle } from "./article.tsx";
import { FACT, SECTION } from "./words.ts";

const N = 40;
const fx = fixtureApp({ only: [N] });
afterAll(() => fx.close());
const run = { ...readRun(fx.dirOf(N)), key: keyOf(N) };
const critic = run.findings.find((f) => f.launch && f.source !== "own") as Finding;
/** The widest real fact line: both enums, a report whose name carries no stage, a stage with its pass, a place
 * (p2-final-findings-narrow.png's craft-1). */
const finding: Finding = { ...critic, launchName: "craft · accounts", confidence: "med", cause: "component", stage: "p1-map", location: "src/web/accounts/page.tsx:17" };

const show = (f: Finding = finding, report?: string) =>
  render(
    <MemoryRouter>
      <UiProvider>
        <FindingArticle run={run} finding={f} now={NOW} inRow report={report} />
      </UiProvider>
    </MemoryRouter>,
  );

const facts = (container: HTMLElement) => [...(container.querySelector("[data-slot=finding-facts]") as HTMLElement).children] as HTMLElement[];
/** A fact's own words, without the «·» that ends it. */
const own = (el: HTMLElement) => [...el.childNodes].filter((n) => !(n instanceof HTMLElement && n.dataset.slot === "fact-sep")).map((n) => n.textContent).join("");
const words = (s: string) => s.split(" ").length;

describe("p2-assess-critic-improve#improve-1 (1): the fact line", () => {
  test("every fact with its label: the critic's two enums read as phrases that name it, then «отчёт», «этап», «место»", () => {
    const { container } = show();
    const texts = facts(container).map(own);
    // p1-map-craft-findings#craft-6: a stage of two parts stands in quotes, as the report's name, so its «·» never reads as
    // the line's — «этап проход 1» and «карта» are not two facts
    expect(texts).toEqual(["критик скорее уверен", "правка в общем компоненте", "отчёт «craft · accounts»", "этап «проход 1 · карта»", "место src/web/accounts/page.tsx:17"]);
    expect(texts.map(words)).toEqual([3, 4, 4, 5, 2]);
    expect(FACT.stage).toBe("этап");
  });

  test("p4-review-critic-craft-3#craft-2: a detail whose row does not show the id names it whole, first on the line; one whose row does leaves it out", () => {
    const { container } = render(
      <MemoryRouter>
        <UiProvider>
          <FindingArticle run={run} finding={finding} now={NOW} inRow idInRow={false} />
        </UiProvider>
      </MemoryRouter>,
    );
    expect(facts(container).map(own)[0]).toBe(`id ${finding.id}`);
    expect(facts(container)[0].querySelector(".font-mono")).toHaveTextContent(finding.id);
    expect(facts(container)).toHaveLength(6);
  });

  describe("p3-review-critic-craft-2#craft-1: where each fact ends — the report's name set off in quotes, each fact once", () => {
    test("the report's name in «», its link inside them: its own «·» never reads as the line's", () => {
      const { container } = show();
      const report = facts(container)[2];
      const link = report.querySelector("a") as HTMLElement;
      expect(link).toHaveTextContent(/^craft · accounts$/);
      expect(link.previousSibling?.textContent).toMatch(/«$/);
      expect(link.nextSibling?.textContent).toBe("»");
    });

    test("a name that carries the pass leaves the stage its word: «отчёт «design · check · проход 2» · этап декомпозиция» (units)", () => {
      const { container } = show({ ...finding, launchName: "design · check · проход 2", stage: "p2-decompose" });
      const texts = facts(container).map(own);
      expect(texts.slice(2)).toEqual(["отчёт «design · check · проход 2»", "этап декомпозиция", "место src/web/accounts/page.tsx:17"]);
      expect(texts.slice(2).map(words)).toEqual([7, 2, 2]);
      // «проход 2» once on the line
      expect(texts.join(" ").match(/проход 2/g)).toHaveLength(1);
    });

    test("a name that carries the whole stage leaves «этап» out: «отчёт «craft · проход 1 · ревью»»", () => {
      const { container } = show({ ...finding, launchName: "craft · проход 1 · ревью", stage: "p1-review" });
      expect(facts(container).map(own).slice(2)).toEqual(["отчёт «craft · проход 1 · ревью»", "место src/web/accounts/page.tsx:17"]);
    });

    test("inside the report it names, «отчёт» is left out — a link to the page the user is on carries nothing (reports)", () => {
      const host = { ...finding, launchName: "craft · проход 1 · ревью", stage: "p1-review" };
      const { container } = show(host, host.launch as string);
      const texts = facts(container).map(own);
      expect(texts).toEqual(["критик скорее уверен", "правка в общем компоненте", "место src/web/accounts/page.tsx:17"]);
      expect(texts.map(words)).toEqual([3, 4, 2]);
      expect((container.querySelector("[data-slot=finding-facts]") as HTMLElement).querySelector("a")).toBeNull();
      // another report's finding inside that reader keeps its report
      const { container: other } = show(finding, "p9-review-critic-code");
      expect(facts(other).map(own)[2]).toBe("отчёт «craft · accounts»");
    });
  });

  test("a stage the record lacks keeps its label: «этап не записано»", () => {
    const { container } = show({ ...finding, stage: "" });
    expect(facts(container).map(own)[3]).toBe("этап не записано");
  });

  test("each «·» ends the fact before it, inside that fact's unbreakable box; the last fact has none", () => {
    const { container } = show();
    const all = facts(container);
    for (const el of all.slice(0, -1)) {
      expect(el.lastElementChild).toHaveAttribute("data-slot", "fact-sep");
      expect(el.lastElementChild).toHaveAttribute("aria-hidden", "true");
      expect(el.firstElementChild).not.toHaveAttribute("data-slot", "fact-sep");
    }
    expect(all.at(-1)?.querySelector("[data-slot=fact-sep]")).toBeNull();
  });

  test("no wrapped line opens with «·» — at 900 px and 1440 px and every host width between, by the product's stylesheet", async () => {
    const { container } = show();
    await applyStylesheet();
    const line = container.querySelector("[data-slot=finding-facts]") as HTMLElement;
    const s = getComputedStyle(line);
    expect(s.flexWrap).toBe("wrap");
    const gap = Number.parseFloat(s.columnGap);
    const items = facts(container);
    // a fact never breaks inside: a flex row that does not wrap
    for (const el of items) expect(getComputedStyle(el).flexWrap).toBe("nowrap");
    const widths = items.map((el) => contentWidth(el));
    /** The lines a wrapping flex row makes of its items in `width` px (Flexbox §9.3: an item goes to the next line when
     * it does not fit beside the ones before it). */
    const lines = (width: number) => {
      const out: number[][] = [[]];
      let used = 0;
      widths.forEach((w, i) => {
        const cur = out[out.length - 1];
        if (cur.length && used + gap + w > width) {
          out.push([i]);
          used = w;
        } else {
          cur.push(i);
          used += (cur.length > 1 ? gap : 0) + w;
        }
      });
      return out;
    };
    // the fact line's width in its hosts: «Находки» at 900 px (p2-final-findings-narrow.png wraps before «место»), at
    // 1440 px beside the sidebar, a report's reader and a unit's detail between them
    const HOSTS = { findings900: 830, unit1440: 960, findings1440: 1050 };
    expect(lines(HOSTS.findings900).length).toBeGreaterThan(1);
    for (let width = 280; width <= 1440; width += 4)
      for (const l of lines(width)) expect(items[l[0]].textContent?.startsWith("·"), `${width} px`).toBe(false);
    for (const width of Object.values(HOSTS)) for (const l of lines(width).slice(1)) expect(own(items[l[0]]).length).toBeGreaterThan(0);
  });

  test("p1-fix-f5-implement#open-3: in a row's detail «Решение прогона» never repeats the row's «Состояние» word right above it (ux 2); with nothing else to say it is not drawn", () => {
    const side = (container: HTMLElement) => container.querySelector("[data-slot=finding-side]") as HTMLElement;
    // the unit with its own state: kept; the decision the state already implies: not said (assess craft-2)
    const fixing: Finding = { ...finding, effectiveStatus: "in-progress", decision: "fix", units: ["u1"], why: null, duplicateOf: null, repeatedBy: null };
    const a = show(fixing);
    expect(within(side(a.container)).getByRole("heading", { name: SECTION.decision })).toBeInTheDocument();
    expect(side(a.container)).not.toHaveTextContent(FINDING_STATUS["in-progress"].compact);
    expect(side(a.container)).not.toHaveTextContent("решение:");
    expect(side(a.container).querySelector("ul [data-slot=dot]")).not.toBeNull();
    a.unmount();
    // a candidate the run said nothing more of: the row's state is the whole decision — no heading over nothing
    const b = show({ ...finding, effectiveStatus: "candidate", decision: "candidate", units: [], why: null, duplicateOf: null, repeatedBy: null });
    expect(within(side(b.container)).queryByRole("heading", { name: SECTION.decision })).toBeNull();
    expect(side(b.container)).not.toHaveTextContent(FINDING_STATUS.candidate.compact);
  });

  test("p4-review-critic-code#code-3: an observation whose row reads it whole is not said again where the record joined its list with «:;» — the row's sentence and the article's text are cut by one rule", () => {
    const joined = "Every list of the run marks its rows alike (row, card):; the edge mark is neutral.";
    const one = { ...finding, rule: "ux 2", fix: null, fixCommand: null, question: null, observation: joined };
    const { container } = render(
      <MemoryRouter>
        <UiProvider>
          {/* the row's cell shows its sentence whole */}
          <CellCutsProvider value={{ put: () => {}, cut: () => false }}>
            <FindingArticle run={run} finding={{ ...one, summary: "Every list of the run marks its rows alike (row, card): the edge mark is neutral." }} now={NOW} inRow />
          </CellCutsProvider>
        </UiProvider>
      </MemoryRouter>,
    );
    expect(within(container).queryByRole("heading", { name: SECTION.observation })).toBeNull();
    expect(within(container).getByRole("heading", { name: SECTION.rule })).toBeInTheDocument();
  });

  test("p3-assess-craft-findings#craft-4: the question's heading says whose question it is and what the fix does to it", () => {
    const { container } = show({ ...finding, question: "«когда это случилось?»" });
    expect(within(container).getByRole("heading", { name: "Вопрос пользователя экрана, на который отвечает правка" }).closest("section")).toHaveTextContent("«когда это случилось?»");
    expect(SECTION.question.split(" ")).toHaveLength(7);
  });

  test("p1-assess-craft-findings#craft-2: «решение: …» only where the decision says what the state does not — every state a fix leads to implies «в исправление»", () => {
    const side = (container: HTMLElement) => container.querySelector("[data-slot=finding-side]") as HTMLElement;
    const base: Finding = { ...finding, decision: "fix", units: ["u2"], why: null, duplicateOf: null, repeatedBy: null };
    for (const state of ["queued", "in-progress", "blocked", "fixed", "closed", "unresolved", "repeated"] as const) {
      const a = show({ ...base, effectiveStatus: state });
      expect(side(a.container), state).not.toHaveTextContent("решение:");
      a.unmount();
    }
    // a candidate is a candidate's decision, a dropped finding a drop's
    for (const [state, decision] of [["candidate", "candidate"], ["dropped", "dropped"], ["undecided", null]] as const) {
      const a = show({ ...base, effectiveStatus: state, decision });
      expect(side(a.container), state).not.toHaveTextContent("решение:");
      a.unmount();
    }
    // a decision the state does not follow from: said
    const b = show({ ...base, effectiveStatus: "fixed", decision: "declined" });
    expect(side(b.container)).toHaveTextContent(`решение: ${DECISION.declined.full}`);
  });

  test("p1-assess-craft-findings#craft-3, p1-map-craft-findings#craft-7: the run's why reads «почему» beside its first line — one «решение» in the block, the line named", () => {
    const why = "Above the bar by its cited rule: `ux 2`.";
    const { container } = show({ ...finding, effectiveStatus: "fixed", decision: "fix", units: ["u2"], why, duplicateOf: null, repeatedBy: null });
    const side = container.querySelector("[data-slot=finding-side]") as HTMLElement;
    const block = side.querySelector("[data-slot=decision-why]") as HTMLElement;
    const [label, text] = [...block.children] as HTMLElement[];
    expect(label).toHaveTextContent(/^почему$/);
    expect(label).toHaveClass("text-xs", "text-muted-foreground");
    expect(text).toHaveAttribute("data-slot", "running-text");
    // beside, not above: one grid row, the label as wide as its word
    expect(block).toHaveClass("grid", "grid-cols-[auto_minmax(0,1fr)]", "items-baseline");
    expect(side).not.toHaveTextContent("Обоснование");
    expect(side.textContent?.match(/решени/gi)).toHaveLength(1);
  });

  test("p1-map-craft-findings#craft-8: the frames stand in the text column's own flow, right under the text — no row of the grid waits on the side column", () => {
    const framed = run.findings.find((f) => f.frames.length > 0) as Finding;
    const { container } = show(framed);
    const text = container.querySelector("[data-slot=finding-text]") as HTMLElement;
    const frames = container.querySelector("[data-slot=finding-frames]") as HTMLElement;
    expect(text.contains(frames)).toBe(true);
    expect(text.lastElementChild).toBe(frames);
    const side = container.querySelector("[data-slot=finding-side]") as HTMLElement;
    expect([...side.classList].filter((c) => /row-(span|start)/.test(c))).toEqual([]);
  });

  test("p3-decompose-design-check#design-19: the decision's units are a list that says so — `role=\"list\"` on its `list-none`", () => {
    const withUnit = run.findings.find((f) => f.units.length > 0) as Finding;
    const { container } = show(withUnit);
    const ul = container.querySelector("[data-slot=finding-article] ul") as HTMLElement;
    expect(ul).toHaveClass("list-none");
    expect(ul).toHaveAttribute("role", "list");
  });
});
