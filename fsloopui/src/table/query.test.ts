import { describe, expect, test } from "vitest";
import { hitRanges } from "@/ui/hits.ts";
import { activeFilterCount, ALL_ROWS, nextSort, normalizeFilters, pageOf, pageOfIndex, presetDetail, presetOf, runQuery, sameFilters, searchPasses, tokens, type FilterDef, type Preset, type QueryState, type SearchDef, type SortColumn } from "./query.ts";

interface Row {
  id: string;
  severity: "critical" | "major" | "minor" | null;
  status: string;
  units: string[];
  report: string;
  location: string | null;
  text: string;
}

const SEV_RANK = { critical: 0, major: 1, minor: 2 } as const;

const ROWS: Row[] = [
  { id: "p1-review-critic-craft#craft-1", severity: "major", status: "candidate", units: [], report: "craft · findings", location: "src/finding/row.tsx:12", text: "The row wraps its summary onto two lines" },
  { id: "p1-review-critic-craft#craft-2", severity: "critical", status: "fixed", units: ["u3"], report: "craft · findings", location: "src/table/query.ts:40", text: "Paging drops the last row of the set" },
  { id: "p1-review-critic-ux#ux-1", severity: "minor", status: "candidate", units: [], report: "ux · shell", location: null, text: "The sidebar card hides the run's goal" },
  { id: "p1-review-critic-ux#ux-2", severity: "major", status: "in-progress", units: ["u3", "u5"], report: "ux · shell", location: "src/app/Shell.tsx:8", text: "A live update moves the row under the pointer" },
  { id: "p1-review-critic-audit#audit-1", severity: null, status: "undecided", units: ["u5"], report: "audit · units", location: "src/units/row.tsx", text: "Contrast of the muted label is below the floor" },
  { id: "p1-review-critic-audit#audit-2", severity: "major", status: "candidate", units: [], report: "audit · units", location: null, text: "The row menu has no header naming the row" },
];

const COLUMNS: SortColumn<Row>[] = [
  { id: "severity", rank: (r) => (r.severity ? SEV_RANK[r.severity] : null) },
  { id: "id", rank: (r) => r.id },
  { id: "report", rank: (r) => r.report },
];

const FILTERS: FilterDef<Row>[] = [
  { id: "severity", label: "Серьёзность", values: (r) => [r.severity ?? "none"], options: [] },
  { id: "status", label: "Состояние", values: (r) => [r.status], options: [] },
  { id: "unit", label: "Юнит", values: (r) => r.units, options: [] },
];

const SEARCH: SearchDef<Row> = {
  identifiers: (r) => [r.id, r.location, ...r.units],
  text: (r) => [r.text, r.report],
  placeholder: "Текст, файл, id, юнит",
};

const state = (s: Partial<QueryState> = {}): QueryState => ({ sort: null, filters: {}, search: "", ...s });
const run = (s: Partial<QueryState> = {}, include?: Set<string>) => runQuery({ rows: ROWS, rowId: (r) => r.id, columns: COLUMNS, filters: FILTERS, search: SEARCH, state: state(s), include });
const ids = (rows: Row[]) => rows.map((r) => r.id.split("#")[1]);

describe("sort", () => {
  test("by the column's rank, ascending and descending, ties in the data's order, an absent rank last both ways", () => {
    expect(ids(run({ sort: { id: "severity", desc: false } }).rows)).toEqual(["craft-2", "craft-1", "ux-2", "audit-2", "ux-1", "audit-1"]);
    expect(ids(run({ sort: { id: "severity", desc: true } }).rows)).toEqual(["ux-1", "craft-1", "ux-2", "audit-2", "craft-2", "audit-1"]);
  });

  test("strings sort by the Russian collation with numbers in order", () => {
    expect(ids(run({ sort: { id: "id", desc: false } }).rows)).toEqual(["audit-1", "audit-2", "craft-1", "craft-2", "ux-1", "ux-2"]);
  });

  test("a click on the same header flips, another header starts descending (table #2)", () => {
    expect(nextSort(null, "id")).toEqual({ id: "id", desc: true });
    expect(nextSort({ id: "id", desc: true }, "id")).toEqual({ id: "id", desc: false });
    expect(nextSort({ id: "id", desc: false }, "id")).toEqual({ id: "id", desc: true });
    expect(nextSort({ id: "id", desc: false }, "report")).toEqual({ id: "report", desc: true });
  });

  test("an unknown sort column keeps the data's order", () => {
    expect(ids(run({ sort: { id: "gone", desc: true } }).rows)).toEqual(["craft-1", "craft-2", "ux-1", "ux-2", "audit-1", "audit-2"]);
  });
});

