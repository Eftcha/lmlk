import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { findRefs, type RefContext, type RefTarget } from "@/lib/refs-parse";
import { href } from "@/lib/urls";

// Turns free text into segments with links to the records it mentions (docs §5).
export type Segment =
  | { text: string }
  | { text: string; href: string | null; note?: string; uncertain?: boolean };

export type LinkRequest = { key: string; text: string | null | undefined; ctx: RefContext; bare?: boolean };

const keyOf = (t: RefTarget) =>
  t.kind === "basket" || t.kind === "object" ? `${t.kind}|${t.no}` : `${t.kind}|${t.season}|${t.area}|${t.no}`;

/** Resolves every reference in all texts with one query per record type. */
export async function linkTexts(reqs: LinkRequest[]): Promise<Record<string, Segment[]>> {
  const found = reqs.map((r) => ({ r, refs: r.text ? findRefs(r.text, r.ctx, r.bare) : [] }));
  const targets = new Map<string, RefTarget>();
  for (const f of found) for (const x of f.refs) targets.set(keyOf(x.target), x.target);

  const resolved = new Map<string, { href: string; note?: string } | "ambiguous">();
  const pool = db();
  for (const kind of ["locus", "feature"] as const) {
    const ts = [...targets.values()].filter((t): t is Extract<RefTarget, { kind: typeof kind }> => t.kind === kind && !!t.area);
    if (!ts.length) continue;
    const pairs = [...new Set(ts.map((t) => `${t.area}|${t.no}`))].map((p) => p.split("|"));
    const table = kind === "locus" ? "locus" : "feature";
    const noCol = kind === "locus" ? "locus_no" : "feature_no";
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT season_code s, area_code a, ${noCol} no FROM ${table}
        WHERE ${kind === "feature" ? "dup_no = 0 AND " : ""}(area_code, ${noCol}) IN (${pairs.map(() => "(?, ?)").join(",")})`,
      pairs.flatMap(([a, n]) => [a, Number(n)]),
    );
    const byAreaNo = new Map<string, RowDataPacket[]>();
    for (const r of rows) {
      const k = `${r.a}|${r.no}`;
      byAreaNo.set(k, [...(byAreaNo.get(k) ?? []), r]);
    }
    for (const t of ts) {
      const cands = byAreaNo.get(`${t.area}|${t.no}`) ?? [];
      const exact = cands.find((c) => c.s === t.season);
      const pick = exact ?? (cands.length === 1 ? cands[0] : null);
      const link = (c: RowDataPacket) => (kind === "locus" ? href.locus(c.s, c.a, c.no) : href.feature(c.s, c.a, c.no));
      if (pick) resolved.set(keyOf(t), { href: link(pick), note: exact ? undefined : `season ${pick.s}` });
      else if (cands.length > 1) resolved.set(keyOf(t), "ambiguous");
    }
  }
  const baskets = [...targets.values()].filter((t) => t.kind === "basket").map((t) => t.no as string);
  if (baskets.length) {
    const [rows] = await pool.query<RowDataPacket[]>("SELECT basket_no FROM basket WHERE dup_no = 0 AND basket_no IN (?)", [baskets]);
    for (const r of rows) resolved.set(`basket|${r.basket_no}`, { href: href.basket(r.basket_no) });
  }
  const objects = [...targets.values()].filter((t) => t.kind === "object").map((t) => t.no as string);
  if (objects.length) {
    const [rows] = await pool.query<RowDataPacket[]>("SELECT object_no FROM find_object WHERE dup_no = 0 AND object_no IN (?)", [objects]);
    for (const r of rows) resolved.set(`object|${r.object_no}`, { href: href.object(r.object_no) });
  }

  const out: Record<string, Segment[]> = {};
  for (const { r, refs } of found) {
    const text = r.text ?? "";
    const segs: Segment[] = [];
    let pos = 0;
    for (const x of refs) {
      if (x.start > pos) segs.push({ text: text.slice(pos, x.start) });
      const res = resolved.get(keyOf(x.target));
      segs.push({
        text: text.slice(x.start, x.end),
        href: res && res !== "ambiguous" ? res.href : null,
        note: res === "ambiguous" ? "several records match" : res ? res.note : "not found",
        uncertain: x.uncertain,
      });
      pos = x.end;
    }
    if (pos < text.length) segs.push({ text: text.slice(pos) });
    out[r.key] = segs;
  }
  return out;
}
