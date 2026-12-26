// The one client module that sorts, filters, searches and pages a table's full row set (rules/ui → Tables 1, an
// override of table → Tables are server-side: a run arrives whole). Every view with a table — and every view that
// filters a list without one — runs its rows through here; nothing sorts, filters, searches or pages elsewhere.
//
// - Sort: by a column's rank function, stable (ties keep the data's order); an absent rank sorts last both ways.
// - Filters combine (AND across filters, OR across one filter's chosen values); an empty choice means «все».
// - Counts: every option of a filter is counted over the set that passes the search and every other filter.
// - Search (table #12): the term splits into tokens; identifier fields match if any token is in any of them, free
//   text if every token is in some free-text field; a row passes if it passes either test. A row with a number of its
//   own («#12») is found by it exactly, never by a part of another's (p3-assess-craft-journal#craft-1); a bare number no
//   row holds is text (p4 craft-14).
// - Paging never drops or repeats a row.

/** A sort: the column and its direction. */
export interface SortSpec {
  id: string;
  desc: boolean;
}

/** A column's sort key: a number or a string; null or undefined sorts last in both directions. */
export type Rank = number | string | null | undefined;

export interface SortColumn<R> {
  id: string;
  rank: (row: R) => Rank;
}

/** A filter's chosen values per filter id; an absent or empty list means «все». */
export type Filters = Readonly<Record<string, readonly string[]>>;

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDef<R> {
  id: string;
  /** The field's name: «Серьёзность». */
  label: string;
  /** The values a row carries for this field; a row may carry several (a finding's units). */
  values: (row: R) => readonly string[];
  options: readonly FilterOption[];
  /** A combobox's field placeholder: «Найти юнит». */
  placeholder?: string;
  /** Set by «Вид»'s presets alone (design-3): the toolbar draws no control for it, «Вид» names it. */
  byPreset?: boolean;
  /** Its value is the operator's own, set in the table («Оценка»): while it filters, his act takes a row out of it, on a
   * closed run too, so the held strip stands there to place the row (p4 craft-4; rules/ui → Live data 3). */
  byOperator?: boolean;
}

/** What tells a filter's place in the toolbar: its id, and whether only presets set it. */
export type FilterKey = Pick<FilterDef<never>, "id" | "byPreset">;

export interface SearchDef<R> {
  /** The row's own number, digits alone («12»), where its rows are numbered: «#12», «j12» and a bare «12» keep the row
   * with that number and no other. A bare number beside a word is text («проход 2»), as is one no row holds («500»). */
  number?: (row: R) => string;
  /** Identifier fields — ids, file paths, names: any token in any of them passes the row. */
  identifiers: (row: R) => readonly (string | null | undefined)[];
  /** Free-text fields — a rule, an observation: every token must be in one of them. */
  text: (row: R) => readonly (string | null | undefined)[];
  /** Names the fields searched: «Текст, файл, id, юнит». */
  placeholder: string;
}

/** A named set of filters, the «Вид» select (rules/ui → Conventions 16). */
export interface Preset {
  id: string;
  label: string;
  filters: Filters;
  /** What the slice holds, in the words of the view's own state map: [«пишется», «проверяется», «отладка»,
   * «вливается»]. What fills the view when it is empty, and — where it holds several — the «Вид» option's muted second
   * part (`presetDetail`). Absent: its filters' values in their options' words. */
  holds?: readonly string[];
}

/** A preset's muted second part (the design check of pass 3): the words it holds joined by «, » — only where it holds
 * several; a label that names its one value says it alone. The one place the second part is built. */
export const presetDetail = (preset: Preset): string | undefined => (preset.holds && preset.holds.length > 1 ? preset.holds.join(", ") : undefined);

export interface QueryState {
  sort: SortSpec | null;
  filters: Filters;
  search: string;
}

export interface QueryInput<R> {
  rows: readonly R[];
  rowId: (row: R) => string;
  columns: readonly SortColumn<R>[];
  filters: readonly FilterDef<R>[];
  search: SearchDef<R> | null;
  state: QueryState;
  /** Rows shown even when the filters hide them — a row a link asked for — marked as outside the filter. */
  include?: ReadonlySet<string>;
  presets?: readonly Preset[];
}

export interface QueryResult<R> {
  /** The rows the filters and the search keep, plus the included ones, in sort order. */
  rows: R[];
  /** Ids of the included rows the filters hide. */
  outside: Set<string>;
  /** Rows the filters and the search keep: «{matched} из {total}». */
  matched: number;
  /** Rows the filters keep before the search: what a search alone hides when `matched` is 0. */
  unsearched: number;
  total: number;
  /** Per filter, per option value: the rows that pass the search and every other filter and carry the value;
   * `""` holds the count for «все». */
  counts: Record<string, Record<string, number>>;
  /** Per preset: the rows its filters keep under the current search. */
  presetCounts: Record<string, number>;
}

