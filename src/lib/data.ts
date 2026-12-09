import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { advField, type ListKey } from "@/lib/adv-filter";
import { advContextWhere, advWhere } from "@/lib/adv-sql";
import { EMPTY_VALUE, type FilterKind } from "@/lib/col-filters";
import { db } from "@/lib/db";
import { basketTarget, featureTarget, locusTarget, objectTarget, type MentionTarget } from "@/lib/mentions";
import type { PhotoItem } from "@/components/app-ui";

type Row = RowDataPacket & Record<string, unknown>;
export type SortDir = "asc" | "desc";
export type ListParams = {
  q?: string; season?: string; area?: string; page?: string; sort?: string; dir?: string;
  extra?: Record<string, string | undefined>;
  /** Column filters from the header menus: column key -> raw value (see FilterKind). */
  cols?: Record<string, string>;
};
export type ListResult = { rows: Row[]; total: number; page: number; pages: number };
export const PAGE_SIZE = 50;

async function rows(sql: string, args: unknown[] = []): Promise<Row[]> {
  const [r] = await db().query<Row[]>(sql, args);
  return r;
}
async function one(sql: string, args: unknown[] = []): Promise<Row | null> {
  return (await rows(sql, args))[0] ?? null;
}

/** Shared paging + filters. `where` pieces are ANDed. */
async function paged(select: string, from: string, where: [string, unknown[]][], order: string, p: ListParams): Promise<ListResult> {
  const w = where.filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const args = w.flatMap(([, a]) => a);
  const page = Math.max(1, Number(p.page) || 1);
  const [[{ n }]] = await db().query<Row[]>(`SELECT COUNT(*) n FROM ${from} ${clause}`, args);
  const list = await rows(`SELECT ${select} FROM ${from} ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`, [...args, PAGE_SIZE, (page - 1) * PAGE_SIZE]);
  return { rows: list, total: Number(n), page, pages: Math.ceil(Number(n) / PAGE_SIZE) };
}

/**
 * Sortable columns of a list: key -> sort expressions. Kind "t" = text (empty values last),
 * "n" = number/date (empty values last), "r" = raw (never empty). Unknown keys are ignored,
 * so only these expressions can reach SQL.
 */
type SortSpec = Record<string, [string, "t" | "n" | "r"][]>;
function orderBy(spec: SortSpec, p: ListParams, fallback: string): string {
  const parts = p.sort ? spec[p.sort] : undefined;
  if (!parts) return fallback;
  const dir = p.dir === "desc" ? "DESC" : "ASC";
  const keys = parts.map(([e, k]) =>
    k === "r" ? `${e} ${dir}` : k === "t" ? `(${e} IS NULL OR ${e} = '') ASC, ${e} ${dir}` : `(${e} IS NULL) ASC, ${e} ${dir}`);
  return [...keys, fallback].join(", ");
}
const LOCUS_CODE: [string, "t" | "n" | "r"][] = [["l.season_code", "n"], ["l.area_code", "t"], ["l.locus_no", "n"]];
const like = (q?: string) => `%${(q ?? "").trim()}%`;
function filt(col: string, v?: string): [string, unknown[]] {
  return v ? [`${col} = ?`, [v]] : ["", []];
}
/** A yes/no filter from the address (?nolocus=1): adds a fixed condition, never user text. */
function flag(on: string | undefined, condition: string): [string, unknown[]] {
  return on === "1" ? [condition, []] : ["", []];
}
function search(cols: string[], q?: string): [string, unknown[]] {
  if (!q?.trim()) return ["", []];
  return [cols.map((c) => `${c} LIKE ?`).join(" OR "), cols.map(() => like(q))];
}

// ------------------------------------------------------------------ filter options
export async function seasonsAndAreas() {
  const [s, a] = await Promise.all([rows("SELECT code FROM season ORDER BY code DESC"), rows("SELECT code FROM area ORDER BY code")]);
  return { seasons: s.map((r) => String(r.code)), areas: a.map((r) => String(r.code)) };
}

// ------------------------------------------------------------------ lists
//
// Every list page (/loci, /features, /baskets, /objects, /types, /botany) is described once here: its tables,
// its fixed filters (search box, season, area, …), its sortable columns and its filterable columns. The list
// itself, previous / next on record pages and the column-header filter menus all use the same description,
// so they always agree on which records are "in the list" and in which order.

export type ListName = "loci" | "features" | "baskets" | "objects" | "types" | "botany";

/**
 * Column filters from the address, one parameter per column (f.<column>=…):
 *   list   values separated by "|", "(empty)" for blank   f.period=LB|IA I
 *   text   contains                                       f.locus=L41
 *   range  numbers, either side optional                  f.level=330..340.5
 *   date   dates, either side optional                    f.opened=2014-08-01..2014-08-31
 */
type ColSpec = { expr: string; kind: FilterKind; alias?: string };

/**
 * Locus / feature numbers as typed in FileMaker: "L411", "411", "L. 411", "14/W1/L411", several separated by
 * commas. A bare number is that locus in every season and area the list still shows (season / area filters
 * narrow it). Anything else is matched as part of the code.
 */
