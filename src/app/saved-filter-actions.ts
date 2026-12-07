"use server";

import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { refresh } from "next/cache";
import { isAdvList } from "@/lib/adv-filter";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_QUERY, normalizeQuery } from "@/lib/saved-filter-query";

// Saved filters: each person's named filters for a list page (table saved_filter, migration 0008).
// Only the person who saved a filter sees, changes or deletes it; every signed-in role may save filters.

export type SavedFilterResult = { ok: true } | { error: string };

const MAX_PER_LIST = 100;
const cleanName = (s: string) => s.replace(/\s+/g, " ").trim();

/** Saves the list's current filter under a name; a filter of the same name on that list is replaced. */
export async function saveFilter(list: string, name: string, query: string): Promise<SavedFilterResult> {
  const u = await currentUser();
  if (!u) return { error: "Your sign-in has expired. Sign in again, then save the filter." };
  if (!isAdvList(list)) return { error: "Filters can be saved only on a list page." };
  const n = cleanName(name);
  if (!n) return { error: "Give the filter a name." };
  if (n.length > 120) return { error: "Keep the name under 120 characters." };
  const q = normalizeQuery(query);
  if (!q) return { error: "There is no filter to save: set a search, a filter or a sort first." };
  if (q.length > MAX_QUERY) return { error: "This filter is too long to save." };
  const [[{ c }]] = await db().query<RowDataPacket[]>(
    "SELECT COUNT(*) c FROM saved_filter WHERE user_id = ? AND list_name = ? AND name <> ?", [u.id, list, n]);
  if (Number(c) >= MAX_PER_LIST) return { error: `You have ${MAX_PER_LIST} saved filters on this list; delete one first.` };
  await db().query(
    `INSERT INTO saved_filter (id, user_id, list_name, name, query) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE query = VALUES(query)`, [randomUUID(), u.id, list, n, q]);
  refresh();
  return { ok: true };
}

export async function renameFilter(id: string, name: string): Promise<SavedFilterResult> {
  const u = await currentUser();
  if (!u) return { error: "Your sign-in has expired. Sign in again." };
  const n = cleanName(name);
  if (!n) return { error: "Give the filter a name." };
  if (n.length > 120) return { error: "Keep the name under 120 characters." };
  try {
    const [r] = await db().query<ResultSetHeader>("UPDATE saved_filter SET name = ? WHERE id = ? AND user_id = ?", [n, id, u.id]);
    if (!r.affectedRows) return { error: "That saved filter no longer exists." };
  } catch (e) {
    if ((e as { code?: string }).code === "ER_DUP_ENTRY") return { error: `You already have a filter called “${n}” on this list.` };
    throw e;
  }
  refresh();
  return { ok: true };
}

export async function deleteFilter(id: string): Promise<SavedFilterResult> {
  const u = await currentUser();
  if (!u) return { error: "Your sign-in has expired. Sign in again." };
  await db().query("DELETE FROM saved_filter WHERE id = ? AND user_id = ?", [id, u.id]);
  refresh();
  return { ok: true };
}