describe("filters", () => {
  test("filters combine: AND across filters, OR within one", () => {
    expect(ids(run({ filters: { severity: ["major"], status: ["candidate"] } }).rows)).toEqual(["craft-1", "audit-2"]);
    expect(ids(run({ filters: { severity: ["major", "critical"] } }).rows)).toEqual(["craft-1", "craft-2", "ux-2", "audit-2"]);
    expect(ids(run({ filters: { unit: ["u5"] } }).rows)).toEqual(["ux-2", "audit-1"]);
  });

  test("an empty choice is «все»", () => {
    expect(run({ filters: { severity: [] } }).rows).toHaveLength(6);
  });

  test("every option is counted over the set without its own filter", () => {
    const r = run({ filters: { severity: ["major"], status: ["candidate"] } });
    // severity counts: rows with status candidate → craft-1 major, ux-1 minor, audit-2 major
    expect(r.counts.severity).toEqual({ "": 3, major: 2, minor: 1 });
    // status counts: rows with severity major → craft-1 candidate, ux-2 in-progress, audit-2 candidate
    expect(r.counts.status).toEqual({ "": 3, candidate: 2, "in-progress": 1 });
    // unit counts: rows passing both → craft-1 and audit-2, neither carries a unit
    expect(r.counts.unit).toEqual({ "": 2 });
    expect(r.matched).toBe(2);
    expect(r.total).toBe(6);
  });

  test("a row carrying several values counts once per value", () => {
    expect(run().counts.unit).toEqual({ "": 6, u3: 2, u5: 2 });
  });

  test("counts follow the search", () => {
    expect(run({ search: "row" }).counts.severity).toEqual({ "": 5, major: 3, critical: 1, none: 1 });
  });

  test("a preset is matched by its filters whatever their order, else «Свой набор» (null)", () => {
    const presets: Preset[] = [
      { id: "all", label: "Все", filters: {} },
      { id: "fix", label: "В исправление", filters: { status: ["in-progress", "fixed"] } },
    ];
    expect(presetOf({}, presets)?.id).toBe("all");
    expect(presetOf({ severity: [] }, presets)?.id).toBe("all");
    expect(presetOf({ status: ["fixed", "in-progress"] }, presets)?.id).toBe("fix");
    expect(presetOf({ status: ["fixed"] }, presets)).toBeNull();
    const r = runQuery({ rows: ROWS, rowId: (x) => x.id, columns: COLUMNS, filters: FILTERS, search: SEARCH, state: state({ search: "row" }), presets });
    expect(r.presetCounts).toEqual({ all: 5, fix: 2 });
  });

  test("p3-decompose-design-check#design-8: a stored filter key the view no longer defines is dropped on read — no «Свой набор» and no active filter the toolbar cannot show", () => {
    const presets: Preset[] = [
      { id: "all", label: "Все", filters: {} },
      { id: "unrated", label: "Без оценки", filters: { verdict: ["none"] } },
    ];
    // «Охват» and «Правка» left the findings' toolbar; a browser that kept a value of theirs still holds it
    const defined = ["severity", "state", "verdict", "report", "unit"].map((id) => ({ id }));
    const stored = { cause: ["local"], command: ["/impeccable layout"], verdict: ["none"] };
    // the table reads its stored filters through `normalizeFilters` with its ids (data-table.tsx), and the rest read
    // what it kept (code-14: `defined` lives on `normalizeFilters` alone)
    const kept = normalizeFilters(stored, defined);
    expect(kept).toEqual({ verdict: ["none"] });
    expect(presetOf(kept, presets)?.id).toBe("unrated");
    expect(presetOf(normalizeFilters({ cause: ["local"] }, defined), presets)?.id).toBe("all");
    expect(sameFilters(normalizeFilters({ command: ["/impeccable layout"] }, defined), {})).toBe(true);
    expect(activeFilterCount(kept)).toBe(1);
    // a caller that names no ids keeps every key, as before
    expect(presetOf(stored, presets)).toBeNull();
    expect(activeFilterCount(stored)).toBe(3);
  });

  describe("p4-decompose-design-check#design-3: a filter only presets set (`byPreset`) — no control draws it, «Вид» names it", () => {
    // «Находки»: «Оценка» is the presets' alone, «Состояние» has a control and presets of its own
    const VERDICTS: Pick<FilterDef<Row>, "id" | "byPreset">[] = [{ id: "severity" }, { id: "state" }, { id: "verdict", byPreset: true }, { id: "report" }];
    const findings: Preset[] = [
      { id: "all", label: "Все", filters: {} },
      { id: "unrated", label: "Без оценки", filters: { verdict: ["none"] } },
      { id: "candidates", label: "Кандидаты", filters: { state: ["candidate"] } },
    ];
    // «Юниты»: every preset is a slice of states, which no control draws
    const STATES: Pick<FilterDef<Row>, "id" | "byPreset">[] = [{ id: "state", byPreset: true }, { id: "pass" }];
    const units: Preset[] = [
      { id: "all", label: "Все", filters: {} },
      { id: "work", label: "В работе", filters: { state: ["implement", "verify"] } },
    ];

    test("«Вид» keeps the preset's name while its values equal the preset's, whatever the visible filters add", () => {
      expect(presetOf({ verdict: ["none"], report: ["p1-map"] }, findings, VERDICTS)?.label).toBe("Без оценки");
      expect(presetOf({ verdict: ["none"], state: ["candidate"] }, findings, VERDICTS)?.label).toBe("Без оценки");
      expect(presetOf({ state: ["verify", "implement"], pass: ["2"] }, units, STATES)?.label).toBe("В работе");
      expect(presetOf({ pass: ["2"] }, units, STATES)?.label).toBe("Все");
    });

    test("a set of visible filters no preset holds still reads «Свой набор», and an exact preset its own name", () => {
      expect(presetOf({ severity: ["critical"] }, findings, VERDICTS)).toBeNull();
      expect(presetOf({ state: ["candidate"], report: ["p1-map"] }, findings, VERDICTS)).toBeNull();
      expect(presetOf({ state: ["candidate"] }, findings, VERDICTS)?.label).toBe("Кандидаты");
      expect(presetOf({}, findings, VERDICTS)?.label).toBe("Все");
    });

    test("a value no preset holds is dropped on read, the visible filters beside it kept", () => {
      expect(normalizeFilters({ verdict: ["agree"], report: ["p1-map"] }, VERDICTS, findings)).toEqual({ report: ["p1-map"] });
      expect(normalizeFilters({ state: ["drafted"], pass: ["2"] }, STATES, units)).toEqual({ pass: ["2"] });
      expect(normalizeFilters({ verdict: ["none"], report: ["p1-map"] }, VERDICTS, findings)).toEqual({ verdict: ["none"], report: ["p1-map"] });
      // a view that draws no «Вид» holds no preset: nothing on it could name the filter
      expect(normalizeFilters({ state: ["committed"] }, STATES, [])).toEqual({});
    });

    test("a preset still filters by it", () => {
      const filters: FilterDef<Row>[] = FILTERS.map((f) => (f.id === "status" ? { ...f, byPreset: true } : f));
      const presets: Preset[] = [{ id: "cand", label: "Кандидаты", filters: { status: ["candidate"] } }];
      const r = runQuery({ rows: ROWS, rowId: (x) => x.id, columns: COLUMNS, filters, search: SEARCH, state: state({ filters: { status: ["candidate"], severity: ["major"] } }), presets });
      expect(ids(r.rows)).toEqual(["craft-1", "audit-2"]);
      expect(r.presetCounts).toEqual({ cand: 3 });
    });
  });

  test("p3-review-critic-craft-2#craft-6: the rows the filters keep before the search — what a search alone hides", () => {
    // severity major: craft-1, ux-2, audit-2; no row holds «zzzz»
    const r = run({ filters: { severity: ["major"] }, search: "zzzz" });
    expect(r.matched).toBe(0);
    expect(r.unsearched).toBe(3);
    expect(run({ filters: { severity: ["major"] } }).unsearched).toBe(3);
    expect(run({ search: "zzzz" }).unsearched).toBe(6);
  });

  test("p3-review-critic-code#code-12: a preset's second part — one helper beside the preset, its words joined by «, », only for several", () => {
    const work: Preset = { id: "work", label: "В работе", filters: { status: ["implement", "verify", "debug", "land"] }, holds: ["пишется", "проверяется", "отладка", "вливается"] };
    expect(presetDetail(work)).toBe("пишется, проверяется, отладка, вливается");
    expect(presetDetail(work)?.split(" ")).toHaveLength(4);
    // one value: its label says it alone, no second part (p3 Review, JUDGED); no words of its own: none either
    expect(presetDetail({ id: "blocked", label: "Заблокированы", filters: { status: ["blocked"] }, holds: ["заблокирован"] })).toBeUndefined();
    expect(presetDetail({ id: "all", label: "Все", filters: {} })).toBeUndefined();
  });
});

