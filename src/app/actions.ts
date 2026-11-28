"use server";

import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";

const HAS_UPDATED_BY = new Set(["locus", "feature", "basket", "find_object"]);
import { ENTITIES, type EntityKey, type FieldDef } from "@/lib/entities";
import { isUuid } from "@/lib/ids";
import { detailHref } from "@/lib/urls";

export type SaveState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | null;

type Parsed = { ok: true; value: string | number | null } | { ok: false; error: string };

function parse(fd: FieldDef, raw: string): Parsed {
  const s = fd.type === "textarea" ? raw.replace(/\r\n/g, "\n").replace(/\s+$/, "") : raw.trim();
  if (s === "") return { ok: true, value: null };
  switch (fd.type) {
    case "decimal": {
      const t = s.replace(",", ".");
      if (!/^-?\d+(\.\d+)?$/.test(t)) return { ok: false, error: "Enter a number, e.g. 338.76" };
      const n = Number(t);
      const max = fd.col === "easting" || fd.col === "northing" ? 1e8 : 1e4;
      if (Math.abs(n) >= max) return { ok: false, error: "Number is too large" };
      return { ok: true, value: n.toFixed(3) };
    }
    case "int":
      if (!/^\d+$/.test(s) || Number(s) > 65535) return { ok: false, error: "Enter a whole number" };
      return { ok: true, value: Number(s) };
    case "date": {
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m || isNaN(Date.parse(s))) return { ok: false, error: "Enter a valid date" };
      return { ok: true, value: s };
    }
    case "bool":
      if (s !== "1" && s !== "0") return { ok: false, error: "Choose Yes or No" };
      return { ok: true, value: Number(s) };
    default:
      if (fd.max && [...s].length > fd.max) return { ok: false, error: `At most ${fd.max} characters` };
      return { ok: true, value: s };
  }
}

/** Current DB value in the same shape as parse() produces, for comparison and history. */
function norm(fd: FieldDef, v: unknown): string | number | null {
  if (v === null || v === undefined || v === "") return null;
  if (fd.type === "decimal") return Number(v).toFixed(3);
  if (fd.type === "int" || fd.type === "bool") return Number(v);
  return String(v);
}

export async function saveRecord(_prev: SaveState, form: FormData): Promise<SaveState> {
  const entity = String(form.get("_entity")) as EntityKey;
  const id = String(form.get("_id"));
  const version = Number(form.get("_version"));
  const def = ENTITIES[entity];
  if (!def || !isUuid(id)) return { error: "Unknown record." };
  let user;
  try {
    user = await requirePermission("edit", entity);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const editable = def.fields.filter((f) => !f.readOnly);
  const values: Record<string, string> = {};
  const fieldErrors: Record<string, string> = {};
  const parsed: Record<string, string | number | null> = {};
  for (const fd of editable) {
    const raw = String(form.get(fd.col) ?? "");
    values[fd.col] = raw;
    const p = parse(fd, raw);
    if (p.ok) parsed[fd.col] = p.value;
    else fieldErrors[fd.col] = p.error;
  }
  if (Object.keys(fieldErrors).length) return { error: "Please correct the marked fields.", fieldErrors, values };

  const conn = await db().getConnection();
  let target = "";
  try {
    await conn.beginTransaction();
    const cols = ["id", "row_version", ...editable.map((f) => f.col)];
    const extra = { locus: ["season_code", "area_code", "locus_no"], feature: ["season_code", "area_code", "feature_no", "dup_no"],
      basket: ["basket_no", "dup_no"], object: ["object_no", "dup_no"], pottery_type: ["type_code"], archaeobotany: [] }[entity];
    const [[cur]] = await conn.query<RowDataPacket[]>(
      `SELECT ${[...cols, ...extra].map((c) => `\`${c}\``).join(", ")} FROM \`${def.table}\` WHERE id = ? FOR UPDATE`, [id]);
    if (!cur) throw new Error("This record no longer exists.");
    target = detailHref(entity, cur);
    if (Number(cur.row_version) !== version) {
      await conn.rollback();
      return { error: "Someone else saved this record after you opened it. Open it again to see their changes, then redo yours.", values };
    }
    const changes = editable.filter((fd) => norm(fd, cur[fd.col]) !== parsed[fd.col]);
    if (changes.length) {
      await conn.query("UPDATE sync_counter SET value = LAST_INSERT_ID(value + 1) WHERE id = 1");
      const [[{ v }]] = await conn.query<RowDataPacket[]>("SELECT LAST_INSERT_ID() v");
      const byCol = HAS_UPDATED_BY.has(def.table) ? ", updated_by = ?" : "";
      const [res] = await conn.query<ResultSetHeader>(
        `UPDATE \`${def.table}\` SET ${changes.map((c) => `\`${c.col}\` = ?`).join(", ")}, row_version = ?${byCol} WHERE id = ?`,
        [...changes.map((c) => parsed[c.col]), v, ...(byCol ? [user.id] : []), id]);
      if (res.affectedRows !== 1) throw new Error("Save failed.");
      await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES ?",
        [changes.map((c) => [entity, id, c.col, norm(c, cur[c.col]), parsed[c.col], user.id])]);
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { error: e instanceof Error ? e.message : "Save failed.", values };
  } finally {
    conn.release();
  }
  redirect(`${target}${target.includes("?") ? "&" : "?"}saved=1`);
}
