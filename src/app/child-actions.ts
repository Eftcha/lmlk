"use server";

import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { refresh } from "next/cache";
import { requirePermission, type User } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import type { Entity } from "@/lib/permissions";

// Lists that belong to a record (pottery readings of a basket, elevations of a feature, stratigraphic
// relations of a locus or feature): edited on the record's own page. Each save is one transaction and is
// written to the record's change history (old and new list as text).

export type ChildResult = { ok: true } | { ok: false; error: string };
type Row = RowDataPacket & Record<string, unknown>;

/** May the signed-in person change this record (role and area)? The person, or the reason why not. */
async function allowed(entity: Entity, id: string): Promise<User | string> {
  try {
    return await requirePermission("edit", entity, isUuid(id) ? id : undefined);
  } catch (e) {
    return (e as Error).message;
  }
}

async function logChange(conn: { query: (sql: string, args: unknown[]) => Promise<unknown> }, entity: string, id: string, field: string, oldV: string, newV: string, user: User) {
  if (oldV === newV) return;
  await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES (?, ?, ?, ?, ?, ?)",
    [entity, id, field, oldV || null, newV || null, user.id]);
}

// ------------------------------------------------------------------ pottery reading (basket)
export async function saveReadings(basketId: string, rows: Record<string, string>[]): Promise<ChildResult> {
  const user = await allowed("basket", basketId);
  if (typeof user === "string") return { ok: false, error: user };
  if (!isUuid(basketId)) return { ok: false, error: "Unknown basket." };
  const clean: [string | null, number | null][] = [];
  if (!Array.isArray(rows) || rows.length > 100) return { ok: false, error: "Too many rows." };
  for (const [i, r] of rows.entries()) {
    const period = String(r.period ?? "").trim(), q = String(r.quantity ?? "").trim();
    if (!period && !q) continue;
    if (period.length > 80) return { ok: false, error: `Row ${i + 1}: period is at most 80 characters.` };
    if (q && (!/^\d+$/.test(q) || Number(q) > 1e6)) return { ok: false, error: `Row ${i + 1}: quantity is a whole number.` };
    clean.push([period || null, q ? Number(q) : null]);
  }
  const text = (rs: [unknown, unknown][]) => rs.map(([p, q]) => [p ?? "?", q ?? ""].join(" ").trim()).join(", ");
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[b]] = await conn.query<Row[]>("SELECT id FROM basket WHERE id = ? FOR UPDATE", [basketId]);
    if (!b) throw new Error("This basket no longer exists.");
    const [old] = await conn.query<Row[]>("SELECT period, quantity FROM basket_period_reading WHERE basket_id = ? AND deleted_at IS NULL ORDER BY seq", [basketId]);
    await conn.query("DELETE FROM basket_period_reading WHERE basket_id = ?", [basketId]);
    for (const [i, [period, quantity]] of clean.entries()) {
      await conn.query("INSERT INTO basket_period_reading (id, basket_id, seq, period, quantity) VALUES (?, ?, ?, ?, ?)",
        [randomUUID(), basketId, i + 1, period, quantity]);
    }
    await logChange(conn, "basket", basketId, "pottery_reading", text(old.map((r) => [r.period, r.quantity])), text(clean), user);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { ok: false, error: e instanceof Error ? e.message : "Save failed." };
  } finally {
    conn.release();
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ levels (basket)
/**
 * The basket's levels: upper ("From level") and lower ("Level"), several of each on a sloping surface, each
 * with its coordinates and a note. The basket's From level / Level become the highest upper level and the lowest
 * lower level: what the summary and the lists show.
 */
export async function saveBasketLevels(basketId: string, rows: Record<string, string>[]): Promise<ChildResult> {
  const user = await allowed("basket", basketId);
  if (typeof user === "string") return { ok: false, error: user };
  if (!isUuid(basketId)) return { ok: false, error: "Unknown basket." };
  if (!Array.isArray(rows) || rows.length > 100) return { ok: false, error: "Too many rows." };
  const num = (v: unknown) => String(v ?? "").trim().replace(",", ".");
  type Clean = ["from" | "to", string | null, string | null, string | null, string | null];
  const clean: Clean[] = [];
  for (const [i, r] of rows.entries()) {
    const kind = r.kind === "to" ? "to" : r.kind === "from" ? "from" : null;
    const level = num(r.level), e = num(r.easting), n = num(r.northing), note = String(r.note ?? "").trim();
    if (!level && !e && !n && !note) continue;
    if (!kind) return { ok: false, error: `Row ${i + 1}: choose From level or Level.` };
    if (level && !/^-?\d{1,4}(\.\d+)?$/.test(level)) return { ok: false, error: `Row ${i + 1}: enter a level, e.g. 338.76` };
    for (const [v, what] of [[e, "easting"], [n, "northing"]] as const) {
      if (v && !/^\d{5,8}(\.\d+)?$/.test(v)) return { ok: false, error: `Row ${i + 1}: the ${what} is an ITM coordinate, e.g. ${what === "easting" ? "194033.21" : "623137.76"}` };
    }
    if (note.length > 120) return { ok: false, error: `Row ${i + 1}: the note is at most 120 characters.` };
    clean.push([kind, level ? Number(level).toFixed(3) : null, e ? Number(e).toFixed(3) : null, n ? Number(n).toFixed(3) : null, note || null]);
  }
  const text = (rs: unknown[][]) => rs.map(([k, l, e, n, note]) =>
    [k === "to" ? "Level" : "From", l == null ? "?" : Number(l).toFixed(2), e != null || n != null ? `(${e ?? "?"} / ${n ?? "?"})` : "", note ? `${note}` : ""].filter(Boolean).join(" ")).join(", ");
  const of = (k: "from" | "to") => clean.filter((c) => c[0] === k && c[1] !== null).map((c) => Number(c[1]));
  const tops = of("from"), bottoms = of("to");
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[b]] = await conn.query<Row[]>("SELECT id FROM basket WHERE id = ? FOR UPDATE", [basketId]);
    if (!b) throw new Error("This basket no longer exists.");
    const [old] = await conn.query<Row[]>("SELECT kind, level, easting, northing, note FROM basket_level WHERE basket_id = ? ORDER BY kind = 'to', seq", [basketId]);
    await conn.query("DELETE FROM basket_level WHERE basket_id = ?", [basketId]);
    for (const [i, [kind, level, e, n, note]] of clean.entries()) {
      await conn.query("INSERT INTO basket_level (id, basket_id, seq, kind, level, easting, northing, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [randomUUID(), basketId, i + 1, kind, level, e, n, note]);
    }
    await conn.query("UPDATE basket SET from_level = ?, to_level = ?, updated_by = ? WHERE id = ?",
      [tops.length ? Math.max(...tops).toFixed(3) : null, bottoms.length ? Math.min(...bottoms).toFixed(3) : null, user.id, basketId]);
    await logChange(conn, "basket", basketId, "levels", text(old.map((r) => [r.kind, r.level, r.easting, r.northing, r.note])), text(clean), user);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { ok: false, error: e instanceof Error ? e.message : "Save failed." };
  } finally {
    conn.release();
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ elevations (feature)
export async function saveElevations(featureId: string, rows: Record<string, string>[]): Promise<ChildResult> {
  const user = await allowed("feature", featureId);
  if (typeof user === "string") return { ok: false, error: user };
  if (!isUuid(featureId)) return { ok: false, error: "Unknown feature." };
  const clean: [string | null, string | null][] = [];
  for (const [i, r] of rows.entries()) {
    const e = String(r.elevation ?? "").trim().replace(",", "."), p = String(r.point ?? "").trim();
    if (!e && !p) continue;
    if (e && !/^-?\d{1,4}(\.\d+)?$/.test(e)) return { ok: false, error: `Row ${i + 1}: enter an elevation, e.g. 338.76` };
    if (p.length > 255) return { ok: false, error: `Row ${i + 1}: the description is at most 255 characters.` };
    clean.push([e ? Number(e).toFixed(3) : null, p || null]);
  }
  if (clean.length > 255) return { ok: false, error: "Too many rows." };
  const text = (rs: [unknown, unknown][]) => rs.map(([e, p]) => [e == null ? "?" : Number(e).toFixed(2), p ? `(${p})` : ""].join(" ").trim()).join(", ");
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [[f]] = await conn.query<Row[]>("SELECT id FROM feature WHERE id = ? FOR UPDATE", [featureId]);
    if (!f) throw new Error("This feature no longer exists.");
    const [old] = await conn.query<Row[]>("SELECT elevation, point_description FROM feature_elevation WHERE feature_id = ? AND deleted_at IS NULL ORDER BY seq", [featureId]);
    await conn.query("DELETE FROM feature_elevation WHERE feature_id = ?", [featureId]);
    for (const [i, [elevation, point]] of clean.entries()) {
      await conn.query("INSERT INTO feature_elevation (id, feature_id, seq, elevation, point_description) VALUES (?, ?, ?, ?, ?)",
        [randomUUID(), featureId, i + 1, elevation, point]);
    }
    await logChange(conn, "feature", featureId, "elevations", text(old.map((r) => [r.elevation, r.point_description])), text(clean), user);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { ok: false, error: e instanceof Error ? e.message : "Save failed." };
  } finally {
    conn.release();
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ stratigraphic relations (locus, feature)
const RELATIONS = ["above", "below", "adjoins", "intersects", "intersected_by", "equals", "abuts", "abutted_by", "bonds_with", "inside", "contemporary"];

/**
 * The other record, as typed: "L412", "412", "F506", "W1/L412", "14/W1/L412", "AZK/14/W1/F506" (season and area
 * default to this record's). Anything that is not a locus or feature number ("bulk", "surface") is kept as text.
 */
async function resolveTarget(text: string, season: number, area: string): Promise<{ kind: "locus" | "feature"; id: string; code: string } | { raw: string } | { error: string }> {
  const m = text.trim().match(/^(?:AZK\s*\/\s*)?(?:(\d{2})\s*\/\s*)?(?:([A-Z]\d{0,2})\s*\/\s*)?([LF])?\s*\.?\s*(\d{1,3})(\?)?$/i);
  if (!m) {
    if (!text.trim()) return { error: "Type a locus or feature, e.g. L412 or F506." };
    // Looks like a number that does not fit (L9999, 14/L, 12345): say so rather than keep it as text.
    if (/^[\d\s/.?]*$|^(?:AZK\s*\/.*|.*\/\s*)?[LF]\s*\.?\s*\d+\??$/i.test(text.trim())) {
      return { error: `“${text.trim()}” is not a locus (1–499) or feature (500–999) number. Write e.g. L412, F506 or 13/W1/L412.` };
    }
    return { raw: text.trim() };
  }
  const no = Number(m[4]);
  const kind = m[3] ? (m[3].toUpperCase() === "L" ? "locus" : "feature") : no >= 500 ? "feature" : "locus";
  const s = m[1] ? Number(m[1]) : season, a = (m[2] ?? area).toUpperCase();
  const table = kind === "locus" ? "locus" : "feature", col = kind === "locus" ? "locus_no" : "feature_no";
  const [[r]] = await db().query<Row[]>(
    `SELECT id, code FROM ${table} WHERE season_code = ? AND area_code = ? AND ${col} = ?${kind === "feature" ? " ORDER BY dup_no" : ""} LIMIT 1`, [s, a, no]);
  if (!r) return { error: `There is no ${kind} ${s}/${a}/${kind === "locus" ? "L" : "F"}${no}. Check the number, or add its season and area (e.g. 13/W1/L${no}).` };
  return { kind, id: String(r.id), code: String(r.code) };
}

export async function addRelation(kind: "locus" | "feature", id: string, relation: string, target: string, uncertain: boolean): Promise<ChildResult> {
  const user = await allowed(kind, id);
  if (typeof user === "string") return { ok: false, error: user };
  if (!isUuid(id) || !RELATIONS.includes(relation)) return { ok: false, error: "Choose a relation." };
  const [[me]] = await db().query<Row[]>(`SELECT id, code, season_code, area_code FROM ${kind} WHERE id = ?`, [id]);
  if (!me) return { ok: false, error: "This record no longer exists." };
  const t = await resolveTarget(target.replace(/\?$/, ""), Number(me.season_code), String(me.area_code));
  if ("error" in t) return { ok: false, error: t.error };
  if ("id" in t && t.id === id) return { ok: false, error: "A record cannot be related to itself." };
  const unsure = uncertain || /\?\s*$/.test(target);
  if ("id" in t) {
    const [[dup]] = await db().query<Row[]>(
      "SELECT 1 FROM strat_relation WHERE from_kind = ? AND from_id = ? AND relation = ? AND to_id = ? AND deleted_at IS NULL", [kind, id, relation, t.id]);
    if (dup) return { ok: false, error: `${relation.replace("_", " ")} ${t.code.replace(/^AZK\//, "")} is already recorded.` };
  }
  await db().query(
    `INSERT INTO strat_relation (id, from_kind, from_id, relation, to_kind, to_id, raw_text, is_uncertain, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [randomUUID(), kind, id, relation, "id" in t ? t.kind : null, "id" in t ? t.id : null, "raw" in t ? t.raw.slice(0, 190) : null, unsure, user.id]);
  await logChange(db(), kind, id, "stratigraphy", "", `${relation.replace("_", " ")} ${"id" in t ? t.code.replace(/^AZK\//, "") : t.raw}${unsure ? "?" : ""}`, user);
  refresh();
  return { ok: true };
}

export async function removeRelation(kind: "locus" | "feature", relationId: string): Promise<ChildResult> {
  let user = await allowed(kind, "");
  if (typeof user === "string") return { ok: false, error: user };
  if (!isUuid(relationId)) return { ok: false, error: "Unknown relation." };
  const [[r]] = await db().query<Row[]>(
    `SELECT r.from_id, r.relation, r.raw_text, COALESCE(l.code, f.code) target FROM strat_relation r
       LEFT JOIN locus l ON r.to_kind = 'locus' AND l.id = r.to_id LEFT JOIN feature f ON r.to_kind = 'feature' AND f.id = r.to_id
      WHERE r.id = ? AND r.from_kind = ? AND r.deleted_at IS NULL`, [relationId, kind]);
  if (!r) return { ok: false, error: "This relation was already removed." };
  user = await allowed(kind, String(r.from_id)); // the record's area
  if (typeof user === "string") return { ok: false, error: user };
  await db().query("UPDATE strat_relation SET deleted_at = CURRENT_TIMESTAMP(3) WHERE id = ?", [relationId]);
  await logChange(db(), kind, String(r.from_id), "stratigraphy", `${String(r.relation).replace("_", " ")} ${String(r.target ?? r.raw_text ?? "").replace(/^AZK\//, "")}`, "", user);
  refresh();
  return { ok: true };
}
