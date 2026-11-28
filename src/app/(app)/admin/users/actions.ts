"use server";

import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isRole } from "@/lib/permissions";

export type AddState = { error?: string; values?: Record<string, string> } | null;

/** Adds a team member by Google email. They can sign in with that Google account right away. */
export async function addUser(_p: AddState, form: FormData): Promise<AddState> {
  const values = { email: String(form.get("email") ?? "").trim(), name: String(form.get("name") ?? "").trim(), role: String(form.get("role") ?? "") };
  try {
    await requireAdmin();
  } catch (e) {
    return { error: (e as Error).message, values };
  }
  const email = values.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the person's Google email address.", values };
  if (!values.name) return { error: "Enter the person's name.", values };
  if (!isRole(values.role)) return { error: "Choose a role.", values };
  const [[dup]] = await db().query<RowDataPacket[]>("SELECT 1 FROM app_user WHERE LOWER(email) = ?", [email]);
  if (dup) return { error: `${email} is already on the team list.`, values };
  await db().query("INSERT INTO app_user (id, email, display_name, role, is_active) VALUES (?, ?, ?, ?, TRUE)",
    [randomUUID(), email, values.name.slice(0, 120), values.role]);
  redirect("/admin/users?msg=added");
}

/** Changes a member's role or switches their access off/on. Switching off signs them out everywhere. */
export async function updateUser(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get("id"));
  const role = String(form.get("role"));
  const active = form.get("active") === "on";
  if (!isRole(role)) redirect("/admin/users?err=role");
  if (id === me.id && (role !== "admin" || !active)) redirect("/admin/users?err=self");
  await db().query("UPDATE app_user SET role = ?, is_active = ? WHERE id = ?", [role, active, id]);
  if (!active) await db().query("DELETE FROM user_session WHERE user_id = ?", [id]);
  redirect("/admin/users?msg=saved");
}

/** Signs a member out on every device (e.g. a lost tablet). */
export async function signOutEverywhere(form: FormData) {
  await requireAdmin();
  await db().query("DELETE FROM user_session WHERE user_id = ?", [String(form.get("id"))]);
  redirect("/admin/users?msg=signed_out");
}
