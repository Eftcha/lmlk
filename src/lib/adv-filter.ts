// Advanced filter (the "Advanced filter" window on every list page), shared by the server and the browser.
//
// Built like FileMaker's find requests:
//   - a request is a set of conditions that must all match (AND);
//   - several requests: a record matches any of them (OR);
//   - an "omit" request takes the records it matches out of the result.
// It lives in the address as one column filter, f.adv=<JSON>, so the list, previous / next on record pages,
// Excel export and printed cards all follow it (see colWhere / whereOf in src/lib/data.ts).
//
// The JSON is a list of requests: [{"omit":true?, "c":[[field, op, value?], …]}, …]
//   value: a string, a list of strings ("in" / "not_in"), or [from, to] ("between", either side may be "").
// Fields and operators come only from the catalog below; anything else is ignored. Values always reach SQL
// as parameters, never as text of the query.

import { ENTITIES, type EntityKey, type FieldType } from "@/lib/entities";

export type ListKey = "loci" | "features" | "baskets" | "objects" | "types" | "botany";
export type AdvType = "text" | "list" | "num" | "date" | "bool" | "code" | "basket";

export type AdvField = {
  key: string;
  label: string;
  /** Heading in the field menu. */
  group: string;
  type: AdvType;
  /** SQL expression in the list's own FROM (or, with `rel`, in the related records' FROM). */
  expr: string;
  /**
   * Related records: the condition holds when any related record matches (EXISTS);
   * "is none of", "does not contain"… mean that none of them does (NOT EXISTS).
   */
  rel?: { from: string; on: string };
  /** A list of numbers (season): also offers between / at least / at most. */
  numeric?: boolean;
  /** "code" fields: table alias and letter of the locus / feature number (see codeWhere in data.ts). */
  alias?: string;
  letter?: "L" | "F";
};

export type Cond = [field: string, op: string, value?: string | string[]];
export type Request = { omit?: boolean; c: Cond[] };
export type Spec = Request[];

export const MAX_REQUESTS = 10;
export const MAX_CONDITIONS = 15;

// ------------------------------------------------------------------ operators
export type ValueShape = "none" | "one" | "many" | "two";
export type OpDef = { op: string; label: string; value: ValueShape };

const o = (op: string, label: string, value: ValueShape): OpDef => ({ op, label, value });
const EMPTY = [o("empty", "is empty", "none"), o("not_empty", "is not empty", "none")];

export const OPS: Record<AdvType, OpDef[]> = {
  list: [o("in", "is any of", "many"), o("not_in", "is none of", "many"), o("contains", "contains", "one"), o("not_contains", "does not contain", "one"), ...EMPTY],
  text: [o("contains", "contains", "one"), o("not_contains", "does not contain", "one"), o("is", "is exactly", "one"), o("is_not", "is not", "one"),
    o("starts", "starts with", "one"), ...EMPTY],
  num: [o("eq", "=", "one"), o("ne", "≠", "one"), o("gte", "at least", "one"), o("lte", "at most", "one"), o("between", "between", "two"), ...EMPTY],
  date: [o("eq", "on", "one"), o("between", "between", "two"), o("gte", "on or after", "one"), o("lte", "on or before", "one"), ...EMPTY],
  bool: [o("yes", "is yes", "none"), o("no", "is no", "none"), o("unknown", "is not filled in", "none")],
  code: [o("is", "is one of", "one"), o("is_not", "is none of", "one"), ...EMPTY],
  basket: [o("is", "is one of", "one"), o("is_not", "is none of", "one"), ...EMPTY],
};
/** Extra operators for a list of numbers (season). */
const NUMERIC_LIST: OpDef[] = [o("between", "between", "two"), o("gte", "at least", "one"), o("lte", "at most", "one")];

export function opsFor(f: AdvField): OpDef[] {
  if (f.type === "list" && f.numeric) return [...OPS.list.slice(0, 2), ...NUMERIC_LIST, ...EMPTY];
  return OPS[f.type];
}

/** Negative operators and the positive one they deny (NOT … / NOT EXISTS …). */
export const NEGATION: Record<string, string> = {
  not_in: "in", not_contains: "contains", is_not: "is", ne: "eq", empty: "not_empty",
};

