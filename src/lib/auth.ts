import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/lib/db";
import { can, refusal, type Action, type Entity, type Grants, type Role } from "@/lib/permissions";
import { recordArea } from "@/lib/record-area";

// Data access layer for sign-in (Next.js docs: "Database sessions" + "DAL").
// The cookie holds a random token; the database holds only its SHA-256.

export const SESSION_COOKIE = "azk_session";
const SESSION_DAYS = 30; // tablets in the field stay signed in for a season's month
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** The signed-in person, with what they may do (Grants: role, the role's rights, their areas). */
export type User = Grants & { id: string; email: string; name: string; homeArea: string | null };

/** A role's rights from Admin → Role rights, as "entity:action". Admins need none (they may do everything). */
async function roleRights(role: Role): Promise<string[]> {
  if (role === "admin") return [];
  const [rows] = await db().query<RowDataPacket[]>("SELECT entity, action FROM role_permission WHERE role = ?", [role]);
  return rows.map((r) => `${r.entity}:${r.action}`);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 255);
  await db().query("INSERT INTO user_session (id, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)", [sha256(token), userId, expires, ua]);
  await db().query("UPDATE app_user SET last_login_at = CURRENT_TIMESTAMP(3) WHERE id = ?", [userId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires,
  });
}

/** The signed-in user, checked against the database once per request; null if none. */
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // Only for a real request, never while Next.js prerenders or prefetches: the database driver reads the
  // clock, and the session row may be updated below. Every page passes here before touching data.
  await connection();
  const id = sha256(token);
  const [[row]] = await db().query<RowDataPacket[]>(
    `SELECT u.id, u.email, u.display_name name, u.role, u.home_area, s.last_seen_at
       FROM user_session s JOIN app_user u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > CURRENT_TIMESTAMP(3) AND u.is_active AND u.removed_at IS NULL`, [id]);
  if (!row) return null;
  // Sliding expiry: in use = stays signed in. Written at most once an hour.
  if (Date.now() - new Date(String(row.last_seen_at) + "Z").getTime() > 3600e3) {
    await db().query(
      "UPDATE user_session SET last_seen_at = CURRENT_TIMESTAMP(3), expires_at = CURRENT_TIMESTAMP(3) + INTERVAL ? DAY WHERE id = ?",
      [SESSION_DAYS, id]);
  }
  const role = row.role as Role;
  const [areas] = await db().query<RowDataPacket[]>("SELECT area_code FROM user_area WHERE user_id = ? ORDER BY area_code", [row.id]);
  return {
    id: row.id, email: row.email, name: row.name, role, homeArea: (row.home_area as string | null) ?? null,
    rights: await roleRights(role), areas: role === "admin" ? [] : areas.map((a) => String(a.area_code)),
  };
});

/** For pages: send people who are not signed in to the sign-in page. */
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

/**
 * For server actions and route handlers: throws instead of redirecting. With `recordId`, also checks the person's
 * area limit against that record's area.
 */
export async function requirePermission(action: Action, entity: Entity, recordId?: string): Promise<User> {
  const u = await currentUser();
  if (!u) throw new Error("You are not signed in. Sign in again and retry.");
  const area = recordId && u.areas.length ? await recordArea(entity, recordId) : undefined;
  if (!can(u, action, entity, area)) throw new Error(refusal(u, action, entity, area));
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await currentUser();
  if (!u || u.role !== "admin") throw new Error("Only admins can do this.");
  return u;
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db().query("DELETE FROM user_session WHERE id = ?", [sha256(token)]);
  store.delete(SESSION_COOKIE);
}
