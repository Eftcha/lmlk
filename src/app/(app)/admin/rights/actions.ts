"use server";

import type { ResultSetHeader } from "mysql2/promise";
import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DELETABLE, isEntity, type Action } from "@/lib/permissions";
import { EDITABLE_ROLES } from "./roles";

export type RightResult = { ok: true } | { ok: false; error: string };

/**
 * Switches one right on or off (one tick on the Role rights page; saved as soon as it is ticked). Each change is
 * written to the change history (entity "role_rights", id = the role, field = "entity:action").
 */
export async function setRight(role: string, entity: string, action: Action, allowed: boolean): Promise<RightResult> {
  let me;
  try {
    me = await requireAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!(EDITABLE_ROLES as string[]).includes(role) || !isEntity(entity) || !["create", "edit", "delete"].includes(action)
    || (action === "delete" && !DELETABLE.includes(entity))) {
    return { ok: false, error: "Unknown right." };
  }
  const [res] = allowed
    ? await db().query<ResultSetHeader>("INSERT IGNORE INTO role_permission (role, entity, action) VALUES (?, ?, ?)", [role, entity, action])
    : await db().query<ResultSetHeader>("DELETE FROM role_permission WHERE role = ? AND entity = ? AND action = ?", [role, entity, action]);
  if (res.affectedRows) {
    await db().query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES ('role_rights', ?, ?, ?, ?, ?)",
      [role, `${entity}:${action}`, allowed ? "no" : "yes", allowed ? "yes" : "no", me.id]);
  }
  refresh();
  return { ok: true };
}
