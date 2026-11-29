import "server-only";
import { PAGE_SIZE, type ListParams } from "@/lib/data";
import { keep, type SP } from "@/lib/params";

// "Opened from a list": a record link from a list page carries that list's filters and sort as ?list=…,
// so the record page can step to the previous / next record of the same list (RecordPager).

const BASE = ["q", "season", "area", "sort", "dir"];
const EXTRA = {
  loci: ["nophase"],
  baskets: ["content", "status", "nolocus", "dups"],
  objects: ["name"],
} as const;
export type ListName = keyof typeof EXTRA;

const keysOf = (name: ListName) => [...BASE, ...EXTRA[name]];

/** Adds `key=value` to a link that may already have a query (e.g. ?dup=1). */
export function withParam(url: string, key: string, value: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

/** On a list page: the value to put in ?list= on each record link. */
export function listValue(name: ListName, sp: SP): string {
  return new URLSearchParams(keep(sp, keysOf(name))).toString();
}

/** On a record page: the list it was opened from, or null if it was not opened from a list. */
export function readList(name: ListName, sp: SP): { qs: string; params: ListParams } | null {
  const v = sp.list;
  if (typeof v !== "string") return null;
  const src = new URLSearchParams(v), out = new URLSearchParams();
  for (const k of keysOf(name)) { const x = src.get(k); if (x) out.set(k, x); }
  const get = (k: string) => out.get(k) ?? undefined;
  return {
    qs: out.toString(),
    params: {
      q: get("q"), season: get("season"), area: get("area"), sort: get("sort"), dir: get("dir"),
      extra: Object.fromEntries(EXTRA[name].map((k) => [k, get(k)])),
    },
  };
}

/** Back to the list, on the page that shows the record at position `pos`. */
export function listHref(path: string, qs: string, pos: number): string {
  const q = new URLSearchParams(qs);
  if (pos > PAGE_SIZE) q.set("page", String(Math.ceil(pos / PAGE_SIZE)));
  return q.size ? `${path}?${q}` : path;
}