function codeWhere(alias: string, letter: "L" | "F", raw: string): [string, unknown[]] {
  const noCol = letter === "L" ? "locus_no" : "feature_no";
  const ors: string[] = [], args: unknown[] = [];
  for (const token of raw.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
    const m = token.match(new RegExp(`^(?:AZK\\s*/\\s*)?(?:(\\d{2})\\s*/\\s*)?(?:([A-Z]\\d{0,2})\\s*/\\s*)?${letter}?\\s*\\.?\\s*(\\d{1,3})$`, "i"));
    if (m) {
      const parts = [`${alias}.${noCol} = ?`]; args.push(Number(m[3]));
      if (m[1]) { parts.push(`${alias}.season_code = ?`); args.push(Number(m[1])); }
      if (m[2]) { parts.push(`${alias}.area_code = ?`); args.push(m[2].toUpperCase()); }
      ors.push(`(${parts.join(" AND ")})`);
    } else {
      ors.push(`${alias}.code LIKE ?`); args.push(like(token));
    }
  }
  return [ors.join(" OR "), args];
}

/** Basket numbers: "52532", "52532, 52533", "52530..52560" (also "52530-52560"). */
function basketWhere(expr: string, raw: string): [string, unknown[]] {
  const ors: string[] = [], args: unknown[] = [];
  for (const token of raw.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
    const range = token.match(/^(\d{4,6})\s*(?:\.\.\.?|-|–)\s*(\d{4,6})$/);
    if (range) { ors.push(`(${expr} + 0 BETWEEN ? AND ?)`); args.push(Number(range[1]), Number(range[2])); }
    else if (/^\d{4,6}(\.\d{1,2})?$/.test(token)) { ors.push(`${expr} = ?`); args.push(token); }
    else { ors.push(`${expr} LIKE ?`); args.push(like(token)); }
  }
  return [ors.join(" OR "), args];
}

type ListDef = {
  select: string;
  from: string;
  where: (p: ListParams) => [string, unknown[]][];
  sort: SortSpec;
  fallback: string;
  cols: Record<string, ColSpec>;
  /** For previous / next: the record id and the columns its link needs. */
  id: string;
  linkCols: string;
};

const thumbOf = (entity: string, alias: string) =>
  `(SELECT m.id FROM media_link ml JOIN media m ON m.id = ml.media_id WHERE ml.entity_type='${entity}' AND ml.entity_id = ${alias}.id AND m.file_status='attached' AND ml.deleted_at IS NULL AND m.deleted_at IS NULL ORDER BY ml.seq LIMIT 1) thumb`;
const BASKETS_OF = "(SELECT COUNT(*) FROM basket b WHERE b.locus_id = l.id)";
const OBJECTS_OF_TYPE = "(SELECT COUNT(*) FROM find_object o WHERE o.pottery_type_id = t.id)";
const READINGS = "(SELECT GROUP_CONCAT(CONCAT_WS(' ', r.period, r.quantity) ORDER BY r.seq SEPARATOR ', ') FROM basket_period_reading r WHERE r.basket_id = b.id)";