// ------------------------------------------------------------------ field catalog
const ENTITY_TYPE: Record<FieldType, AdvType> = { text: "text", textarea: "text", decimal: "num", int: "num", date: "date", bool: "bool", status: "list" };

/** Every field of a record card (not those hidden at the team's request), as conditions on alias.col. */
function cardFields(entity: EntityKey, alias: string): AdvField[] {
  return ENTITIES[entity].fields.filter((f) => !f.hidden).map((f) => ({
    key: f.col, label: f.label, group: f.section, expr: `${alias}.${f.col}`,
    type: f.type === "text" && f.suggest ? "list" : ENTITY_TYPE[f.type],
  }));
}
const field = (key: string, label: string, group: string, type: AdvType, expr: string, more: Partial<AdvField> = {}): AdvField =>
  ({ key, label, group, type, expr, ...more });
const season = (expr: string, group: string) => field("season", "Season", group, "list", expr, { numeric: true });
const area = (expr: string, group: string) => field("area", "Area", group, "list", expr);
const hasImages = (entity: string, alias: string, group: string) => field("images", "Has images", group, "bool",
  `EXISTS (SELECT 1 FROM media_link xml JOIN media xm ON xm.id = xml.media_id WHERE xml.entity_type = '${entity}' AND xml.entity_id = ${alias}.id AND xml.deleted_at IS NULL AND xm.deleted_at IS NULL)`);
/** The locus a record belongs to (alias l). */
const locusOf = (group = "Locus"): AdvField[] => [
  field("locus", "Locus", group, "code", "l.code", { alias: "l", letter: "L" }),
  field("locus.type", "Locus type", group, "list", "l.locus_type"),
  field("locus.phase", "Locus phase", group, "list", "l.phase"),
  field("locus.period", "Locus period", group, "list", "l.period"),
];

const READINGS_OF_LOCUS = "basket xb JOIN basket_period_reading xr ON xr.basket_id = xb.id AND xr.deleted_at IS NULL";
const OBJECTS_OF_LOCUS = "find_object xo JOIN basket xb ON xb.id = xo.basket_id";

