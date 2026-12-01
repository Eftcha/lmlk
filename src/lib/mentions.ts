import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { ENTITIES } from "@/lib/entities";
import { linkTexts, type LinkRequest } from "@/lib/refs";
import { href } from "@/lib/urls";

// "Where is this record mentioned?" Text fields that turn references into links (description, comment,
// borders…) are searched with the same parser and the same season / area rules as the links on record pages,
// so a mention here is exactly a link there. Nothing is stored: a quick database filter finds texts that
// contain the number, the parser then keeps those that really point to the record.

export type MentionTarget = {
  /** The record's address without ?dup=…: what a link in text resolves to. */
  href: string;
  /** Text every mention contains (a quick database filter), and the stricter check run on what it finds. */
  needle: string;
  /** In ordinary text (a locus or feature needs its letter there: L411, L. 411, Locus 411, 26/L411). */
  rx: string;
  /** In borders and stratigraphy fields, where bare numbers are references too. */
  rxBare: string;
  label: string;
};
export type Mention = {
  kind: "Locus" | "Feature" | "Basket" | "Object";
  label: string;
  href: string;
  field: string;
  target: string;
  before: string; match: string; after: string;
};

const esc = (n: string) => n.replace(/\./g, "\\.");
const num = (n: string) => `(^|[^0-9.])${esc(n)}([^0-9]|$)`;
const lettered = (kind: "L" | "F", no: number) => kind === "L"
  ? `(^|[^a-z])(l|loc\\.?|locus)\\s*\\.?\\s*-?\\s*${no}([^0-9]|$)`
  : `(^|[^a-z])(f|feat\\.?|feature)\\s*\\.?\\s*-?\\s*${no}([^0-9]|$)`;
export const locusTarget = (s: number, a: string, no: number, code: string): MentionTarget =>
  ({ href: href.locus(s, a, no), needle: String(no), rx: lettered("L", no), rxBare: num(String(no)), label: code });
export const featureTarget = (s: number, a: string, no: number, code: string): MentionTarget =>
  ({ href: href.feature(s, a, no), needle: String(no), rx: lettered("F", no), rxBare: num(String(no)), label: code });
export const basketTarget = (no: string): MentionTarget =>
  ({ href: href.basket(no), needle: no, rx: num(no), rxBare: num(no), label: `Basket ${no}` });
export const objectTarget = (objectNo: string): MentionTarget => {
  const [b, serial] = objectNo.split("/");
  const rx = `(^|[^0-9.])${esc(b)}\\s*/\\s*0*${serial}([^0-9]|$)`;
  return { href: href.object(objectNo), needle: b, rx, rxBare: rx, label: objectNo };
};

type Source = { kind: Mention["kind"]; entity: "locus" | "feature" | "basket" | "object"; from: string; select: string; order: string; link: (r: RowDataPacket) => string; label: (r: RowDataPacket) => string };
const SOURCES: Source[] = [
  { kind: "Locus", entity: "locus", from: "locus x", select: "x.id, x.code, x.season_code s, x.area_code a, x.locus_no", order: "x.season_code DESC, x.area_code, x.locus_no",
    link: (r) => href.locus(r.s, r.a, r.locus_no), label: (r) => String(r.code) },
  { kind: "Feature", entity: "feature", from: "feature x", select: "x.id, x.code, x.season_code s, x.area_code a, x.feature_no, x.dup_no", order: "x.season_code DESC, x.area_code, x.feature_no, x.dup_no",
    link: (r) => href.feature(r.s, r.a, r.feature_no, r.dup_no), label: (r) => String(r.code) },
  { kind: "Basket", entity: "basket", from: "basket x", select: "x.id, x.basket_no, x.dup_no, x.season_code s, x.area_code a", order: "x.basket_no + 0, x.basket_no, x.dup_no",
    link: (r) => href.basket(r.basket_no, r.dup_no), label: (r) => `Basket ${r.basket_no}` },
  { kind: "Object", entity: "object", from: "find_object x LEFT JOIN basket b ON b.id = x.basket_id",
    select: "x.id, x.object_no, x.dup_no, x.object_name, b.season_code s, b.area_code a", order: "x.object_no, x.dup_no",
    link: (r) => href.object(r.object_no, r.dup_no), label: (r) => [r.object_no, r.object_name].filter(Boolean).join(" ") },
];
const base = (h: string) => h.split("?")[0];

/** Records whose text mentions any of the targets (at most `limit`), in record order. */
export async function mentionsOf(targets: MentionTarget[], limit = 300): Promise<Mention[]> {
  if (!targets.length) return [];
  const wanted = new Map(targets.map((t) => [base(t.href), t]));
  const needles = [...new Set(targets.map((t) => t.needle))];
  const strict = new RegExp([...new Set(targets.map((t) => t.rx))].join("|"), "i");
  const strictBare = new RegExp([...new Set(targets.map((t) => t.rxBare))].join("|"), "i");
  const perSource = await Promise.all(SOURCES.map(async (src) => {
    const fields = ENTITIES[src.entity].fields.filter((f) => f.refs && !f.hidden);
    const cols = fields.map((f) => `x.\`${f.col}\``);
    const cond = cols.flatMap((c) => needles.map(() => `${c} LIKE ?`)).join(" OR ");
    const [found] = await db().query<RowDataPacket[]>(
      `SELECT ${src.select}, ${cols.join(", ")} FROM ${src.from} WHERE ${cond} ORDER BY ${src.order} LIMIT 5000`,
      cols.flatMap(() => needles.map((n) => `%${n}%`)));
    // Numbers inside other numbers (341.411, 1411) are dropped before the parser runs.
    const rows = found.filter((r) => fields.some((f) => r[f.col] && (f.bare ? strictBare : strict).test(String(r[f.col])))).slice(0, 1500);
    if (!rows.length) return [];
    const reqs: LinkRequest[] = [];
    for (const r of rows) for (const f of fields) {
      if (r[f.col]) reqs.push({ key: `${r.id}|${f.col}`, text: String(r[f.col]), ctx: { season: r.s ?? null, area: r.a ?? null }, bare: f.bare });
    }
    const links = await linkTexts(reqs);
    const out: Mention[] = [];
    for (const r of rows) {
      const self = base(src.link(r));
      for (const f of fields) {
        const segs = links[`${r.id}|${f.col}`];
        if (!segs) continue;
        const i = segs.findIndex((s) => "href" in s && s.href && wanted.has(base(s.href)) && base(s.href) !== self);
        if (i < 0) continue;
        const hit = segs[i] as { text: string; href: string };
        const before = segs.slice(0, i).map((s) => s.text).join(""), after = segs.slice(i + 1).map((s) => s.text).join("");
        out.push({
          kind: src.kind, label: src.label(r), href: src.link(r), field: f.label, target: wanted.get(base(hit.href))!.label,
          before: before.length > 70 ? "…" + before.slice(-70) : before,
          match: hit.text,
          after: after.length > 90 ? after.slice(0, 90) + "…" : after,
        });
      }
    }
    return out;
  }));
  return perSource.flat().slice(0, limit);
}
