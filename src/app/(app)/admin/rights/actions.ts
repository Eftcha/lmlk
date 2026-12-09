"use server";

import type { RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DELETABLE, ENTITY_ORDER, type Action } from "@/lib/permissions";
import { EDITABLE_ROLES } from "./roles";

const ACTIONS: Action[] = ["create", "edit", "delete"];

/**
 * Saves the Role rights grid: every box that is ticked becomes a row of role_permission, the rest are removed.
 * Each right switched on or off is written to the change history (entity "role_rights", id = the role).
 */
export async function saveRights(form: FormData) {
  const me = await requireAdmin();
  const want = new Set<string>();
  for (const role of EDITABLE_ROLES) {
    for (const entity of ENTITY_ORDER) {
      for (const action of ACTIONS) {
        if (action === "delete" && !DELETABLE.includes(entity)) continue;
        if (form.get(`${role}:${entity}:${action}`) === "on") want.add(`${role}:${entity}:${action}`);
      }
    }
  }
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>("SELECT role, entity, action FROM role_permission FOR UPDATE");
    const have = new Set(rows.map((r) => `${r.role}:${r.entity}:${r.action}`));
    const added = [...want].filter((k) => !have.has(k)), removed = [...have].filter((k) => !want.has(k));
    for (const k of removed) await conn.query("DELETE FROM role_permission WHERE role = ? AND entity = ? AND action = ?", k.split(":"));
    for (const k of added) await conn.query("INSERT INTO role_permission (role, entity, action) VALUES (?, ?, ?)", k.split(":"));
    const log = [...added.map((k) => [k, "no", "yes"]), ...removed.map((k) => [k, "yes", "no"])].map(([k, o, n]) => {
      const [role, entity, action] = k.split(":");
      return ["role_rights", role, `${entity}:${action}`, o, n, me.id];
    });
    if (log.length) await conn.query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES ?", [log]);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
  redirect("/admin/rights?msg=saved");
}