/** The term's tokens: split on spaces, commas and semicolons, lower-cased, each once. */
export function tokens(term: string): string[] {
  const out: string[] = [];
  for (const raw of term.toLowerCase().split(/[\s,;]+/)) if (raw && !out.includes(raw)) out.push(raw);
  return out;
}

const lower = (fields: readonly (string | null | undefined)[]): string[] => {
  const out: string[] = [];
  for (const f of fields) if (f) out.push(f.toLowerCase());
  return out;
};

/** A token shaped as a row's own number: marked as the run writes it («#12», «j12»), or its digits alone. */
const NUMBER = /^[#j]?(\d+)$/;

/** Whether a row passes the search's tokens (no tokens: every row). */
export function searchPasses<R>(row: R, toks: readonly string[], def: SearchDef<R> | null): boolean {
  if (!toks.length || !def) return true;
  let idToks = toks;
  if (def.number) {
    const own = def.number(row);
    idToks = toks.filter((t) => !NUMBER.test(t));
    // a marked number is always an id; a bare one only where no word stands beside it
    if (toks.some((t) => NUMBER.exec(t)?.[1] === own && (idToks.length === 0 || t !== own))) return true;
    if (idToks.length === 0) return false;
  }
  const ids = lower(def.identifiers(row));
  if (idToks.some((t) => ids.some((f) => f.includes(t)))) return true;
  const text = lower(def.text(row));
  return text.length > 0 && toks.every((t) => text.some((f) => f.includes(t)));
}

/** The search over a whole list: a term of bare numbers no row holds as its own names no row, so it is text — «500» finds
 * «HTTP 500» (p4 craft-14); «#500» and «j500» stay ids. */
function searchOver<R>(rows: readonly R[], toks: readonly string[], def: SearchDef<R> | null): SearchDef<R> | null {
  const own = def?.number;
  if (!own || !toks.length || !toks.every((t) => /^\d+$/.test(t))) return def;
  if (rows.some((row) => toks.includes(own(row)))) return def;
  return { ...def, number: undefined, identifiers: () => [] };
}

const collator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

/** Compares two ranks: numbers before strings, an absent rank after both. */
export function compareRanks(a: Rank, b: Rank): number {
  const na = a === null || a === undefined;
  const nb = b === null || b === undefined;
  if (na || nb) return na === nb ? 0 : na ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1;
  if (typeof b === "number") return 1;
  return collator.compare(a, b);
}

/** Sorts by the column's rank, stable; descending flips the order of present ranks, absent ones stay last. */
export function sortRows<R>(rows: readonly R[], column: SortColumn<R> | undefined, desc: boolean): R[] {
  if (!column) return [...rows];
  const keyed = rows.map((row, i) => ({ row, i, k: column.rank(row) }));
  keyed.sort((x, y) => {
    const xa = x.k === null || x.k === undefined;
    const ya = y.k === null || y.k === undefined;
    let c: number;
    if (xa || ya) c = xa === ya ? 0 : xa ? 1 : -1;
    else c = desc ? -compareRanks(x.k, y.k) : compareRanks(x.k, y.k);
    return c || x.i - y.i;
  });
  return keyed.map((k) => k.row);
}

/** The next sort after a click on a header (table #2): the same column flips, another one starts descending. */
export function nextSort(current: SortSpec | null, id: string): SortSpec {
  if (current && current.id === id) return { id, desc: !current.desc };
  return { id, desc: true };
}

/** The filters with empty choices dropped, so «все» equals an absent key. With `defined` — the view's filters — a stored
 * key of a filter the view no longer has is dropped on read too (design-8: a removed filter), and so are the values of
 * the filters only presets set when no preset of the view holds them (design-3): no filter acts that the toolbar cannot
 * name. */
export function normalizeFilters(filters: Filters, defined?: readonly FilterKey[], presets: readonly Preset[] = []): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const k of Object.keys(filters).sort()) if (filters[k]?.length && (!defined || defined.some((d) => d.id === k))) out[k] = [...filters[k]].sort();
  const own = presetsOwn(out, defined);
  if (Object.keys(own).length && !presets.some((p) => sameFilters(presetsOwn(p.filters, defined), own))) for (const k of Object.keys(own)) delete out[k];
  return out;
}

/** The part of `filters` only presets set. */
const presetsOwn = (filters: Filters, defined: readonly FilterKey[] = []): Filters => Object.fromEntries(Object.entries(filters).filter(([k]) => defined.some((d) => d.byPreset && d.id === k)));

export const sameFilters = (a: Filters, b: Filters): boolean => JSON.stringify(normalizeFilters(a)) === JSON.stringify(normalizeFilters(b));

/** The preset «Вид» names, or null — «Свой набор»: the one whose filters equal the current ones. A filter only presets
 * set (`byPreset`) keeps its preset's name whatever the visible filters add (design-3), since nothing else on the toolbar
 * names it; so does «Все» in a view whose every preset sets such filters alone. */
