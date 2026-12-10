"use server";

import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isRole } from "@/lib/permissions";

export type AddState = { error?: string; values?: Record<string, string> } | null;
type Row = RowDataPacket & Record<string, unknown>;

/** Team changes go to the change history like record edits (entity "app_user", id = the person). */
async function logTeam(userId: string, field: string, oldV: string | null, newV: string | null, by: string) {
  if (oldV === newV) return;
  await db().query("INSERT INTO change_log (entity_type, entity_id, field_name, old_value, new_value, user_id) VALUES ('app_user', ?, ?, ?, ?, ?)",
    [userId, field, oldV, newV, by]);
}

const areasText = (a: string[]) => (a.length ? a.join(", ") : "all areas");

/** Adds a team member by Google email. They can sign in with that Google account right away. */
export async function addUser(_p: AddState, form: FormData): Promise<AddState> {
  const values = { email: String(form.get("email") ?? "").trim(), name: String(form.get("name") ?? "").trim(), role: String(form.get("role") ?? "") };
  let me;
  try {
    me = await requireAdmin();
  } catch (e) {
    return { error: (e as Error).message, values };
  }
  const email = values.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the person's Google email address.", values };
  if (!values.name) return { error: "Enter the person's name.", values };
  if (!isRole(values.role)) return { error: "Choose a role.", values };
  const [[dup]] = await db().query<Row[]>("SELECT removed_at FROM app_user WHERE LOWER(email) = ?", [email]);
  if (dup) return { error: dup.removed_at ? `${email} was removed earlier. Use "Bring back" in the Removed list below.` : `${email} is already on the team list.`, values };
  const id = randomUUID();
  await db().query("INSERT INTO app_user (id, email, display_name, role, is_active) VALUES (?, ?, ?, ?, TRUE)",
    [id, email, values.name.slice(0, 120), values.role]);
  await logTeam(id, "added", null, `${values.name.slice(0, 120)} (${values.role})`, me.id);
  redirect("/admin/users?msg=added");
}

// ------------------------------------------------------------------ saved as you go (Team list)
export type SaveResult = { ok: true } | { ok: false; error: string };

/** The admin and the person (on the team list, not removed), or the reason why not. */
async function target(id: string): Promise<{ me: { id: string }; cur: Row } | string> {
  let me;
  try {
    me = await requireAdmin();
  } catch (e) {
    return (e as Error).message;
  }
  const [[cur]] = await db().query<Row[]>("SELECT role, is_active FROM app_user WHERE id = ? AND removed_at IS NULL", [id]);
  return cur ? { me, cur } : "That person is no longer on the team list. Reload the page.";
}

/** Changes a member's role. */
export async function setUserRole(id: string, role: string): Promise<SaveResult> {
  const t = await target(id);
  if (typeof t === "string") return { ok: false, error: t };
  if (!isRole(role)) return { ok: false, error: "Unknown role." };
  if (id === t.me.id && role !== "admin") return { ok: false, error: "You cannot remove your own admin role." };
  await db().query("UPDATE app_user SET role = ? WHERE id = ?", [role, id]);
  await logTeam(id, "role", String(t.cur.role), role, t.me.id);
  refresh();
  return { ok: true };
}

/** Switches a member's access on or off. Off signs them out on every device. */
export async function setUserAccess(id: string, active: boolean): Promise<SaveResult> {
  const t = await target(id);
  if (typeof t === "string") return { ok: false, error: t };
  if (id === t.me.id && !active) return { ok: false, error: "You cannot switch off your own access." };
  await db().query("UPDATE app_user SET is_active = ? WHERE id = ?", [!!active, id]);
  if (!active) await db().query("DELETE FROM user_session WHERE user_id = ?", [id]);
  await logTeam(id, "access", t.cur.is_active ? "on" : "off", active ? "on" : "off", t.me.id);
  refresh();
  return { ok: true };
}

/** Sets the areas a member may change records in; none = all areas. */
export async function setUserAreas(id: string, list: string[]): Promise<SaveResult> {
  const t = await target(id);
  if (typeof t === "string") return { ok: false, error: t };
  if (!Array.isArray(list) || list.length > 100) return { ok: false, error: "Too many areas." };
  const [known] = await db().query<Row[]>("SELECT code FROM area");
  const valid = new Set(known.map((a) => String(a.code)));
  const areas = [...new Set(list.map(String))].filter((a) => valid.has(a)).sort();
  const conn = await db().getConnection();
  let before: string[] = [];
  try {
    await conn.beginTransaction();
    const [had] = await conn.query<Row[]>("SELECT area_code FROM user_area WHERE user_id = ? ORDER BY area_code FOR UPDATE", [id]);
    before = had.map((a) => String(a.area_code));
    await conn.query("DELETE FROM user_area WHERE user_id = ?", [id]);
    if (areas.length) await conn.query("INSERT INTO user_area (user_id, area_code) VALUES ?", [areas.map((a) => [id, a])]);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    return { ok: false, error: (e as Error).message };
  } finally {
    conn.release();
  }
  await logTeam(id, "areas", areasText(before), areasText(areas), t.me.id);
  refresh();
  return { ok: true };
}

/** Signs a member out on every device (e.g. a lost tablet). */
export async function signOutEverywhere(form: FormData) {
  await requireAdmin();
  await db().query("DELETE FROM user_session WHERE user_id = ?", [String(form.get("id"))]);
  redirect("/admin/users?msg=signed_out");
}

/**
 * Takes a person off the team. Someone who never entered or changed anything is deleted completely. Anyone else is
 * moved to the Removed list with access off, so History keeps showing their name; an admin can bring them back.
 */
export async function removeUser(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get("id"));
  if (id === me.id) redirect("/admin/users?err=self_remove");
  const [[u]] = await db().query<Row[]>("SELECT display_name FROM app_user WHERE id = ? AND removed_at IS NULL", [id]);
  if (!u) redirect("/admin/users?err=gone");
  const [[{ n }]] = await db().query<Row[]>("SELECT COUNT(*) n FROM change_log WHERE user_id = ?", [id]);
  if (Number(n) === 0) {
    const conn = await db().getConnection();
    let deleted = false;
    try {
      await conn.beginTransaction();
      await conn.query("DELETE FROM user_session WHERE user_id = ?", [id]);
      await conn.query("DELETE FROM device WHERE user_id = ?", [id]);
      await conn.query("DELETE FROM app_user WHERE id = ?", [id]);
      await conn.commit();
      deleted = true;
    } catch (e) {
      await conn.rollback().catch(() => {});
      // Still linked to something (e.g. a suggestion they wrote): keep them, as for someone with edits.
      if ((e as { errno?: number }).errno !== 1451) throw e;
    } finally {
      conn.release();
    }
    if (deleted) {
      await logTeam(id, "removed", String(u.display_name), "deleted completely", me.id);
      redirect("/admin/users?msg=deleted");
    }
  }
  await db().query("UPDATE app_user SET removed_at = CURRENT_TIMESTAMP(3), is_active = FALSE WHERE id = ?", [id]);
  await db().query("DELETE FROM user_session WHERE user_id = ?", [id]);
  await logTeam(id, "removed", null, "moved to the Removed list", me.id);
  redirect("/admin/users?msg=removed");
}

/** Puts a removed person back on the team list, with access still off (switch it on when they need it). */
export async function restoreUser(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get("id"));
  await db().query("UPDATE app_user SET removed_at = NULL WHERE id = ? AND removed_at IS NOT NULL", [id]);
  await logTeam(id, "removed", "on the Removed list", "back on the team list", me.id);
  redirect("/admin/users?msg=restored");
}