const CATALOG: Record<ListKey, AdvField[]> = {
  loci: [
    field("locus", "Locus", "Locus", "code", "l.code", { alias: "l", letter: "L" }),
    season("l.season_code", "Locus"), area("l.area_code", "Locus"),
    ...cardFields("locus", "l"),
    field("baskets.content", "Basket content", "Its baskets", "list", "xb.content", { rel: { from: "basket xb", on: "xb.locus_id = l.id" } }),
    field("baskets.status", "Basket status", "Its baskets", "list", "xb.status", { rel: { from: "basket xb", on: "xb.locus_id = l.id" } }),
    field("baskets.date", "Basket date", "Its baskets", "date", "xb.basket_date", { rel: { from: "basket xb", on: "xb.locus_id = l.id" } }),
    field("readings.period", "Pottery reading period", "Its baskets", "list", "xr.period", { rel: { from: READINGS_OF_LOCUS, on: "xb.locus_id = l.id" } }),
    field("baskets.count", "Number of baskets", "Its baskets", "num", "(SELECT COUNT(*) FROM basket b WHERE b.locus_id = l.id)"),
    field("objects.material", "Object material", "Its objects", "list", "xo.material", { rel: { from: OBJECTS_OF_LOCUS, on: "xb.locus_id = l.id" } }),
    field("objects.name", "Object", "Its objects", "list", "xo.object_name", { rel: { from: OBJECTS_OF_LOCUS, on: "xb.locus_id = l.id" } }),
    field("objects.period", "Object period", "Its objects", "list", "xo.period", { rel: { from: OBJECTS_OF_LOCUS, on: "xb.locus_id = l.id" } }),
    field("features", "Has features dug as this locus", "Related", "bool", "EXISTS (SELECT 1 FROM feature xf WHERE xf.dug_as_locus_id = l.id)"),
    hasImages("locus", "l", "Related"),
  ],
  features: [
    field("feature", "Feature", "Feature", "code", "f.code", { alias: "f", letter: "F" }),
    season("f.season_code", "Feature"), area("f.area_code", "Feature"),
    ...cardFields("feature", "f"),
    field("dug_as", "Dug as locus", "Dug as locus", "code", "d.code", { alias: "d", letter: "L" }),
    field("dug_as.type", "Locus type", "Dug as locus", "list", "d.locus_type"),
    field("dug_as.phase", "Locus phase", "Dug as locus", "list", "d.phase"),
    field("dug_as.period", "Locus period", "Dug as locus", "list", "d.period"),
    field("elevation", "Elevation", "Related", "num", "xe.elevation",
      { rel: { from: "feature_elevation xe", on: "xe.feature_id = f.id AND xe.deleted_at IS NULL" } }),
    hasImages("feature", "f", "Related"),
  ],
  baskets: [
    field("basket", "Basket", "Basket", "basket", "b.basket_no"),
    season("b.season_code", "Basket"), area("b.area_code", "Basket"),
    ...cardFields("basket", "b"),
    field("from_level", "From level", "Levels", "num", "b.from_level"),
    field("to_level", "Level", "Levels", "num", "b.to_level"),
    ...locusOf(),
    field("readings.period", "Pottery reading period", "Pottery reading", "list", "xr.period",
      { rel: { from: "basket_period_reading xr", on: "xr.basket_id = b.id AND xr.deleted_at IS NULL" } }),
    field("readings.quantity", "Pottery reading quantity", "Pottery reading", "num", "xr.quantity",
      { rel: { from: "basket_period_reading xr", on: "xr.basket_id = b.id AND xr.deleted_at IS NULL" } }),
    field("objects.material", "Object material", "Its objects", "list", "xo.material", { rel: { from: "find_object xo", on: "xo.basket_id = b.id" } }),
    field("objects.name", "Object", "Its objects", "list", "xo.object_name", { rel: { from: "find_object xo", on: "xo.basket_id = b.id" } }),
    field("parent", "Sub-basket of", "Related", "basket", "p.basket_no"),
    field("is_sub", "Is a sub-basket", "Related", "bool", "b.parent_basket_id IS NOT NULL"),
    hasImages("basket", "b", "Related"),
  ],
  objects: [
    field("object", "Object no.", "Object", "text", "o.object_no"),
    season("b.season_code", "Object"), area("b.area_code", "Object"),
    ...cardFields("object", "o"),
    field("type", "Pottery type", "Pottery type", "list", "t.type_code"),
    field("type.class", "Type class", "Pottery type", "list", "t.vessel_class"),
    field("basket", "Basket", "Basket", "basket", "b.basket_no"),
    field("basket.content", "Basket content", "Basket", "list", "b.content"),
    field("basket.status", "Basket status", "Basket", "list", "b.status"),
    field("basket.date", "Basket date", "Basket", "date", "b.basket_date"),
    ...locusOf(),
    hasImages("object", "o", "Related"),
  ],
  types: [
    field("type", "Type", "Type", "text", "t.type_code"),
    ...cardFields("pottery_type", "t"),
    field("objects.season", "Season of its objects", "Its objects", "list", "xb.season_code",
      { numeric: true, rel: { from: "find_object xo JOIN basket xb ON xb.id = xo.basket_id", on: "xo.pottery_type_id = t.id" } }),
    field("objects.area", "Area of its objects", "Its objects", "list", "xb.area_code",
      { rel: { from: "find_object xo JOIN basket xb ON xb.id = xo.basket_id", on: "xo.pottery_type_id = t.id" } }),
    field("objects.count", "Number of objects", "Its objects", "num", "(SELECT COUNT(*) FROM find_object o WHERE o.pottery_type_id = t.id)"),
    hasImages("pottery_type", "t", "Related"),
  ],
  botany: [
    field("basket", "Basket", "Sample", "basket", "b.basket_no"),
    season("b.season_code", "Sample"), area("b.area_code", "Sample"),
    ...cardFields("archaeobotany", "a"),
    ...locusOf(),
  ],
};

export const advFields = (list: ListKey): AdvField[] => CATALOG[list] ?? [];
export const advField = (list: ListKey, key: string): AdvField | undefined => CATALOG[list]?.find((f) => f.key === key);
export const isAdvList = (v: string): v is ListKey => v in CATALOG;

// ------------------------------------------------------------------ reading and writing the address value
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : undefined);