const LISTS: Record<ListName, ListDef> = {
  loci: {
    select: `l.id, l.code, l.season_code, l.area_code, l.locus_no, l.square, l.locus_type, l.phase, l.period, l.date_open, l.status,
     LEFT(l.description, 140) description, ${BASKETS_OF} baskets, ${thumbOf("locus", "l")}`,
    from: "locus l",
    where: (p) => [filt("l.season_code", p.season), filt("l.area_code", p.area), flag(p.extra?.nophase, "l.phase IS NULL OR l.phase = ''"),
      search(["l.code", "l.description", "l.locus_type", "l.phase", "l.period", "l.square"], p.q)],
    sort: { locus: LOCUS_CODE, square: [["l.square", "t"]], type: [["l.locus_type", "t"]], phase: [["l.phase", "t"]], period: [["l.period", "t"]],
      opened: [["l.date_open", "n"]], status: [["l.status", "t"]], baskets: [[BASKETS_OF, "r"]] },
    fallback: "l.season_code DESC, l.area_code, l.locus_no",
    cols: { locus: { expr: "l.code", kind: "code", alias: "l" }, square: { expr: "l.square", kind: "list" }, type: { expr: "l.locus_type", kind: "list" },
      phase: { expr: "l.phase", kind: "list" }, period: { expr: "l.period", kind: "list" }, opened: { expr: "l.date_open", kind: "date" },
      baskets: { expr: BASKETS_OF, kind: "range" }, status: { expr: "l.status", kind: "list" }, description: { expr: "l.description", kind: "text" } },
    id: "l.id",
    linkCols: "l.season_code, l.area_code, l.locus_no, l.code",
  },
  features: {
    select: `f.id, f.code, f.season_code, f.area_code, f.feature_no, f.dup_no, f.square, f.feature_type, f.phase, f.period,
     LEFT(f.description, 140) description, d.code dug_as, ${thumbOf("feature", "f")}`,
    from: "feature f LEFT JOIN locus d ON d.id = f.dug_as_locus_id",
    where: (p) => [filt("f.season_code", p.season), filt("f.area_code", p.area), filt("f.feature_type", p.extra?.type),
      search(["f.code", "f.description", "f.feature_type", "f.phase", "f.period", "f.square"], p.q)],
    sort: { feature: [["f.season_code", "n"], ["f.area_code", "t"], ["f.feature_no", "n"], ["f.dup_no", "n"]], type: [["f.feature_type", "t"]],
      square: [["f.square", "t"]], phase: [["f.phase", "t"]], period: [["f.period", "t"]], dug_as: [["d.code", "t"]] },
    fallback: "f.season_code DESC, f.area_code, f.feature_no, f.dup_no",
    cols: { feature: { expr: "f.code", kind: "code", alias: "f" }, type: { expr: "f.feature_type", kind: "list" }, square: { expr: "f.square", kind: "list" },
      phase: { expr: "f.phase", kind: "list" }, period: { expr: "f.period", kind: "list" }, dug_as: { expr: "d.code", kind: "code", alias: "d" },
      description: { expr: "f.description", kind: "text" } },
    id: "f.id",
    linkCols: "f.season_code, f.area_code, f.feature_no, f.dup_no, f.code",
  },
  baskets: {
    select: `b.id, b.basket_no, b.dup_no, b.basket_date, b.content, b.status, b.square, b.from_level, b.to_level, b.season_code, b.area_code,
     l.code locus, LEFT(b.comment, 120) comment, p.basket_no parent, ${READINGS} readings`,
    from: "basket b LEFT JOIN locus l ON l.id = b.locus_id LEFT JOIN basket p ON p.id = b.parent_basket_id",
    where: (p) => [filt("b.season_code", p.season), filt("b.area_code", p.area), filt("b.content", p.extra?.content), filt("b.status", p.extra?.status),
      flag(p.extra?.nolocus, "b.locus_id IS NULL"),
      flag(p.extra?.dups, "b.basket_no IN (SELECT basket_no FROM (SELECT basket_no FROM basket WHERE dup_no > 0) d)"),
      search(["b.basket_no", "l.code", "b.comment", "b.content", "b.square"], p.q)],
    sort: { basket: [["b.basket_no + 0", "n"], ["b.basket_no", "t"]], locus: LOCUS_CODE, date: [["b.basket_date", "n"]], content: [["b.content", "t"]],
      status: [["b.status", "t"]], from: [["b.from_level", "n"]], level: [["b.to_level", "n"]], parent: [["p.basket_no + 0", "n"]] },
    fallback: "b.season_code DESC, b.basket_no + 0, b.basket_no, b.dup_no",
    cols: { basket: { expr: "b.basket_no", kind: "basket" }, locus: { expr: "l.code", kind: "code", alias: "l" }, date: { expr: "b.basket_date", kind: "date" },
      content: { expr: "b.content", kind: "list" }, status: { expr: "b.status", kind: "list" }, from: { expr: "b.from_level", kind: "range" },
      level: { expr: "b.to_level", kind: "range" }, readings: { expr: READINGS, kind: "text" }, parent: { expr: "p.basket_no", kind: "basket" },
      comment: { expr: "b.comment", kind: "text" } },
    id: "b.id",
    linkCols: "b.basket_no, b.dup_no",
  },
  objects: {
    select: `o.id, o.object_no, o.dup_no, o.object_name, o.material, o.period, l.code locus, b.season_code, b.area_code,
     LEFT(o.description, 120) description, t.type_code, ${thumbOf("object", "o")}`,
    from: "find_object o LEFT JOIN basket b ON b.id = o.basket_id LEFT JOIN locus l ON l.id = b.locus_id LEFT JOIN pottery_type t ON t.id = o.pottery_type_id",
    where: (p) => [filt("b.season_code", p.season), filt("b.area_code", p.area), filt("o.object_name", p.extra?.name),
      search(["o.object_no", "o.object_name", "o.material", "o.description", "o.period", "l.code", "o.storage_location"], p.q)],
    sort: { object: [["SUBSTRING_INDEX(o.object_no, '/', 1) + 0", "n"], ["o.serial_no", "n"], ["o.object_no", "t"]], name: [["o.object_name", "t"]],
      material: [["o.material", "t"]], type: [["t.type_code", "t"]], period: [["o.period", "t"]], locus: LOCUS_CODE },
    fallback: "b.season_code DESC, o.object_no, o.dup_no",
    cols: { object: { expr: "o.object_no", kind: "text" }, name: { expr: "o.object_name", kind: "list" }, material: { expr: "o.material", kind: "list" },
      type: { expr: "t.type_code", kind: "list" }, period: { expr: "o.period", kind: "list" }, locus: { expr: "l.code", kind: "code", alias: "l" },
      description: { expr: "o.description", kind: "text" } },
    id: "o.id",
    linkCols: "o.object_no, o.dup_no",
  },
  types: {
    select: `t.id, t.type_code, t.vessel_class, t.period, LEFT(t.description, 140) description, ${OBJECTS_OF_TYPE} objects, ${thumbOf("pottery_type", "t")}`,
    from: "pottery_type t",
    where: (p) => [search(["t.type_code", "t.vessel_class", "t.period", "t.description"], p.q)],
    sort: { type: [["t.type_code", "t"]], class: [["t.vessel_class", "t"]], period: [["t.period", "t"]], objects: [[OBJECTS_OF_TYPE, "r"]] },
    fallback: "t.type_code",
    cols: { type: { expr: "t.type_code", kind: "text" }, class: { expr: "t.vessel_class", kind: "list" }, period: { expr: "t.period", kind: "list" },
      objects: { expr: OBJECTS_OF_TYPE, kind: "range" }, description: { expr: "t.description", kind: "text" } },
    id: "t.id",
    linkCols: "t.type_code",
  },
  botany: {
    select: "a.id, b.basket_no, l.code locus, l.phase, l.period, a.sample_type, a.c14_relevant, a.c14_results, b.season_code, b.area_code",
    from: "archaeobotany_sample a JOIN basket b ON b.id = a.basket_id LEFT JOIN locus l ON l.id = b.locus_id",
    where: (p) => [filt("b.season_code", p.season), filt("b.area_code", p.area), search(["b.basket_no", "l.code", "a.sample_type", "a.species"], p.q)],
    sort: { sample: [["b.basket_no + 0", "n"]], locus: LOCUS_CODE, type: [["a.sample_type", "t"]], phase: [["l.phase", "t"]],
      period: [["l.period", "t"]], c14: [["a.c14_relevant", "n"]] },
    fallback: "b.basket_no",
    cols: { sample: { expr: "b.basket_no", kind: "basket" }, locus: { expr: "l.code", kind: "code", alias: "l" }, type: { expr: "a.sample_type", kind: "list" },
      phase: { expr: "l.phase", kind: "list" }, period: { expr: "l.period", kind: "list" },
      c14: { expr: "CASE WHEN a.c14_relevant THEN 'Yes' ELSE 'No' END", kind: "list" }, results: { expr: "a.c14_results", kind: "text" } },
    id: "a.id",
    linkCols: "a.id",
  },
};

