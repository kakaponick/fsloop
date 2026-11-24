// A recorded time read one way (cand-11, cand-21): the sidebar's order and the default run rank by `timeOf`, and every
// view hands the run's update time to its status bar through `isoOf`.

/** An ISO time's epoch ms; absent or unreadable — 0, so it ranks last. */
export const timeOf = (iso: string | null): number => (iso ? Date.parse(iso) || 0 : 0);

/** The run's update time (epoch ms) as the status bar takes it; none — null. */
export const isoOf = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());
