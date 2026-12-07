// Saved filters (src/app/saved-filter-actions.ts): which part of a list page's address is a "filter".
// Everything that sets what the list shows and in which order — search, season, area, the list's own selects and
// yes/no flags, column filters (f.*), the advanced filter (f.adv) and the sort — but not the page number.
// Keys are put in a fixed order, so the same filter always gives the same text (and the menu can tick the one
// that is open now).

const DROP = new Set(["page", "list"]);
export const MAX_QUERY = 8000;

export function normalizeQuery(qs: string): string {
  const src = new URLSearchParams(qs);
  const pairs: [string, string][] = [];
  for (const [k, v] of src) {
    if (DROP.has(k) || !v.trim() || !/^[a-z][a-z0-9_.]{0,40}$/i.test(k)) continue;
    if (!pairs.some(([x]) => x === k)) pairs.push([k, v.trim()]);
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return new URLSearchParams(pairs.slice(0, 60)).toString();
}