/** Which columns of a list can be filtered, and how (for the header menus). */
export const filterKinds = (name: ListName): Record<string, FilterKind> =>
  ({ ...Object.fromEntries(Object.entries(LISTS[name].cols).map(([k, c]) => [k, c.kind])), adv: "advanced" });

/** SQL conditions for the column filters (f.<column>=…); unknown columns and malformed values are ignored. */
function colWhere(cols: Record<string, ColSpec>, f: Record<string, string> | undefined, skip?: string): [string, unknown[]][] {
  const out: [string, unknown[]][] = [];
  for (const [key, raw] of Object.entries(f ?? {})) {
    const spec = cols[key];
    if (!spec || key === skip || !raw) continue;
    const e = spec.expr;
    if (spec.kind === "list") {
      const vals = raw.split("|");
      const real = vals.filter((v) => v !== EMPTY_VALUE);
      const parts = [real.length ? `${e} IN (${real.map(() => "?").join(", ")})` : "", vals.includes(EMPTY_VALUE) ? `${e} IS NULL OR ${e} = ''` : ""].filter(Boolean);
      if (parts.length) out.push([parts.join(" OR "), real]);
    } else if (spec.kind === "text") {
      out.push([`${e} LIKE ?`, [like(raw)]]);
    } else if (spec.kind === "code") {
      const [c, a] = codeWhere(spec.alias!, e.startsWith(`${spec.alias}.code`) && spec.alias === "f" ? "F" : "L", raw);
      if (c) out.push([c, a]);
    } else if (spec.kind === "basket") {
      const [c, a] = basketWhere(e, raw);
      if (c) out.push([c, a]);
    } else {
      const [min, max] = raw.split("..");
      const ok = (v: string | undefined) => !!v && (spec.kind === "date" ? /^\d{4}-\d{2}-\d{2}$/.test(v) : Number.isFinite(Number(v)));
      if (ok(min)) out.push([`${e} >= ?`, [spec.kind === "date" ? min : Number(min)]]);
      if (ok(max)) out.push([`${e} <= ?`, [spec.kind === "date" ? max : Number(max)]]);
    }
  }
  return out;
}

/** The advanced filter (f.adv=…, src/lib/adv-filter.ts) matches numbers the same way as the column filters. */
const MATCHERS = { code: codeWhere, basket: basketWhere };
const whereOf = (name: ListName, p: ListParams, skipCol?: string) => [...LISTS[name].where(p), ...colWhere(LISTS[name].cols, p.cols, skipCol),
  ...(skipCol === "adv" ? [] : advWhere(name, p.cols?.adv, MATCHERS))];
const orderOf = (name: ListName, p: ListParams) => orderBy(LISTS[name].sort, p, LISTS[name].fallback);

export function listRecords(name: ListName, p: ListParams) {
  const d = LISTS[name];
  return paged(d.select, d.from, whereOf(name, p), orderOf(name, p), p);
}
/**
 * Every record of a list as it is filtered and sorted now, without paging (Excel export, printing all cards).
 * `select` is built by the caller from fixed column names only — never from user text.
 */
export async function listAll(name: ListName, p: ListParams, select: string, limit: number): Promise<{ rows: Row[]; total: number }> {
  const d = LISTS[name];
  const w = whereOf(name, p).filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const args = w.flatMap(([, a]) => a);
  const [[{ n }]] = await db().query<Row[]>(`SELECT COUNT(*) n FROM ${d.from} ${clause}`, args);
  const list = await rows(`SELECT ${select} FROM ${d.from} ${clause} ORDER BY ${orderOf(name, p)} LIMIT ?`, [...args, limit]);
  return { rows: list, total: Number(n) };
}
/** Expressions the export reuses (counts and pottery readings, as on the lists). */
export const LIST_EXPR = { BASKETS_OF, OBJECTS_OF_TYPE, READINGS } as const;

