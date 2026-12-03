import "server-only";
import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Entity } from "@/lib/permissions";
import { detailHref } from "@/lib/urls";

// Tags: one image on several records (a photo showing L412 and F506, a plan of a whole area). An image's tags are
// simply its media_link rows; tagging adds one, untagging removes it (removePhoto in photos.ts). Shown and edited in
// the image viewer.

type Row = RowDataPacket & Record<string, unknown>;
export type TagLink = { entity: Entity; id: string; label: string; href: string };
export type TagTarget = { entity: Entity; id: string; label: string; sub?: string };

const short = (code: unknown) => String(code ?? "").replace(/^AZK\//, "");
const dup = (n: unknown) => (Number(n) ? ` (${n})` : "");

function label(entity: Entity, r: Row): string {
  switch (entity) {
    case "locus": return short(r.code);
    case "feature": return short(r.code) + dup(r.dup_no);
    case "basket": return `Basket ${r.basket_no}${dup(r.dup_no)}`;
    case "object": return `Object ${r.object_no}${dup(r.dup_no)}`;
    case "pottery_type": return `Type ${r.type_code}`;
    default: return `Sample, basket ${r.basket_no}`;
  }
}

/** Each record type: how to load the columns its label and link need. */
const ROW_SQL: Record<Entity, string> = {
  locus: "SELECT id, code, season_code, area_code, locus_no FROM locus WHERE id IN (?)",
  feature: "SELECT id, code, season_code, area_code, feature_no, dup_no FROM feature WHERE id IN (?)",
  basket: "SELECT id, basket_no, dup_no FROM basket WHERE id IN (?)",
  object: "SELECT id, object_no, dup_no FROM find_object WHERE id IN (?)",
  pottery_type: "SELECT id, type_code FROM pottery_type WHERE id IN (?)",
  archaeobotany: "SELECT a.id, b.basket_no FROM archaeobotany_sample a JOIN basket b ON b.id = a.basket_id WHERE a.id IN (?)",
};
const ORDER: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];

/** The records an image is on, loci first. Null if the image does not exist (or is only a FileMaker name). */
export async function tagsOf(mediaId: string): Promise<{ links: TagLink[]; season: number | null; area: string | null } | null> {
  const [[m]] = await db().query<Row[]>("SELECT season_code, area_code FROM media WHERE id = ? AND file_status = 'attached' AND deleted_at IS NULL", [mediaId]);
  if (!m) return null;
  const [links] = await db().query<Row[]>("SELECT entity_type, entity_id FROM media_link WHERE media_id = ? AND deleted_at IS NULL", [mediaId]);
  const out: TagLink[] = [];
  for (const entity of ORDER) {
    const ids = links.filter((l) => l.entity_type === entity).map((l) => String(l.entity_id));
    if (!ids.length) continue;
    const [rows] = await db().query<Row[]>(ROW_SQL[entity], [ids]);
    for (const r of rows) out.push({ entity, id: String(r.id), label: label(entity, r), href: detailHref(entity, r) });
  }
  out.sort((a, b) => ORDER.indexOf(a.entity) - ORDER.indexOf(b.entity) || a.label.localeCompare(b.label, "en", { numeric: true }));
  return { links: out, season: m.season_code == null ? null : Number(m.season_code), area: m.area_code == null ? null : String(m.area_code) };
}

/**
 * Records to tag, for what was typed: 24/W1/L412, L412, F506, 412 (loci and features), 52532 (baskets),
 * 52532/50 (objects), a pottery type code. Records of the image's own season and area come first.
 */
