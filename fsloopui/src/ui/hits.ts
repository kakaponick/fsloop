// Where a search's tokens hit a text (table #12): the ranges every painter of hits marks — the table's `Highlight`,
// and a list row that says its hit lies in its closed detail. It lives under both kits, so `src/ui` never reaches up
// into `src/table` (cand-1).

/** The [start, end) ranges of `text` that hold a token, merged and in order: the search's hits to highlight. */
export function hitRanges(text: string, toks: readonly string[]): [number, number][] {
  if (!toks.length || !text) return [];
  const hay = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const t of toks) {
    for (let at = hay.indexOf(t); at !== -1; at = hay.indexOf(t, at + t.length)) ranges.push([at, at + t.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}