/** The filter from the address; malformed parts are dropped, never an error. */
export function parseSpec(raw: string | undefined | null): Spec {
  if (!raw) return [];
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(data)) return [];
  const out: Spec = [];
  for (const r of data.slice(0, MAX_REQUESTS)) {
    if (!r || typeof r !== "object" || !Array.isArray((r as Request).c)) continue;
    const c: Cond[] = [];
    for (const x of (r as Request).c.slice(0, MAX_CONDITIONS)) {
      if (!Array.isArray(x)) continue;
      const [f, op, v] = x as unknown[];
      const fk = str(f, 60), opk = str(op, 20);
      if (!fk || !opk) continue;
      const value = Array.isArray(v) ? v.slice(0, 500).map((y) => str(y) ?? "") : str(v);
      c.push(value === undefined ? [fk, opk] : [fk, opk, value]);
    }
    if (c.length) out.push((r as Request).omit ? { omit: true, c } : { c });
  }
  return out;
}

/** Only the complete conditions (a value where the operator needs one), and requests that keep any. */
export function cleanSpec(list: ListKey, spec: Spec): Spec {
  const out: Spec = [];
  for (const r of spec) {
    const c = r.c.filter(([fk, op, v]) => {
      const f = advField(list, fk);
      const def = f && opsFor(f).find((x) => x.op === op);
      if (!def) return false;
      if (def.value === "none") return true;
      if (def.value === "many") return Array.isArray(v) && v.length > 0;
      if (def.value === "two") return Array.isArray(v) && v.some((y) => y.trim() !== "");
      return typeof v === "string" && v.trim() !== "";
    });
    if (c.length) out.push(r.omit ? { omit: true, c } : { c });
  }
  return out;
}

export const serializeSpec = (spec: Spec): string => JSON.stringify(spec);

/**
 * What the checklist of condition j of request i depends on, for /api/adv-filter?…&spec=…&at=0.0: that request first
 * with the condition itself (without its value) first, then only the complete conditions that narrow it (the
 * request's others; the omit requests; for an omit request also the find requests). The text changes only when the
 * narrowing does, so ticking values or typing an unfinished condition does not reload the list. Empty when nothing
 * narrows it.
 */
export function checklistContext(list: ListKey, spec: Spec, i: number, j: number): string {
  const r = spec[i];
  if (!r?.c[j]) return "";
  const [fk, op] = r.c[j];
  const own = cleanSpec(list, [{ c: r.c.filter((_, k) => k !== j) }])[0]?.c ?? [];
  const rest = cleanSpec(list, spec.filter((x, k) => k !== i && (r.omit || x.omit)));
  if (!own.length && !rest.length) return "";
  return serializeSpec([{ ...(r.omit ? { omit: true } : {}), c: [[fk, op], ...own] }, ...rest]);
}

// ------------------------------------------------------------------ describing it (chips, tooltips)
function describeCond(list: ListKey, [fk, op, v]: Cond): string {
  const f = advField(list, fk);
  if (!f) return "";
  const def = opsFor(f).find((x) => x.op === op);
  if (!def) return "";
  let value = "";
  if (def.value === "many" && Array.isArray(v)) value = v.length > 4 ? `${v.slice(0, 4).join(", ")} +${v.length - 4}` : v.join(", ");
  else if (def.value === "two" && Array.isArray(v)) value = `${v[0] || "…"} – ${v[1] || "…"}`;
  else if (typeof v === "string") value = f.type === "text" || def.op.includes("contains") ? `“${v}”` : v;
  const opText = def.op === "in" ? "" : def.op === "eq" && f.type === "num" ? "=" : def.label;
  return [f.label, opText, value].filter(Boolean).join(" ");
}

/** "Area A1, T2 · Season 20 – 25 or (Area S1) · omit (Status --)" */
export function describeSpec(list: ListKey, spec: Spec): string {
  const find = spec.filter((r) => !r.omit).map((r) => r.c.map((c) => describeCond(list, c)).filter(Boolean).join(" · "));
  const omit = spec.filter((r) => r.omit).map((r) => r.c.map((c) => describeCond(list, c)).filter(Boolean).join(" · "));
  const parts = [find.length > 1 ? find.map((s) => `(${s})`).join(" or ") : find[0] ?? "", ...omit.map((s) => `omit (${s})`)].filter(Boolean);
  return parts.join(" · ");
}
