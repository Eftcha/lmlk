// Column filters (the header menus of every table), shared by the server lists and the browser-side tables.
//
// One value per column, kept in the address as f.<column>=… on the list pages:
//   list   values separated by "|", "(empty)" for blank   f.period=LB|IA I
//   text   contains                                       f.description=floor
//   code   locus / feature numbers, comma-separated       f.locus=L411, L412   (also 14/W1/L411)
//   basket basket numbers, comma-separated, or a range    f.basket=52532, 52540..52560
//   range  numbers, either side optional                  f.level=330..340.5
//   date   dates, either side optional                    f.opened=2014-08-01..2014-08-31
// and one list-wide filter that is not a column: f.adv=… (the advanced filter, src/lib/adv-filter.ts).

export type FilterKind = "list" | "text" | "code" | "basket" | "range" | "date" | "advanced";
export const EMPTY_VALUE = "(empty)";

export const splitList = (raw: string) => raw.split("|").filter(Boolean);
export const splitRange = (raw: string): [string, string] => {
  const [a = "", b = ""] = raw.split("..");
  return [a, b];
};

/** "Period: LB, IA I", "Level: 330–340", "Locus: “L41”" — for chips and tooltips. */
export function describeFilter(kind: FilterKind, raw: string): string {
  if (kind === "advanced") return "advanced filter"; // the filter bar names its conditions (describeSpec)
  if (kind === "list") {
    const v = splitList(raw);
    return v.length > 3 ? `${v.slice(0, 3).join(", ")} +${v.length - 3}` : v.join(", ");
  }
  if (kind === "text") return `“${raw}”`;
  if (kind === "code" || kind === "basket") return raw;
  const [a, b] = splitRange(raw);
  return a && b ? `${a} – ${b}` : a ? `from ${a}` : `up to ${b}`;
}

/** Does a value pass the filter? (Browser-side tables; the server lists filter in SQL.) */
export function passes(kind: FilterKind, raw: string, value: string | number | null): boolean {
  if (kind === "advanced") return true; // only on the server lists
  const empty = value === null || value === "";
  if (kind === "list") {
    const set = new Set(splitList(raw));
    return empty ? set.has(EMPTY_VALUE) : set.has(String(value));
  }
  if (kind === "text" || kind === "code" || kind === "basket") return !empty && String(value).toLowerCase().includes(raw.toLowerCase());
  if (empty) return false;
  const [a, b] = splitRange(raw);
  const cmp = (x: string | number, y: string) => (kind === "range" ? Number(x) - Number(y) : String(x).localeCompare(y));
  return (!a || cmp(value, a) >= 0) && (!b || cmp(value, b) <= 0);
}