export async function tagTargets(raw: string, season: number | null, area: string | null): Promise<TagTarget[]> {
  const q = raw.trim().replace(/\s+/g, "").toUpperCase().replace(/^AZK\//, "");
  if (!q) return [];
  const pool = db();
  const rows = async (sql: string, args: unknown[]) => (await pool.query<Row[]>(sql, args))[0];
  const near = "(season_code = ? AND area_code = ?) DESC, season_code = ? DESC, season_code DESC";
  const nearArgs = [season ?? -1, area ?? "", season ?? -1];
  const esc = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);
  const out: TagTarget[] = [];
  const add = (entity: Entity, list: Row[], sub: (r: Row) => unknown[]) => {
    for (const r of list) out.push({ entity, id: String(r.id), label: label(entity, r), sub: sub(r).filter(Boolean).join(" · ") || undefined });
  };

  // Full or partial codes: 24/W1/L412, W1/F506
  if (q.includes("/") && /[LF]\.?\d/.test(q)) {
    const pat = `%${esc(q.replace(".", ""))}%`;
    if (/L\d/.test(q)) add("locus", await rows(`SELECT id, code, locus_type t, phase FROM locus WHERE code LIKE ? ORDER BY ${near}, locus_no LIMIT 8`, [pat, ...nearArgs]), (r) => [r.t, r.phase]);
    if (/F\d/.test(q)) add("feature", await rows(`SELECT id, code, dup_no, feature_type t, phase FROM feature WHERE code LIKE ? ORDER BY ${near}, feature_no, dup_no LIMIT 8`, [pat, ...nearArgs]), (r) => [r.t, r.phase]);
  }
  // Locus / feature numbers: L412, F506, 412
  const lf = q.match(/^([LF])?\.?(\d{1,4})$/);
  if (lf) {
    const no = Number(lf[2]);
    if (lf[1] !== "F") add("locus", await rows(`SELECT id, code, locus_type t, phase FROM locus WHERE locus_no = ? ORDER BY ${near} LIMIT 8`, [no, ...nearArgs]), (r) => [r.t, r.phase]);
    if (lf[1] !== "L") add("feature", await rows(`SELECT id, code, dup_no, feature_type t, phase FROM feature WHERE feature_no = ? ORDER BY ${near}, dup_no LIMIT 8`, [no, ...nearArgs]), (r) => [r.t, r.phase]);
  }
  // Baskets: 52532 (B52532), by the start of the number
  const b = q.match(/^B?\.?(\d{4,6}(?:\.\d*)?)$/);
  if (b) {
    add("basket", await rows(
      `SELECT b.id, b.basket_no, b.dup_no, b.content, l.code FROM basket b LEFT JOIN locus l ON l.id = b.locus_id
        WHERE b.basket_no LIKE ? ORDER BY LENGTH(b.basket_no), b.basket_no, b.dup_no LIMIT 8`, [`${esc(b[1])}%`]), (r) => [r.content, short(r.code)]);
  }
  // Objects: 52532/50, or 52532/ for the objects of a basket
  const o = q.match(/^(\d{4,6}(?:\.\d+)?)\/(\d*)$/);
  if (o) {
    add("object", await rows(
      `SELECT id, object_no, dup_no, object_name, material FROM find_object WHERE object_no LIKE ? ORDER BY serial_no, dup_no LIMIT 8`,
      [`${esc(o[1])}/${esc(o[2])}%`]), (r) => [r.object_name, r.material]);
  }
  // Pottery types: by code
  if (/^[A-Z]{1,4}\d*[A-Z0-9-]*$/.test(q) && !lf && !b) {
    add("pottery_type", await rows("SELECT id, type_code, vessel_class FROM pottery_type WHERE type_code LIKE ? ORDER BY type_code LIMIT 6", [`${esc(q)}%`]), (r) => [r.vessel_class]);
  }
  return out;
}

const EXISTS: Record<Entity, string> = {
  locus: "SELECT id FROM locus WHERE id = ?", feature: "SELECT id FROM feature WHERE id = ?", basket: "SELECT id FROM basket WHERE id = ?",
  object: "SELECT id FROM find_object WHERE id = ?", pottery_type: "SELECT id FROM pottery_type WHERE id = ?",
  archaeobotany: "SELECT id FROM archaeobotany_sample WHERE id = ?",
};

/** Puts an image on one more record (at the end of that record's images). The caller checked the user may edit it. */
export async function tagPhoto(user: User, mediaId: string, entity: Entity, entityId: string): Promise<string | null> {
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[m]] = await conn.query<Row[]>("SELECT original_name FROM media WHERE id = ? AND file_status = 'attached' AND deleted_at IS NULL", [mediaId]);
    if (!m) throw new Error("This image no longer exists.");
    const [[target]] = await conn.query<Row[]>(`${EXISTS[entity]} FOR UPDATE`, [entityId]);
    if (!target) throw new Error("That record no longer exists.");
    const [links] = await conn.query<Row[]>("SELECT id, media_id, seq, deleted_at FROM media_link WHERE entity_type = ? AND entity_id = ?", [entity, entityId]);
    const mine = links.find((l) => l.media_id === mediaId);
    if (mine && !mine.deleted_at) { await conn.rollback(); return null; } // already tagged
    const seq = Math.max(0, ...links.filter((l) => !l.deleted_at).map((l) => Number(l.seq))) + 1;
    if (seq > 250) throw new Error("That record already has too many images.");
    if (mine) await conn.query("UPDATE media_link SET deleted_at = NULL, seq = ?, row_version = row_version + 1 WHERE id = ?", [seq, mine.id]);
    else await conn.query("INSERT INTO media_link (id, media_id, entity_type, entity_id, seq, row_version) VALUES (?, ?, ?, ?, ?, 1)", [randomUUID(), mediaId, entity, entityId, seq]);
    await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES (?, ?, 'images', NULL, ?, ?)",
      [entity, entityId, `tagged ${String(m.original_name ?? "image")}`.slice(0, 2000), user.id]);
    await conn.commit();
    return null;
  } catch (e) {
    await conn.rollback();
    return (e as Error).message;
  } finally {
    conn.release();
  }
}
