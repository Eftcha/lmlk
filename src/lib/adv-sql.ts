import "server-only";
import { advField, NEGATION, opsFor, parseSpec, type AdvField, type Cond, type ListKey, type Spec } from "@/lib/adv-filter";

// SQL for the advanced filter (src/lib/adv-filter.ts). Only catalog expressions and fixed operator text reach
// the query; every value is a parameter.

type Part = [string, unknown[]];
/** Locus / feature numbers and basket numbers are matched as in the column filters (data.ts). */
export type Matchers = {
  code: (alias: string, letter: "L" | "F", raw: string) => Part;
  basket: (expr: string, raw: string) => Part;
};

const like = (s: string) => `%${s.trim()}%`;
const num = (v: string | undefined) => (v !== undefined && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const date = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : undefined);

/** The positive form of a condition on one record (or one related record), or null if the value is unusable. */
function positive(f: AdvField, op: string, v: Cond[2], m: Matchers): Part | null {
  const e = f.expr;
  const one = typeof v === "string" ? v.trim() : "";
  const isNum = f.type === "num" || (f.type === "list" && f.numeric);
  const scalar = (s: string | undefined) => (f.type === "date" ? date(s) : isNum ? num(s) : s?.trim() || undefined);
  switch (op) {
    case "not_empty":
      return [f.type === "text" || f.type === "list" || f.type === "code" || f.type === "basket" ? `${e} IS NOT NULL AND ${e} <> ''` : `${e} IS NOT NULL`, []];
    case "in": {
      const vals = (Array.isArray(v) ? v : []).map((x) => (isNum ? num(x) : x)).filter((x) => x !== undefined && x !== "");
      return vals.length ? [`${e} IN (${vals.map(() => "?").join(", ")})`, vals] : null;
    }
    case "contains": return one ? [`${e} LIKE ?`, [like(one)]] : null;
    case "starts": return one ? [`${e} LIKE ?`, [`${one}%`]] : null;
    case "is":
      if (f.type === "code") { const p = m.code(f.alias!, f.letter!, one); return one && p[0] ? p : null; }
      if (f.type === "basket") { const p = m.basket(e, one); return one && p[0] ? p : null; }
      return one ? [`${e} = ?`, [one]] : null;
    case "eq": case "gte": case "lte": {
      const x = scalar(one);
      return x === undefined ? null : [`${e} ${op === "eq" ? "=" : op === "gte" ? ">=" : "<="} ?`, [x]];
    }
    case "between": {
      const [a, b] = Array.isArray(v) ? [scalar(v[0]), scalar(v[1])] : [undefined, undefined];
      if (a === undefined && b === undefined) return null;
      const parts: string[] = [], args: unknown[] = [];
      if (a !== undefined) { parts.push(`${e} >= ?`); args.push(a); }
      if (b !== undefined) { parts.push(`${e} <= ?`); args.push(b); }
      return [parts.join(" AND "), args];
    }
    case "yes": return [`(${e}) IS TRUE`, []];
    case "no": return [`(${e}) IS FALSE`, []];
    case "unknown": return [`(${e}) IS NULL`, []];
  }
  return null;
}

/** One condition: negatives deny the positive form (an empty value counts as not matching). */
function condition(list: ListKey, [fk, op, v]: Cond, m: Matchers): Part | null {
  const f = advField(list, fk);
  if (!f || !opsFor(f).some((x) => x.op === op)) return null;
  const neg = NEGATION[op];
  const p = positive(f, neg ?? op, v, m);
  if (!p) return null;
  if (f.rel) {
    const exists = `EXISTS (SELECT 1 FROM ${f.rel.from} WHERE ${f.rel.on} AND (${p[0]}))`;
    return [neg ? `NOT ${exists}` : exists, p[1]];
  }
  return neg ? [`(${p[0]}) IS NOT TRUE`, p[1]] : [`(${p[0]})`, p[1]];
}

/**
 * The WHERE piece for f.adv=…: (find request 1) OR (find request 2) …, minus every omit request.
 * Empty when nothing usable is left.
 */
export function advWhere(list: ListKey, raw: string | undefined, m: Matchers): Part[] {
  return specWhere(list, parseSpec(raw), m);
}

/**
 * What narrows the checklist of condition `at` ("i.j": request i, condition j) of f.adv=…: the records that could
 * still match once that condition is set, so "is any of" offers only the values that are still possible.
 *   - In a find request: its other conditions, minus the omit requests (other find requests are OR'ed: ignored).
 *   - In an omit request: what the find requests return minus the other omit requests, AND its other conditions.
 * Incomplete conditions are ignored, as in advWhere. Empty (no narrowing) when the position does not exist.
 */
export function advContextWhere(list: ListKey, raw: string | undefined, at: string | undefined, m: Matchers): Part[] {
  const spec = parseSpec(raw);
  const pos = at?.match(/^(\d{1,2})\.(\d{1,2})$/);
  const r = pos ? spec[Number(pos[1])] : undefined;
  if (!pos || !r) return [];
  const own: Spec = [{ c: r.c.filter((_, k) => k !== Number(pos[2])) }];
  const rest = spec.filter((_, k) => k !== Number(pos[1]));
  if (!r.omit) return specWhere(list, [...own, ...rest.filter((x) => x.omit)], m);
  return [...specWhere(list, rest, m), ...specWhere(list, own, m)];
}

function specWhere(list: ListKey, spec: Spec, m: Matchers): Part[] {
  const find: Part[] = [], omit: Part[] = [];
  for (const r of spec) {
    const parts = r.c.map((c) => condition(list, c, m)).filter((x): x is Part => !!x);
    if (!parts.length) continue;
    const all: Part = [parts.map(([s]) => s).join(" AND "), parts.flatMap(([, a]) => a)];
    (r.omit ? omit : find).push(all);
  }
  const out: Part[] = [];
  if (find.length) out.push([find.map(([s]) => `(${s})`).join(" OR "), find.flatMap(([, a]) => a)]);
  for (const [s, a] of omit) out.push([`(${s}) IS NOT TRUE`, a]);
  return out;
}
