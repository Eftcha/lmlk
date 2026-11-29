// Reading search parameters (?q=…&season=…) into plain strings.
export type SP = Record<string, string | string[] | undefined>;

export function str(sp: SP, key: string): string | undefined {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() ? s.trim() : undefined;
}

/** Link builder for sortable list headers: keeps the filters, sets sort and direction, back to page 1. */
export function sortHref(sp: SP, filterKeys: string[]) {
  return (key: string, dir: "asc" | "desc") => "?" + new URLSearchParams({ ...keep(sp, filterKeys), sort: key, dir }).toString();
}

/** The filters to keep when paging or sorting: the given keys, and always the column filters (f.*). */
export function keep(sp: SP, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of [...keys, ...Object.keys(sp).filter((k) => k.startsWith("f."))]) {
    const v = str(sp, k);
    if (v) out[k] = v;
  }
  return out;
}
