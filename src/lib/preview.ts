import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getBasket, getBotany, getFeature, getLocus, getObject, getType, photosFor } from "@/lib/data";
import { fmtDate, fmtNum, STATUS_LABEL } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { href, hrefForCode } from "@/lib/urls";

// Short "card" of a record for the side-panel preview (docs/schema-design.md §5: tap a
// reference to see the record without leaving the page).
export type Preview = {
  kind: string;
  title: string;
  href: string;
  badges: string[];
  status?: string | null;
  facts: [string, string][];
  text?: string | null;
  thumbs: string[];
  photoCount: number;
  links: { label: string; href: string }[];
};

const nonEmpty = (f: [string, unknown][]) => f.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => [k, String(v)] as [string, string]);
const clip = (t: unknown, n = 600) => (t ? (String(t).length > n ? String(t).slice(0, n) + "…" : String(t)) : null);

async function thumbs(entity: string, id: string) {
  const all = await photosFor(entity, id);
  const att = all.filter((p) => p.file_status === "attached");
  return { thumbs: att.slice(0, 4).map((p) => p.id), photoCount: att.length };
}

export async function previewFor(path: string): Promise<Preview | null> {
  const u = new URL(path, "http://x");
  const seg = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const dup = Number(u.searchParams.get("dup") ?? 0);

  if (seg[0] === "loci" && seg.length === 4) {
    const l = await getLocus(Number(seg[1]), seg[2], Number(seg[3]));
    if (!l) return null;
    const [[c]] = await db().query<RowDataPacket[]>("SELECT COUNT(*) n FROM basket WHERE locus_id = ?", [l.id]);
    return {
      kind: "Locus", title: String(l.code), href: href.locus(Number(l.season_code), String(l.area_code), Number(l.locus_no)),
      badges: [l.locus_type, l.phase && `Phase ${l.phase}`, l.period].filter(Boolean).map(String), status: l.status as string,
      facts: nonEmpty([["Square", l.square], ["Opened", fmtDate(l.date_open)], ["Closed", fmtDate(l.date_close)],
        ["Levels", [fmtNum(l.opening_level), fmtNum(l.closing_level)].filter(Boolean).join(" → ")], ["Baskets", c.n]]),
      text: clip(l.description), ...(await thumbs("locus", String(l.id))),
      links: l.final_locus_code && l.final_locus_code !== l.code ? [{ label: `Final locus ${l.final_locus_code}`, href: hrefForCode(String(l.final_locus_code))! }] : [],
    };
  }
  if (seg[0] === "features" && seg.length === 4) {
    const f = await getFeature(Number(seg[1]), seg[2], Number(seg[3]), dup);
    if (!f) return null;
    return {
      kind: "Feature", title: String(f.code), href: href.feature(Number(f.season_code), String(f.area_code), Number(f.feature_no), dup),
      badges: [f.feature_type, f.phase && `Phase ${f.phase}`, f.period].filter(Boolean).map(String),
      facts: nonEmpty([["Square", f.square], ["Opened", fmtDate(f.open_date)], ["Length", f.length], ["Width", f.width], ["Material", f.material]]),
      text: clip(f.description), ...(await thumbs("feature", String(f.id))),
      links: f.dug_as_code ? [{ label: `Dug as ${f.dug_as_code}`, href: hrefForCode(String(f.dug_as_code))! }] : [],
    };
  }
  if (seg[0] === "baskets" && seg.length === 2) {
    const b = await getBasket(seg[1], dup);
    if (!b) return null;
    const [r] = await db().query<RowDataPacket[]>("SELECT period, quantity FROM basket_period_reading WHERE basket_id = ? ORDER BY seq", [b.id]);
    const links = [];
    if (b.locus_code) links.push({ label: `Locus ${b.locus_code}`, href: href.locus(Number(b.locus_season), String(b.locus_area), Number(b.locus_no)) });
    if (b.parent_no) links.push({ label: `Sub-basket of ${b.parent_no}`, href: href.basket(String(b.parent_no), Number(b.parent_dup)) });
    return {
      kind: "Basket", title: `Basket ${b.basket_no}`, href: href.basket(String(b.basket_no), dup),
      badges: [b.content].filter(Boolean).map(String), status: b.status as string,
      facts: nonEmpty([["Date", fmtDate(b.basket_date)], ["Square", b.square], ["Levels", [fmtNum(b.from_level), fmtNum(b.to_level)].filter(Boolean).join(" → ")],
        ["Pottery reading", r.map((x) => [x.period, x.quantity].filter((v) => v != null && v !== "").join(" ")).join(", ")], ["Status", b.status ? `${b.status} ${STATUS_LABEL[String(b.status)] ?? ""}` : ""]]),
      text: clip(b.comment), ...(await thumbs("basket", String(b.id))), links,
    };
  }
  if (seg[0] === "objects" && seg.length >= 3) {
    const objectNo = seg.slice(1).join("/");
    const o = await getObject(objectNo, dup);
    if (!o) return null;
    const links = [];
    if (o.basket_no) links.push({ label: `Basket ${o.basket_no}`, href: href.basket(String(o.basket_no), Number(o.basket_dup)) });
    if (o.locus_code) links.push({ label: `Locus ${o.locus_code}`, href: hrefForCode(String(o.locus_code))! });
    if (o.type_code) links.push({ label: `Type ${o.type_code}`, href: href.type(String(o.type_code)) });
    return {
      kind: "Object", title: `${o.object_name ?? "Object"} ${objectNo}`, href: href.object(objectNo, dup),
      badges: [o.material, o.period].filter(Boolean).map(String),
      facts: nonEmpty([["Level", fmtNum(o.level) || o.level_raw], ["Diameter", o.diameter], ["Length", o.length], ["Width", o.width], ["Storage", o.storage_location]]),
      text: clip(o.description), ...(await thumbs("object", String(o.id))), links,
    };
  }
  if (seg[0] === "types" && seg.length === 2) {
    const t = await getType(seg[1]);
    if (!t) return null;
    return {
      kind: "Pottery type", title: String(t.type_code), href: href.type(String(t.type_code)),
      badges: [t.vessel_class, t.period].filter(Boolean).map(String),
      facts: nonEmpty([["Rim", t.rim], ["Base", t.base], ["Measurements", t.measurements]]),
      text: clip(t.description), ...(await thumbs("pottery_type", String(t.id))), links: [],
    };
  }
  if (seg[0] === "botany" && seg.length === 2 && isUuid(seg[1])) {
    const a = await getBotany(seg[1]);
    if (!a) return null;
    return {
      kind: "Archaeobotany sample", title: `Sample from basket ${a.basket_no}`, href: href.botany(seg[1]),
      badges: [a.sample_type, Number(a.c14_relevant) ? "C14" : null].filter(Boolean).map(String),
      facts: nonEmpty([["Phase (now)", a.phase], ["Period (now)", a.period], ["Species", a.species]]),
      text: clip(a.description), ...(await thumbs("archaeobotany", seg[1])),
      links: [{ label: `Basket ${a.basket_no}`, href: href.basket(String(a.basket_no), Number(a.basket_dup)) },
        ...(a.locus_code ? [{ label: `Locus ${a.locus_code}`, href: hrefForCode(String(a.locus_code))! }] : [])],
    };
  }
  return null;
}