describe("search (table #12)", () => {
  test("the term splits into lower-cased tokens on spaces, commas and semicolons, each once", () => {
    expect(tokens("  U3, craft-1;  Row row ")).toEqual(["u3", "craft-1", "row"]);
    expect(tokens("")).toEqual([]);
  });

  test("identifier tokens are OR-matched: a pasted column of ids is a search", () => {
    expect(ids(run({ search: "craft-1\naudit-2\nux-1" }).rows)).toEqual(["craft-1", "ux-1", "audit-2"]);
  });

  test("free-text tokens are AND-matched, each in any free-text field", () => {
    expect(ids(run({ search: "update pointer" }).rows)).toEqual(["ux-2"]);
    expect(ids(run({ search: "update shell" }).rows)).toEqual(["ux-2"]);
    expect(run({ search: "update banana" }).rows).toEqual([]);
  });

  test("a row passes either test: an id token or all the text tokens", () => {
    // «u5» is an identifier of ux-2 and audit-1; «contrast» is text of audit-1 only — the row passes by either
    expect(ids(run({ search: "u5 contrast" }).rows)).toEqual(["ux-2", "audit-1"]);
    expect(ids(run({ search: "query.ts" }).rows)).toEqual(["craft-2"]);
  });

  describe("p3-assess-craft-journal#craft-1, p4-decompose-design-check#design-19: a row's own number is matched exactly", () => {
    interface Decision {
      n: string;
      question: string;
      stage: string;
      refs: string[];
    }
    // a journal of 143 decisions: #60 on are pass 2's; u12 and a finding #…-12 are named by a few as their basis, and
    // one writes numbers of its own in its text
    const DECISIONS: Decision[] = Array.from({ length: 143 }, (_, k) => ({
      n: String(k + 1),
      question: k + 1 === 130 ? "Is the row 12 px or 5 px high?" : "Which way?",
      stage: k + 1 < 60 ? "проход 1 · карта" : "проход 2 · ревью",
      refs: k + 1 === 8 || k + 1 === 90 ? ["u12"] : k + 1 === 9 ? ["p1-review-critic-code#code-12"] : k + 1 === 77 ? ["j5"] : [],
    }));
    const NUMBERED: SearchDef<Decision> = {
      number: (d) => d.n,
      identifiers: (d) => [`#${d.n}`, `j${d.n}`, ...d.refs],
      text: (d) => [d.question, d.stage],
      placeholder: "",
    };
    const found = (term: string, def: SearchDef<Decision> = NUMBERED) => DECISIONS.filter((d) => searchPasses(d, tokens(term), def)).map((d) => d.n);
    const PASS_2 = Array.from({ length: 84 }, (_, k) => String(k + 60));

    test("«#5», «5» and «j5» keep decision 5 alone, «12» keeps 12 alone; a pasted column of numbers keeps each", () => {
      for (const term of ["#5", "5", "j5", "J5"]) expect(found(term), term).toEqual(["5"]);
      for (const term of ["#12", "12", "j12"]) expect(found(term), term).toEqual(["12"]);
      expect(found("#5\n12, j143")).toEqual(["5", "12", "143"]);
      expect(found("999")).toEqual([]);
    });

    test("an id that holds a number is an id: «u12» keeps every decision whose basis names it, beside a marked number too", () => {
      expect(found("u12")).toEqual(["8", "90"]);
      expect(found("code-12")).toEqual(["9"]);
      expect(found("#5 u12")).toEqual(["5", "8", "90"]);
    });

    test("a number beside a word is text: «проход 2» keeps pass 2's decisions, «12 px» the one that writes it", () => {
      expect(found("проход 2")).toEqual(PASS_2);
      expect(found("12 px")).toEqual(["130"]);
      expect(found("which way")).toHaveLength(142);
    });

    test("p4-review-critic-craft-2#craft-14: a bare number no decision holds is text — «500» keeps the one that reads «HTTP 500»; «#500», «j500» stay ids, a held number stays its decision's", () => {
      const rows = DECISIONS.map((d) => (d.n === "11" ? { ...d, question: "Every page that reads a queue got HTTP 500 at line 12" } : d));
      const kept = (search: string) => runQuery({ rows, rowId: (d) => d.n, columns: [], filters: [], search: NUMBERED, state: { sort: null, filters: {}, search } }).rows.map((d) => d.n);
      expect(kept("500")).toEqual(["11"]);
      expect(kept("#500")).toEqual([]);
      expect(kept("j500")).toEqual([]);
      expect(kept("12")).toEqual(["12"]);
      expect(kept("5 500")).toEqual(["5"]);
      // «00» is part of #100's number, never its text
      expect(kept("00")).toEqual(["11"]);
    });

    test("a search whose rows have no number of their own reads a number as any token", () => {
      expect(found("#14", { ...NUMBERED, number: undefined })).toEqual(["14", "140", "141", "142", "143"]);
    });
  });

  test("hits are found for highlighting, merged and in order", () => {
    expect(hitRanges("The row menu has no header naming the row", ["row", "he"])).toEqual([
      [1, 3],
      [4, 7],
      [20, 22],
      [35, 37],
      [38, 41],
    ]);
    expect(hitRanges("abc", [])).toEqual([]);
  });
});

