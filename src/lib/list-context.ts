import "server-only";
import { PAGE_SIZE, type ListName, type ListParams } from "@/lib/data";
import { keep, type SP } from "@/lib/params";

// The settings of a list page in its address: search box, season, area, the list's own select boxes and
// yes/no flags, sort, and the column filters from the header menus (f.<column>=…).
// A record link from a list carries them as ?list=…, so the record page can step to the previous / next
// record of the same list (RecordPager).

const BASE = ["q", "season", "area", "sort", "dir"];
const EXTRA: Record<ListName, readonly string[]> = {
  loci: ["nophase"],
  features: ["type"],
  baskets: ["content", "status", "nolocus", "dups"],
  objects: ["name"],
  types: [],
  botany: [],
};
export type { ListName };

/** The address keys a list keeps (column filters f.* are always kept, see keep()). */
export const listKeys = (name: ListName) => [...BASE, ...EXTRA[name]];

type FullParams = ListParams & { extra: Record<string, string | undefined>; cols: Record<string, string> };

function fromSearch(name: ListName, s: URLSearchParams): FullParams {
  const get = (k: string) => s.get(k)?.trim() || undefined;
  const cols: Record<string, string> = {};
  for (const [k, v] of s) if (k.startsWith("f.") && v) cols[k.slice(2)] = v;
  return {
    q: get("q"), season: get("season"), area: get("area"), sort: get("sort"), dir: get("dir"), page: get("page"),
    extra: Object.fromEntries(EXTRA[name].map((k) => [k, get(k)])),
    cols,
  };
}
const toSearch = (sp: SP) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const x = Array.isArray(v) ? v[0] : v; if (x !== undefined) s.set(k, x); }
  return s;
};

/** On a list page: its settings from the address. */
export const listParams = (name: ListName, sp: SP): FullParams => fromSearch(name, toSearch(sp));

/** Adds `key=value` to a link that may already have a query (e.g. ?dup=1). */
export function withParam(url: string, key: string, value: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

/** On a list page: the value to put in ?list= on each record link. */
export function listValue(name: ListName, sp: SP): string {
  return new URLSearchParams(keep(sp, listKeys(name))).toString();
}

/** On a record page: the list it was opened from, or null if it was not opened from a list. */
export function readList(name: ListName, sp: SP): { qs: string; params: ListParams } | null {
  const v = sp.list;
  if (typeof v !== "string") return null;
  const src = new URLSearchParams(v), out = new URLSearchParams();
  const keys = new Set(listKeys(name));
  for (const [k, x] of src) if (x && (keys.has(k) || k.startsWith("f."))) out.set(k, x);
  return { qs: out.toString(), params: { ...fromSearch(name, out), page: undefined } };
}

/** Back to the list, on the page that shows the record at position `pos`. */
export function listHref(path: string, qs: string, pos: number): string {
  const q = new URLSearchParams(qs);
  if (pos > PAGE_SIZE) q.set("page", String(Math.ceil(pos / PAGE_SIZE)));
  return q.size ? `${path}?${q}` : path;
}