export const listLoci = (p: ListParams) => listRecords("loci", p);
export const listFeatures = (p: ListParams) => listRecords("features", p);
export const listBaskets = (p: ListParams) => listRecords("baskets", p);
export const listObjects = (p: ListParams) => listRecords("objects", p);
export const listTypes = (p: ListParams) => listRecords("types", p);
export const listBotany = (p: ListParams) => listRecords("botany", p);

/**
 * A search for a record number (L411, 14/W1/L411, F506, basket 52532, object 52532/50) on its own list:
 * the record itself (one row, or several when the number is used in several seasons or twice), shown apart
 * from the records that mention it (see mentions.ts). Null when the search is not a record number of that list.
 */
type Ident = { cond: [string, unknown[]]; title: string };
const codeQuery = (kind: "L" | "F", q: string, alias: string, noCol: string): Ident | null => {
  const m = q.trim().match(new RegExp(`^(?:AZK\\s*/\\s*)?(?:(\\d{2})\\s*/\\s*)?(?:([A-Z]\\d{0,2})\\s*/\\s*)?${kind}?\\s*\\.?\\s*(\\d{1,3})$`, "i"));
  if (!m) return null;
  const [, season, area, no] = m;
  const parts: [string, unknown][] = [[`${alias}.${noCol} = ?`, Number(no)]];
  if (season) parts.push([`${alias}.season_code = ?`, Number(season)]);
  if (area) parts.push([`${alias}.area_code = ?`, area.toUpperCase()]);
  return {
    cond: [parts.map(([c]) => c).join(" AND "), parts.map(([, v]) => v)],
    title: `${kind === "L" ? "Locus" : "Feature"} ${[season, area?.toUpperCase()].filter(Boolean).map((x) => x + "/").join("")}${kind}${Number(no)}`,
  };
};
const IDENT: Partial<Record<ListName, { parse: (q: string) => Ident | null; target: (r: Row) => MentionTarget }>> = {
  loci: {
    parse: (q) => codeQuery("L", q, "l", "locus_no"),
    target: (r) => locusTarget(Number(r.season_code), String(r.area_code), Number(r.locus_no), String(r.code)),
  },
  features: {
    parse: (q) => codeQuery("F", q, "f", "feature_no"),
    target: (r) => featureTarget(Number(r.season_code), String(r.area_code), Number(r.feature_no), String(r.code)),
  },
  baskets: {
    parse: (q) => {
      const m = q.trim().match(/^(?:B|Basket|Bsk)?\s*\.?\s*#?\s*(\d{4,6}(?:\.\d{1,2})?)$/i);
      return m ? { cond: ["b.basket_no = ?", [m[1]]], title: `Basket ${m[1]}` } : null;
    },
    target: (r) => basketTarget(String(r.basket_no)),
  },
  objects: {
    parse: (q) => {
      const m = q.trim().match(/^(\d{4,6}(?:\.\d{1,2})?)\s*\/\s*(\d{1,3})$/);
      if (!m) return null;
      const no = `${m[1]}/${Number(m[2])}`;
      return { cond: ["o.object_no = ?", [no]], title: `Object ${no}` };
    },
    target: (r) => objectTarget(String(r.object_no)),
  },
};

export async function identifiedRecords(name: ListName, p: ListParams): Promise<{ title: string; rows: Row[]; targets: MentionTarget[] } | null> {
  const id = IDENT[name];
  const parsed = id && p.q ? id.parse(p.q) : null;
  if (!id || !parsed) return null;
  const d = LISTS[name];
  const w = [...whereOf(name, { ...p, q: undefined }), parsed.cond].filter(([c]) => c);
  const found = await rows(`SELECT ${d.select} FROM ${d.from} WHERE ${w.map(([c]) => `(${c})`).join(" AND ")} ORDER BY ${orderOf(name, p)} LIMIT 50`,
    w.flatMap(([, a]) => a));
  if (!found.length) return null;
  const targets = [...new Map(found.map((r) => { const t = id.target(r); return [t.href, t] as const; })).values()];
  return { title: parsed.title, rows: found, targets };
}

/**
 * The values of one column across the list as it is now filtered, ignoring that column's own filter
 * (as in Excel), with how often each occurs: the checklist in the column's header menu.
 */
export async function columnValues(name: ListName, col: string, p: ListParams): Promise<{ v: string | null; n: number }[] | null> {
  const d = LISTS[name], spec = d.cols[col];
  if (!spec || spec.kind !== "list") return null;
  const w = whereOf(name, p, col).filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const r = await rows(
    `SELECT NULLIF(${spec.expr}, '') v, COUNT(*) n FROM ${d.from} ${clause} GROUP BY NULLIF(${spec.expr}, '') ORDER BY v IS NULL, v LIMIT 500`,
    w.flatMap(([, a]) => a));
  return r.map((x) => ({ v: x.v === null ? null : String(x.v), n: Number(x.n) }));
}

/** How many records the list would show with this advanced filter instead of its current one (live count). */
export async function advCount(name: ListName, p: ListParams, raw: string): Promise<number> {
  const d = LISTS[name];
  const w = whereOf(name, { ...p, cols: { ...p.cols, adv: raw } }).filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const [[{ n }]] = await db().query<Row[]>(`SELECT COUNT(*) n FROM ${d.from} ${clause}`, w.flatMap(([, a]) => a));
  return Number(n);
}

/**
 * The values of an advanced-filter field across the list as it is filtered now (except by the advanced filter
 * itself), with how many records have each: the checklist of "is any of". Related records count their parent once.
 * With `ctx` (the filter being built and the position of the condition being edited), only among the records that
 * the filter's other conditions leave possible (see advContextWhere).
 */
export async function advValues(name: ListName, key: string, p: ListParams, ctx?: { spec: string; at: string }):
  Promise<{ v: string | null; n: number }[] | null> {
  const d = LISTS[name], f = advField(name as ListKey, key);
  if (!f || f.type !== "list") return null;
  const w = [...whereOf(name, p, "adv"), ...(ctx ? advContextWhere(name, ctx.spec, ctx.at, MATCHERS) : [])].filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const from = f.rel ? `${d.from} JOIN (${f.rel.from}) ON ${f.rel.on}` : d.from;
  const count = f.rel ? `COUNT(DISTINCT ${d.id})` : "COUNT(*)";
  const order = f.numeric ? "v IS NULL, v + 0" : "v IS NULL, v";
  const r = await rows(`SELECT NULLIF(${f.expr}, '') v, ${count} n FROM ${from} ${clause} GROUP BY NULLIF(${f.expr}, '') ORDER BY ${order} LIMIT 500`,
    w.flatMap(([, a]) => a));
  return r.map((x) => ({ v: x.v === null ? null : String(x.v), n: Number(x.n) }));
}

// ------------------------------------------------------------------ single records
const LOCUS_SQL = "SELECT l.*, f.code final_locus_code FROM locus l LEFT JOIN locus f ON f.id = l.final_locus_id";
const FEATURE_SQL = `SELECT f.*, d.code dug_as_code,
         (SELECT COUNT(*) FROM feature x WHERE x.season_code = f.season_code AND x.area_code = f.area_code AND x.feature_no = f.feature_no) copies
       FROM feature f LEFT JOIN locus d ON d.id = f.dug_as_locus_id`;
const BASKET_SQL = `SELECT b.*, l.code locus_code, l.season_code locus_season, l.area_code locus_area, l.locus_no, l.phase locus_phase, l.period locus_period,
         p.basket_no parent_no, p.dup_no parent_dup,
         (SELECT COUNT(*) FROM basket x WHERE x.basket_no = b.basket_no) copies
       FROM basket b LEFT JOIN locus l ON l.id = b.locus_id LEFT JOIN basket p ON p.id = b.parent_basket_id`;
const OBJECT_SQL = `SELECT o.*, b.basket_no, b.dup_no basket_dup, b.season_code, b.area_code, l.code locus_code, l.phase locus_phase,
         t.type_code, t.vessel_class,
         (SELECT COUNT(*) FROM find_object x WHERE x.object_no = o.object_no) copies
       FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id LEFT JOIN locus l ON l.id = b.locus_id
       LEFT JOIN pottery_type t ON t.id = o.pottery_type_id`;

export const getLocus = (s: number, a: string, no: number) =>
  one(`${LOCUS_SQL} WHERE l.season_code = ? AND l.area_code = ? AND l.locus_no = ?`, [s, a, no]);

export const getFeature = (s: number, a: string, no: number, dup: number) =>
  one(`${FEATURE_SQL} WHERE f.season_code = ? AND f.area_code = ? AND f.feature_no = ? AND f.dup_no = ?`, [s, a, no, dup]);

export const getBasket = (no: string, dup: number) =>
  one(`${BASKET_SQL} WHERE b.basket_no = ? AND b.dup_no = ?`, [no, dup]);

export const getObject = (objectNo: string, dup: number) =>
  one(`${OBJECT_SQL} WHERE o.object_no = ? AND o.dup_no = ?`, [objectNo, dup]);

/** The same records by database id (printed cards). */
export const recordById = {
  locus: (id: string) => one(`${LOCUS_SQL} WHERE l.id = ?`, [id]),
  feature: (id: string) => one(`${FEATURE_SQL} WHERE f.id = ?`, [id]),
  basket: (id: string) => one(`${BASKET_SQL} WHERE b.id = ?`, [id]),
  object: (id: string) => one(`${OBJECT_SQL} WHERE o.id = ?`, [id]),
};

export const getType = (code: string) => one("SELECT * FROM pottery_type WHERE type_code = ?", [code]);

export const getBotany = (id: string) =>
  one(`SELECT a.*, b.basket_no, b.dup_no basket_dup, b.square, b.season_code, b.area_code, l.code locus_code, l.phase, l.period, l.locus_type
       FROM archaeobotany_sample a JOIN basket b ON b.id = a.basket_id LEFT JOIN locus l ON l.id = b.locus_id WHERE a.id = ?`, [id]);

// ------------------------------------------------------------------ related records
export function photosFor(entityType: string, id: string): Promise<PhotoItem[]> {
  return rows(
    // Order: media_link.seq (rearranged on the Images tab; migration 0006), names not attached yet last.
    `SELECT m.id, m.file_status, m.kind, m.original_name, m.photo_ref, m.caption, m.width_px, m.height_px
       FROM media_link l JOIN media m ON m.id = l.media_id
      WHERE l.entity_type = ? AND l.entity_id = ? AND l.deleted_at IS NULL AND m.deleted_at IS NULL
      ORDER BY m.file_status = 'referenced', l.seq, m.original_name, l.id`,
    [entityType, id],
  ) as unknown as Promise<PhotoItem[]>;
}

export const RELATION_LABEL: Record<string, string> = {
  above: "Above", below: "Below", adjoins: "Adjoining", intersects: "Intersects", intersected_by: "Intersected by",
  equals: "Equals", abuts: "Abuts", abutted_by: "Abutted by", bonds_with: "Bonds with", inside: "Inside", contemporary: "Contemporary",
};

/** Relations recorded on this record, and those recorded on other records that point here. */
export async function relationsFor(kind: "locus" | "feature", id: string) {
  const target = `COALESCE(tl.code, tf.code)`;
  const own = await rows(
    `SELECT r.id, r.relation, r.to_kind, ${target} target, r.raw_text, r.is_uncertain
       FROM strat_relation r LEFT JOIN locus tl ON r.to_kind = 'locus' AND tl.id = r.to_id
       LEFT JOIN feature tf ON r.to_kind = 'feature' AND tf.id = r.to_id
      WHERE r.from_kind = ? AND r.from_id = ? AND r.deleted_at IS NULL ORDER BY r.relation, target`, [kind, id]);
  const incoming = await rows(
    `SELECT r.relation, COALESCE(fl.code, ff.code) source, r.is_uncertain
       FROM strat_relation r LEFT JOIN locus fl ON r.from_kind = 'locus' AND fl.id = r.from_id
       LEFT JOIN feature ff ON r.from_kind = 'feature' AND ff.id = r.from_id
      WHERE r.to_kind = ? AND r.to_id = ? AND r.deleted_at IS NULL ORDER BY r.relation, source`, [kind, id]);
  return { own, incoming };
}

const BASKETS_OF_LOCUS_ORDER = "b.basket_date, b.basket_no + 0, b.basket_no, b.dup_no";
export const basketsOfLocus = (id: string) =>
  rows(`SELECT b.basket_no, b.dup_no, b.basket_date, b.content, b.status, b.from_level, b.to_level, b.general_quantity, p.basket_no parent,
          (SELECT GROUP_CONCAT(CONCAT_WS(' ', r.period, r.quantity) ORDER BY r.seq SEPARATOR ', ') FROM basket_period_reading r WHERE r.basket_id = b.id) readings,
          (SELECT COUNT(*) FROM find_object o WHERE o.basket_id = b.id) objects
        FROM basket b LEFT JOIN basket p ON p.id = b.parent_basket_id
        WHERE b.locus_id = ? ORDER BY ${BASKETS_OF_LOCUS_ORDER}`, [id]);

export const featuresDugAs = (locusId: string) =>
  rows("SELECT code, season_code, area_code, feature_no, dup_no, feature_type, phase FROM feature WHERE dug_as_locus_id = ? ORDER BY feature_no", [locusId]);

export const objectsOfLocus = (locusId: string) =>
  rows(`SELECT o.object_no, o.dup_no, o.object_name, o.material, o.period, b.basket_no,
          (SELECT m.id FROM media_link ml JOIN media m ON m.id = ml.media_id WHERE ml.entity_type='object' AND ml.entity_id = o.id AND m.file_status='attached' AND ml.deleted_at IS NULL AND m.deleted_at IS NULL ORDER BY ml.seq LIMIT 1) thumb
        FROM find_object o JOIN basket b ON b.id = o.basket_id WHERE b.locus_id = ? ORDER BY o.object_no`, [locusId]);

export const botanyOfLocus = (locusId: string) =>
  rows(`SELECT a.id, b.basket_no, a.sample_type, a.c14_relevant FROM archaeobotany_sample a JOIN basket b ON b.id = a.basket_id
        WHERE b.locus_id = ? ORDER BY b.basket_no`, [locusId]);

export const elevationsOf = (featureId: string) =>
  rows("SELECT seq, elevation, point_description FROM feature_elevation WHERE feature_id = ? AND deleted_at IS NULL ORDER BY seq", [featureId]);

/** The levels of a basket (Levels tab), in the order entered. */
export const basketLevelsOf = (basketId: string) =>
  rows("SELECT seq, kind, level, easting, northing, note FROM basket_level WHERE basket_id = ? ORDER BY kind = 'to', seq", [basketId]);

/** Periods already used in pottery readings, most frequent first (offered while typing a reading). */
export const readingPeriods = async () =>
  (await rows("SELECT period v FROM basket_period_reading WHERE period IS NOT NULL AND period <> '' GROUP BY period ORDER BY COUNT(*) DESC LIMIT 200")).map((r) => String(r.v));

export const readingsOf = (basketId: string) =>
  rows("SELECT seq, period, quantity FROM basket_period_reading WHERE basket_id = ? AND deleted_at IS NULL ORDER BY seq", [basketId]);

export const subBaskets = (basketId: string) =>
  rows(`SELECT basket_no, dup_no, basket_date, content, status, from_level, to_level FROM basket
        WHERE parent_basket_id = ? ORDER BY basket_no + 0, basket_no`, [basketId]);

const OBJECTS_OF_BASKET_ORDER = "o.serial_no, o.object_no, o.dup_no";
export const objectsOfBasket = (basketId: string) =>
  rows(`SELECT o.object_no, o.dup_no, o.object_name, o.material, o.period,
          (SELECT m.id FROM media_link ml JOIN media m ON m.id = ml.media_id WHERE ml.entity_type='object' AND ml.entity_id = o.id AND m.file_status='attached' AND ml.deleted_at IS NULL AND m.deleted_at IS NULL ORDER BY ml.seq LIMIT 1) thumb
        FROM find_object o WHERE o.basket_id = ? ORDER BY ${OBJECTS_OF_BASKET_ORDER}`, [basketId]);

export const botanyOfBasket = (basketId: string) =>
  rows("SELECT id, sample_type, c14_relevant FROM archaeobotany_sample WHERE basket_id = ?", [basketId]);

export const joinsOf = (objectId: string) =>
  rows(`SELECT j.seq, j.joined_basket_text, j.level_locus, b.basket_no, b.dup_no, l.code locus
        FROM object_join j LEFT JOIN basket b ON b.id = j.joined_basket_id LEFT JOIN locus l ON l.id = b.locus_id
        WHERE j.object_id = ? AND j.deleted_at IS NULL ORDER BY j.seq`, [objectId]);

export const objectsOfType = (typeId: string) =>
  rows(`SELECT o.object_no, o.dup_no, o.object_name, o.period, l.code locus
        FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id LEFT JOIN locus l ON l.id = b.locus_id
        WHERE o.pottery_type_id = ? ORDER BY o.object_no`, [typeId]);

/** Values already used in a column, most frequent first: the app's stand-in for FileMaker value lists. */
export async function suggestions(table: string, cols: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  await Promise.all(cols.map(async (c) => {
    const r = await rows(`SELECT \`${c}\` v FROM \`${table}\` WHERE \`${c}\` IS NOT NULL AND \`${c}\` <> '' GROUP BY \`${c}\` ORDER BY COUNT(*) DESC LIMIT 300`);
    out[c] = r.map((x) => String(x.v));
  }));
  return out;
}

export async function historyOf(entityType: string, id: string) {
  return rows(`SELECT c.field_name, c.old_value, c.new_value, c.server_time, u.display_name who
               FROM change_log c LEFT JOIN app_user u ON u.id = c.user_id
               WHERE c.entity_type = ? AND c.entity_id = ? ORDER BY c.id DESC LIMIT 100`, [entityType, id]);
}

// ------------------------------------------------------------------ previous / next
export type Neighbors = { prev: Row | null; next: Row | null; pos: number; total: number };

/**
 * Where a record sits in a list (same filters, same order as the list page), and the records just before
 * and after it. One query: the list is numbered with ROW_NUMBER() and only three rows come back.
 */
async function neighbors(from: string, where: [string, unknown[]][], order: string, idCol: string, cols: string, id: string): Promise<Neighbors | null> {
  const w = where.filter(([s]) => s);
  const clause = w.length ? `WHERE ${w.map(([s]) => `(${s})`).join(" AND ")}` : "";
  const r = await rows(
    `WITH x AS (SELECT ${idCol} id, ${cols}, ROW_NUMBER() OVER (ORDER BY ${order}) rn FROM ${from} ${clause})
     SELECT x.*, c.rn cur, (SELECT COUNT(*) FROM x) total FROM x JOIN (SELECT rn FROM x WHERE id = ?) c ON x.rn BETWEEN c.rn - 1 AND c.rn + 1
     ORDER BY x.rn`, [...w.flatMap(([, a]) => a), id]);
  if (!r.length) return null;
  const cur = Number(r[0].cur);
  return {
    prev: r.find((x) => Number(x.rn) === cur - 1) ?? null,
    next: r.find((x) => Number(x.rn) === cur + 1) ?? null,
    pos: cur,
    total: Number(r[0].total),
  };
}

/** A record among the records of a list page (its filters, column filters and sort). */
export function listNeighbors(name: ListName, p: ListParams, id: string) {
  const d = LISTS[name];
  return neighbors(d.from, whereOf(name, p), orderOf(name, p), d.id, d.linkCols, id);
}

/** A basket among the baskets of its locus, in the order of the locus card's Baskets tab. */
export const basketNeighbors = (locusId: string, basketId: string) =>
  neighbors("basket b", [["b.locus_id = ?", [locusId]]], BASKETS_OF_LOCUS_ORDER, "b.id", "b.basket_no, b.dup_no", basketId);

/** An object among the objects of its basket, in the order of the basket's Objects tab. */
export const objectNeighbors = (basketId: string, objectId: string) =>
  neighbors("find_object o", [["o.basket_id = ?", [basketId]]], OBJECTS_OF_BASKET_ORDER, "o.id", "o.object_no, o.dup_no", objectId);