describe("a row asked for by id", () => {
  test("shows even when the filters hide it, marked outside, in its sorted place", () => {
    const r = run({ filters: { severity: ["critical"] }, sort: { id: "id", desc: false } }, new Set(["p1-review-critic-ux#ux-1"]));
    expect(ids(r.rows)).toEqual(["craft-2", "ux-1"]);
    expect([...r.outside]).toEqual(["p1-review-critic-ux#ux-1"]);
    expect(r.matched).toBe(1);
  });

  test("a row that passes is not marked", () => {
    expect(run({}, new Set(["p1-review-critic-ux#ux-1"])).outside.size).toBe(0);
  });
});

describe("paging", () => {
  const list = Array.from({ length: 723 }, (_, i) => i);

  test("p4-review-critic-craft-3#craft-13: the same list, page and size give the same array, so a clock tick rebuilds no row; another list, page or size a new one", () => {
    const own = [...list];
    for (const size of [50, ALL_ROWS, null] as const) {
      const rows = pageOf(own, 1, size).rows;
      expect(pageOf(own, 1, size).rows, String(size)).toBe(rows);
      expect(pageOf([...own], 1, size).rows, String(size)).not.toBe(rows);
    }
    const first = pageOf(own, 1, 50).rows;
    expect(pageOf(own, 2, 50).rows[0]).toBe(50);
    expect(pageOf(own, 1, 50).rows).toEqual(first);
  });

  test("723 rows at 50 a page are 15 pages; every row once, in order", () => {
    const seen: number[] = [];
    for (let p = 1; p <= 15; p++) seen.push(...pageOf(list, p, 50).rows);
    expect(seen).toEqual(list);
    expect(pageOf(list, 1, 50).pageCount).toBe(15);
    expect(pageOf(list, 15, 50)).toMatchObject({ page: 15, from: 701, to: 723 });
    expect(pageOf(list, 15, 50).rows).toHaveLength(23);
  });

  test("a page past the end clamps to the last, before the first to the first", () => {
    expect(pageOf(list, 99, 50).page).toBe(15);
    expect(pageOf(list, 0, 50).page).toBe(1);
  });

  test("«все» and no split are one page of everything; an empty list is one empty page", () => {
    expect(pageOf(list, 3, ALL_ROWS)).toMatchObject({ page: 1, pageCount: 1, from: 1, to: 723 });
    expect(pageOf(list.slice(0, 42), 1, null).rows).toHaveLength(42);
    expect(pageOf([], 1, 50)).toEqual({ rows: [], page: 1, pageCount: 1, from: 0, to: 0 });
  });

  test("the page of an index", () => {
    expect(pageOfIndex(0, 50)).toBe(1);
    expect(pageOfIndex(49, 50)).toBe(1);
    expect(pageOfIndex(50, 50)).toBe(2);
    expect(pageOfIndex(722, 50)).toBe(15);
    expect(pageOfIndex(722, ALL_ROWS)).toBe(1);
  });
});

