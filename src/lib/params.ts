// Reading search parameters (?q=…&season=…) into plain strings.
export type SP = Record<string, string | string[] | undefined>;

export function str(sp: SP, key: string): string | undefined {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() ? s.trim() : undefined;
}

/** The filters to keep when paging. */
export function keep(sp: SP, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = str(sp, k);
    if (v) out[k] = v;
  }
  return out;
}
