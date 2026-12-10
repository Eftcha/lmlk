"use server";

import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { requirePermission, type User } from "@/lib/auth";
import { db } from "@/lib/db";
import { ENTITIES, type EntityDef, type EntityKey, type FieldDef } from "@/lib/entities";
import { normField, parseField } from "@/lib/field-values";
import { isUuid } from "@/lib/ids";
import { detailHref } from "@/lib/urls";

const HAS_UPDATED_BY = new Set(["locus", "feature", "basket", "find_object"]);
const ID_COLS: Record<EntityKey, string[]> = {
  locus: ["season_code", "area_code", "locus_no"], feature: ["season_code", "area_code", "feature_no", "dup_no"],
  basket: ["basket_no", "dup_no"], object: ["object_no", "dup_no"], pottery_type: ["type_code"], archaeobotany: [],
};
const CONFLICT = "Someone else saved this record after you opened it. Reload to see their changes, then redo yours.";

class Conflict extends Error {}

/**
 * Writes the given new values (already checked) in one transaction: refuses if the record
 * changed since `version`, stamps a new row_version, records each change with its author.
 * Returns the record's new version (unchanged if nothing differed) and its page address.
 */
async function applyChanges(def: EntityDef, id: string, version: number, parsed: Record<string, string | number | null>, user: User) {
  const fields = def.fields.filter((f) => f.col in parsed);
  const conn: PoolConnection = await db().getConnection();
  try {
    await conn.beginTransaction();
    const cols = ["id", "row_version", ...fields.map((f) => f.col), ...ID_COLS[def.key]];
    const [[cur]] = await conn.query<RowDataPacket[]>(
      `SELECT ${[...new Set(cols)].map((c) => `\`${c}\``).join(", ")} FROM \`${def.table}\` WHERE id = ? FOR UPDATE`, [id]);
    if (!cur) throw new Error("This record no longer exists.");
    const target = detailHref(def.key, cur);
    if (Number(cur.row_version) !== version) throw new Conflict(CONFLICT);
    const changes = fields.filter((fd) => normField(fd, cur[fd.col]) !== parsed[fd.col]);
    let newVersion = version;
    if (changes.length) {
      await conn.query("UPDATE sync_counter SET value = LAST_INSERT_ID(value + 1) WHERE id = 1");
      const [[{ v }]] = await conn.query<RowDataPacket[]>("SELECT LAST_INSERT_ID() v");
      newVersion = Number(v);
      const byCol = HAS_UPDATED_BY.has(def.table) ? ", updated_by = ?" : "";
      const [res] = await conn.query<ResultSetHeader>(
        `UPDATE \`${def.table}\` SET ${changes.map((c) => `\`${c.col}\` = ?`).join(", ")}, row_version = ?${byCol} WHERE id = ?`,
        [...changes.map((c) => parsed[c.col]), newVersion, ...(byCol ? [user.id] : []), id]);
      if (res.affectedRows !== 1) throw new Error("Save failed.");
      await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES ?",
        [changes.map((c) => [def.key, id, c.col, normField(c, cur[c.col]), parsed[c.col], user.id])]);
    }
    await conn.commit();
    return { target, version: newVersion, changed: changes.length };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

// ------------------------------------------------------------------ full edit form
export type SaveState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | null;

export async function saveRecord(_prev: SaveState, form: FormData): Promise<SaveState> {
  const entity = String(form.get("_entity")) as EntityKey;
  const id = String(form.get("_id"));
  const version = Number(form.get("_version"));
  const def = ENTITIES[entity];
  if (!def || !isUuid(id)) return { error: "Unknown record." };
  let user: User;
  try {
    user = await requirePermission("edit", entity, id);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const values: Record<string, string> = {};
  const fieldErrors: Record<string, string> = {};
  const parsed: Record<string, string | number | null> = {};
  // Only the fields the form showed: hidden and retired ones keep their stored values.
  for (const fd of def.fields.filter((f) => !f.readOnly && !f.hidden && form.has(f.col))) {
    const raw = String(form.get(fd.col) ?? "");
    values[fd.col] = raw;
    const p = parseField(fd, raw);
    if (p.ok) parsed[fd.col] = p.value;
    else fieldErrors[fd.col] = p.error;
  }
  if (Object.keys(fieldErrors).length) return { error: "Please correct the marked fields.", fieldErrors, values };

  let target: string;
  try {
    ({ target } = await applyChanges(def, id, version, parsed, user));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Save failed.", values };
  }
  redirect(`${target}${target.includes("?") ? "&" : "?"}saved=1`);
}

// ------------------------------------------------------------------ inline editing (one field)
export type FieldSaveResult = { ok: true; version: number; changed: boolean } | { ok: false; error: string; conflict?: boolean };

export async function saveField(entity: EntityKey, id: string, version: number, col: string, raw: string): Promise<FieldSaveResult> {
  const def = ENTITIES[entity];
  const fd: FieldDef | undefined = def?.fields.find((f) => f.col === col && !f.readOnly && !f.hidden);
  if (!def || !fd || !isUuid(id)) return { ok: false, error: "Unknown field." };
  let user: User;
  try {
    user = await requirePermission("edit", entity, id);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const p = parseField(fd, raw);
  if (!p.ok) return { ok: false, error: p.error };
  try {
    const r = await applyChanges(def, id, version, { [col]: p.value }, user);
    return { ok: true, version: r.version, changed: r.changed > 0 };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Save failed.", conflict: e instanceof Conflict };
  }
}