describe("volume: 723 rows × 8 columns", () => {
  interface Big {
    id: string;
    severity: number | null;
    status: string;
    report: string;
    units: string[];
    location: string;
    text: string;
    verdict: string;
  }
  const STATUSES = ["candidate", "in-progress", "fixed"];
  const big: Big[] = Array.from({ length: 723 }, (_, i) => ({
    id: `p1-review-critic-${["craft", "ux", "audit"][i % 3]}#f-${i}`,
    severity: i % 241 === 0 ? null : i % 7 === 0 ? 0 : i % 3 === 0 ? 1 : 2,
    status: STATUSES[i % 3],
    report: `report-${i % 32}`,
    units: i % 5 === 0 ? [`u${i % 42}`] : [],
    location: `src/file-${i % 90}.tsx:${i}`,
    text: `The finding number ${i} breaks rule ${i % 17} on the surface ${i % 6}`,
    verdict: i % 11 === 0 ? "agree" : "none",
  }));
  const columns: SortColumn<Big>[] = [
    { id: "severity", rank: (r) => r.severity },
    { id: "id", rank: (r) => r.id },
    { id: "status", rank: (r) => r.status },
    { id: "report", rank: (r) => r.report },
    { id: "units", rank: (r) => r.units.length },
    { id: "location", rank: (r) => r.location },
    { id: "text", rank: (r) => r.text },
    { id: "verdict", rank: (r) => r.verdict },
  ];
  const filters: FilterDef<Big>[] = [
    { id: "severity", label: "Серьёзность", values: (r) => [String(r.severity)], options: [] },
    { id: "status", label: "Состояние", values: (r) => [r.status], options: [] },
    { id: "report", label: "Отчёт", values: (r) => [r.report], options: [] },
    { id: "unit", label: "Юнит", values: (r) => r.units, options: [] },
    { id: "verdict", label: "Оценка", values: (r) => [r.verdict], options: [] },
  ];
  const search: SearchDef<Big> = { identifiers: (r) => [r.id, r.location, ...r.units], text: (r) => [r.text], placeholder: "" };

  test("sort and filter under 16 ms", () => {
    const q = (s: Partial<QueryState>) => runQuery({ rows: big, rowId: (r) => r.id, columns, filters, search, state: state(s) });
    q({ sort: { id: "text", desc: true } }); // warm up the collator and the JIT
    const t0 = performance.now();
    const r = q({ sort: { id: "location", desc: false }, filters: { status: ["candidate", "fixed"], severity: ["1", "2"] }, search: "rule surface" });
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(16);
    expect(r.matched).toBeGreaterThan(0);
    expect(r.rows.every((x) => x.status !== "in-progress" && (x.severity === 1 || x.severity === 2))).toBe(true);
  });

  test("filtering then paging keeps every matched row exactly once", () => {
    const r = runQuery({ rows: big, rowId: (x) => x.id, columns, filters, search, state: state({ sort: { id: "severity", desc: true }, filters: { status: ["candidate"] } }) });
    expect(r.matched).toBe(241);
    const seen = new Set<string>();
    const { pageCount } = pageOf(r.rows, 1, 50);
    expect(pageCount).toBe(5);
    for (let p = 1; p <= pageCount; p++) for (const x of pageOf(r.rows, p, 50).rows) seen.add(x.id);
    expect(seen.size).toBe(241);
  });
});