export function presetOf(filters: Filters, presets: readonly Preset[], defined: readonly FilterKey[] = []): Preset | null {
  const exact = presets.find((p) => sameFilters(p.filters, filters));
  if (exact || !defined.some((d) => d.byPreset)) return exact ?? null;
  const own = presetsOwn(filters, defined);
  const ofOwn = (p: Preset) => sameFilters(presetsOwn(p.filters, defined), p.filters);
  if (!Object.keys(normalizeFilters(own)).length && !presets.every(ofOwn)) return null;
  return presets.find((p) => ofOwn(p) && sameFilters(p.filters, own)) ?? null;
}

export const activeFilterCount = (filters: Filters): number => Object.keys(normalizeFilters(filters)).length;

export function runQuery<R>({ rows, rowId, columns, filters, search, state, include, presets = [] }: QueryInput<R>): QueryResult<R> {
  const toks = tokens(state.search);
  const searchable = searchOver(rows, toks, search);
  const chosen = filters.map((f) => {
    const values = state.filters[f.id];
    return values && values.length ? new Set(values) : null;
  });
  const all = (1 << filters.length) - 1;
  const counts: Record<string, Record<string, number>> = {};
  for (const f of filters) counts[f.id] = { "": 0 };
  const presetSets = presets.map((p) => filters.map((f) => (p.filters[f.id]?.length ? new Set(p.filters[f.id]) : null)));
  const presetCounts: Record<string, number> = Object.fromEntries(presets.map((p) => [p.id, 0]));

  const kept: R[] = [];
  const outside = new Set<string>();
  let matched = 0;
  let unsearched = 0;
  for (const row of rows) {
    const searched = searchPasses(row, toks, searchable);
    const values = filters.map((f) => f.values(row));
    let mask = 0;
    for (let i = 0; i < filters.length; i++) {
      const set = chosen[i];
      if (!set || values[i].some((v) => set.has(v))) mask |= 1 << i;
    }
    if (searched) {
      for (let i = 0; i < filters.length; i++) {
        if ((mask | (1 << i)) !== all) continue;
        const c = counts[filters[i].id];
        c[""]++;
        for (const v of new Set(values[i])) c[v] = (c[v] ?? 0) + 1;
      }
      presets.forEach((p, pi) => {
        if (presetSets[pi].every((set, i) => !set || values[i].some((v) => set.has(v)))) presetCounts[p.id]++;
      });
    }
    if (mask === all) unsearched++;
    if (searched && mask === all) {
      matched++;
      kept.push(row);
    } else if (include?.has(rowId(row))) {
      outside.add(rowId(row));
      kept.push(row);
    }
  }
  const column = state.sort ? columns.find((c) => c.id === state.sort?.id) : undefined;
  return { rows: sortRows(kept, column, state.sort?.desc ?? false), outside, matched, unsearched, total: rows.length, counts, presetCounts };
}

/** «все» as a page size: no split. */
export const ALL_ROWS = "all";
/** «по экрану» as a page size (table #1 Fill): as many collapsed rows as the table's box shows, measured by the table
 * and never stored; it reaches the paging below as that number. */
export const FILL_ROWS = "fill";
export type PageSize = number | typeof ALL_ROWS | typeof FILL_ROWS;
/** A page size the paging works with: Fill already measured into its number. */
export type RowsPerPage = number | typeof ALL_ROWS;

export interface Page<T> {
  rows: readonly T[];
  /** 1-based, clamped into the pages that exist. */
  page: number;
  pageCount: number;
  /** 1-based index of the first row shown, 0 when none. */
  from: number;
  to: number;
}

/** The last page taken of each list: a clock tick asks for the same one again (p4 craft-13). */
const lastPages = new WeakMap<object, { page: number; size: RowsPerPage | null; of: Page<unknown> }>();

/** One page of a list; `null` or «all» is one page of everything. The same list, page and size give the same page, its
 * array included, so what is built from it is not rebuilt. */
export function pageOf<T>(list: readonly T[], page: number, size: RowsPerPage | null): Page<T> {
  const last = lastPages.get(list);
  if (last && last.page === page && last.size === size) return last.of as Page<T>;
  const of = cutPage(list, page, size);
  lastPages.set(list, { page, size, of });
  return of;
}

function cutPage<T>(list: readonly T[], page: number, size: RowsPerPage | null): Page<T> {
  if (size === null || size === ALL_ROWS || size <= 0) return { rows: [...list], page: 1, pageCount: 1, from: list.length ? 1 : 0, to: list.length };
  const pageCount = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
  const start = (p - 1) * size;
  const rows = list.slice(start, start + size);
  return { rows, page: p, pageCount, from: rows.length ? start + 1 : 0, to: start + rows.length };
}

/** The page that holds the item at `index` (0-based). */
export const pageOfIndex = (index: number, size: RowsPerPage | null): number => (size === null || size === ALL_ROWS || size <= 0 || index < 0 ? 1 : Math.floor(index / size) + 1);
